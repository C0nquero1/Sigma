import os
import re
import sys
import json
import time
import base64
import random
import tempfile
import httpx
import logging
import asyncio
from pathlib import Path
from urllib.parse import quote_plus
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, Optional, List, Tuple
from engine.llm_router import llm_router
from engine.overture_engine import GOOGLE_CONSENT_COOKIES

logger = logging.getLogger("StreetAI.LiveOccupancyBrowser")

_CORE_GOOGLE_AUTH_COOKIES = {"SID", "HSID", "SSID", "APISID", "SAPISID", "__Secure-1PSID", "__Secure-3PSID"}
_STATE_FILE_CACHE: Tuple[float, Dict[str, str]] = (0.0, {})
_B64_STATE_MATERIALIZED: Optional[Path] = None


def _resolve_storage_state_path() -> Optional[Path]:
    """
    Locates Playwright `storage_state` JSON either from `GMAPS_STORAGE_STATE_PATH`
    or by decoding `GMAPS_AUTH_STATE_B64` (base64 env var for Railway/Docker containers).
    """
    global _B64_STATE_MATERIALIZED
    raw_path = os.getenv("GMAPS_STORAGE_STATE_PATH", "").strip()
    if raw_path:
        p = Path(raw_path)
        if not p.is_absolute():
            p = Path(__file__).resolve().parent.parent / p
        if p.exists():
            return p

    raw_b64 = os.getenv("GMAPS_AUTH_STATE_B64", "").strip()
    if raw_b64:
        if _B64_STATE_MATERIALIZED is not None and _B64_STATE_MATERIALIZED.exists():
            return _B64_STATE_MATERIALIZED
        try:
            decoded = base64.b64decode(raw_b64).decode("utf-8")
            json.loads(decoded)  # validate JSON before writing
            tmp_path = Path(tempfile.gettempdir()) / "gmaps_state.json"
            tmp_path.write_text(decoded, encoding="utf-8")
            _B64_STATE_MATERIALIZED = tmp_path
            return tmp_path
        except Exception as e:
            logger.warning(f"⚠️ Failed to decode GMAPS_AUTH_STATE_B64: {e}")

    default_local = Path(__file__).resolve().parent.parent / "secrets" / "gmaps_state.json"
    return default_local if default_local.exists() else None


def _load_storage_state_cookies() -> Dict[str, str]:
    """Loads `.google.com` cookies from Playwright `storage_state` JSON (hot-reloads on file mtime change)."""
    global _STATE_FILE_CACHE
    p = _resolve_storage_state_path()
    if p is None or not p.exists():
        return {}
    try:
        mtime = p.stat().st_mtime
        if _STATE_FILE_CACHE[0] == mtime and _STATE_FILE_CACHE[1]:
            return dict(_STATE_FILE_CACHE[1])
        data = json.loads(p.read_text(encoding="utf-8"))
        loaded: Dict[str, str] = {}
        for c in data.get("cookies", []) or []:
            dom = str(c.get("domain") or "").lower()
            name = str(c.get("name") or "").strip()
            val = str(c.get("value") or "").strip()
            if name and val and "google.com" in dom:
                loaded[name] = val
        _STATE_FILE_CACHE = (mtime, loaded)
        return dict(loaded)
    except Exception as e:
        logger.debug(f"GMaps storage_state load pivot: {e}")
        return {}


def _load_gmaps_cookies() -> Tuple[Dict[str, str], bool]:
    """
    Merges Google consent cookies with optional `GMAPS_STORAGE_STATE_PATH` / `GMAPS_AUTH_STATE_B64`
    or `GMAPS_COOKIE_HEADER` to bypass 2026 signed-out Limited View.
    Returns `(cookies_dict, has_authenticated_session)`.
    """
    cookies = dict(GOOGLE_CONSENT_COOKIES)

    state_cookies = _load_storage_state_cookies()
    if state_cookies:
        cookies.update(state_cookies)

    raw_hdr = os.getenv("GMAPS_COOKIE_HEADER", "").strip()
    if raw_hdr:
        for part in raw_hdr.split(";"):
            if "=" in part:
                k, v = part.split("=", 1)
                k, v = k.strip(), v.strip()
                if k and v:
                    cookies[k] = v

    has_auth = bool(_CORE_GOOGLE_AUTH_COOKIES & set(cookies.keys()))
    return cookies, has_auth


def _idx(arr: Any, *indices: int) -> Any:
    cur = arr
    for i in indices:
        if isinstance(cur, list) and 0 <= i < len(cur):
            cur = cur[i]
        else:
            return None
    return cur


def _parse_dwell_minutes_any(raw_val: Any) -> Optional[float]:
    if raw_val is None:
        return None
    txt = " ".join(str(x) for x in raw_val if x is not None) if isinstance(raw_val, list) else str(raw_val)
    m = re.search(
        r"(\d+(?:\.\d+)?)\s*(?:(?:-|to|–|—)\s*(\d+(?:\.\d+)?)\s*)?(min(?:ute)?s?|hr?s?|hours?)",
        txt.lower(),
    )
    if not m:
        return None
    v1 = float(m.group(1))
    v2 = float(m.group(2)) if m.group(2) else None
    val = (v1 + v2) / 2.0 if v2 else v1
    mins = val * 60.0 if m.group(3).startswith("h") else val
    return round(mins, 1) if (5.0 <= mins <= 480.0) else None


