"""
backend/engine/scan_guards.py
Hard data-integrity, outlier, scope-floor, occupancy-honesty,
feed-sanity, retry, and send-gate guards for Street AI / 1ntegr.
Zero third-party dependencies. Zero mock fallbacks.
"""

from __future__ import annotations

import math
import random
import statistics
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Callable, Iterable, Mapping, Sequence, TypeVar

T = TypeVar("T")

INDUSTRIAL_OR_NOISE_SECTORS = frozenset({
    "wholesale corridor",
    "wholesale general merchandise",
    "fresh produce wholesale",
    "plumbing & home improvement supplies",
    "british specialty foods",
    "bulk goods",
})

RETAIL_HOSPITALITY_OSM_KEYS = frozenset({
    "retail", "shop", "apparel", "fashion", "restaurant", "cafe",
    "food", "hospitality", "bakery", "grocery", "convenience",
    "beauty", "cosmetics", "pharmacy", "electronics", "mall", "department_store",
})

NOISE_KEYWORD_TERMS = (
    "copper pipe",
    "pvc pipe",
    "rebar",
    "bulk lot",
    "wholesale pallet",
    "english tea",
)


@dataclass(frozen=True)
class PricePoint:
    price: float
    sector: str
    title: str = ""
    source: str = "live"


@dataclass
class SanitizedBasket:
    median_ticket: float
    trimmed_geomean: float
    verified_listings: int
    kept_by_sector: dict[str, int]
    dropped_outliers: int
    dropped_sector_noise: int
    dropped_small_sectors: list[str]
    flags: list[str] = field(default_factory=list)


def _normalize(text: str) -> str:
    return " ".join((text or "").strip().lower().split())


def is_wholesale_mismatch(
    sector_label: str,
    osm_poi_counts: Mapping[str, int],
    *,
    min_retail_pois: int = 8,
    wholesale_osm_ratio_floor: float = 0.35,
) -> bool:
    norm_sector = _normalize(sector_label)
    looks_industrial = (
        norm_sector in INDUSTRIAL_OR_NOISE_SECTORS
        or "wholesale" in norm_sector
        or "plumbing" in norm_sector
        or "bulk" in norm_sector
    )
    if not looks_industrial:
        return False

    total_pois = sum(max(0, v) for v in osm_poi_counts.values())
    if total_pois == 0:
        return False

    retail_pois = sum(
        max(0, v) for k, v in osm_poi_counts.items()
        if _normalize(k) in RETAIL_HOSPITALITY_OSM_KEYS
    )
    wholesale_pois = sum(
        max(0, v) for k, v in osm_poi_counts.items()
        if "wholesale" in _normalize(k) or "industrial" in _normalize(k) or "hardware" in _normalize(k)
    )
    wholesale_ratio = wholesale_pois / total_pois
    return retail_pois >= min_retail_pois and wholesale_ratio < wholesale_osm_ratio_floor


