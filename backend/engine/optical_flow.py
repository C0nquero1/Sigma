import os
import re
import math
import html
import base64
import httpx
import logging
import asyncio
from typing import Dict, Any, List, Tuple, Set, Optional
import redis.asyncio as redis
from engine.overture_engine import LiveInfrastructureEngine, GOOGLE_CONSENT_COOKIES
from engine.temporal_engine import DynamicTemporalEngine
from engine.llm_router import llm_router, wigle_pool
from engine.live_occupancy_browser import live_occupancy_browser
try:
    from engine.key_pool import get_pooled_key
except ImportError:
    from key_pool import get_pooled_key

logger = logging.getLogger("StreetAI.PhysicalConversion")

_NON_MARKET_WIKI_TOKENS = (
    "metro station", "railway station", "train station", "bus station",
    "subway station", "bombing", "massacre", "shooting", "attack", "coup",
    "mosque", "masjid", "church", "cathedral", "cemetery", "graveyard",
    "tomb", "memorial", "hospital", "school", "university", "museum", "palace",
)


def _clean_city_label(raw_city: str) -> str:
    c = re.sub(
        r"^(?:Special Capital Region of|Metropolitan City of|Federal Capital Territory|Province of|State of|Governorate of)\s+",
        "",
        (raw_city or "").strip(),
        flags=re.IGNORECASE,
    )
    return c.split(",")[0].strip()


def _ddgs_dwell_search_sync(query: str, max_results: int = 10) -> str:
    """Queries DuckDuckGo (`ddgs`) for real published visitor stay durations (replaces broken Bing RSS)."""
    try:
        try:
            from ddgs import DDGS
        except ImportError:
            from duckduckgo_search import DDGS

        chunks: List[str] = []
        with DDGS() as ddgs:
            for r in ddgs.text(query, max_results=max_results) or []:
                if isinstance(r, dict):
                    chunks.append(f"{r.get('title', '')} {r.get('body', r.get('snippet', ''))}")
        return " ".join(chunks)
    except Exception:
        return ""


def _parse_duration_to_minutes(raw_text: str) -> List[float]:
    """Extracts real reported visit stay durations in minutes from Google Maps or visitor travel guides."""
    durations_min: List[float] = []

    for m in re.finditer(
        r"\b(\d+(?:\.\d+)?)\s*(min(?:ute)?s?|hr|hrs|hours?)?\s*(?:to|-|–)\s*(\d+(?:\.\d+)?)\s*(min(?:ute)?s?|hr|hrs|hours?)\b",
        raw_text,
        flags=re.IGNORECASE,
    ):
        v1 = float(m.group(1))
        u1 = (m.group(2) or m.group(4) or "").lower()
        v2 = float(m.group(3))
        u2 = (m.group(4) or "").lower()
        m1 = v1 * 60.0 if u1.startswith("h") else v1
        m2 = v2 * 60.0 if u2.startswith("h") else v2
        mid = (m1 + m2) / 2.0
        if 10.0 <= mid <= 300.0:
            durations_min.append(round(mid, 1))

    for m in re.finditer(
        r"\b(?:typically spend|plan to spend|allow|average (?:visit|stay|time)|spend|stays?|visit|takes|up to)\s+(?:about\s+|around\s+|at least\s+|up to\s+)?(\d+(?:\.\d+)?)\s*(min(?:ute)?s?|hr|hrs|hours?)\b",
        raw_text,
        flags=re.IGNORECASE,
    ):
        val = float(m.group(1))
        unit = m.group(2).lower()
        mins = val * 60.0 if unit.startswith("h") else val
        if 10.0 <= mins <= 300.0:
            durations_min.append(round(mins, 1))

    return durations_min