def _build_gmaps_search_pb(lat: float, lon: float) -> str:
    return (
        f"!4m12!1m3!1d4005.9771522653964!2d{lon:.6f}!3d{lat:.6f}"
        "!2m3!1f0!2f0!3f0!3m2!1i1125!2i976!4f13.1!7i20!10b1"
        "!12m6!2m3!5m1!6e2!20e3!10b1!16b1"
        "!19m3!2m2!1i392!2i106"
        "!20m61!2m2!1i203!2i100!3m2!2i4!5b1"
        "!6m6!1m2!1i86!2i86!1m2!1i408!2i200"
        "!7m46!1m3!1e1!2b0!3e3!1m3!1e2!2b1!3e2!1m3!1e2!2b0!3e3!1m3!1e3!2b0!3e3"
        "!1m3!1e4!2b0!3e3!1m3!1e8!2b0!3e3!1m3!1e3!2b1!3e2!1m3!1e9!2b1!3e2"
        "!1m3!1e10!2b0!3e3!1m3!1e10!2b1!3e2!1m3!1e10!2b0!3e4!2b1!4b1!9b0"
        "!22m6!1sa9fVWea_MsX8adX8j8AE%3A1!2zMWk6Mix0OjExODg3LGU6MSxwOmE5ZlZXZWFfTXNYOGFkWDhqOEFFOjE"
        "!7e81!12e3!17sa9fVWea_MsX8adX8j8AE%3A564!18e15"
        "!24m15!2b1!5m4!2b1!3b1!5b1!6b1!10m1!8e3!17b1!24b1!25b1!26b1!30m1!2b1!36b1"
        "!26m3!2m2!1i80!2i92"
        "!30m28!1m6!1m2!1i0!2i0!2m2!1i458!2i976!1m6!1m2!1i1075!2i0!2m2!1i1125!2i976"
        "!1m6!1m2!1i0!2i0!2m2!1i1125!2i20!1m6!1m2!1i0!2i956!2m2!1i1125!2i976"
        "!37m1!1e81!42b1!47m0!49m1!3b1"
    )


def _build_gmaps_preview_place_pb(ftid: str, lat: float, lon: float) -> str:
    """Full Place Details protobuf mask requesting Popular Times, Live Busyness, Dwell, and Reported Spend."""
    return (
        f"!1m17!1s{ftid}!3m12!1m3!1d3000!2d{lon:.6f}!3d{lat:.6f}"
        "!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!8m2!3d"
        f"{lat:.6f}!4d{lon:.6f}"
        "!12m4!2m3!1i360!2i120!4i8!13m1!1e1!16m1!1e1!17m1!1e1"
    )


def _decode_gmaps_json(raw_text: str) -> Optional[Any]:
    if not raw_text:
        return None
    cleaned = raw_text.split('/*""*/')[0].strip()
    try:
        outer = json.loads(cleaned)
        inner_str = str(outer.get("d") or "") if isinstance(outer, dict) else cleaned
    except Exception:
        inner_str = cleaned
    if inner_str.startswith(")]}'"):
        inner_str = inner_str[4:].lstrip("\r\n")
    try:
        return json.loads(inner_str)
    except Exception:
        return None


def _extract_place_nodes(jdata: Any) -> List[List[Any]]:
    nodes: List[List[Any]] = []
    direct = _idx(jdata, 6)
    if isinstance(direct, list) and len(direct) >= 35:
        nodes.append(direct)
    results_list = _idx(jdata, 0, 1)
    if isinstance(results_list, list):
        for entry in results_list[:5]:
            node = _idx(entry, 14)
            if isinstance(node, list) and len(node) >= 35:
                nodes.append(node)
    return nodes


def _parse_open_badge_string(s: str) -> Optional[bool]:
    low = (s or "").strip().lower().replace("\u202f", " ").replace("\u00a0", " ")
    if not low:
        return None
    if low.startswith(("open 24", "open ", "open·", "open ⋅", "open ·", "closes soon", "closes ")):
        return True
    if low.startswith(("closed", "opens ", "temporarily closed", "permanently closed")):
        return False
    return None


def scan_tree_for_popular_times_and_spend(
    root: Any, target_gmaps_day: int
) -> Dict[str, Any]:
    """
    Index-independent recursive structural scanner for Google Maps Place payloads.
    Automatically locates Popular Times 7-day histograms, live busyness %, dwell strings,
    and shopper-reported spend ranges even when Google shifts array indices off [84]/[117].
    """
    hourly_map: Dict[int, int] = {}
    live_pct: Optional[int] = None
    live_from_text: bool = False
    status_text: Optional[str] = None
    dwell_mins: Optional[float] = None
    reported_spend_ranges: List[Tuple[float, float]] = []
    recent_review_mentions: int = 0

    def _is_hour_bar_list(obj: Any) -> bool:
        if not isinstance(obj, list) or len(obj) < 4 or len(obj) > 24:
            return False
        valid_rows = 0
        for row in obj:
            if (
                isinstance(row, list)
                and len(row) >= 2
                and isinstance(row[0], int)
                and not isinstance(row[0], bool)
                and 0 <= row[0] <= 23
                and isinstance(row[1], (int, float))
                and not isinstance(row[1], bool)
                and 0 <= row[1] <= 100
            ):
                valid_rows += 1
        return valid_rows >= 4

    def _walk(obj: Any, depth: int = 0):
        nonlocal live_pct, live_from_text, status_text, dwell_mins, recent_review_mentions
        if depth > 14:
            return
        if isinstance(obj, str):
            s = obj.replace("\u202f", " ").replace("\u00a0", " ").strip()
            if not s or len(s) > 220:
                return
            low = s.lower()

            if dwell_mins is None and ("typically spend" in low or "spend up to" in low):
                dwell_mins = _parse_dwell_minutes_any(s)

            if live_pct is None and "currently" in low and "busy" in low:
                m_lv = re.search(r"currently\s+(\d{1,3})%\s+busy", low)
                if m_lv:
                    live_pct = min(100, max(0, int(m_lv.group(1))))
                    live_from_text = True

            if status_text is None:
                m_st = re.search(
                    r"\b(As busy as it gets|Busier than usual|Usually as busy as it gets|"
                    r"A little busy|Usually a little busy|Not too busy|Usually not too busy|Less busy than usual)\b",
                    s,
                    flags=re.IGNORECASE,
                )
                if m_st:
                    status_text = m_st.group(1)

            m_sp = re.search(
                r"(?:reported\s+by\s+\d+|per\s+person|spend)[^\d]{0,16}(\d[\d,.]*)\s*[–—\-]\s*(\d[\d,.]*)",
                low,
            )
            if m_sp:
                try:
                    v1 = float(m_sp.group(1).replace(",", ""))
                    v2 = float(m_sp.group(2).replace(",", ""))
                    if 1.0 <= v1 <= v2 <= 10_000_000.0:
                        reported_spend_ranges.append((v1, v2))
                except ValueError:
                    pass

            if re.search(r"\b(\d+\s+(?:hours?|days?|weeks?)\s+ago|a\s+(?:day|week)\s+ago)\b", low):
                recent_review_mentions += 1
            return

        if isinstance(obj, list):
            if not hourly_map and 5 <= len(obj) <= 7 and all(isinstance(d, list) and len(d) >= 2 for d in obj):
                day_ids = [d[0] for d in obj if isinstance(d[0], int) and not isinstance(d[0], bool) and 1 <= d[0] <= 7]
                if len(set(day_ids)) >= 5:
                    day_match = next((d for d in obj if d[0] == target_gmaps_day and _is_hour_bar_list(d[1])), None)
                    if day_match is None:
                        day_match = next((d for d in obj if _is_hour_bar_list(d[1])), None)
                    if day_match:
                        for hr_row in day_match[1]:
                            if isinstance(hr_row, list) and len(hr_row) >= 2 and isinstance(hr_row[0], int):
                                hourly_map[int(hr_row[0])] = int(round(float(hr_row[1])))
                        return

            # STRICT GUARD: obj[0] MUST contain verified hourly bar rows (eliminates static metadata '30')
            if (
                live_pct is None
                and len(obj) >= 8
                and isinstance(obj[0], list)
                and 5 <= len(obj[0]) <= 7
                and any(isinstance(d, list) and len(d) >= 2 and _is_hour_bar_list(d[1]) for d in obj[0])
                and isinstance(obj[7], list)
                and len(obj[7]) >= 2
                and isinstance(obj[7][1], (int, float))
                and not isinstance(obj[7][1], bool)
                and 0 <= obj[7][1] <= 100
            ):
                live_pct = int(round(float(obj[7][1])))

            for item in obj:
                _walk(item, depth + 1)

    _walk(root, 0)
    if not hourly_map and not live_from_text and status_text is None:
        live_pct = None

    return {
        "hourly_histogram": hourly_map,
        "observed_live_busyness_pct": live_pct,
        "live_occupancy_status_text": status_text,
        "observed_dwell_minutes": dwell_mins,
        "reported_spend_ranges": reported_spend_ranges[:10],
        "recent_review_mentions": recent_review_mentions,
    }