def filter_and_score_prices(
    points: Sequence[PricePoint],
    osm_poi_counts: Mapping[str, int],
    *,
    min_sector_listings: int = 3,
    max_single_sector_share: float = 0.55,
    mad_z_threshold: float = 3.5,
    fallback_log_ratio: float = 4.0,
) -> SanitizedBasket:
    flags: list[str] = []
    dropped_noise = 0
    by_sector: dict[str, list[PricePoint]] = {}

    retail_heavy = sum(
        max(0, v) for k, v in osm_poi_counts.items()
        if _normalize(k) in RETAIL_HOSPITALITY_OSM_KEYS
    ) >= 8

    for pt in points:
        if not isinstance(pt.price, (int, float)) or not math.isfinite(pt.price) or pt.price <= 0:
            dropped_noise += 1
            continue

        sec = _normalize(pt.sector) or "uncategorized"
        title = _normalize(pt.title)

        if is_wholesale_mismatch(sec, osm_poi_counts):
            dropped_noise += 1
            continue

        if retail_heavy and any(term in title for term in NOISE_KEYWORD_TERMS):
            dropped_noise += 1
            continue

        by_sector.setdefault(sec, []).append(pt)

    dropped_small: list[str] = []
    eligible: list[PricePoint] = []
    for sec, sec_pts in by_sector.items():
        if len(sec_pts) < min_sector_listings:
            dropped_small.append(f"{sec} (n={len(sec_pts)})")
            continue
        eligible.extend(sec_pts)

    if not eligible:
        return SanitizedBasket(
            median_ticket=0.0,
            trimmed_geomean=0.0,
            verified_listings=0,
            kept_by_sector={},
            dropped_outliers=0,
            dropped_sector_noise=dropped_noise,
            dropped_small_sectors=dropped_small,
            flags=["NO_ELIGIBLE_LISTINGS_AFTER_SANITIZE"],
        )

    log_vals = [math.log(p.price) for p in eligible]
    log_med = statistics.median(log_vals)
    abs_devs = [abs(lv - log_med) for lv in log_vals]
    mad = statistics.median(abs_devs)

    kept: list[PricePoint] = []
    dropped_outliers = 0
    for pt, lv in zip(eligible, log_vals):
        if mad > 1e-9:
            mod_z = 0.6745 * abs(lv - log_med) / mad
            is_outlier = mod_z > mad_z_threshold
        else:
            med_p = math.exp(log_med)
            is_outlier = pt.price > med_p * fallback_log_ratio or pt.price < med_p / fallback_log_ratio

        if is_outlier:
            dropped_outliers += 1
        else:
            kept.append(pt)

    if not kept:
        kept = eligible
        dropped_outliers = 0
        flags.append("MAD_FENCE_SKIPPED_EMPTY")

    kept_by_sector: dict[str, int] = {}
    for pt in kept:
        sec = _normalize(pt.sector) or "uncategorized"
        kept_by_sector[sec] = kept_by_sector.get(sec, 0) + 1

    total_kept = len(kept)
    top_sec, top_cnt = max(kept_by_sector.items(), key=lambda kv: kv[1])
    top_share = top_cnt / total_kept
    if total_kept >= 10 and top_share > max_single_sector_share:
        flags.append(f"SECTOR_DOMINANCE:{top_sec}={top_share:.0%}")

    if dropped_noise > 0:
        flags.append(f"DROPPED_NOISE:{dropped_noise}")
    if dropped_outliers > 0:
        flags.append(f"DROPPED_OUTLIERS:{dropped_outliers}")

    kept_prices = sorted(p.price for p in kept)
    med_ticket = round(statistics.median(kept_prices), 2)
    trimmed_geom = round(math.exp(statistics.mean(math.log(p) for p in kept_prices)), 2)

    return SanitizedBasket(
        median_ticket=med_ticket,
        trimmed_geomean=trimmed_geom,
        verified_listings=total_kept,
        kept_by_sector=kept_by_sector,
        dropped_outliers=dropped_outliers,
        dropped_sector_noise=dropped_noise,
        dropped_small_sectors=dropped_small,
        flags=flags,
    )


def detect_sector_drift(
    current_sector_medians: Mapping[str, tuple[float, int]],
    prior_sector_medians: Mapping[str, tuple[float, int]],
    *,
    max_jump_ratio: float = 3.0,
) -> list[str]:
    alerts: list[str] = []
    for sec, (cur_med, cur_n) in current_sector_medians.items():
        if sec not in prior_sector_medians:
            continue
        prev_med, prev_n = prior_sector_medians[sec]
        if prev_med <= 0 or cur_med <= 0:
            continue
        ratio = max(cur_med / prev_med, prev_med / cur_med)
        if ratio >= max_jump_ratio:
            alerts.append(
                f"SECTOR_DRIFT:{sec} ratio={ratio:.1f}x "
                f"({prev_med:,.2f} [n={prev_n}] -> {cur_med:,.2f} [n={cur_n}])"
            )
    return alerts


@dataclass(frozen=True)
class ScopeResolution:
    effective_stalls: int
    effective_gla_sqm: float
    scope_source: str
    clamped_warning: bool


