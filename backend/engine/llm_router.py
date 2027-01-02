import os
import json
import time
import hashlib
import sqlite3
import logging
import asyncio
import requests
import httpx
from dotenv import load_dotenv
from typing import Dict, Any, List, Optional

logger = logging.getLogger("StreetAI.LLMRouter")

_EXCLUDED_GROQ_SUBSTRINGS = (
    "orpheus", "whisper", "guard", "tts", "audio", "allam", "vision", "embed", "safeguard", "prompt-guard"
)


_SPAM_SEARCH_HOST_RE = __import__("re").compile(
    r"(?:^|\.)(xvideos|xnxx|pornhub|xhamster|redtube|laufhauser|youporn|spankbang|"
    r"cambridge\.org|merriam-webster\.com|dictionary\.com|vocabulary\.com|"
    r"thefreedictionary\.com|urbandictionary\.com|wiktionary\.org|marketwatch\.com|"
    r"youtube\.com|youtu\.be|rtings\.com|cnet\.com|engadget\.com|whathifi\.com|"
    r"techradar\.com|tomsguide\.com|buywhere\.ai|dhgate\.com)(?:$|/)",
    __import__("re").IGNORECASE,
)
_SEARCH_STOPWORDS = {
    "buy", "shop", "price", "prices", "online", "site", "com", "org", "net",
    "usd", "inr", "ngn", "cad", "eur", "gbp", "jpy", "krw", "cny", "brl", "cop",
    "hkd", "try", "thb", "vnd", "php", "zar", "mxn", "sgd", "aud", "naira",
    "rupee", "rupees", "dollar", "dollars", "near", "best", "cheap", "cost",
    "average", "typical", "store", "stores", "market", "mall", "street", "avenue",
    "road", "plaza", "reviews", "review", "hours", "daily", "footfall", "visitors",
    "traffic", "stalls", "shops", "merchants", "how", "many", "what", "the", "and",
    "for", "with", "from", "into", "this", "that", "area", "city",
}


def _filter_search_rows(rows: List[Dict[str, str]], query: str) -> List[Dict[str, str]]:
    """Rejects relative redirects, adult/dictionary/catchall junk, and zero-overlap fallbacks."""
    import re as _re
    from urllib.parse import urlparse as _urlparse

    q_clean = _re.sub(r"\bsite:\S+", " ", (query or "").lower())
    latin_tokens = [
        t for t in _re.findall(r"[a-z0-9]{3,}", q_clean)
        if t not in _SEARCH_STOPWORDS and not t.isdigit()
    ]
    cjk_runs = _re.findall(r"[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]{2,}", q_clean)
    core_tokens = list(dict.fromkeys(latin_tokens + [r[:2] for r in cjk_runs] + [r[-2:] for r in cjk_runs]))

    out: List[Dict[str, str]] = []
    for r in rows or []:
        if not isinstance(r, dict):
            continue
        href = str(r.get("href") or r.get("url") or "").strip()
        if not href.startswith(("http://", "https://")):
            continue
        if "fr=sycsrp_catchall" in href.lower():
            continue
        host = (_urlparse(href).hostname or "").lower()
        if not host or _SPAM_SEARCH_HOST_RE.search(host):
            continue
        blob = f"{r.get('title', '')} {r.get('body', '')} {href}".lower()
        if core_tokens and not any(tok in blob for tok in core_tokens):
            continue
        out.append(r)
    return out


_CURRENCY_PREFIXES = frozenset({
    "CA", "C", "US", "U", "R", "HK", "AU", "A", "NZ", "S", "NT",
    "CO", "MX", "CL", "AR", "USD", "CAD", "CAN", "AUD", "SGD",
    "NZD", "HKD", "CN", "JP", "TW",
})


