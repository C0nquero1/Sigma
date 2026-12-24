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
    - Mints persistent `SG-...` citation IDs with cryptographic SHA-256 fixity hashes.
    - Generates 1-click Academic (APA, MLA, Chicago, BibTeX), Executive, and Live Embed formats.
    - Computes Frozen-vs-Live Living Deltas and renders crisp watermarked SVG cards.
    """

    def __init__(self, db_path: str = "street_ledger.db"):
        self.db_path = db_path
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
            "street_fx_rate": float(fx.get("effective_rate", 0.0) or 0.0),
            "official_fx_rate": float(fx.get("official_spot_rate", 0.0) or 0.0),
            "otc_makers_count": int(fx.get("active_market_makers_count", 0) or 0),
            "congestion_ratio": float(crowd.get("live_perimeter_congestion_ratio", 1.0) or 1.0),
            "visitor_provenance": str(scorecard.get("visitor_provenance") or "UNKNOWN"),
            "max_reality_delta_pct": float(r_delta.get("max_drift_pct", 0.0) or 0.0),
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
            if (not _raw_base or _raw_base == "https://sigma.live")
            else _raw_base
        )
        verify_url = f"{clean_base}/api/v1/ref/{ref_id}"
        embed_svg_url = f"{clean_base}/api/v1/embed/{ref_id}.svg"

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
            "apa": (
                f"Sigma Physical Reality Engine. ({date_apa}). Real-time commercial telemetry for {comm} at {loc} "
                f"(H3:{h3}) [Living Dataset, Ref: {ref_id}, SHA-256:{sha256_fixity[:12]}]. {verify_url}"
            ),
            "mla": (
                f'Sigma Physical Reality Engine. "Real-Time Commercial Telemetry: {comm} at {loc} (H3:{h3})." '
                f"Sigma Living Data Ledger, {date_mla}, Ref. {ref_id}, {verify_url}."
            ),
            "chicago": (
                f'Sigma Physical Reality Engine. {yr}. "Real-Time Commercial Telemetry: {comm} at {loc}." '
                f"Living Dataset Ref. {ref_id}. Accessed {date_apa}. {verify_url}."
            ),
            "bibtex": (
                f"@misc{{sigma_{ref_id.lower().replace('-', '_')},\n"
                f"  author = {{Sigma Physical Reality Engine}},\n"
                f"  title = {{Real-Time Commercial Telemetry: {comm} at {loc} (H3:{h3})}},\n"
                f"  year = {{{yr}}},\n"
                f"  month = {{{created_dt.strftime('%b').lower()}}},\n"
                f"  note = {{Living Citation Ref: {ref_id}; SHA-256: {sha256_fixity[:16]}}},\n"
                f"  url = {{{verify_url}}}\n"
                f"}}"
            ),
            "executive_footnote": (
                f"Source: Sigma Live Telemetry ({date_iso} UTC) · {loc} ({comm}) · "
                f"Auditable live link: {verify_url}"
            ),
            "markdown_embed": f"[![Sigma Live Telemetry: {loc}]({embed_svg_url})]({verify_url})",
        }

    def create_citation(
        self,
        prompt: str,
        scan_payload: Dict[str, Any],
        card_id: Optional[str] = None,
        base_url: str = "https://sigma.live",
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
        ref_id = f"SG-{h3_tag}-{now_dt.strftime('%y%m%d')}-{sha256_fixity[:6].upper()}"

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

    def get_citation(self, ref_id: str, base_url: str = "https://sigma.live") -> Optional[Dict[str, Any]]:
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
    def render_embed_svg(record: Dict[str, Any]) -> str:
        """Generates a crisp, watermarked SVG intelligence card for Notion, Google Docs, decks & newsletters."""
        s = record.get("frozen_summary") or {}
        curr = html.escape(str(s.get("local_currency") or "USD"))
        loc = html.escape(str(s.get("location_label") or "Verified Location")[:48])
        comm = html.escape(str(s.get("commodity") or "Commercial Ecosystem")[:42])
        ref_id = html.escape(str(record.get("ref_id") or "SG-VERIFIED"))
        ts = html.escape(str(record.get("captured_at_utc") or ""))
        h3 = html.escape(str(s.get("h3_cell") or "H3"))
        sha = html.escape(str(record.get("sha256_fixity") or "")[:12])
        phase = html.escape(str(s.get("realtime_market_phase") or "VERIFIED"))
        is_open = bool(s.get("is_currently_open", True))

        daily_cf_str = html.escape(_fmt_short(float(s.get("projected_daily_cashflow_local", 0.0) or 0.0), curr))
        ticket_str = html.escape(_fmt_short(float(s.get("clearing_ticket_local", 0.0) or 0.0), curr))
        live_vis_str = html.escape(f"{int(s.get('live_visitors_hr', 0) or 0):,}/hr" if is_open else "0/hr (Closed)")
        fx_str = html.escape(f"1 USD = {float(s.get('street_fx_rate', 0.0) or 0.0):,.2f} {curr}")
        pill_color = "#10b981" if is_open else "#f59e0b"
        pill_text = "LIVE SENSOR VERIFIED" if is_open else "VERIFIED · AFTER HOURS"

        return f"""<svg xmlns="http://www.w3.org/2000/svg" width="680" height="270" viewBox="0 0 680 270" role="img" aria-label="Sigma Living Citation {ref_id}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b1020"/>
      <stop offset="100%" stop-color="#111827"/>
    </linearGradient>
  </defs>
  <rect width="680" height="270" rx="14" fill="url(#bg)" stroke="#1f2937" stroke-width="1.5"/>
  <text x="24" y="32" fill="#9ca3af" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="11" font-weight="700" letter-spacing="1.4">SIGMA PHYSICAL REALITY ENGINE · LIVING CITATION</text>
  <rect x="470" y="16" width="186" height="24" rx="12" fill="{pill_color}" fill-opacity="0.16" stroke="{pill_color}" stroke-width="1"/>
  <circle cx="484" cy="28" r="4" fill="{pill_color}"/>
  <text x="494" y="32" fill="{pill_color}" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="10.5" font-weight="700">{pill_text}</text>

  <text x="24" y="66" fill="#f9fafb" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="21" font-weight="700">{loc}</text>
  <text x="24" y="88" fill="#93c5fd" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="13">{comm} · {phase}</text>

  <rect x="24" y="108" width="200" height="92" rx="10" fill="#161f33" stroke="#243047"/>
  <text x="38" y="130" fill="#9ca3af" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="11">DAILY CASHFLOW BENCHMARK</text>
  <text x="38" y="162" fill="#f9fafb" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="20" font-weight="700">{daily_cf_str}</text>
  <text x="38" y="185" fill="#6ee7b7" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="11">FX: {fx_str}</text>

  <rect x="240" y="108" width="200" height="92" rx="10" fill="#161f33" stroke="#243047"/>
  <text x="254" y="130" fill="#9ca3af" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="11">LIVE CLEARING TICKET</text>
  <text x="254" y="162" fill="#f9fafb" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="20" font-weight="700">{ticket_str}</text>
  <text x="254" y="185" fill="#93c5fd" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="11">{int(s.get('verified_price_points', 0) or 0)} live retail listings</text>

  <rect x="456" y="108" width="200" height="92" rx="10" fill="#161f33" stroke="#243047"/>
  <text x="470" y="130" fill="#9ca3af" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="11">CLOCK-HOUR LIVE FLOW</text>
  <text x="470" y="162" fill="#f9fafb" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="20" font-weight="700">{live_vis_str}</text>
  <text x="470" y="185" fill="#fcd34d" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="11">Congestion: {float(s.get('congestion_ratio', 1.0) or 1.0):.2f}x live</text>

  <line x1="24" y1="220" x2="656" y2="220" stroke="#1f2937"/>
  <text x="24" y="244" fill="#9ca3af" font-family="Consolas,monospace" font-size="10.5">Ref: {ref_id} · H3: {h3} · SHA-256: {sha}</text>
  <text x="656" y="244" text-anchor="end" fill="#6b7280" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="10.5">Captured {ts}</text>
</svg>"""


citation_ledger = LivingCitationLedger()