def resolve_structural_floor(
    *,
    web_stall_count: int,
    osm_building_count: int,
    osm_commercial_nodes: int,
    osm_building_area_sqm: float,
    verified_gla_sqm: float | None = None,
    avg_unit_sqm: float = 120.0,
    min_nodes_for_floor: int = 15,
    min_buildings_for_floor: int = 5,
) -> ScopeResolution:
    safe_web = max(0, int(web_stall_count))
    safe_area = max(0.0, float(osm_building_area_sqm))
    node_floor = max(1, int(osm_commercial_nodes * 0.65)) if osm_commercial_nodes >= min_nodes_for_floor else 0
    bldg_floor = max(1, int(osm_building_count)) if osm_building_count >= min_buildings_for_floor else 0

    if verified_gla_sqm and verified_gla_sqm > safe_area * 1.5:
        gla_stalls = max(safe_web, node_floor, int(round(verified_gla_sqm / avg_unit_sqm)))
        return ScopeResolution(
            effective_stalls=max(1, gla_stalls),
            effective_gla_sqm=round(verified_gla_sqm, 1),
            scope_source="VERIFIED_GLA_CALIBRATED",
            clamped_warning=False,
        )

    overpass_floor = max(node_floor, bldg_floor)
    if safe_web <= 2 and overpass_floor >= 5:
        return ScopeResolution(
            effective_stalls=overpass_floor,
            effective_gla_sqm=round(max(safe_area, overpass_floor * avg_unit_sqm), 1),
            scope_source="OVERPASS_FLOOR",
            clamped_warning=True,
        )

    return ScopeResolution(
        effective_stalls=max(1, safe_web, bldg_floor),
        effective_gla_sqm=round(max(safe_area, max(1, safe_web) * avg_unit_sqm), 1),
        scope_source="WEB_EMPIRICAL",
        clamped_warning=(safe_web <= 2 and osm_commercial_nodes >= 10),
    )


@dataclass(frozen=True)
class OccupancySignal:
    observed_occupancy_pct: float | None
    osm_schedule_open_pct: float | None
    osm_schedule_count: int
    occupancy_source: str
    display_label: str


def normalize_occupancy_payload(
    *,
    gmaps_observed_pct: float | None,
    osm_schedule_open_pct: float | None,
    osm_schedule_count: int,
) -> OccupancySignal:
    if gmaps_observed_pct is not None and math.isfinite(gmaps_observed_pct):
        pct = round(max(0.0, min(100.0, gmaps_observed_pct)), 1)
        return OccupancySignal(
            observed_occupancy_pct=pct,
            osm_schedule_open_pct=osm_schedule_open_pct,
            osm_schedule_count=osm_schedule_count,
            occupancy_source="GMAPS_LIVE",
            display_label=f"Live occupancy: {pct:.0f}% (Google Maps)",
        )

    if osm_schedule_open_pct is not None and osm_schedule_count >= 3:
        pct = round(max(0.0, min(100.0, osm_schedule_open_pct)), 1)
        return OccupancySignal(
            observed_occupancy_pct=None,
            osm_schedule_open_pct=pct,
            osm_schedule_count=osm_schedule_count,
            occupancy_source="OSM_SCHEDULE_PROXY",
            display_label=f"OSM mapped schedule open rate: {pct:.0f}% ({osm_schedule_count} schedules; live occupancy unavailable)",
        )

    return OccupancySignal(
        observed_occupancy_pct=None,
        osm_schedule_open_pct=osm_schedule_open_pct,
        osm_schedule_count=osm_schedule_count,
        occupancy_source="UNAVAILABLE",
        display_label="Live occupancy: unavailable (GMaps Limited View)",
    )


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6_371_000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2.0 * r * math.asin(math.sqrt(a))


def assert_geocode_within_anchor(
    geocoded_lat: float,
    geocoded_lon: float,
    anchor_lat: float,
    anchor_lon: float,
    *,
    max_drift_m: float = 400.0,
    label: str = "",
) -> None:
    drift = haversine_m(geocoded_lat, geocoded_lon, anchor_lat, anchor_lon)
    if drift > max_drift_m:
        raise ValueError(
            f"GEOCODE_DRIFT[{label}]: resolved ({geocoded_lat:.5f}, {geocoded_lon:.5f}) "
            f"is {drift:.0f}m from anchor ({anchor_lat:.5f}, {anchor_lon:.5f}) > {max_drift_m:.0f}m"
        )