def _deglue_snippet(text: str) -> str:
    """Restore spaces on Yandex-glued price tokens (e.g. 'Lowestprice$116.00', 'Price320INR')."""
    import re as _re
    s = str(text or "")
    def _sp(m):
        return m.group(0) if m.group(1).upper() in _CURRENCY_PREFIXES else f"{m.group(1)} {m.group(2)}"
    s = _re.sub(r"([A-Za-z]+)([$₹₦€£¥₩₱₺฿₫])", _sp, s)
    s = _re.sub(r"([$₹₦€£¥₩₱₺฿₫]\d[\d.,]*?)(?![kKmM]\b)([A-Za-z])", r"\1 \2", s)
    s = _re.sub(r"(?i)(price|mrp|cost|from|sale)(\d)", r"\1 \2", s)
    s = _re.sub(r"(?i)(\d)(inr|usd|cad|ngn|eur|gbp|rs\.?)(?=\b|/)", r"\1 \2", s)
    return s.strip()


def _ddgs_text_sync(query: str, max_results: int = 10, backend: str = "yandex", region: str = "us-en") -> List[Dict[str, str]]:
    """Timeout-hardened DDGS text search with explicit region and safesearch=on."""
    try:
        try:
            from ddgs import DDGS
        except ImportError:
            from duckduckgo_search import DDGS

        out: List[Dict[str, str]] = []
        reg = (region or "us-en").strip().lower()
        with DDGS(timeout=6) as ddgs:
            try:
                rows = ddgs.text(query, region=reg, max_results=max_results, backend=backend, safesearch="on") or []
            except TypeError:
                rows = ddgs.text(query, max_results=max_results, backend=backend) or []
            for r in rows:
                if isinstance(r, dict):
                    out.append({
                        "title": _deglue_snippet(r.get("title")),
                        "href": str(r.get("href") or r.get("link") or "").strip(),
                        "body": _deglue_snippet(r.get("body") or r.get("snippet")),
                    })
        return out
    except Exception as e:
        logger.debug(f"fast_ddgs_text pivot ({backend} | {query[:40]}): {e}")
        return []


def _ddgs_news_sync(query: str, max_results: int = 8, timelimit: str = "m", backend: str = "yahoo") -> List[Dict[str, str]]:
    """Timeout-hardened DDGS news search."""
    try:
        try:
            from ddgs import DDGS
        except ImportError:
            from duckduckgo_search import DDGS

        out: List[Dict[str, str]] = []
        with DDGS(timeout=4) as ddgs:
            rows = ddgs.news(query, timelimit=timelimit, max_results=max_results, backend=backend) or []
            for r in rows:
                if isinstance(r, dict):
                    out.append({
                        "title": str(r.get("title") or "").strip(),
                        "date": str(r.get("date") or "").strip(),
                        "source": str(r.get("source") or "").strip(),
                        "url": str(r.get("url") or "").strip(),
                    })
        return out
    except Exception as e:
        logger.debug(f"fast_ddgs_news pivot ({backend} | {query[:40]}): {e}")
        return []


def _discover_live_groq_models(api_key: str) -> List[str]:
    """Queries Groq's live `/openai/v1/models` endpoint so deprecated 404 model IDs are never used."""
    preferred_order = [
        "openai/gpt-oss-120b",
        "openai/gpt-oss-20b",
        "qwen/qwen3.8-27b",
        "qwen/qwen3-32b",
        "llama-3.3-70b-versatile",
        "llama-3.1-8b-instant",
    ]
    try:
        res = requests.get(
            "https://api.groq.com/openai/v1/models",
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=5.0,
        )
        if res.status_code == 200:
            raw_ids = [str(m.get("id") or "") for m in res.json().get("data", []) if m.get("id")]
            valid = [
                mid for mid in raw_ids
                if not any(ex in mid.lower() for ex in _EXCLUDED_GROQ_SUBSTRINGS)
            ]
            ordered = [m for m in preferred_order if m in valid]
            for m in valid:
                if m not in ordered:
                    ordered.append(m)
            if ordered:
                logger.info(f"🚀 LLMRouter Live Groq Models Discovered: {ordered[:6]}")
                return ordered[:6]
    except Exception as e:
        logger.warning(f"⚡ Groq live model discovery pivot: {e}")

    return ["openai/gpt-oss-120b", "openai/gpt-oss-20b"]


