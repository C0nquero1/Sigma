import os
import html
import json
import time
import hashlib
import sqlite3
import logging
from datetime import datetime, timezone
from typing import Dict, Any, Optional

logger = logging.getLogger("StreetAI.CitationLedger")


def _fmt_short(val: float, curr: str) -> str:
    v = float(val or 0.0)
    if abs(v) >= 1_000_000_000:
        return f"{curr} {v / 1_000_000_000:,.2f}B"
    if abs(v) >= 1_000_000:
        return f"{curr} {v / 1_000_000:,.2f}M"
    if abs(v) >= 10_000:
        return f"{curr} {v:,.0f}"
    return f"{curr} {v:,.2f}"


class LivingCitationLedger:
    """
    RDA-Aligned Dynamic Data Citation & Immutable Verification Ledger.
    - Mints persistent `1N-...` citation IDs (reads legacy `SG-...` IDs) with cryptographic SHA-256 fixity hashes.
    - Generates 1-click Academic (APA, MLA, Chicago, BibTeX), Executive, and Live Embed formats.
    - Computes Frozen-vs-Live Living Deltas and renders crisp watermarked SVG cards.
    """

    def __init__(self, db_path: str = "street_ledger.db"):
        self.db_path = os.getenv("STREET_LEDGER_DB_PATH", db_path) if db_path == "street_ledger.db" else db_path
        self._init_table()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=5.0)
        conn.execute("PRAGMA journal_mode=WAL;")
        return conn

    def _init_table(self):
        try:
            with self._connect() as conn:
                conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS living_citations (
                        ref_id TEXT PRIMARY KEY,
                        created_at_utc TEXT NOT NULL,
                        created_ts REAL NOT NULL,
                        prompt TEXT NOT NULL,
                        location_label TEXT NOT NULL,
                        commodity TEXT NOT NULL,
                        h3_cell TEXT NOT NULL,
                        lat REAL NOT NULL,
                        lon REAL NOT NULL,
                        local_currency TEXT NOT NULL,
                        card_id TEXT,
                        sha256_fixity TEXT NOT NULL,
                        frozen_summary_json TEXT NOT NULL,
                        frozen_payload_json TEXT NOT NULL
                    )
                    """
                )
                conn.commit()
        except Exception as e:
            logger.warning(f"⚠️ LivingCitationLedger table init failed: {e}")

    @staticmethod
    def _canonical_sha256(obj: Dict[str, Any]) -> str:
        raw = json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()

    @staticmethod
    def _extract_summary_snapshot(scan_payload: Dict[str, Any], card_id: Optional[str]) -> Dict[str, Any]:
        city_ov = scan_payload.get("city_overview") or {}
        fin = scan_payload.get("financial_metrics") or {}
        live_det = fin.get("live_deterministic") or {}
        fx = fin.get("forex_telemetry") or {}
        pricing = fin.get("pricing_matrix") or {}
        scorecard = scan_payload.get("empirical_verification_scorecard") or live_det.get("empirical_verification_scorecard") or {}
        crowd = (scan_payload.get("physical_funnel") or {}).get("raw_physical_telemetry") or {}
        r_delta = scan_payload.get("reality_delta") or {}

        focused_card = None
        if card_id:
            for c in scan_payload.get("dynamic_cards") or []:
                if c.get("card_id") == card_id:
                    focused_card = {
                        "card_id": c.get("card_id"),
                        "title": c.get("title"),
                        "provenance_badge": c.get("provenance_badge"),
                        "ai_synthesis": c.get("ai_synthesis"),
                    }
                    break

        return {
            "location_label": str(city_ov.get("city_name") or city_ov.get("label") or "Target Location"),
            "h3_cell": str(city_ov.get("h3_cell_id") or ""),
            "lat": float(city_ov.get("lat", 0.0) or 0.0),
            "lon": float(city_ov.get("lon", 0.0) or 0.0),
            "local_currency": str(fin.get("local_currency") or pricing.get("currency") or "USD"),
            "commodity": str(
                (scan_payload.get("structural_ground_truth") or {}).get("resolved_sku")
                or pricing.get("resolved_commodity")
                or "general_merchandise"
            ),
            "is_currently_open": bool(live_det.get("is_physically_open_now", True)),
            "realtime_market_phase": str(live_det.get("realtime_market_phase") or "UNKNOWN"),
            "live_hourly_velocity_local": float(live_det.get("live_instantaneous_velocity_local", 0.0) or 0.0),
            "trading_hourly_benchmark_local": float(live_det.get("verified_velocity_floor_local", 0.0) or 0.0),
            "projected_daily_cashflow_local": float(live_det.get("projected_daily_cashflow_local", 0.0) or 0.0),
            "live_visitors_hr": int(live_det.get("hourly_visitors_footfall", 0) or 0),
            "trading_daily_visitors": int(live_det.get("daily_visitors_footfall", 0) or 0),
            "clearing_ticket_local": float(live_det.get("average_stall_ticket_local", 0.0) or 0.0),
            "verified_price_points": int(pricing.get("verified_data_points", 0) or 0),
            "live_data_coverage_pct": float(pricing.get("live_data_coverage_pct", 0.0) or 0.0),
            "price_verification_tier": str(pricing.get("price_verification_tier") or "UNKNOWN"),
            "spend_basis": str(live_det.get("spend_basis") or "UNKNOWN"),
            "brief_id": str((scan_payload.get("card_routing_meta") or {}).get("archetype") or scan_payload.get("brief_type") or (focused_card or {}).get("card_id") or "CORE_CASH_VELOCITY_BRIEF"),
            "active_buyers_now": (
                live_det.get("active_buyers_live")
                if bool(live_det.get("is_physically_open_now", True))
                else 0
            ),
            "trading_benchmark_active_buyers": live_det.get("trading_benchmark_active_buyers"),
            "dwell_minutes": (
                live_det.get("dwell_time_minutes")
                or (scan_payload.get("physical_funnel") or {}).get("dwell_time_minutes")
                or crowd.get("device_dwell_time_minutes") or crowd.get("dwell_time_minutes")
            ),
            "conversion_pct": (
                live_det.get("physical_conversion_rate_pct")
                or (scan_payload.get("physical_funnel") or {}).get("conversion_rate_pct")
            ),
            "digital_tender_share": (
                (live_det.get("treasury_float_metrics") or fin.get("treasury_float_metrics") or {}).get("digital_tender_share_estimate")
            ),
            "digital_tender_verified": bool(
                (live_det.get("treasury_float_metrics") or fin.get("treasury_float_metrics") or {}).get("is_digital_tender_verified", False)
            ),
            "digital_tender_provenance": str(
                (live_det.get("treasury_float_metrics") or fin.get("treasury_float_metrics") or {}).get("digital_tender_share_provenance") or ""
            ),
            "street_fx_rate": float(fx.get("effective_rate", 0.0) or 0.0),
            "official_fx_rate": float(fx.get("official_spot_rate", 0.0) or 0.0),
            "otc_makers_count": int(fx.get("active_market_makers_count", 0) or 0),
            "congestion_ratio": float(crowd.get("live_perimeter_congestion_ratio", 1.0) or 1.0),
            "visitor_provenance": str(scorecard.get("visitor_provenance") or "UNKNOWN"),
            "max_reality_delta_pct": float(r_delta.get("max_drift_pct", 0.0) or 0.0),
            "signed_reality_delta_pct": (
                float(r_delta["max_drift_signed_pct"])
                if r_delta.get("max_drift_signed_pct") is not None
                else None
            ),
            "max_reality_delta_dimension": str(r_delta.get("max_drift_dimension") or ""),
            "buys_per_visitor": float(live_det.get("purchases_per_visitor", 0.0) or 0.0),
            "sectors_locked": sum(1 for _x in (pricing.get("sector_breakdown") or []) if _x.get("is_empirically_verified")),
            "sectors_total": len(pricing.get("sector_breakdown") or []),
            "traffic_live_verified": bool(scorecard.get("traffic_live_verified", False)),
            "incident_count": int(crowd.get("active_traffic_incidents_count") or crowd.get("traffic_incidents_count") or crowd.get("incident_count") or 0),
            "focused_card": focused_card,
        }

    @staticmethod
    def _build_citation_formats(
        ref_id: str,
        created_dt: datetime,
        summary: Dict[str, Any],
        sha256_fixity: str,
        base_url: str,
    ) -> Dict[str, str]:
        import os
        _raw_base = (base_url or "").strip().rstrip("/")
        clean_base = (
            os.getenv("PUBLIC_API_BASE_URL", "https://api.1ntegr.app").rstrip("/")
            if (not _raw_base or _raw_base == "https://1ntegr.app")
            else _raw_base
        )
        verify_url = f"{clean_base}/api/v1/ref/{ref_id}"
        embed_svg_url = f"{clean_base}/api/v1/embed/{ref_id}.svg"
        embed_png_url = f"{clean_base}/api/v1/embed/{ref_id}.png"

        loc = summary["location_label"]
        comm = summary["commodity"]
        h3 = summary["h3_cell"] or "H3_VERIFIED"
        date_apa = created_dt.strftime("%Y, %B %d")
        date_mla = created_dt.strftime("%d %b. %Y")
        date_iso = created_dt.strftime("%Y-%m-%d")
        yr = created_dt.strftime("%Y")

        return {
            "ref_id": ref_id,
            "verify_url": verify_url,
            "embed_svg_url": embed_svg_url,
            "embed_png_url": embed_png_url,
            "apa": (
                f"1ntegr Physical Reality Engine. ({date_apa}). Real-time commercial telemetry for {comm} at {loc} "
                f"(H3:{h3}) [Living Dataset, Ref: {ref_id}, SHA-256:{sha256_fixity[:12]}]. {verify_url}"
            ),
            "mla": (
                f'1ntegr Physical Reality Engine. "Real-Time Commercial Telemetry: {comm} at {loc} (H3:{h3})." '
                f"1ntegr Living Data Ledger, {date_mla}, Ref. {ref_id}, {verify_url}."
            ),
            "chicago": (
                f'1ntegr Physical Reality Engine. {yr}. "Real-Time Commercial Telemetry: {comm} at {loc}." '
                f"Living Dataset Ref. {ref_id}. Accessed {date_apa}. {verify_url}."
            ),
            "bibtex": (
                f"@misc{{integr_{ref_id.lower().replace('-', '_')},\n"
                f"  author = {{1ntegr Physical Reality Engine}},\n"
                f"  title = {{Real-Time Commercial Telemetry: {comm} at {loc} (H3:{h3})}},\n"
                f"  year = {{{yr}}},\n"
                f"  month = {{{created_dt.strftime('%b').lower()}}},\n"
                f"  note = {{Living Citation Ref: {ref_id}; SHA-256: {sha256_fixity[:16]}}},\n"
                f"  url = {{{verify_url}}}\n"
                f"}}"
            ),
            "executive_footnote": (
                f"Source: 1ntegr Live Telemetry ({date_iso} UTC) · {loc} ({comm}) · "
                f"Auditable live link: {verify_url}"
            ),
            "markdown_embed": f"[![1ntegr Live Telemetry: {loc}]({embed_png_url})]({verify_url})",
            "email_html_embed": (
                f'<a href="{verify_url}" style="text-decoration:none;">'
                f'<img src="{embed_png_url}" width="600" alt="1ntegr Live Telemetry: {loc}" '
                f'style="width:100%;max-width:600px;border-radius:14px;display:block;border:0;" /></a>'
            ),
        }

    def create_citation(
        self,
        prompt: str,
        scan_payload: Dict[str, Any],
        card_id: Optional[str] = None,
        base_url: str = "https://1ntegr.app",
    ) -> Dict[str, Any]:
        now_dt = datetime.now(timezone.utc)
        now_utc = now_dt.strftime("%Y-%m-%dT%H:%M:%SZ")
        now_ts = time.time()

        summary = self._extract_summary_snapshot(scan_payload, card_id)
        fixity_envelope = {
            "prompt": prompt,
            "captured_at_utc": now_utc,
            "summary": summary,
        }
        sha256_fixity = self._canonical_sha256(fixity_envelope)
        h3_tag = (summary["h3_cell"][2:6] if len(summary["h3_cell"]) >= 6 else "0000").upper()
        ref_id = f"1N-{h3_tag}-{now_dt.strftime('%y%m%d')}-{sha256_fixity[:6].upper()}"

        with self._connect() as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO living_citations (
                    ref_id, created_at_utc, created_ts, prompt, location_label, commodity,
                    h3_cell, lat, lon, local_currency, card_id, sha256_fixity,
                    frozen_summary_json, frozen_payload_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    ref_id,
                    now_utc,
                    now_ts,
                    prompt,
                    summary["location_label"],
                    summary["commodity"],
                    summary["h3_cell"],
                    summary["lat"],
                    summary["lon"],
                    summary["local_currency"],
                    card_id,
                    sha256_fixity,
                    json.dumps(summary, ensure_ascii=False),
                    json.dumps(scan_payload, ensure_ascii=False),
                ),
            )
            conn.commit()

        formats = self._build_citation_formats(ref_id, now_dt, summary, sha256_fixity, base_url)
        logger.info(f"🔖 Living Citation Minted: {ref_id} ({summary['location_label']} | SHA-256:{sha256_fixity[:12]})")

        return {
            "status": "CITATION_MINTED",
            "ref_id": ref_id,
            "captured_at_utc": now_utc,
            "sha256_fixity": sha256_fixity,
            "summary": summary,
            "formats": formats,
        }

    def get_citation(self, ref_id: str, base_url: str = "https://1ntegr.app") -> Optional[Dict[str, Any]]:
        clean_id = (ref_id or "").strip().upper()
        if not clean_id:
            return None
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT ref_id, created_at_utc, created_ts, prompt, location_label, commodity,
                       h3_cell, lat, lon, local_currency, card_id, sha256_fixity,
                       frozen_summary_json, frozen_payload_json
                FROM living_citations
                WHERE ref_id = ?
                """,
                (clean_id,),
            ).fetchone()
        if not row:
            return None

        summary = json.loads(row[12])
        frozen_payload = json.loads(row[13])
        recomputed = self._canonical_sha256({
            "prompt": row[3],
            "captured_at_utc": row[1],
            "summary": summary,
        })
        created_dt = datetime.strptime(row[1], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
        formats = self._build_citation_formats(row[0], created_dt, summary, row[11], base_url)

        return {
            "ref_id": row[0],
            "captured_at_utc": row[1],
            "created_ts": float(row[2]),
            "prompt": row[3],
            "location_label": row[4],
            "commodity": row[5],
            "h3_cell": row[6],
            "lat": float(row[7]),
            "lon": float(row[8]),
            "local_currency": row[9],
            "card_id": row[10],
            "sha256_fixity": row[11],
            "integrity_verified": (recomputed == row[11]),
            "frozen_summary": summary,
            "frozen_payload": frozen_payload,
            "formats": formats,
        }

    @classmethod
    def compute_living_delta(cls, frozen_record: Dict[str, Any], fresh_scan: Dict[str, Any]) -> Dict[str, Any]:
        """Compares the frozen audited snapshot against live physical telemetry today."""
        old = frozen_record.get("frozen_summary") or {}
        new = cls._extract_summary_snapshot(fresh_scan, frozen_record.get("card_id"))

        def _pct_delta(old_v: float, new_v: float) -> Optional[float]:
            if old_v > 0:
                return round(((new_v - old_v) / old_v) * 100.0, 2)
            return None

        elapsed_hours = round(max(0.0, (time.time() - float(frozen_record.get("created_ts", time.time()))) / 3600.0), 2)
        return {
            "refreshed_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "hours_since_citation": elapsed_hours,
            "daily_cashflow_delta_pct": _pct_delta(
                float(old.get("projected_daily_cashflow_local", 0.0)),
                float(new.get("projected_daily_cashflow_local", 0.0)),
            ),
            "clearing_ticket_delta_pct": _pct_delta(
                float(old.get("clearing_ticket_local", 0.0)),
                float(new.get("clearing_ticket_local", 0.0)),
            ),
            "street_fx_delta_pct": _pct_delta(
                float(old.get("street_fx_rate", 0.0)),
                float(new.get("street_fx_rate", 0.0)),
            ),
            "congestion_delta_pct": _pct_delta(
                float(old.get("congestion_ratio", 1.0)),
                float(new.get("congestion_ratio", 1.0)),
            ),
            "phase_then": old.get("realtime_market_phase"),
            "phase_now": new.get("realtime_market_phase"),
            "live_summary_now": new,
        }

    @staticmethod
    def _card_view_model(record: Dict[str, Any]) -> Dict[str, Any]:
        import os
        s = record.get("frozen_summary") or {}
        curr = str(s.get("local_currency") or "USD").upper()
        sym_map = {"USD": "$", "EUR": "€", "GBP": "£", "NGN": "₦", "JPY": "¥", "CAD": "C$", "AUD": "A$", "INR": "₹"}
        loc = str(s.get("location_label") or "Active Corridor Telemetry")
        ref_id = str(record.get("ref_id") or "1n-ref")
        h3_raw = str(s.get("h3_cell") or "H3").upper().rstrip("F")[:11]
        brief = str(s.get("brief_id") or "CORE_CASH_VELOCITY_BRIEF").upper()[:28]
        sha = str(record.get("sha256_fixity") or "")[:8].upper()
        is_open = bool(s.get("is_currently_open", True))
        phase = str(s.get("realtime_market_phase") or ("PEAK_TRADING" if is_open else "CLOSED_PRE_OPEN")).upper()
        tier = str(s.get("price_verification_tier") or "UNKNOWN").upper()
        cov = float(s.get("live_data_coverage_pct", 0.0) or 0.0)
        pts = int(s.get("verified_price_points", 0) or 0)
        delta_pct = float(s.get("max_reality_delta_pct", 0.0) or 0.0)
        raw_signed = s.get("signed_reality_delta_pct")
        delta_dim = str(s.get("max_reality_delta_dimension") or "")

        live_hr = float(s.get("live_hourly_velocity_local", 0.0) or 0.0)
        bench_hr = float(s.get("trading_hourly_benchmark_local", 0.0) or 0.0)
        daily_cf = float(s.get("projected_daily_cashflow_local", 0.0) or 0.0)
        ticket = float(s.get("clearing_ticket_local", 0.0) or 0.0)
        vis_hr = int(s.get("live_visitors_hr", 0) or 0)

        _phase_labels = {
            "PEAK_TRADING_WINDOW": "PEAK TRADING",
            "PEAK_TRADING": "PEAK TRADING",
            "ACTIVE_TRADING": "ACTIVE TRADING",
            "OPENING_HOUR": "OPENING HOUR",
            "OPENING_RAMP": "OPENING RAMP",
            "CLOSING_HOUR": "CLOSING HOUR",
            "CLOSED_PRE_OPEN": "PRE-OPEN",
            "AFTER_HOURS_CLOSED": "AFTER HOURS",
        }
        phase_label = _phase_labels.get(phase, phase.replace("_", " ").title()[:22].upper())
        is_draft_unverified = (tier == "UNVERIFIED_ZERO" or pts <= 0)
        verified_live = is_open and tier == "FULL_LIVE" and pts > 0
        _dim_banner = {
            "FX Settlement Rate": "REALITY DELTA // OTC VS. SPOT FX",
            "Single-Transaction Ticket": "REALITY DELTA // TICKET VS. BASELINE",
            "Street Access & Logistics": "REALITY DELTA // FLOW VS. FREE-FLOW",
            "Clock-Hour Trading State": "REALITY DELTA // LIVE VS. BENCHMARK",
        }
        clock_drift_calc = (
            round(((live_hr - bench_hr) / bench_hr) * 100.0, 1)
            if (is_open and bench_hr > 0 and live_hr > 0)
            else None
        )
        if raw_signed is not None:
            signed_delta = float(raw_signed)
            banner_l = _dim_banner.get(delta_dim, "REALITY DELTA // STREET VS. BASELINE")
        elif delta_pct > 0 and clock_drift_calc is not None and abs(abs(clock_drift_calc) - abs(delta_pct)) <= 0.3:
            signed_delta = clock_drift_calc
            banner_l = "REALITY DELTA // LIVE VS. BENCHMARK"
        elif delta_pct == 0:
            signed_delta = 0.0
            banner_l = "REALITY DELTA // STREET VS. BASELINE"
        else:
            signed_delta = None
            banner_l = "REALITY DELTA // MAX SUB-METRIC DRIFT"

        if is_draft_unverified:
            d_txt = "DRAFT · 0 LIVE LISTINGS (NOT CITABLE)"
            d_tone = "amber"
        elif not is_open:
            d_txt = f"{phase_label} // BENCHMARK MODE"
            d_tone = "amber"
        elif tier == "PARTIAL_LIVE":
            if signed_delta is not None and signed_delta != 0:
                d_txt = f"{signed_delta:+.1f}% · PARTIAL ({pts} LISTINGS)"
            elif delta_pct > 0:
                d_txt = f"{abs(delta_pct):.1f}% MAX DRIFT · PARTIAL ({pts})"
            else:
                d_txt = f"PARTIAL LIVE · {pts} LISTINGS"
            d_tone = "amber"
        else:
            if signed_delta is not None and signed_delta != 0:
                d_txt = f"{signed_delta:+.1f}% VERIFIED"
                d_tone = "amber" if signed_delta <= -15.0 else "green"
            elif delta_pct > 0:
                d_txt = f"{abs(delta_pct):.1f}% MAX DRIFT · VERIFIED"
                d_tone = "green"
            else:
                d_txt = "BASELINE VERIFIED"
                d_tone = "green"

        buyers = (
            s.get("active_buyers_now")
            if is_open
            else (s.get("trading_benchmark_active_buyers") or s.get("active_buyers_now"))
        )
        dwell = s.get("dwell_minutes")
        conv = s.get("conversion_pct")
        if buyers is not None and int(buyers) > 0:
            t2_lbl, t2_val = ("LIVE ACTIVE BUYERS" if is_open else "PEAK ACTIVE BUYERS"), f"{int(buyers):,}"
            parts = []
            if dwell: parts.append(f"Dwell: {int(round(float(dwell)))}m")
            if conv: parts.append(f"{int(round(float(conv)))}% conv")
            t2_sub = " · ".join(parts) if parts else f"{vis_hr:,} visitors/hr"
        else:
            t2_lbl = "LIVE VISITORS / HR" if is_open else "TRADING VISITORS / HR"
            t2_val = f"{vis_hr:,}" if vis_hr > 0 else "0"
            t2_sub = f"Congestion: {float(s.get('congestion_ratio', 1.0) or 1.0):.2f}x live"

        dig = s.get("digital_tender_share")
        dig_ver = bool(s.get("digital_tender_verified", False))
        cong_val = float(s.get("congestion_ratio", 0.0) or 0.0)
        cong_live = bool(s.get("traffic_live_verified", False)) or (cong_val > 0 and abs(cong_val - 1.0) >= 0.01)
        inc_cnt = int(s.get("incident_count", 0) or 0)
        sec_l = s.get("sectors_locked")
        sec_t = s.get("sectors_total")
        if dig_ver and dig is not None and 0.0 <= float(dig) <= 1.0:
            dig_pct = int(round(float(dig) * 100))
            cash_pct = 100 - dig_pct
            t4_lbl, t4_val, t4_sub = "SETTLEMENT SPLIT", f"{cash_pct} / {dig_pct}", "Cash vs. Digital (verified)"
        elif cong_live and cong_val > 0:
            t4_lbl, t4_val = "LIVE CONGESTION", f"{cong_val:.2f}x"
            t4_sub = f"{inc_cnt} active incidents" if inc_cnt > 0 else "Traffic flow vs. free-flow"
        elif pts > 0:
            t4_lbl, t4_val = "PRICE COVERAGE", f"{cov:.0f}%"
            t4_sub = f"{pts} listings ({sec_l}/{sec_t} sectors)" if (sec_l and sec_t) else f"{pts} live verified listings"
        else:
            t4_lbl, t4_val, t4_sub = "DATA STATUS", "DRAFT", "Awaiting live price scrape"

        if pts <= 0:
            t3_sub = "0 live listings · unverified"
        elif sec_l and sec_t:
            t3_sub = f"{cov:.0f}% live · {pts} listings ({sec_l}/{sec_t})"
        else:
            t3_sub = f"{cov:.0f}% live · {pts} listings"

        t1_num = live_hr if (is_open and live_hr > 0) else bench_hr
        show_bench = is_open and bench_hr > 0 and live_hr > 0 and (abs(live_hr - bench_hr) / bench_hr >= 0.15)
        bpv = float(s.get("buys_per_visitor", 0.0) or 0.0)
        if bpv > 1.05:
            t3_sub = f"{t3_sub} · {bpv:.2f}x/visit"

        host = os.getenv("PUBLIC_APP_DOMAIN", "1ntegr.app").strip().replace("https://", "").replace("http://", "").rstrip("/")
        return {
            "curr": curr, "sym": sym_map.get(curr, f"{curr} "), "loc": loc,
            "eyebrow": f"{brief} // H3: {h3_raw}", "phase": phase_label, "is_open": is_open,
            "banner_l": banner_l, "d_txt": d_txt, "d_tone": d_tone, "verified_live": verified_live,
            "is_draft_unverified": is_draft_unverified,
            "t1_lbl": "HOURLY CASH VELOCITY" if is_open else "TRADING BENCHMARK / HR",
            "t1_num": t1_num, "bench_hr": bench_hr, "show_bench": show_bench,
            "daily_cf": daily_cf, "ticket": ticket,
            "t2_lbl": t2_lbl, "t2_val": t2_val, "t2_sub": t2_sub,
            "t3_sub": t3_sub,
            "t4_lbl": t4_lbl, "t4_val": t4_val, "t4_sub": t4_sub,
            "footer_l": f"LIVING CITATION // {'DRAFT · UNVERIFIED' if is_draft_unverified else 'SHA-256 VERIFIED'}{(' · ' + sha) if sha else ''}",
            "footer_r": f"{host}/ref/{ref_id}", "ref_id": ref_id,
        }

    @staticmethod
    def render_embed_svg(record: Dict[str, Any]) -> str:
        vm = LivingCitationLedger._card_view_model(record)
        def _ms(v: float) -> str:
            sym = vm["sym"]
            if v >= 1_000_000: return f"{sym}{v/1_000_000:.2f}M"
            if v >= 1_000: return f"{sym}{v/1_000:.1f}K"
            return f"{sym}{v:,.2f}"
        ac = "#10b981" if vm["d_tone"] == "green" else "#f59e0b"
        abg = "#051b13" if vm["d_tone"] == "green" else "#221706"
        abd = "#10734e" if vm["d_tone"] == "green" else "#9a670f"
        pc = "#20d694" if vm["is_open"] else "#fbbf24"
        pbg = "#071d15" if vm["is_open"] else "#241806"
        pbd = "#107d56" if vm["is_open"] else "#a16c0c"
        e = html.escape
        return f"""<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="620" viewBox="0 0 1200 620" role="img" aria-label="1ntegr Living Citation {e(vm['ref_id'])}">
  <rect width="1200" height="620" fill="#020403"/>
  <rect x="10" y="10" width="1180" height="600" rx="20" fill="#060908" stroke="#1a2420" stroke-width="2"/>
  <path d="M4 32 V4 H32 M1168 4 H1196 V32 M4 588 V616 H32 M1168 616 H1196 V588" fill="none" stroke="{ac}" stroke-width="3"/>
  <text x="46" y="60" fill="#6c7a75" font-family="Liberation Mono,Consolas,monospace" font-size="16">{e(vm['eyebrow'])}</text>
  <text x="46" y="102" fill="#f3f7f5" font-family="Inter,Liberation Sans,Arial,sans-serif" font-size="34" font-weight="700">{e(vm['loc'][:38])}</text>
  <rect x="{1154 - max(150, len(vm['phase']) * 13 + 40)}" y="48" width="{max(150, len(vm['phase']) * 13 + 40)}" height="46" rx="8" fill="{pbg}" stroke="{pbd}" stroke-width="2"/>
  <text x="{1154 - max(150, len(vm['phase']) * 13 + 40)//2}" y="77" text-anchor="middle" fill="{pc}" font-family="Liberation Mono,Consolas,monospace" font-size="17" font-weight="700">{e(vm['phase'])}</text>
  <line x1="46" y1="126" x2="1154" y2="126" stroke="#18221e" stroke-width="2"/>
  <rect x="46" y="148" width="1108" height="62" rx="10" fill="{abg}" stroke="{abd}" stroke-width="2"/>
  <text x="70" y="185" fill="#d9f7ea" font-family="Liberation Mono,Consolas,monospace" font-size="18" font-weight="700">{e(vm['banner_l'])}</text>
  <text x="1130" y="186" text-anchor="end" fill="{ac}" font-family="Liberation Mono,Consolas,monospace" font-size="20" font-weight="700">{e(vm['d_txt'])}</text>
  <rect x="46" y="234" width="538" height="130" rx="12" fill="#0a0e0d" stroke="#1c2622" stroke-width="2"/>
  <text x="70" y="266" fill="#6f7f79" font-family="Liberation Mono,Consolas,monospace" font-size="15">{e(vm['t1_lbl'])}</text>
  <text x="70" y="314" fill="#f3f7f5" font-family="Liberation Mono,Consolas,monospace" font-size="34" font-weight="700">{e(_ms(vm['t1_num']))}</text>
  <text x="70" y="346" fill="#8f9e98" font-family="Inter,Liberation Sans,Arial,sans-serif" font-size="19">Daily: {e(_ms(vm['daily_cf']))}{(' · Bench: ' + e(_ms(vm['bench_hr'])) + '/hr') if vm.get('show_bench') else ''}</text>
  <rect x="616" y="234" width="538" height="130" rx="12" fill="#0a0e0d" stroke="#1c2622" stroke-width="2"/>
  <text x="640" y="266" fill="#6f7f79" font-family="Liberation Mono,Consolas,monospace" font-size="15">{e(vm['t2_lbl'])}</text>
  <text x="640" y="314" fill="#f3f7f5" font-family="Liberation Mono,Consolas,monospace" font-size="34" font-weight="700">{e(vm['t2_val'])}</text>
  <text x="640" y="346" fill="#8f9e98" font-family="Inter,Liberation Sans,Arial,sans-serif" font-size="19">{e(vm['t2_sub'])}</text>
  <rect x="46" y="384" width="538" height="130" rx="12" fill="#0a0e0d" stroke="#1c2622" stroke-width="2"/>
  <text x="70" y="416" fill="#6f7f79" font-family="Liberation Mono,Consolas,monospace" font-size="15">CLEARING BASKET</text>
  <text x="70" y="464" fill="#f3f7f5" font-family="Liberation Mono,Consolas,monospace" font-size="34" font-weight="700">{e(_ms(vm['ticket']))}</text>
  <text x="70" y="496" fill="#8f9e98" font-family="Inter,Liberation Sans,Arial,sans-serif" font-size="19">{e(vm['t3_sub'])}</text>
  <rect x="616" y="384" width="538" height="130" rx="12" fill="#0a0e0d" stroke="#1c2622" stroke-width="2"/>
  <text x="640" y="416" fill="#6f7f79" font-family="Liberation Mono,Consolas,monospace" font-size="15">{e(vm['t4_lbl'])}</text>
  <text x="640" y="464" fill="#f3f7f5" font-family="Liberation Mono,Consolas,monospace" font-size="34" font-weight="700">{e(vm['t4_val'])}</text>
  <text x="640" y="496" fill="#8f9e98" font-family="Inter,Liberation Sans,Arial,sans-serif" font-size="19">{e(vm['t4_sub'])}</text>
  <line x1="46" y1="542" x2="1154" y2="542" stroke="#18221e" stroke-width="2"/>
  <text x="46" y="576" fill="#6c7a75" font-family="Liberation Mono,Consolas,monospace" font-size="16">{e(vm['footer_l'])}</text>
  <text x="1154" y="576" text-anchor="end" fill="#f3f7f5" font-family="Liberation Mono,Consolas,monospace" font-size="17" font-weight="700">{e(vm['footer_r'])}</text>
</svg>"""

    @staticmethod
    def render_embed_png(record: Dict[str, Any]) -> bytes:
        import io, os
        from PIL import Image, ImageDraw, ImageFont

        def _font(sz: int, bold: bool = False, mono: bool = False):
            cands = (
                [
                    "/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf",
                    "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf",
                ] if mono else [
                    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
                    "/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
                ]
            )
            for c in cands:
                if os.path.exists(c): return ImageFont.truetype(c, sz)
            return ImageFont.load_default()

        def _safe_sym(f, sym: str, curr: str) -> str:
            if len(sym.strip()) == 1 and ord(sym.strip()) > 127:
                try:
                    if f.getmask(sym.strip()).tobytes() == f.getmask("\u0378").tobytes():
                        return f"{curr} "
                except Exception:
                    return f"{curr} "
            return sym

        def _money(v: float, sym: str) -> str:
            if v >= 1_000_000: return f"{sym}{v/1_000_000:.2f}M"
            if v >= 1_000: return f"{sym}{v/1_000:.1f}K"
            return f"{sym}{v:,.2f}"

        vm = LivingCitationLedger._card_view_model(record)
        W, H = 1200, 620
        img = Image.new("RGB", (W, H), (2, 4, 3))
        d = ImageDraw.Draw(img)

        f_eye = _font(16, mono=True)
        f_title = _font(34, bold=True)
        f_pill = _font(17, bold=True, mono=True)
        f_ban_l = _font(18, bold=True, mono=True)
        f_ban_r = _font(20, bold=True, mono=True)
        f_klbl = _font(15, mono=True)
        f_kval = _font(35, bold=True, mono=True)
        f_ksub = _font(19)
        f_foot_l = _font(16, mono=True)
        f_foot_r = _font(17, bold=True, mono=True)

        sym_big = _safe_sym(f_kval, vm["sym"], vm["curr"])
        sym_sub = _safe_sym(f_ksub, vm["sym"], vm["curr"])

        ac = (16, 185, 129) if vm["d_tone"] == "green" else (245, 158, 11)
        abg = (5, 27, 19) if vm["d_tone"] == "green" else (34, 23, 6)
        abd = (16, 115, 78) if vm["d_tone"] == "green" else (154, 103, 15)
        pc = (32, 214, 148) if vm["is_open"] else (251, 191, 36)
        pbg = (7, 29, 21) if vm["is_open"] else (36, 24, 6)
        pbd = (16, 125, 86) if vm["is_open"] else (161, 108, 12)

        # Shell + emerald L-corner brackets
        d.rounded_rectangle([10, 10, W - 10, H - 10], radius=20, fill=(6, 9, 8), outline=(26, 36, 32), width=2)
        arm, t = 28, 3
        for pts in (
            [(4, arm), (4, 4), (arm, 4)],
            [(W - arm, 4), (W - 4, 4), (W - 4, arm)],
            [(4, H - arm), (4, H - 4), (arm, H - 4)],
            [(W - arm, H - 4), (W - 4, H - 4), (W - 4, H - arm)],
        ):
            d.line(pts, fill=ac, width=t)

        # Header + right status pill
        d.text((46, 44), vm["eyebrow"], font=f_eye, fill=(108, 122, 117))
        pill_txt = vm["phase"]
        pw = d.textbbox((0, 0), pill_txt, font=f_pill)[2]
        px1 = W - 46; px0 = px1 - pw - 40
        d.rounded_rectangle([px0, 48, px1, 94], radius=8, fill=pbg, outline=pbd, width=2)
        d.text((px0 + 20, 62), pill_txt, font=f_pill, fill=pc)

        loc = vm["loc"]
        max_tw = px0 - 70
        while len(loc) > 6 and d.textbbox((0, 0), loc, font=f_title)[2] > max_tw:
            loc = loc[:-2].rstrip() + "…"
        d.text((46, 69), loc, font=f_title, fill=(243, 247, 245))

        d.line([(46, 126), (W - 46, 126)], fill=(24, 34, 30), width=2)

        # Reality Delta banner
        d.rounded_rectangle([46, 148, W - 46, 210], radius=10, fill=abg, outline=abd, width=2)
        d.text((70, 169), vm["banner_l"], font=f_ban_l, fill=(217, 247, 234))
        rw = d.textbbox((0, 0), vm["d_txt"], font=f_ban_r)[2]
        d.text((W - 70 - rw, 168), vm["d_txt"], font=f_ban_r, fill=ac)

        # 2x2 KPI Grid
        _t1_sub = f"Daily: {_money(vm['daily_cf'], sym_sub)}"
        if vm.get("show_bench"):
            _t1_sub += f" · Bench: {_money(vm['bench_hr'], sym_sub)}/hr"
        _is_draft = bool(vm.get("is_draft_unverified"))
        _t1_val = f"~{_money(vm['t1_num'], sym_big)}" if _is_draft else _money(vm["t1_num"], sym_big)
        _t3_val = f"~{_money(vm['ticket'], sym_big)}" if _is_draft else _money(vm["ticket"], sym_big)
        tiles = [
            (46, 234, vm["t1_lbl"], _t1_val, _t1_sub),
            (616, 234, vm["t2_lbl"], vm["t2_val"], vm["t2_sub"]),
            (46, 384, "CLEARING BASKET", _t3_val, vm["t3_sub"]),
            (616, 384, vm["t4_lbl"], vm["t4_val"], vm["t4_sub"]),
        ]
        for x0, y0, lbl, val, sub in tiles:
            d.rounded_rectangle([x0, y0, x0 + 538, y0 + 130], radius=12, fill=(10, 14, 13), outline=(28, 38, 34), width=2)
            d.text((x0 + 24, y0 + 20), lbl, font=f_klbl, fill=(111, 127, 121))
            _vcol = (168, 162, 158) if (_is_draft and lbl in (vm["t1_lbl"], "CLEARING BASKET")) else (243, 247, 245)
            d.text((x0 + 24, y0 + 48), val, font=f_kval, fill=_vcol)
            d.text((x0 + 24, y0 + 93), sub, font=f_ksub, fill=(143, 158, 152))

        # Footer
        d.line([(46, 542), (W - 46, 542)], fill=(24, 34, 30), width=2)
        d.text((46, 566), vm["footer_l"], font=f_foot_l, fill=(108, 122, 117))
        fw = d.textbbox((0, 0), vm["footer_r"], font=f_foot_r)[2]
        d.text((W - 46 - fw, 565), vm["footer_r"], font=f_foot_r, fill=(243, 247, 245))

        buf = io.BytesIO()
        img.save(buf, format="PNG", optimize=True)
        return buf.getvalue()


citation_ledger = LivingCitationLedger()