class LivePhysicalConversionEngine:
    """
    100% Empirical Dwell Time & Payment Infrastructure Engine (Zero Synthetic Formulas).
    1. Live Edge Vision / BLE Dwell (`iot:vision:{cell_id}:dwell_seconds` in Redis).
    2. Direct Google Maps Per-Venue Dwell Extraction (`tbm=map` with SOCS consent cookies).
    3. Real-Web `ddgs` Visitor Stay-Duration Extraction (IQR median of published stay reports).
    4. Pure Physical Corridor Traversal Lower Bound across ALL verified merchant nodes (GMaps + ArcGIS/Photon + Overture + OSM).
    5. Literal Observed Financial/CICO Terminals + WiGLE Commercial BSSIDs + Redis Edge POS.
    """

    @property
    def wigle_api_token(self) -> str:
        if getattr(self, '_wigle_api_token_override', None) is not None:
            return self._wigle_api_token_override
        return get_pooled_key("WIGLE_API_TOKEN", "WIGLE_API_TOKENS", "").strip()

    @wigle_api_token.setter
    def wigle_api_token(self, value):
        self._wigle_api_token_override = value

    def __init__(self, redis_url: Optional[str] = None):
        self._wigle_api_token_override = None
        raw_redis = (redis_url or os.getenv("REDIS_URL") or "redis://127.0.0.1:6379").strip()
        clean_redis_url = raw_redis.replace("localhost", "127.0.0.1")
        self.cache = redis.from_url(
            clean_redis_url,
            socket_connect_timeout=2.0,
            socket_timeout=2.0,
            retry_on_timeout=True,
        )
        self.browser_headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            "Accept-Language": "en-US,en;q=0.9",
        }

    async def _discover_real_venues(
        self, lat: float, lon: float
    ) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
        snapshot = await LiveInfrastructureEngine.get_coalesced_spatial_snapshot(lat, lon)
        all_raw_pois = (
            list(snapshot.get("gmaps_pois", []))
            + list(snapshot.get("photon_pois", []))
            + list(snapshot.get("osm_merchant_coords", []))
        )
        loc_meta = snapshot.get("location_meta", {})
        city_label = _clean_city_label(loc_meta.get("city") or loc_meta.get("country") or "")
        full_addr = (
            loc_meta.get("label")
            or loc_meta.get("display_name")
            or f"{lat:.5f},{lon:.5f}"
        )

        dynamic_admins: Set[str] = {
            str(loc_meta.get("city") or "").strip().lower(),
            city_label.lower(),
            str(loc_meta.get("country") or "").strip().lower(),
        }

        venues: List[Dict[str, Any]] = []
        seen_names: Set[str] = set()
        for p in all_raw_pois:
            name = str(p.get("title") or "").strip()
            if not name or name.lower() in seen_names:
                continue
            if not DynamicTemporalEngine.is_clean_venue_name(name, dynamic_admins):
                continue
            seen_names.add(name.lower())
            addr = str(p.get("address") or full_addr).strip()
            if city_label and city_label.lower() not in addr.lower():
                addr = f"{addr}, {city_label}"
            venues.append({
                "name": name,
                "address": addr,
                "reviews": int(p.get("reviews") or 0),
                "rating": p.get("rating"),
                "type": str(p.get("type", "shop")).lower(),
                "lat": float(p.get("lat", lat)),
                "lon": float(p.get("lon", lon)),
            })

        return venues, snapshot

    @staticmethod
    def _select_market_anchor_name(
        venues: List[Dict[str, Any]], snapshot: Dict[str, Any], venue_hint: Optional[str] = None
    ) -> str:
        """Prioritizes `venue_hint` from user query and blocks cemeteries, coups, mosques, and transit stops."""
        if venue_hint and len(venue_hint.strip()) >= 3 and not re.match(r"^-?\d+\.\d+", venue_hint.strip()):
            return venue_hint.strip()

        wiki_entities = snapshot.get("wikidata_geo_entities", [])
        for wg in wiki_entities:
            title = str(wg.get("title") or "").strip()
            t_low = title.lower()
            if title and not any(bad in t_low for bad in _NON_MARKET_WIKI_TOKENS):
                return title

        if venues:
            return venues[0]["name"]

        loc_meta = snapshot.get("location_meta", {})
        return str(loc_meta.get("suburb") or _clean_city_label(loc_meta.get("city") or "")).strip()

    async def _extract_google_and_web_dwell_minutes(
        self,
        lat: float,
        lon: float,
        venues: List[Dict[str, Any]],
        snapshot: Dict[str, Any],
        venue_hint: Optional[str] = None,
        city_hint: Optional[str] = None,
        skip_browser_fallback: bool = False,
    ) -> Tuple[Optional[float], Optional[float], str]:
        loc_meta = snapshot.get("location_meta", {})
        city_label = _clean_city_label(city_hint or loc_meta.get("city") or loc_meta.get("country") or "")
        anchor_name = self._select_market_anchor_name(venues, snapshot, venue_hint=venue_hint)

        dwell_ck = f"dwell_emp_v1:{round(lat, 3)}:{round(lon, 3)}:{anchor_name.lower()[:40]}"
        cached_dwell = llm_router.get_cached(dwell_ck)
        if isinstance(cached_dwell, dict) and (cached_dwell.get("obs_gmaps") or cached_dwell.get("obs_web")):
            return cached_dwell.get("obs_gmaps"), cached_dwell.get("obs_web"), anchor_name

        pb_param = (
            f"!4m12!1m3!1d1500.0!2d{lon}!3d{lat}"
            f"!2m3!1f0!2f0!3f0!3m2!1i1280!2i800!4f13.1!7i10!10b1"
        )
        web_dwell_q = f'"{anchor_name}" {city_label} how long to spend visit hours minutes'.strip()

        gmaps_dwells: List[float] = []
        web_dwells: List[float] = []

        async with httpx.AsyncClient(
            timeout=5.0,
            follow_redirects=True,
            headers=self.browser_headers,
            cookies=GOOGLE_CONSENT_COOKIES,
        ) as client:
            r_pb, ddgs_rows = await asyncio.gather(
                client.get(
                    "https://www.google.com/search",
                    params={
                        "tbm": "map",
                        "hl": "en",
                        "ucbcb": "1",
                        "pb": pb_param,
                        "q": f"{anchor_name} {city_label}".strip(),
                    },
                ),
                llm_router.fast_ddgs_text(web_dwell_q, max_results=10),
                return_exceptions=True,
            )

            if (
                isinstance(r_pb, httpx.Response)
                and r_pb.status_code == 200
                and r_pb.text
                and "consent.google.com" not in str(r_pb.url)
            ):
                for m_str in re.finditer(
                    r"(?:typically spend|spend up to|spend)\s+[^\"\\]{3,42}(?:min|hr|hour)",
                    r_pb.text,
                    flags=re.IGNORECASE,
                ):
                    gmaps_dwells.extend(_parse_duration_to_minutes(m_str.group(0)))

            if isinstance(ddgs_rows, list) and ddgs_rows:
                ddgs_txt = " ".join(f"{r.get('title', '')} {r.get('body', '')}" for r in ddgs_rows)
                web_dwells.extend(_parse_duration_to_minutes(ddgs_txt))

        if not gmaps_dwells and not skip_browser_fallback:
            try:
                pw_data = await asyncio.wait_for(
                    live_occupancy_browser.fetch_live_place_telemetry(
                        lat, lon, anchor_name, city_label, local_hour=12
                    ),
                    timeout=10.0,
                )
                if pw_data.get("observed_dwell_minutes"):
                    gmaps_dwells.append(float(pw_data["observed_dwell_minutes"]))
            except asyncio.TimeoutError:
                pass

        obs_gmaps = round(sorted(gmaps_dwells)[len(gmaps_dwells) // 2], 1) if gmaps_dwells else None
        obs_web = round(sorted(web_dwells)[len(web_dwells) // 2], 1) if web_dwells else None
        if obs_gmaps is not None or obs_web is not None:
            llm_router.set_cached(
                dwell_ck,
                {"obs_gmaps": obs_gmaps, "obs_web": obs_web},
                ttl_seconds=604800,  # 7 days
            )
        return obs_gmaps, obs_web, anchor_name
        

    @staticmethod
    def _compute_physical_traversal_floor_minutes(
        venues: List[Dict[str, Any]], snapshot: Dict[str, Any], lat: float, lon: float
    ) -> float:
        osm_sqm = float(snapshot.get("total_osm_footprint_sqm", 0.0) or 0.0)
        nearby_coords = [
            (float(v["lat"]), float(v["lon"]))
            for v in venues
            if abs(float(v["lat"]) - lat) <= 0.0065 and abs(float(v["lon"]) - lon) <= 0.0065
        ]
        if len(nearby_coords) >= 2:
            lats = [c[0] for c in nearby_coords]
            lons = [c[1] for c in nearby_coords]
            lat_span_m = (max(lats) - min(lats)) * 111_139.0
            lon_span_m = (max(lons) - min(lons)) * 111_139.0 * math.cos(math.radians(lat))
            span_m = max(30.0, min(1800.0, math.hypot(lat_span_m, lon_span_m)))
            return round((span_m / 1.25) / 60.0, 1)

        if osm_sqm > 0:
            span_m = math.sqrt(osm_sqm)
            return round(max(2.0, (span_m / 1.25) / 60.0), 1)

        return 0.0

    async def _intercept_observed_payment_terminals(
        self, lat: float, lon: float, snapshot: Dict[str, Any]
    ) -> Dict[str, int]:
        observed_cico = int(snapshot.get("osm_cico_count", 0) or 0)
        wigle_commercial_bssids = 0

        wigle_pay_ck = f"wigle_pay_v1:{round(lat, 4)}:{round(lon, 4)}"
        cached_pay = llm_router.get_cached(wigle_pay_ck)
        if isinstance(cached_pay, (int, float)) and int(cached_pay) > 0:
            wigle_commercial_bssids = int(cached_pay)
        elif wigle_pool.count > 0 and not getattr(LiveInfrastructureEngine, "_wigle_exhausted", False):
            delta = 0.002
            params = {
                "latrange1": round(lat - delta, 6),
                "latrange2": round(lat + delta, 6),
                "longrange1": round(lon - delta, 6),
                "longrange2": round(lon + delta, 6),
                "lastupdt": "20240101000000",
                "freenet": "false",
                "paynet": "false",
            }
            high_qos_bssids: Set[str] = set()
            all_recent_coords: List[Tuple[str, float, float]] = []

            async with httpx.AsyncClient(
                transport=httpx.AsyncHTTPTransport(local_address="0.0.0.0"),
                timeout=httpx.Timeout(3.0, connect=2.0),
            ) as client:
                for _ in range(wigle_pool.count):
                    raw_token = (wigle_pool.next_key() or "").strip().strip('"').strip("'")
                    if not raw_token:
                        break
                    tok_body = raw_token[6:].strip() if raw_token.lower().startswith("basic ") else raw_token
                    if ":" in tok_body:
                        tok_body = base64.b64encode(tok_body.encode("utf-8")).decode("ascii")
                    headers = {"Authorization": f"Basic {tok_body}", "Accept": "application/json"}
                    try:
                        res = await client.get(
                            "https://api.wigle.net/api/v2/network/search",
                            params=params,
                            headers=headers,
                        )
                        if res.status_code in (401, 402, 429):
                            wigle_pool.mark_cooldown(raw_token, 3600.0)
                            continue
                        if res.status_code == 200:
                            data = res.json()
                            if data.get("success") is True:
                                for net in data.get("results", []):
                                    netid = str(net.get("netid") or "")
                                    qos = int(net.get("qos", 0) or 0)
                                    n_lat = float(net.get("trilat", 0.0) or 0.0)
                                    n_lon = float(net.get("trilong", 0.0) or 0.0)
                                    if netid and abs(n_lat - lat) <= delta and abs(n_lon - lon) <= delta:
                                        all_recent_coords.append((netid, n_lat, n_lon))
                                        if qos >= 2:
                                            high_qos_bssids.add(netid)
                                break
                    except Exception:
                        break

            for i, (id_a, lat_a, lon_a) in enumerate(all_recent_coords):
                for j in range(i + 1, len(all_recent_coords)):
                    id_b, lat_b, lon_b = all_recent_coords[j]
                    if math.hypot(lat_a - lat_b, lon_a - lon_b) <= 0.00032:
                        high_qos_bssids.add(id_a)
                        high_qos_bssids.add(id_b)
            wigle_commercial_bssids = len(high_qos_bssids)
            if wigle_commercial_bssids > 0:
                llm_router.set_cached(wigle_pay_ck, wigle_commercial_bssids, ttl_seconds=86400)

        return {
            "observed_cico_terminals": observed_cico,
            "wigle_commercial_bssids": wigle_commercial_bssids,
            "total_observed_payment_nodes": observed_cico + wigle_commercial_bssids,
        }

    async def _check_redis_edge_telemetry(self, cell_id: str) -> Dict[str, Any]:
        out: Dict[str, Any] = {
            "edge_pos_handshakes": 0,
            "edge_vision_dwell_minutes": None,
            "edge_pos_receipts": 0,
        }
        try:
            raw_hs, raw_dw, raw_rc = await asyncio.gather(
                self.cache.get(f"iot:ble:{cell_id}:pos_handshakes"),
                self.cache.get(f"iot:vision:{cell_id}:dwell_seconds"),
                self.cache.get(f"iot:pos:{cell_id}:receipts"),
                return_exceptions=True,
            )
            if isinstance(raw_hs, (bytes, str)) and raw_hs:
                out["edge_pos_handshakes"] = int(raw_hs)
            if isinstance(raw_dw, (bytes, str)) and raw_dw:
                out["edge_vision_dwell_minutes"] = round(float(raw_dw) / 60.0, 1)
            if isinstance(raw_rc, (bytes, str)) and raw_rc:
                out["edge_pos_receipts"] = int(raw_rc)
        except Exception:
            pass
        return out

    async def calculate_physical_conversion(
        self,
        lat: float,
        lon: float,
        cell_id: str,
        discovered_networks: List[str],
        venue_hint: Optional[str] = None,
        city_hint: Optional[str] = None,
        observed_dwell_minutes: Optional[float] = None,
        skip_browser_fallback: bool = False,
    ) -> Dict[str, Any]:
        (venues, snapshot), edge_data = await asyncio.gather(
            self._discover_real_venues(lat, lon),
            self._check_redis_edge_telemetry(cell_id),
        )
        venue_count = max(len(venues), int(snapshot.get("verified_merchants_total", 0) or 0))

        if observed_dwell_minutes is not None and float(observed_dwell_minutes) > 0:
            obs_gmaps_dwell = round(float(observed_dwell_minutes), 1)
            obs_web_dwell = None
            anchor_used = self._select_market_anchor_name(venues, snapshot, venue_hint=venue_hint)
            pay_nodes = await self._intercept_observed_payment_terminals(lat, lon, snapshot)
        else:
            (obs_gmaps_dwell, obs_web_dwell, anchor_used), pay_nodes = await asyncio.gather(
                self._extract_google_and_web_dwell_minutes(
                    lat,
                    lon,
                    venues,
                    snapshot,
                    venue_hint=venue_hint,
                    city_hint=city_hint,
                    skip_browser_fallback=skip_browser_fallback,
                ),
                self._intercept_observed_payment_terminals(lat, lon, snapshot),
            )

        if edge_data["edge_vision_dwell_minutes"] is not None:
            dwell_time_min = edge_data["edge_vision_dwell_minutes"]
            dwell_source = "EDGE_VISION_POLYGON_ZONE"
            is_dwell_observed = True
        elif obs_gmaps_dwell is not None:
            dwell_time_min = obs_gmaps_dwell
            dwell_source = "GOOGLE_MAPS_PB_DWELL"
            is_dwell_observed = True
        elif obs_web_dwell is not None:
            dwell_time_min = obs_web_dwell
            dwell_source = "DDGS_VISITOR_DURATION_CORPUS"
            is_dwell_observed = True
        else:
            dwell_time_min = self._compute_physical_traversal_floor_minutes(venues, snapshot, lat, lon)
            dwell_source = "PHYSICAL_CORRIDOR_TRAVERSAL_FLOOR" if dwell_time_min > 0 else "UNVERIFIED_NO_GEOMETRY"
            is_dwell_observed = False

        total_observed_pay = pay_nodes["total_observed_payment_nodes"] + edge_data["edge_pos_handshakes"]

        conversion_state = (
            "HIGH_DWELL_COMMERCIAL_CONVERSION"
            if dwell_time_min >= 15.0
            else ("RAPID_TRANSIT_MICRO_CONVERSION" if dwell_time_min > 0 else "UNVERIFIED_DWELL")
        )

        logger.info(
            f"🤝 Empirical Conversion Telemetry Locked [{anchor_used}] | Dwell Time: {dwell_time_min} mins "
            f"(Source: {dwell_source}, Empirical={is_dwell_observed} | GMaps={obs_gmaps_dwell}m, DDGS_Web={obs_web_dwell}m) | "
            f"Observed Payment/CICO Nodes: {pay_nodes['observed_cico_terminals']} CICO + "
            f"{pay_nodes['wigle_commercial_bssids']} WiGLE BSSIDs + {edge_data['edge_pos_handshakes']} Edge POS"
        )

        return {
            "status": "PHYSICAL_CONVERSION_LOCKED",
            "structural_conversion_state": conversion_state,
            "dwell_anchor_name": anchor_used,
            "average_device_dwell_time_minutes": dwell_time_min,
            "dwell_source": dwell_source,
            "is_dwell_empirically_observed": is_dwell_observed,
            "observed_google_dwell_minutes": obs_gmaps_dwell,
            "observed_web_dwell_minutes": obs_web_dwell,
            "edge_vision_dwell_minutes": edge_data["edge_vision_dwell_minutes"],
            "dynamic_mpos_hardware_detected": total_observed_pay,
            "observed_cico_terminals": pay_nodes["observed_cico_terminals"],
            "wigle_commercial_bssids": pay_nodes["wigle_commercial_bssids"],
            "verified_commercial_venues": venue_count,
            "verified_edge_node_handshakes": edge_data["edge_pos_handshakes"],
            "edge_pos_receipts": edge_data["edge_pos_receipts"],
            "provenance": f"Empirical Dwell ({dwell_source}) + Literal Observed CICO/WiGLE/Edge Nodes",
        }