class ResilientFreeLLMRouter:
    """
    Zero-Cost, Rate-Limit-Immune Multi-Provider LLM Router, Persistent SQLite WAL Cache,
    and Shared Bounded-Concurrency Web Search Gateway.
    - Dynamically discovers live Groq models from `/openai/v1/models` (zero stale 404 model names).
    - Automatically retries HTTP 400 (`json_validate_failed` / reasoning-budget errors) without strict
      `response_format` and with sufficient token headroom instead of disabling working models.
    - Rotates seamlessly across Groq, Gemini, and OpenRouter multi-key pools.
    """
    _rr_index: int = 0
    _cooldowns: Dict[str, float] = {}
    _search_backend_cooldowns: Dict[str, float] = {}

    def __init__(self, db_path: str = "street_ledger.db"):
        self.db_path = os.getenv("STREET_LEDGER_DB_PATH", db_path) if db_path == "street_ledger.db" else db_path
        self.providers: List[Dict[str, str]] = []
        self._ddgs_sem: Optional[asyncio.Semaphore] = None
        self._overpass_sem: Optional[asyncio.Semaphore] = None
        self._gdelt_sem: Optional[asyncio.Semaphore] = None
        self._last_gdelt_ts: float = 0.0
        self._init_cache_table()
        self.refresh_providers()

    def _get_ddgs_semaphore(self) -> asyncio.Semaphore:
        if self._ddgs_sem is None:
            self._ddgs_sem = asyncio.Semaphore(5)
        return self._ddgs_sem

    def get_overpass_semaphore(self) -> asyncio.Semaphore:
        if self._overpass_sem is None:
            self._overpass_sem = asyncio.Semaphore(1)
        return self._overpass_sem

    async def acquire_gdelt_slot(self, min_interval_sec: float = 5.5):
        if self._gdelt_sem is None:
            self._gdelt_sem = asyncio.Semaphore(1)
        async with self._gdelt_sem:
            wait = min_interval_sec - (time.time() - self._last_gdelt_ts)
            if wait > 0:
                await asyncio.sleep(wait)
            self._last_gdelt_ts = time.time()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=5.0)
        conn.execute("PRAGMA journal_mode=WAL;")
        return conn

    def _init_cache_table(self):
        try:
            with self._connect() as conn:
                conn.execute("""
                    CREATE TABLE IF NOT EXISTS kv_persistent_cache (
                        cache_key TEXT PRIMARY KEY,
                        payload_json TEXT NOT NULL,
                        expires_at REAL NOT NULL
                    )
                """)
                conn.commit()
        except Exception as e:
            logger.debug(f"KV cache init degraded: {e}")

    def get_cached(self, key: str) -> Optional[Any]:
        try:
            with self._connect() as conn:
                row = conn.execute(
                    "SELECT payload_json, expires_at FROM kv_persistent_cache WHERE cache_key = ?",
                    (key,),
                ).fetchone()
                if row and float(row[1]) > time.time():
                    return json.loads(row[0])
        except Exception:
            pass
        return None

    def set_cached(self, key: str, value: Any, ttl_seconds: int):
        try:
            with self._connect() as conn:
                conn.execute(
                    """
                    INSERT INTO kv_persistent_cache (cache_key, payload_json, expires_at)
                    VALUES (?, ?, ?)
                    ON CONFLICT(cache_key) DO UPDATE SET
                        payload_json = excluded.payload_json,
                        expires_at = excluded.expires_at
                    """,
                    (key, json.dumps(value), time.time() + ttl_seconds),
                )
                conn.commit()
        except Exception:
            pass

    async def _query_openserp(self, query: str, max_results: int = 10) -> List[Dict[str, str]]:
        """Free self-hosted OpenSERP gateway (/mega/search) — eliminates external search timeouts."""
        if self._search_backend_cooldowns.get("openserp", 0.0) > time.monotonic():
            return []
        base = os.getenv("OPENSERP_BASE_URL", "").strip().strip("[]").rstrip("/")
        if not base.startswith(("http://", "https://")):
            return []
        mode = os.getenv("OPENSERP_MODE", "any").strip().lower()
        if mode not in ("any", "balanced", "fast"):
            mode = "any"
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                r = await client.get(
                    f"{base}/mega/search",
                    params={"text": query, "limit": max_results, "mode": mode, "format": "json"},
                )
                if r.status_code == 200:
                    data = r.json()
                    items = data.get("results") if isinstance(data, dict) else (data if isinstance(data, list) else [])
                    out: List[Dict[str, str]] = []
                    for item in items:
                        if not isinstance(item, dict) or not item.get("url"):
                            continue
                        if str(item.get("type") or "").lower() == "ad":
                            continue
                        out.append({
                            "title": str(item.get("title") or "").strip(),
                            "href": str(item.get("url") or "").strip(),
                            "body": str(item.get("description") or item.get("snippet") or "").strip(),
                        })
                        if len(out) >= max_results:
                            break
                    return out
        except Exception as e:
            self._search_backend_cooldowns["openserp"] = time.monotonic() + 300.0
            logger.debug(f"OpenSERP local gateway unavailable ({e}); cooldown 300s, falling back to ddgs.")
        return []

    async def fast_ddgs_text(
        self, query: str, max_results: int = 10, cache_ttl_seconds: int = 21600, region: str = "us-en"
    ) -> List[Dict[str, str]]:
        """Bounded, region-aware, relevance-filtered web search (OpenSERP -> yandex -> duckduckgo -> mojeek)."""
        clean_q = (query or "").strip()
        if not clean_q:
            return []
        clean_reg = (region or "us-en").strip().lower()
        ck = "ddgs_txt_v5:" + hashlib.sha256(f"{clean_q}:{max_results}:{clean_reg}".encode("utf-8")).hexdigest()[:24]
        if cache_ttl_seconds > 0:
            hit = self.get_cached(ck)
            if isinstance(hit, list) and hit:
                return hit

        rows = _filter_search_rows(await self._query_openserp(clean_q, max_results=max_results), clean_q)
        if not rows:
            now_s = time.monotonic()
            deadline = now_s + 10.0
            async with self._get_ddgs_semaphore():
                for backend_pair in ("yandex", "duckduckgo", "mojeek"):
                    rem = deadline - time.monotonic()
                    if rem <= 0.8:
                        break
                    if self._search_backend_cooldowns.get(backend_pair, 0.0) > time.monotonic():
                        continue
                    try:
                        raw_rows = await asyncio.wait_for(
                            asyncio.to_thread(_ddgs_text_sync, clean_q, max_results, backend_pair, clean_reg),
                            timeout=min(6.0, rem),
                        )
                    except asyncio.TimeoutError:
                        raw_rows = []
                        if backend_pair != "yandex":
                            self._search_backend_cooldowns[backend_pair] = time.monotonic() + 600.0
                    if backend_pair == "yandex" and not raw_rows and (deadline - time.monotonic()) > 2.5:
                        await asyncio.sleep(0.45)
                        try:
                            raw_rows = await asyncio.wait_for(
                                asyncio.to_thread(_ddgs_text_sync, clean_q, max_results, backend_pair, clean_reg),
                                timeout=min(5.0, deadline - time.monotonic()),
                            )
                        except asyncio.TimeoutError:
                            raw_rows = []
                    rows = _filter_search_rows(raw_rows, clean_q)
                    if rows:
                        break
                    if backend_pair == "duckduckgo":
                        self._search_backend_cooldowns[backend_pair] = time.monotonic() + 1800.0
                    elif backend_pair == "mojeek":
                        self._search_backend_cooldowns[backend_pair] = time.monotonic() + 600.0
                    await asyncio.sleep(0.08)

        if rows and cache_ttl_seconds > 0:
            self.set_cached(ck, rows, ttl_seconds=cache_ttl_seconds)
        return rows

    async def fast_ddgs_news(
        self, query: str, max_results: int = 8, timelimit: str = "m", cache_ttl_seconds: int = 3600
    ) -> List[Dict[str, str]]:
        """Bounded, failover-hardened news search (`yahoo` -> `duckduckgo`) with 1h SQLite cache."""
        clean_q = (query or "").strip()
        if not clean_q:
            return []
        ck = "ddgs_news_v2:" + hashlib.sha256(f"{clean_q}:{timelimit}:{max_results}".encode("utf-8")).hexdigest()[:24]
        if cache_ttl_seconds > 0:
            hit = self.get_cached(ck)
            if isinstance(hit, list):
                return hit

        rows: List[Dict[str, str]] = []
        async with self._get_ddgs_semaphore():
            for backend_pair in ("yahoo", "duckduckgo"):
                try:
                    rows = await asyncio.wait_for(
                        asyncio.to_thread(_ddgs_news_sync, clean_q, max_results, timelimit, backend_pair),
                        timeout=4.0,
                    )
                except asyncio.TimeoutError:
                    rows = []
                if rows:
                    break
                await asyncio.sleep(0.15)

        rows = _filter_search_rows(rows, "")
        if rows and cache_ttl_seconds > 0:
            self.set_cached(ck, rows, ttl_seconds=cache_ttl_seconds)
        return rows

    def refresh_providers(self):
        load_dotenv(override=False)
        self.providers = self._discover_providers()
        if self.providers:
            logger.info(
                f"🔀 LLM Router Armed: {len(self.providers)} provider routes active "
                f"(Primary: {self.providers[0]['id']})."
            )
        else:
            logger.warning("⚠️ LLM Router found 0 API keys in environment.")

    @staticmethod
    def _parse_multi_keys(plural_env: str, singular_env: str) -> List[str]:
        keys: List[str] = []
        raw_multi = os.getenv(plural_env, "")
        if raw_multi:
            keys.extend([k.strip() for k in raw_multi.split(",") if k.strip()])
        single = os.getenv(singular_env, "").strip()
        if single and single not in keys:
            keys.append(single)
        for i in range(2, 10):
            k_i = os.getenv(f"{singular_env}_{i}", "").strip()
            if k_i and k_i not in keys:
                keys.append(k_i)
        return keys

    @staticmethod
    def _discover_providers() -> List[Dict[str, str]]:
        endpoints: List[Dict[str, str]] = []

        # 1. Groq Multi-Key Pool (3 accounts interleaved so rapid calls spread across accounts!)
        groq_keys = ResilientFreeLLMRouter._parse_multi_keys("GROQ_API_KEYS", "GROQ_API_KEY")
        if groq_keys:
            live_groq_models = _discover_live_groq_models(groq_keys[0])
            for model in live_groq_models:
                for idx, gk in enumerate(groq_keys):
                    endpoints.append({
                        "id": f"groq_{idx}_{model}",
                        "url": "https://api.groq.com/openai/v1/chat/completions",
                        "key": gk,
                        "model": model,
                    })

        # 2. Google Gemini Free Tier Multi-Key Pool (2 separate accounts/projects; 2026 free models)
        gem_keys = ResilientFreeLLMRouter._parse_multi_keys("GEMINI_API_KEYS", "GEMINI_API_KEY")
        for g_mod in ("gemini-3.8-flash", "gemini-3.5-flash-lite"):
            for idx, gk in enumerate(gem_keys):
                endpoints.append({
                    "id": f"gemini_{idx}_{g_mod}",
                    "url": "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                    "key": gk,
                    "model": g_mod,
                })

        # 3. OpenRouter Free Models Router Multi-Key Pool (2 accounts -> `openrouter/free`)
        or_keys = ResilientFreeLLMRouter._parse_multi_keys("OPENROUTER_API_KEYS", "OPENROUTER_API_KEY")
        for idx, ok in enumerate(or_keys):
            endpoints.append({
                "id": f"openrouter_{idx}_free",
                "url": "https://openrouter.ai/api/v1/chat/completions",
                "key": ok,
                "model": "openrouter/free",
            })

        return endpoints

    @staticmethod
    def _extract_json_object(raw_txt: str) -> Optional[Dict[str, Any]]:
        clean = (raw_txt or "").strip()
        if not clean:
            return None
        if clean.startswith("```"):
            parts = clean.split("```")
            if len(parts) >= 2:
                clean = parts[1]
                if clean.lstrip().startswith("json"):
                    clean = clean.lstrip()[4:]
        clean = clean.strip()
        try:
            obj = json.loads(clean)
            if isinstance(obj, dict):
                return obj
        except Exception:
            start = clean.find("{")
            end = clean.rfind("}")
            if start != -1 and end > start:
                try:
                    obj = json.loads(clean[start: end + 1])
                    if isinstance(obj, dict):
                        return obj
                except Exception:
                    return None
        return None

    @staticmethod
    def _parse_wait_seconds(raw: Optional[str]) -> Optional[float]:
        import re
        from datetime import datetime, timezone
        from email.utils import parsedate_to_datetime
        s = (raw or "").strip()
        if not s:
            return None
        try:
            return max(0.0, float(s))
        except ValueError:
            pass
        compact = re.sub(r"\s+", "", s.lower())
        m = re.fullmatch(r"(?:(\d+(?:\.\d+)?)h)?(?:(\d+(?:\.\d+)?)m(?!s))?(?:(\d+(?:\.\d+)?)s)?(?:(\d+(?:\.\d+)?)ms)?", compact)
        if m and any(m.groups()):
            h, mn, sec, ms = (float(g) if g else 0.0 for g in m.groups())
            return h * 3600.0 + mn * 60.0 + sec + ms / 1000.0
        try:
            dt = parsedate_to_datetime(s)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return max(0.0, (dt - datetime.now(timezone.utc)).total_seconds())
        except Exception:
            return None

    def _classify_429(self, headers: Any, body_text: str) -> tuple[float, bool, str]:
        import re
        hl = {str(k).lower(): str(v) for k, v in (headers or {}).items()}
        bl = (body_text or "").lower()
        ra = self._parse_wait_seconds(hl.get("retry-after"))
        rst_req = self._parse_wait_seconds(hl.get("x-ratelimit-reset-requests"))
        rst_tok = self._parse_wait_seconds(hl.get("x-ratelimit-reset-tokens"))
        rem_req = hl.get("x-ratelimit-remaining-requests")
        body_wait = None
        mw = re.search(r"try again in\s+([0-9hms.\s]+)", bl)
        if mw:
            body_wait = self._parse_wait_seconds(mw.group(1).rstrip(".,; "))
        cands = [x for x in (ra, body_wait) if x is not None and x > 0]
        if rem_req == "0" and rst_req is not None and rst_req > 0:
            cands.append(rst_req)
        wait_s = max(cands) if cands else (rst_req or rst_tok)
        daily_toks = ("per day", "tokens per day", "requests per day", " tpd", " rpd", "daily", "quota exceeded", "billing")
        is_daily = (
            any(tok in bl for tok in daily_toks)
            or (rem_req == "0" and (rst_req or 0.0) > 120.0)
            or (wait_s is not None and wait_s >= 300.0)
        )
        if is_daily:
            cd = max(300.0, min(wait_s if wait_s is not None else 3600.0, 86400.0))
            return cd, True, "daily_or_long"
        cd = max(15.0, min(wait_s if wait_s is not None else 65.0, 300.0))
        return cd, False, "rpm_or_tpm"

    def _is_route_cooled(self, pid: str, now_ts: float) -> bool:
        if pid not in self._cooldowns:
            until = 0.0
            try:
                persisted = self.get_cached(f"llm_cd_v1:{pid}")
                if isinstance(persisted, dict) and persisted.get("until"):
                    until = float(persisted["until"])
            except Exception:
                pass
            self._cooldowns[pid] = until
        return self._cooldowns.get(pid, 0.0) > now_ts

    def _mark_route_cooldown(self, pid: str, seconds: float, persist: bool = False) -> None:
        until = time.time() + seconds
        self._cooldowns[pid] = max(self._cooldowns.get(pid, 0.0), until)
        if persist and seconds >= 300.0:
            try:
                self.set_cached(f"llm_cd_v1:{pid}", {"until": until}, ttl_seconds=int(seconds))
            except Exception:
                pass

    def _maybe_cooldown_from_headers(self, pid: str, headers: Any, needed_tokens: int) -> None:
        hl = {str(k).lower(): str(v) for k, v in (headers or {}).items()}
        try:
            rem_r = hl.get("x-ratelimit-remaining-requests")
            if rem_r is not None and int(float(rem_r)) <= 0:
                rst_r = self._parse_wait_seconds(hl.get("x-ratelimit-reset-requests")) or 60.0
                cd = max(5.0, min(rst_r, 86400.0))
                self._mark_route_cooldown(pid, cd, persist=(cd >= 300.0))
            rem_t = hl.get("x-ratelimit-remaining-tokens")
            if rem_t is not None and int(float(rem_t)) < needed_tokens:
                rst_t = self._parse_wait_seconds(hl.get("x-ratelimit-reset-tokens")) or 60.0
                cd = max(5.0, min(rst_t, 3600.0))
                self._mark_route_cooldown(pid, cd, persist=(cd >= 300.0))
        except Exception:
            pass

    async def complete_json(
        self,
        prompt: str,
        max_tokens: int = 550,
        cache_ttl_seconds: int = 86400,
    ) -> Dict[str, Any]:
        cache_key = "llm_v3:" + hashlib.sha256(prompt.encode("utf-8")).hexdigest()[:24]
        if cache_ttl_seconds > 0:
            hit = self.get_cached(cache_key)
            if isinstance(hit, dict) and hit:
                return hit

        if not self.providers:
            self.refresh_providers()
        if not self.providers:
            return {}

        now = time.time()
        n = len(self.providers)
        start_i = ResilientFreeLLMRouter._rr_index % n
        fam_429: Dict[str, int] = {}
        acct_429 = set()

        _deadline = time.monotonic() + 28.0
        async with httpx.AsyncClient(timeout=httpx.Timeout(12.0, connect=4.0)) as client:
            for offset in range(n):
                if offset > 0 and time.monotonic() >= _deadline:
                    break
                prov = self.providers[(start_i + offset) % n]
                pid = prov["id"]
                fam = pid.split("_", 1)[0]
                acct = "_".join(pid.split("_", 2)[:2])
                if fam_429.get(fam, 0) >= 6 or acct in acct_429:
                    continue
                if self._is_route_cooled(pid, time.time()):
                    continue

                headers = {
                    "Authorization": f"Bearer {prov['key']}",
                    "Content-Type": "application/json",
                }
                if "openrouter.ai" in prov["url"]:
                    headers["HTTP-Referer"] = "https://streetai.io"
                    headers["X-Title"] = "Sigma Physical Reality Engine"

                m_low = prov["model"].lower()
                is_reasoning_model = any(tok in m_low for tok in ("gpt-oss", "qwen3", "deepseek", "gemini-3", "o1", "o3"))
                eff_max_tokens = max(max_tokens, 1400) if is_reasoning_model else max_tokens

                body: Dict[str, Any] = {
                    "model": prov["model"],
                    "messages": [{"role": "user", "content": prompt}],
                    "max_tokens": eff_max_tokens,
                    "temperature": 0.0,
                }
                if "openrouter.ai" not in prov["url"] and not is_reasoning_model:
                    body["response_format"] = {"type": "json_object"}

                try:
                    res = await client.post(prov["url"], headers=headers, json=body)

                    if res.status_code == 400 and "response_format" in body:
                        logger.debug(f"LLM {pid} returned 400 with json_object ({res.text[:140]}); retrying plain JSON.")
                        body.pop("response_format", None)
                        body["max_tokens"] = max(eff_max_tokens, 1400)
                        res = await client.post(prov["url"], headers=headers, json=body)

                    if res.status_code == 429:
                        cd_s, is_daily, reason = self._classify_429(res.headers, res.text or "")
                        self._mark_route_cooldown(pid, cd_s, persist=is_daily)
                        fam_429[fam] = fam_429.get(fam, 0) + 1
                        acct_429.add(acct)
                        tag = "DAILY" if is_daily else "RATE"
                        logger.warning(f"LLM provider {pid} hit 429 [{tag}:{reason}]; cooldown {cd_s:.0f}s (persisted={is_daily}).")
                        continue
                    if res.status_code == 404:
                        self._cooldowns[pid] = time.time() + 86400.0
                        logger.warning(f"⚡ LLM provider {pid} returned HTTP 404; disabling 24h.")
                        continue
                    if res.status_code in (401, 403):
                        self._cooldowns[pid] = time.time() + 3600.0
                        continue
                    if res.status_code == 400:
                        err_low = (res.text or "").lower()
                        if any(tok in err_low for tok in ("api key", "api_key_invalid", "invalid_argument")):
                            self._cooldowns[pid] = time.time() + 86400.0
                            logger.warning(f"⚡ LLM provider {pid} has an invalid API key (HTTP 400); disabling 24h.")
                        else:
                            logger.warning(f"⚡ LLM provider {pid} returned HTTP 400: {res.text[:160]}")
                        continue
                    if res.status_code == 200:
                        self._maybe_cooldown_from_headers(pid, res.headers, eff_max_tokens)
                        raw_txt = res.json()["choices"][0]["message"]["content"] or ""
                        parsed = self._extract_json_object(raw_txt)
                        if parsed:
                            ResilientFreeLLMRouter._rr_index = (start_i + offset + 1) % n
                            if cache_ttl_seconds > 0:
                                self.set_cached(cache_key, parsed, cache_ttl_seconds)
                            return parsed
                except Exception as e:
                    logger.debug(f"LLM router failover on {pid}: {e}")

        return {}