def _parse_place_node_fields(
    chosen: List[Any], local_hour: int, local_weekday_mon0: int
) -> Dict[str, Any]:
    target_gmaps_day = local_weekday_mon0 + 1
    is_open_now: Optional[bool] = None
    hours_text: Optional[str] = None
    sub_open_states: List[bool] = []

    for path in ((203, 1, 4, 0), (203, 1, 5, 0), (34, 4, 4), (34, 4, 0)):
        val = _idx(chosen, *path)
        if isinstance(val, str) and val.strip():
            state = _parse_open_badge_string(val)
            if state is not None:
                is_open_now = state
                hours_text = val.replace("\u202f", " ").strip()[:80]
                break

    if is_open_now is None:
        for slot in (203, 34):
            raw_slot = _idx(chosen, slot)
            if raw_slot is not None:
                flat = json.dumps(raw_slot, ensure_ascii=False).replace("\u202f", " ")
                m_oh = re.search(
                    r'"((?:Open\s*24\s*hours|Open\s*[·⋅•][^"]{0,30}|Closes\s+soon[^"]{0,25}|Closed\s*[·⋅•][^"]{0,30}|Opens\s+[^"]{0,30}))"',
                    flat,
                    flags=re.IGNORECASE,
                )
                if m_oh:
                    hours_text = m_oh.group(1).strip()[:80]
                    is_open_now = _parse_open_badge_string(hours_text)
                    break

    if hours_text and "24 hours" in hours_text.lower() and (local_hour >= 21 or local_hour < 6):
        is_open_now = None

    sub_list = _idx(chosen, 204, 0)
    if isinstance(sub_list, list):
        for sub in sub_list[:15]:
            badge = _idx(sub, 1, 6, 1, 4, 0)
            if isinstance(badge, str):
                st = _parse_open_badge_string(badge)
                if st is not None:
                    sub_open_states.append(st)

    scanned = scan_tree_for_popular_times_and_spend(chosen, target_gmaps_day)
    hourly_map: Dict[int, int] = scanned["hourly_histogram"]
    live_pct: Optional[int] = scanned["observed_live_busyness_pct"]
    status_text: Optional[str] = scanned["live_occupancy_status_text"]
    dwell_mins: Optional[float] = scanned["observed_dwell_minutes"]
    spend_ranges = scanned["reported_spend_ranges"]
    reported_spend_mid = (
        round(sum((a + b) / 2.0 for a, b in spend_ranges) / len(spend_ranges), 2)
        if spend_ranges
        else None
    )

    obs_current = live_pct if live_pct is not None else hourly_map.get(local_hour)
    nonzero_bars = [v for v in hourly_map.values() if v > 0]
    obs_trading = int(round(sum(nonzero_bars) / len(nonzero_bars))) if nonzero_bars else obs_current
    sub_open_ratio = (
        round(sum(1 for s in sub_open_states if s) / len(sub_open_states), 3)
        if sub_open_states
        else None
    )
    verified = any(x is not None for x in (live_pct, obs_current, obs_trading, is_open_now, dwell_mins, reported_spend_mid))

    return {
        "observed_live_busyness_pct": live_pct,
        "observed_current_hour_occupancy_pct": obs_current,
        "observed_trading_window_occupancy_pct": obs_trading,
        "live_occupancy_status_text": status_text,
        "hourly_histogram": hourly_map,
        "is_open_now": is_open_now,
        "observed_hours_text": hours_text,
        "sub_merchants_open_ratio": sub_open_ratio,
        "sub_merchants_observed": len(sub_open_states),
        "observed_dwell_minutes": dwell_mins,
        "reported_spend_midpoint_local": reported_spend_mid,
        "reported_spend_samples": len(spend_ranges),
        "recent_review_mentions": int(scanned["recent_review_mentions"]),
        "browser_verified": verified,
    }