def is_valid_webcam_match(
    *,
    target_lat: float,
    target_lon: float,
    cam_lat: float,
    cam_lon: float,
    cam_title: str,
    expected_city_tokens: Iterable[str],
    max_radius_m: float = 1500.0,
    banned_mismatched_tokens: Iterable[str] = (),
) -> bool:
    dist = haversine_m(target_lat, target_lon, cam_lat, cam_lon)
    if dist > max_radius_m:
        return False

    title_norm = _normalize(cam_title)
    for bad in banned_mismatched_tokens:
        if _normalize(bad) and _normalize(bad) in title_norm:
            return False

    tokens = [_normalize(t) for t in expected_city_tokens if _normalize(t)]
    if tokens and "windy" in title_norm and "(" in title_norm and ")" in title_norm:
        paren = title_norm.split("(", 1)[1].split(")", 1)[0].strip()
        if paren and not any(tok in paren or paren in tok for tok in tokens):
            return False

    return True


def retry_transient(
    fn: Callable[[], T],
    *,
    max_attempts: int = 3,
    base_delay_s: float = 2.0,
    max_delay_s: float = 65.0,
    retryable_exc: tuple[type[BaseException], ...] = (RuntimeError, TimeoutError, ConnectionError),
    extract_retry_after_s: Callable[[BaseException], float | None] | None = None,
) -> T:
    last_err: BaseException | None = None
    for attempt in range(1, max_attempts + 1):
        try:
            return fn()
        except retryable_exc as exc:
            last_err = exc
            if attempt == max_attempts:
                break
            hinted = extract_retry_after_s(exc) if extract_retry_after_s else None
            delay = hinted if (hinted is not None and hinted > 0) else min(
                max_delay_s, base_delay_s * (2 ** (attempt - 1))
            )
            jitter = random.uniform(0.0, min(1.5, delay * 0.2))
            time.sleep(delay + jitter)
    assert last_err is not None
    raise last_err


PARALLEL_FX_ALLOWED_CURRENCIES = frozenset({"NGN"})


def should_include_otc_fx_spread(currency_code: str) -> bool:
    return (currency_code or "").strip().upper() in PARALLEL_FX_ALLOWED_CURRENCIES


@dataclass(frozen=True)
class SendGateResult:
    sendable: bool
    blockers: list[str]
    warnings: list[str]


def evaluate_send_gate(
    *,
    ref_id: str,
    tier: str,
    coverage_pct: float,
    verified_listings: int,
    median_ticket: float,
    scope_source: str,
    clamped_warning: bool,
    basket_flags: Sequence[str],
    occupancy_source: str,
    expected_date_yymmdd: str | None = None,
    min_coverage_pct: float = 80.0,
    min_listings: int = 20,
) -> SendGateResult:
    blockers: list[str] = []
    warnings: list[str] = []

    today_stamp = expected_date_yymmdd or datetime.now(timezone.utc).strftime("%y%m%d")
    if f"-{today_stamp}-" not in ref_id:
        blockers.append(f"STALE_REF_DATE: expected -{today_stamp}- in {ref_id}")

    if tier != "FULL_LIVE":
        blockers.append(f"NON_FULL_LIVE_TIER:{tier}")

    if coverage_pct < min_coverage_pct:
        blockers.append(f"LOW_COVERAGE:{coverage_pct:.1f}% < {min_coverage_pct:.0f}%")

    if verified_listings < min_listings:
        blockers.append(f"THIN_SAMPLE:{verified_listings} < {min_listings}")

    if median_ticket <= 0:
        blockers.append(f"ZERO_TICKET:{median_ticket}")

    if clamped_warning:
        blockers.append(f"SINGLE_BUILDING_CLAMP:{scope_source}")

    for flag in basket_flags:
        if flag.startswith("SECTOR_DOMINANCE:") or flag == "NO_ELIGIBLE_LISTINGS_AFTER_SANITIZE":
            blockers.append(flag)
        else:
            warnings.append(flag)

    if occupancy_source != "GMAPS_LIVE":
        warnings.append(f"OCCUPANCY_NOT_GMAPS_LIVE:{occupancy_source}")

    return SendGateResult(sendable=(len(blockers) == 0), blockers=blockers, warnings=warnings)