class RotatingKeyPool:
    """Thread/async-safe round-robin API key rotator with per-key 429/401 cooldown tracking."""
    def __init__(self, plural_env: str, singular_env: str):
        self.plural_env = plural_env
        self.singular_env = singular_env
        self._keys: List[str] = []
        self._idx: int = 0
        self._cooldowns: Dict[str, float] = {}
        self.reload()

    def reload(self):
        load_dotenv(override=False)
        self._keys = ResilientFreeLLMRouter._parse_multi_keys(self.plural_env, self.singular_env)

    @property
    def count(self) -> int:
        if not self._keys:
            self.reload()
        return len(self._keys)

    def next_key(self) -> Optional[str]:
        if not self._keys:
            self.reload()
        if not self._keys:
            return None
        now = time.time()
        n = len(self._keys)
        for offset in range(n):
            k = self._keys[(self._idx + offset) % n]
            if self._cooldowns.get(k, 0.0) <= now:
                self._idx = (self._idx + offset + 1) % n
                return k
        return None

    def mark_cooldown(self, key: str, seconds: float = 300.0):
        if key:
            self._cooldowns[key] = time.time() + seconds


llm_router = ResilientFreeLLMRouter()
locationiq_pool = RotatingKeyPool("LOCATIONIQ_API_KEYS", "LOCATIONIQ_API_KEY")
wigle_pool = RotatingKeyPool("WIGLE_API_TOKENS", "WIGLE_API_TOKEN")
mapbox_pool = RotatingKeyPool("MAPBOX_ACCESS_TOKENS", "MAPBOX_ACCESS_TOKEN")
overpass_ch_pool = RotatingKeyPool("OVERPASS_CH_API_KEYS", "OVERPASS_CH_API_KEY")
nextgis_pool = RotatingKeyPool("NEXTGIS_API_KEYS", "NEXTGIS_API_KEY")