def _hour_12_to_24(hour_num: int, meridiem: Optional[str]) -> Optional[int]:
    if meridiem:
        m = meridiem.strip().upper()
        if not (1 <= hour_num <= 12):
            return None
        if m == "AM":
            return 0 if hour_num == 12 else hour_num
        if m == "PM":
            return 12 if hour_num == 12 else hour_num + 12
    return hour_num if (0 <= hour_num <= 23) else None


def _parse_dom_popular_times_aria(
    aria_labels: List[str], body_text: str, local_hour: int
) -> Dict[str, Any]:
    """Parses rendered Google Maps Popular Times DOM aria-labels & dwell text as fallback to XHR intercept."""
    hourly_map: Dict[int, int] = {}
    live_pct: Optional[int] = None
    status_text: Optional[str] = None
    dwell_mins: Optional[float] = None

    for raw in aria_labels:
        s = (raw or "").replace("\u202f", " ").replace("\u00a0", " ").strip()
        if not s:
            continue

        # Live bar: e.g. "Currently 68% busy, usually 55% busy." or "... at 2 PM."
        m_live = re.search(r"currently\s+(\d{1,3})%\s+busy", s, flags=re.IGNORECASE)
        if m_live:
            live_pct = min(100, max(0, int(m_live.group(1))))
            m_usual = re.search(r"usually\s+(\d{1,3})%\s+busy", s, flags=re.IGNORECASE)
            if m_usual and local_hour not in hourly_map:
                hourly_map[local_hour] = min(100, max(0, int(m_usual.group(1))))
            continue

        # Typical bar: e.g. "42% busy at 2 PM." or "85% busy at 14:00."
        m_bar = re.search(
            r"(\d{1,3})%\s+busy\s+at\s+(\d{1,2})(?::00)?\s*(AM|PM)?\b",
            s,
            flags=re.IGNORECASE,
        )
        if m_bar:
            pct = min(100, max(0, int(m_bar.group(1))))
            hr_24 = _hour_12_to_24(int(m_bar.group(2)), m_bar.group(3))
            if hr_24 is not None:
                hourly_map[hr_24] = pct

    clean_body = (body_text or "").replace("\u202f", " ").replace("\u00a0", " ")
    m_st = re.search(
        r"\b(As busy as it gets|Busier than usual|Usually as busy as it gets|"
        r"A little busy|Usually a little busy|Not too busy|Usually not too busy|Less busy than usual)\b",
        clean_body,
        flags=re.IGNORECASE,
    )
    if m_st:
        status_text = m_st.group(1)

    m_dwell = re.search(
        r"(?:people\s+typically\s+spend|typically\s+spend|spend\s+up\s+to)\s+([^\n.]{3,40})",
        clean_body,
        flags=re.IGNORECASE,
    )
    if m_dwell:
        dwell_mins = _parse_dwell_minutes_any(m_dwell.group(1))

    obs_current = live_pct if live_pct is not None else hourly_map.get(local_hour)
    nonzero_bars = [v for v in hourly_map.values() if v > 0]
    obs_trading = int(round(sum(nonzero_bars) / len(nonzero_bars))) if nonzero_bars else obs_current

    return {
        "hourly_histogram": hourly_map,
        "observed_live_busyness_pct": live_pct,
        "observed_current_hour_occupancy_pct": obs_current,
        "observed_trading_window_occupancy_pct": obs_trading,
        "live_occupancy_status_text": status_text,
        "observed_dwell_minutes": dwell_mins,
    }


class LiveOccupancyBrowser:
    """
    Sub-Second, Zero-Chromium Google Maps Live Telemetry Engine:
      1. Raw `tbm=map&tch=1` + `/maps/preview/place` with index-independent structural Popular Times scanner.
      2. Supports authenticated session cookies via `GMAPS_STORAGE_STATE_PATH` / `GMAPS_AUTH_STATE_B64`
         or `GMAPS_COOKIE_HEADER` to bypass 2026 Limited View with paced jitter & split 14d/20m caching.
      3. Launches bundled headless Chromium cleanly on Linux/Railway (with Docker sandbox flags)
         and Windows Chrome/Edge locally.
    """
    _locks: Dict[str, asyncio.Lock] = {}
    _auth_sem: Optional[asyncio.Semaphore] = None
    _last_auth_ts: float = 0.0
    _pw_lock: Optional[asyncio.Lock] = None
    _last_pw_ts: float = 0.0
    _pw_daily_date: str = ""
    _pw_daily_count: int = 0

    @classmethod
    def _get_pw_lock(cls) -> asyncio.Lock:
        if cls._pw_lock is None:
            cls._pw_lock = asyncio.Lock()
        return cls._pw_lock

    @classmethod
    async def _fetch_via_playwright_persistent_profile(
        cls,
        lat: float,
        lon: float,
        venue_name: str,
        city_hint: str,
        local_hour: int,
        local_wd: int,
    ) -> Dict[str, Any]:
        """
        Real-browser signed-in Playwright fallback using `secrets/gmaps_profile` (local)
        or `/tmp/gmaps_profile` hydrated from `GMAPS_AUTH_STATE_B64` (Railway/Linux).
        """
        if os.getenv("ENABLE_GMAPS_PLAYWRIGHT", "false").strip().lower() != "true":
            return {}

        if time.monotonic() < float(getattr(cls, "_limited_view_cooldown_until", 0.0)):
            return {"browser_verified": False, "observed_live_busyness_pct": None, "observed_current_hour_occupancy_pct": None, "observed_trading_window_occupancy_pct": None, "live_occupancy_status_text": None, "hourly_histogram": {}, "limited_view_cooldown": True}
        state_path = _resolve_storage_state_path()
        raw_profile = os.getenv("GMAPS_PROFILE_DIR", "secrets/gmaps_profile").strip()
        profile_path = Path(raw_profile)
        if not profile_path.is_absolute():
            profile_path = Path(__file__).resolve().parent.parent / profile_path

        if not profile_path.exists():
            if state_path is not None and state_path.exists():
                profile_path = Path(tempfile.gettempdir()) / "gmaps_profile"
                profile_path.mkdir(parents=True, exist_ok=True)
            else:
                logger.warning(f"⚠️ GMaps Playwright skipped: profile folder not found at {profile_path}")
                return {}

        daily_budget = int(os.getenv("GMAPS_PLAYWRIGHT_DAILY_BUDGET", "80") or 80)
        today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        pw_lock = cls._get_pw_lock()
        try:
            await asyncio.wait_for(pw_lock.acquire(), timeout=15.0)
        except asyncio.TimeoutError:
            logger.warning(f"⏭️ GMaps Playwright lock busy (>15s); skipping browser fallback for '{venue_name}'.")
            return {}

        try:
            if cls._pw_daily_date != today_str:
                cls._pw_daily_date = today_str
                cls._pw_daily_count = 0
            if cls._pw_daily_count >= daily_budget:
                logger.warning(f"🛡️ GMaps Playwright daily budget ({daily_budget}) reached; skipping browser poll.")
                return {}

            gap = 3.5 - (time.monotonic() - cls._last_pw_ts)
            if gap > 0:
                await asyncio.sleep(gap + random.uniform(0.3, 1.4))

            try:
                from playwright.async_api import async_playwright
            except ImportError:
                logger.warning("⚠️ `playwright` not installed; cannot run signed-in Popular Times browser fallback.")
                return {}

            cls._pw_daily_count += 1
            is_linux = sys.platform.startswith("linux")
            channel_pref = os.getenv("GMAPS_PLAYWRIGHT_CHANNEL", "chromium" if is_linux else "chrome").strip()
            captured_payloads: List[str] = []
            parsed_xhr: Dict[str, Any] = {}
            parsed_dom: Dict[str, Any] = {}
            diag_info: Dict[str, Any] = {}

            async def _on_response(resp):
                try:
                    u = resp.url
                    if resp.status == 200 and (
                        "/maps/preview/place" in u
                        or "/maps/rpc/" in u
                        or ("/search?" in u and "tbm=map" in u)
                    ):
                        txt = await resp.text()
                        if txt and len(txt) > 500:
                            captured_payloads.append(txt)
                except Exception:
                    pass

            async def _block_heavy_assets(route):
                try:
                    u = route.request.url.lower()
                    if any(heavy in u for heavy in ("/maps/vt", "streetviewpixels", "khms0.", "khms1.")):
                        await route.abort()
                    else:
                        await route.continue_()
                except Exception:
                    pass

            default_headless = "true" if is_linux else "false"
            headless_mode = os.getenv("GMAPS_PLAYWRIGHT_HEADLESS", default_headless).strip().lower() == "true"
            chrome_args = [
                "--disable-blink-features=AutomationControlled",
                "--no-first-run",
                "--no-default-browser-check",
            ]
            if is_linux:
                chrome_args.extend([
                    "--no-sandbox",
                    "--disable-setuid-sandbox",
                    "--disable-dev-shm-usage",
                    "--disable-gpu",
                ])
            if not headless_mode:
                chrome_args.append("--window-position=-2400,-2400")

            ctx = None
            try:
                async with async_playwright() as p:
                    launch_kwargs: Dict[str, Any] = {
                        "user_data_dir": str(profile_path),
                        "headless": headless_mode,
                        "locale": "en-US",
                        "ignore_default_args": ["--enable-automation"],
                        "args": chrome_args,
                        "viewport": {"width": 1280, "height": 900},
                    }
                    if headless_mode:
                        import re as _re, subprocess as _sp
                        _maj = "136"
                        try:
                            _ver_out = _sp.check_output([p.chromium.executable_path, "--version"], text=True, timeout=3).strip()
                            _m_ver = _re.search(r"(\d+)\.\d+\.\d+\.\d+", _ver_out)
                            if _m_ver:
                                _maj = _m_ver.group(1)
                        except Exception:
                            pass
                        launch_kwargs["user_agent"] = (
                            f"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                            f"(KHTML, like Gecko) Chrome/{_maj}.0.0.0 Safari/537.36"
                        )

                    if is_linux or channel_pref.lower() in ("", "chromium", "bundled"):
                        ctx = await p.chromium.launch_persistent_context(**launch_kwargs)
                    else:
                        try:
                            ctx = await p.chromium.launch_persistent_context(channel=channel_pref, **launch_kwargs)
                        except Exception:
                            try:
                                ctx = await p.chromium.launch_persistent_context(**launch_kwargs)
                            except Exception:
                                ctx = await p.chromium.launch_persistent_context(channel="msedge", **launch_kwargs)

                    # Verify persistent profile has Google auth cookies; if empty, hydrate from storage_state JSON
                    async def _get_auth_cookie_names() -> List[str]:
                        ck_list = await ctx.cookies("https://www.google.com")
                        return sorted({c["name"] for c in ck_list if c.get("name") in _CORE_GOOGLE_AUTH_COOKIES})

                    auth_names = await _get_auth_cookie_names()
                    if not auth_names and state_path is not None and state_path.exists():
                        try:
                            raw_data = json.loads(state_path.read_text(encoding="utf-8"))
                            google_cks = []
                            for c in raw_data.get("cookies", []) or []:
                                if "google.com" in str(c.get("domain") or "").lower() and c.get("name") and c.get("value"):
                                    item: Dict[str, Any] = {
                                        "name": str(c["name"]),
                                        "value": str(c["value"]),
                                        "domain": str(c["domain"]),
                                        "path": str(c.get("path") or "/"),
                                        "httpOnly": bool(c.get("httpOnly", False)),
                                        "secure": bool(c.get("secure", True)),
                                    }
                                    if isinstance(c.get("expires"), (int, float)) and c["expires"] > 0:
                                        item["expires"] = float(c["expires"])
                                    if c.get("sameSite") in ("Strict", "Lax", "None"):
                                        item["sameSite"] = c["sameSite"]
                                    google_cks.append(item)
                            if google_cks:
                                await ctx.add_cookies(google_cks)
                                auth_names = await _get_auth_cookie_names()
                        except Exception as e:
                            logger.debug(f"GMaps state cookie hydration error: {e}")

                    if not auth_names:
                        logger.warning(
                            "⚠️ GMaps Playwright aborted: 0 Google auth cookies in profile "
                            "or GMAPS_AUTH_STATE_B64 — run `python capture_gmaps_auth.py`."
                        )
                        await ctx.close()
                        ctx = None
                        return {}

                    page = ctx.pages[0] if ctx.pages else await ctx.new_page()
                    await page.add_init_script("Object.defineProperty(navigator, 'webdriver', {get: () => undefined});")
                    await page.route("**/*", _block_heavy_assets)
                    page.on("response", _on_response)

                    q_enc = quote_plus(f"{venue_name} {city_hint}".strip())
                    maps_url = f"https://www.google.com/maps/search/{q_enc}/@{lat:.6f},{lon:.6f},16z?hl=en"
                    try:
                        await ctx.add_cookies([{
                            "name": "SOCS",
                            "value": GOOGLE_CONSENT_COOKIES["SOCS"],
                            "domain": ".google.com",
                            "path": "/",
                            "secure": True,
                            "sameSite": "Lax",
                        }])
                    except Exception:
                        pass
                    await page.goto(maps_url, wait_until="commit", timeout=35000)
                    for _ in range(24):
                        if "consent.google.com" in page.url:
                            break
                        try:
                            if await page.locator('div[role="main"], a.hfpxzc').count() > 0:
                                break
                        except Exception:
                            pass
                        await page.wait_for_timeout(500)
                    if "consent.google.com" in page.url:
                        _clicked = False
                        for _sel in (
                            'button:has-text("Reject all")',
                            'button:has-text("Accept all")',
                            'button:has-text("I agree")',
                            'form[action*="consent"] button',
                            'input[type="submit"]',
                        ):
                            try:
                                _btn = page.locator(_sel).first
                                if await _btn.count() > 0:
                                    await _btn.click(timeout=3000)
                                    _clicked = True
                                    break
                            except Exception:
                                pass
                        if _clicked:
                            for _ in range(20):
                                if "consent.google.com" not in page.url:
                                    break
                                await page.wait_for_timeout(500)
                        if "consent.google.com" not in page.url and "/maps/" not in page.url:
                            try:
                                await page.goto(maps_url, wait_until="domcontentloaded", timeout=25000)
                            except Exception:
                                pass
                    try:
                        await page.wait_for_selector('div[role="main"], a.hfpxzc', timeout=16000)
                    except Exception:
                        pass
                    await page.wait_for_timeout(3000)

                    # If Maps landed on a multi-result list, click the first result card
                    if "/maps/place/" not in page.url:
                        first_card = page.locator("a.hfpxzc").first
                        if await first_card.count() > 0:
                            try:
                                await first_card.click(timeout=4000)
                                await page.wait_for_timeout(3500)
                            except Exception:
                                pass

                    # Scroll place panel to hydrate Popular Times bars
                    panel = page.locator('div[role="main"]').first
                    if await panel.count() > 0:
                        for _ in range(5):
                            try:
                                await panel.evaluate("el => el.scrollBy(0, 650)")
                                await page.wait_for_timeout(450)
                            except Exception:
                                break

                    # Layer 1A: Extract embedded window.APP_INITIALIZATION_STATE JSON blobs if present
                    try:
                        init_blobs: List[str] = await page.evaluate(
                            """() => {
                                const out = [];
                                const st = window.APP_INITIALIZATION_STATE;
                                if (!Array.isArray(st)) return out;
                                const walk = (v, d) => {
                                    if (d > 4 || !v) return;
                                    if (typeof v === 'string' && v.length > 500 && (v.startsWith(")]}'") || v.startsWith("["))) {
                                        out.push(v);
                                    } else if (Array.isArray(v)) {
                                        for (const x of v) walk(x, d + 1);
                                    }
                                };
                                walk(st, 0);
                                return out;
                            }"""
                        )
                        if init_blobs:
                            captured_payloads.extend(init_blobs)
                    except Exception:
                        pass

                    # Layer 1B: Scan intercepted XHR + APP_INITIALIZATION_STATE payloads
                    for raw_txt in reversed(captured_payloads):
                        jd = _decode_gmaps_json(raw_txt)
                        nodes = _extract_place_nodes(jd)
                        for node in nodes:
                            cand = _parse_place_node_fields(node, local_hour, local_wd)
                            if cand.get("hourly_histogram") or cand.get("observed_live_busyness_pct") is not None:
                                parsed_xhr = cand
                                break
                        if parsed_xhr:
                            break

                    # Layer 2: Parse rendered DOM aria-labels
                    aria_labels: List[str] = await page.evaluate(
                        """() => Array.from(document.querySelectorAll('[aria-label]'))
                            .map(el => el.getAttribute('aria-label') || '')
                            .filter(s => s.toLowerCase().includes('busy'))"""
                    )
                    body_txt = await page.inner_text("body")
                    parsed_dom = _parse_dom_popular_times_aria(aria_labels, body_txt[:15000], local_hour)

                    has_login_link = await page.locator('a[href*="ServiceLogin"], a[href*="accounts.google.com"]').count() > 0
                    low_body = body_txt.lower()
                    diag_info = {
                        "url": page.url[:95],
                        "headless": headless_mode,
                        "payloads": len(captured_payloads),
                        "busy_arias": len(aria_labels),
                        "has_popular_times_txt": "popular times" in low_body,
                        "has_limited_view_txt": "limited view" in low_body,
                        "has_login_link": has_login_link,
                    }
                    if diag_info["has_limited_view_txt"] and diag_info["busy_arias"] == 0 and not parsed_xhr:
                        cls._limited_view_streak = int(getattr(cls, "_limited_view_streak", 0)) + 1
                        if cls._limited_view_streak >= 2:
                            cls._limited_view_cooldown_until = time.monotonic() + 900.0
                            logger.warning("[WARN] GMaps Limited View 2x; 15m cooldown armed.")
                    elif diag_info["busy_arias"] > 0 or parsed_xhr:
                        cls._limited_view_streak = 0; cls._limited_view_cooldown_until = 0.0
            except Exception as e:
                logger.warning(f"⚠️ GMaps Playwright persistent fallback error ({venue_name}): {type(e).__name__}: {e}")
            finally:
                cls._last_pw_ts = time.monotonic()
                if ctx is not None:
                    if not hasattr(cls, "_cleanup_tasks"):
                        cls._cleanup_tasks = set()
                    ctx_to_close = ctx

                    async def _teardown_ctx(target_ctx: Any) -> None:
                        try:
                            for pg in list(target_ctx.pages):
                                try:
                                    await asyncio.wait_for(pg.unroute_all(behavior="ignoreErrors"), timeout=1.5)
                                except Exception:
                                    pass
                                try:
                                    await asyncio.wait_for(pg.close(), timeout=1.5)
                                except Exception:
                                    pass
                        except Exception:
                            pass
                        try:
                            await asyncio.wait_for(target_ctx.close(), timeout=2.5)
                        except Exception:
                            pass

                    try:
                        await _teardown_ctx(ctx_to_close)
                    except asyncio.CancelledError:
                        try:
                            t = asyncio.create_task(_teardown_ctx(ctx_to_close))
                            cls._cleanup_tasks.add(t)
                            def _dr(_f):
                                cls._cleanup_tasks.discard(_f)
                                try: _f.exception()
                                except BaseException: pass
                            t.add_done_callback(_dr)
                        except Exception:
                            pass
                        raise
                    except Exception:
                        pass

            merged: Dict[str, Any] = dict(parsed_xhr) if parsed_xhr else {}
            if not merged.get("hourly_histogram") and parsed_dom.get("hourly_histogram"):
                merged["hourly_histogram"] = parsed_dom["hourly_histogram"]
            for k in (
                "observed_live_busyness_pct",
                "observed_current_hour_occupancy_pct",
                "observed_trading_window_occupancy_pct",
                "live_occupancy_status_text",
                "observed_dwell_minutes",
            ):
                if merged.get(k) is None and parsed_dom.get(k) is not None:
                    merged[k] = parsed_dom[k]

            if merged.get("hourly_histogram") or merged.get("observed_live_busyness_pct") is not None:
                logger.info(
                    f"🎯 GMaps Playwright Popular Times UNLOCKED [{venue_name}]: "
                    f"Live={merged.get('observed_live_busyness_pct')}% | "
                    f"Bars={len(merged.get('hourly_histogram') or {})} | "
                    f"Dwell={merged.get('observed_dwell_minutes')}m | "
                    f"Budget={cls._pw_daily_count}/{daily_budget}"
                )
            else:
                logger.info(f"🔎 GMaps Playwright Diagnostic [{venue_name}]: {diag_info}")
            return merged
        finally:
            pw_lock.release()

    @classmethod
    def _get_auth_sem(cls) -> asyncio.Semaphore:
        if cls._auth_sem is None:
            cls._auth_sem = asyncio.Semaphore(1)
        return cls._auth_sem

    @classmethod
    async def fetch_live_place_telemetry(
        cls,
        lat: float,
        lon: float,
        venue_name: str,
        city_hint: str,
        local_hour: int,
    ) -> Dict[str, Any]:
        empty: Dict[str, Any] = {
            "observed_live_busyness_pct": None,
            "observed_current_hour_occupancy_pct": None,
            "observed_trading_window_occupancy_pct": None,
            "live_occupancy_status_text": None,
            "hourly_histogram": {},
            "is_open_now": None,
            "observed_hours_text": None,
            "sub_merchants_open_ratio": None,
            "sub_merchants_observed": 0,
            "observed_dwell_minutes": None,
            "reported_spend_midpoint_local": None,
            "reported_spend_samples": 0,
            "recent_review_mentions": 0,
            "limited_view_detected": False,
            "browser_verified": False,
        }
        clean_v = (venue_name or "").strip()
        clean_c = (city_hint or "").strip()
        if not clean_v:
            return empty

        cookies_dict, has_auth_cookie = _load_gmaps_cookies()
        auth_tag = "auth" if has_auth_cookie else "anon"
        ck = f"gmaps_tch_v5:{auth_tag}:{round(lat, 3)}:{round(lon, 3)}:{clean_v.lower()[:40]}"
        hist_ck = f"gmaps_hist_v1:{round(lat, 3)}:{round(lon, 3)}:{clean_v.lower()[:40]}"

        cached = llm_router.get_cached(ck)
        if isinstance(cached, dict):
            return cached

        hist_ttl = int(os.getenv("GMAPS_HISTOGRAM_TTL_SECONDS", "1209600") or 1209600)
        live_ttl = int(os.getenv("GMAPS_LIVE_TTL_SECONDS", "1200") or 1200)

        lock = cls._locks.setdefault(ck, asyncio.Lock())
        async with lock:
            cached2 = llm_router.get_cached(ck)
            if isinstance(cached2, dict):
                return cached2

            approx_dt = datetime.now(timezone.utc) + timedelta(hours=round(lon / 15.0))
            local_wd = approx_dt.weekday()
            query_q = quote_plus(f"{clean_v} {clean_c}".strip())
            pb_search = _build_gmaps_search_pb(lat, lon)
            search_url = f"https://www.google.com/search?tbm=map&tch=1&hl=en&gl=us&ucbcb=1&q={query_q}&pb={pb_search}"

            headers = {
                "User-Agent": (
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
                ),
                "Accept-Language": "en-US,en;q=0.9",
                "Referer": "https://www.google.com/maps",
            }

            result = dict(empty)
            ftid: Optional[str] = None
            try:
                async def _execute_fetch():
                    nonlocal result, ftid
                    raw_search_text = ""

                    async with httpx.AsyncClient(
                        timeout=8.5,
                        follow_redirects=True,
                        headers=headers,
                        cookies=GOOGLE_CONSENT_COOKIES,
                    ) as client:
                        res = await client.get(search_url)
                        if res.status_code == 200 and res.text and "consent.google.com" not in str(res.url):
                            raw_search_text = res.text
                            jdata = _decode_gmaps_json(res.text)
                            nodes = _extract_place_nodes(jdata)
                            if nodes:
                                result = _parse_place_node_fields(nodes[0], local_hour, local_wd)
                                result.setdefault("limited_view_detected", False)

                            ftid_m = re.search(r"0x[0-9a-f]+:0x[0-9a-f]+", res.text)
                            ftid = ftid_m.group(0) if ftid_m else None

                            if ftid and (
                                result["observed_current_hour_occupancy_pct"] is None
                                or result["observed_dwell_minutes"] is None
                            ):
                                pb_place = _build_gmaps_preview_place_pb(ftid, lat, lon)
                                place_url = f"https://www.google.com/maps/preview/place?authuser=0&hl=en&gl=us&pb={pb_place}"
                                r2 = await client.get(place_url)
                                if r2.status_code == 200 and len(r2.text) > 500:
                                    j2 = _decode_gmaps_json(r2.text)
                                    nodes2 = _extract_place_nodes(j2)
                                    if nodes2:
                                        p2 = _parse_place_node_fields(nodes2[0], local_hour, local_wd)
                                        for k in (
                                            "observed_live_busyness_pct",
                                            "observed_current_hour_occupancy_pct",
                                            "observed_trading_window_occupancy_pct",
                                            "live_occupancy_status_text",
                                            "is_open_now",
                                            "observed_hours_text",
                                            "observed_dwell_minutes",
                                            "reported_spend_midpoint_local",
                                        ):
                                            if result.get(k) is None and p2.get(k) is not None:
                                                result[k] = p2[k]
                                        if not result["hourly_histogram"] and p2["hourly_histogram"]:
                                            result["hourly_histogram"] = p2["hourly_histogram"]
                                        result["reported_spend_samples"] = max(
                                            result["reported_spend_samples"], p2["reported_spend_samples"]
                                        )
                                        result["recent_review_mentions"] = max(
                                            result["recent_review_mentions"], p2["recent_review_mentions"]
                                        )
                                        result["browser_verified"] = bool(result["browser_verified"] or p2["browser_verified"])

                    # 1. Reuse 14-day cached weekly histogram if fast httpx poll had 0 bars
                    if not result["hourly_histogram"]:
                        cached_hist = llm_router.get_cached(hist_ck)
                        if isinstance(cached_hist, dict) and cached_hist:
                            norm_h = {int(k): int(v) for k, v in cached_hist.items()}
                            result["hourly_histogram"] = norm_h
                            nz = [v for v in norm_h.values() if v > 0]
                            if result["observed_trading_window_occupancy_pct"] is None and nz:
                                result["observed_trading_window_occupancy_pct"] = int(round(sum(nz) / len(nz)))
                            if result["observed_current_hour_occupancy_pct"] is None:
                                result["observed_current_hour_occupancy_pct"] = norm_h.get(local_hour)
                            result["browser_verified"] = True

                    # 2. Signed-in Playwright persistent-profile fallback (runs ONLY on 14-day histogram cache-miss)
                    if (
                        not result["hourly_histogram"]
                        and os.getenv("ENABLE_GMAPS_PLAYWRIGHT", "false").strip().lower() == "true"
                    ):
                        pw_res = await cls._fetch_via_playwright_persistent_profile(
                            lat, lon, clean_v, clean_c, local_hour, local_wd
                        )
                        if pw_res:
                            for k in (
                                "observed_live_busyness_pct",
                                "observed_current_hour_occupancy_pct",
                                "observed_trading_window_occupancy_pct",
                                "live_occupancy_status_text",
                                "is_open_now",
                                "observed_hours_text",
                                "observed_dwell_minutes",
                            ):
                                if result.get(k) is None and pw_res.get(k) is not None:
                                    result[k] = pw_res[k]
                            if pw_res.get("hourly_histogram"):
                                result["hourly_histogram"] = pw_res["hourly_histogram"]
                                result["browser_verified"] = True
                                result["limited_view_detected"] = False

                    # 3. Persist any newly captured histogram for 14 days
                    if result["hourly_histogram"]:
                        llm_router.set_cached(hist_ck, result["hourly_histogram"], ttl_seconds=hist_ttl)

                    # 4. Detect Google's 2026 Limited View transparently (never fabricate occupancy)
                    if (
                        result["observed_current_hour_occupancy_pct"] is None
                        and not result["hourly_histogram"]
                        and ("limited view" in raw_search_text.lower() or result["is_open_now"] is not None)
                    ):
                        result["limited_view_detected"] = True
                        if has_auth_cookie:
                            logger.warning(
                                f"⚠️ GMaps auth session hit Limited View on '{clean_v}' — "
                                "enable ENABLE_GMAPS_PLAYWRIGHT=true or re-run `python capture_gmaps_auth.py`."
                            )

                if has_auth_cookie:
                    async with cls._get_auth_sem():
                        gap = 2.0 - (time.monotonic() - cls._last_auth_ts)
                        if gap > 0:
                            await asyncio.sleep(gap + random.uniform(0.2, 1.2))
                        await _execute_fetch()
                        cls._last_auth_ts = time.monotonic()
                else:
                    await _execute_fetch()

                if result.get("browser_verified"):
                    logger.info(
                        f"📡 GMaps Live Telemetry Locked [{clean_v} | {auth_tag}]: "
                        f"Live={result['observed_live_busyness_pct']}% | "
                        f"Hr={result['observed_current_hour_occupancy_pct']}% | "
                        f"TradingAvg={result['observed_trading_window_occupancy_pct']}% "
                        f"({len(result['hourly_histogram'])} bars, Status={result['live_occupancy_status_text']}) | "
                        f"OpenNow={result['is_open_now']} ({result['observed_hours_text']}) | "
                        f"SubOpen={result['sub_merchants_open_ratio']} ({result['sub_merchants_observed']}) | "
                        f"SpendMid={result['reported_spend_midpoint_local']} | Dwell={result['observed_dwell_minutes']}m | "
                        f"LimitedView={result['limited_view_detected']}"
                    )
            except Exception as e:
                logger.debug(f"GMaps tch=1 telemetry pivot ({clean_v}): {e}")

            ttl = live_ttl if result.get("browser_verified") else 300
            llm_router.set_cached(ck, result, ttl_seconds=ttl)
            return result


live_occupancy_browser = LiveOccupancyBrowser()