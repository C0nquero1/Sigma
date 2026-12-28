import os
import re
import json
import math
import html
import time
import httpx
import logging
import asyncio
from urllib.parse import urlparse
from typing import Dict, Any, List, Set, Optional, Tuple
from engine.llm_router import llm_router
from engine.overture_engine import GOOGLE_CONSENT_COOKIES
from engine.sovereign_registry import resolve_commercial_language
from engine.pricing_guard import filter_scraped_prices, is_equipment_contamination

logger = logging.getLogger("StreetAI.PricingScraper")

_FOOD_KEYWORDS = {
    "food", "rice", "oil", "spice", "saffron", "tea", "coffee", "sugar", "flour",
    "bread", "noodle", "noodles", "snack", "grocery", "fruit", "vegetable", "meat",
    "chicken", "fish", "milk", "cheese", "beverage", "drink", "pasta", "cereal",
    "grain", "bean", "packaged", "mchuzi", "mbegu", "mchele", "زعفران",
}

_NON_COMMERCE_HOST_SUBSTRINGS = (
    "wikipedia.org", "wikimedia.org", "youtube.com", "tripadvisor.", "facebook.com",
    "instagram.com", "tiktok.com", "reddit.com", "x.com", "twitter.com",
    "support.microsoft.com", "support.google.com", "chromewebstore.google.com",
    "consent.google.com", "maps.google.com", "play.google.com", "apps.apple.com",
    "trustpilot.com", "contactout.com", "leadiq.com", "grok.com", "grokai.org", "x.ai",
    "punchng.com", "bbc.com", "cnn.com", "onlinecompass.net", "distancecalculator.",
    "angi.com", "thumbtack.com", "rotorooter.com", "cooperplumbing",
    "store.steampowered.com", "store.rockstargames.com", "community.shopify.com",
    "stackexchange.com", "stackoverflow.com", "york-press.gr", "antoineonline.com",
    "xnxx", "xvideos", "pornhub", "onlyfans", "pinterest.", "quora.com", "linkedin.com",
    "imdb.com", "fandom.com", "medium.com", "github.com",
)

_US_ONLY_COMMERCE_DOMAINS = (
    "us.vestiairecollective.com", "vlonelive.com", "amazon.com", "ebay.com",
    "etsy.com", "walmart.com", "target.com", "familydollar.com",
    "bestbuy.com", "homedepot.com", "lowes.com", "macys.com", "nordstrom.com",
)

_DOLLAR_NON_USD_CURRENCIES = {
    "ARS", "MXN", "CLP", "COP", "CAD", "AUD", "NZD", "SGD", "HKD", "TWD", "UYU",
}

_LOCAL_DOLLAR_MARKERS: Dict[str, Tuple[str, ...]] = {
    "ARS": ("ars", "ar$", "$ar", "pesos argentinos", ".com.ar", ".ar/"),
    "MXN": ("mxn", "mx$", "$mx", "pesos mexicanos", ".com.mx", ".mx/"),
    "CLP": ("clp", "cl$", "$cl", "pesos chilenos", ".cl/"),
    "COP": ("cop", "col$", "pesos colombianos", ".com.co", ".co/"),
    "CAD": ("cad", "ca$", "c$", ".ca/"),
    "AUD": ("aud", "au$", "a$", ".com.au", ".au/"),
    "NZD": ("nzd", "nz$", ".co.nz", ".nz/"),
    "SGD": ("sgd", "s$", ".com.sg", ".sg/"),
    "HKD": ("hkd", "hk$", ".com.hk", ".hk/"),
    "TWD": ("twd", "nt$", ".com.tw", ".tw/"),
    "UYU": ("uyu", "$u", ".com.uy", ".uy/"),
}

_NATIVE_PRICE_WORD: Dict[str, str] = {
    "ja": "価格",
    "ko": "가격",
    "zh": "价格",
    "tr": "fiyat",
    "es": "precio",
    "fr": "prix",
    "de": "preis",
    "pt": "preço",
    "it": "prezzo",
    "da": "pris",
    "sv": "pris",
    "no": "pris",
    "ar": "سعر",
    "id": "harga",
    "vi": "giá",
    "th": "ราคา",
}

_GUARANTEED_CURRENCY_SYMBOLS: Dict[str, List[str]] = {
    "JPY": ["¥", "￥", "円"],
    "CNY": ["¥", "￥", "元"],
    "KRW": ["₩", "원"],
    "NGN": ["₦"],
    "EUR": ["€"],
    "GBP": ["£"],
    "TRY": ["₺", "TL"],
    "INR": ["₹", "Rs"],
    "THB": ["฿"],
    "VND": ["₫"],
    "BRL": ["R$"],
    "DKK": ["kr"],
    "SEK": ["kr"],
    "NOK": ["kr"],
}

_CJK_RE = re.compile(r"[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]{2,}")


def _build_product_match_tokens(clean_en: str, clean_native: str) -> Set[str]:
    """Builds resilient match tokens for both space-delimited Latin text and unspaced CJK phrases."""
    tokens: Set[str] = {w.lower() for w in (clean_en.split() + clean_native.split()) if len(w) >= 3}
    for run in _CJK_RE.findall(clean_native or ""):
        tokens.add(run)
        if len(run) >= 3:
            # Capture core noun stems (e.g. クレープ from 原宿クレープ, マスク from シートマスク)
            tokens.add(run[-2:])
            tokens.add(run[-3:])
            tokens.add(run[:2])
            if len(run) >= 4:
                tokens.add(run[-4:])
    return tokens


class AbsolutePhysicalPricingEngine:
    """
    100% Real-Life Universal Pricing & Order-Book Clearing Engine (Zero Simulation).
    - Schema-Priority Retail Extraction: JSON-LD Product/Offer (strict priceCurrency lock) ->
      Microdata/OpenGraph -> visible text fallback gated against bullion/service blogs.
    - Cross-border USD leak guard for non-USD `$` currencies + live FX minimum price floor.
    - Commercial-equipment contamination guard + PPP-scaled sector bounds + log-MAD outlier trim.
    - Observed sold-volume weighting from marketplace listings + strict live-only harmonic clearing
      (UNVERIFIED_REF 0-pt guesses never enter the harmonic ticket denominator).
    - Food-gated & per-currency deduplicated Open Prices receipt proofs (`prices.openfoodfacts.org`).
    - Live commodity exchange futures via Yahoo Finance + optional Twelve Data.
    - World Bank PPP (`PA.NUS.PPPC.RF` + `PA.NUS.PPP / FX`) supporting devalued currencies down to `0.05`.
    """
    _world_countries_cache: Optional[List[Dict[str, Any]]] = None
    _commodity_tick_cache: Dict[str, Tuple[float, float]] = {}
    _open_prices_cache: Dict[str, Tuple[float, List[Dict[str, Any]]]] = {}
    _open_prices_locks: Dict[str, asyncio.Lock] = {}

    COMMODITY_EXCHANGE_TICKERS: Dict[str, Tuple[str, str]] = {
        "gold": ("GC=F", "XAU/USD"),
        "altın": ("GC=F", "XAU/USD"),
        "oro": ("GC=F", "XAU/USD"),
        "ذهب": ("GC=F", "XAU/USD"),
        "silver": ("SI=F", "XAG/USD"),
        "cotton": ("CT=F", "CT"),
        "coffee": ("KC=F", "KC"),
        "rice": ("ZR=F", "ZR"),
        "sugar": ("SB=F", "SB"),
        "copper": ("HG=F", "HG"),
    }

    _NON_RETAIL_PAGE_CUES = (
        "gold price per gram", "today gold rate", "live gold price", "24k gold price",
        "22k gold price", "carpet cleaning price", "dry cleaning price", "halı yıkama",
        "laser cutting service", "cnc cutting service", "price list of cars", "on-road price",
    )

    _AMBIGUOUS_DISTRICT_TO_CITY: Dict[str, str] = {
        "la victoria": "Lima",
        "ojo": "Lagos",
        "isolo": "Lagos",
        "fagge c": "Kano",
        "aba north": "Aba",
        "villa vatteone": "Buenos Aires",
        "providencia": "Santiago",
        "setagaya": "Tokyo",
    }

    def __init__(self):
        self._currency_meta_cache: Dict[str, Tuple[str, List[str]]] = {}
        self.twelvedata_key = os.getenv("TWELVEDATA_API_KEY", "").strip()
        self.browser_headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
        }

    @staticmethod
    def _is_foreign_usd_leak(url: str, text_low: str, curr_up: str, country_code: str) -> bool:
        """
        Blocks US-domain USD `$` listings from leaking into non-USD `$`-denominated currencies
        (e.g., `$100` on `us.vestiairecollective.com` being misparsed as `ARS 100` = $0.06).
        """
        if curr_up not in _DOLLAR_NON_USD_CURRENCIES:
            return False
        parsed = urlparse(url or "")
        host = (parsed.hostname or "").lower()
        cc_low = (country_code or "").lower()
        if not host:
            return False

        # Local country TLD is always safe (e.g. .com.ar, .com.mx, .cl, .com.au)
        if cc_low and (host.endswith(f".{cc_low}") or f".{cc_low}/" in (url or "").lower()):
            return False

        # Block foreign 2-letter ccTLDs (e.g. .com.bd leaking into CAD)
        if re.search(r"\.[a-z]{2}$", host) and host.rsplit(".", 1)[-1] not in ("co", "io", "ai", "me", "tv", "cc"):
            return True

        # Explicit US storefronts or `us.` subdomains
        if host.startswith("us.") or any(host == d or host.endswith(f".{d}") for d in _US_ONLY_COMMERCE_DOMAINS):
            return True

        # Bare `.com` domains must carry explicit local currency markers in URL or text
        if host.endswith(".com"):
            markers = _LOCAL_DOLLAR_MARKERS.get(curr_up, (curr_up.lower(),))
            combined = f"{(url or '').lower()} {text_low}"
            if any(u_cue in combined for u_cue in ("usd", "us$", "u.s. dollar", "ships from united states")):
                return True
            if not any(m in combined for m in markers):
                return True

        return False

    async def _fetch_live_commodity_exchange_tick_usd(
        self, client: httpx.AsyncClient, item_low: str
    ) -> Optional[Dict[str, Any]]:
        matched_key = next((kw for kw in self.COMMODITY_EXCHANGE_TICKERS if kw in item_low), None)
        if not matched_key:
            return None

        yf_sym, td_sym = self.COMMODITY_EXCHANGE_TICKERS[matched_key]
        now = time.time()
        cached = self._commodity_tick_cache.get(yf_sym)
        if cached and (now - cached[0]) < 900:
            return {"commodity": matched_key, "ticker": yf_sym, "exchange_price_usd": cached[1]}

        live_price: Optional[float] = None
        if self.twelvedata_key:
            try:
                r_td = await client.get(
                    "https://api.twelvedata.com/price",
                    params={"symbol": td_sym, "apikey": self.twelvedata_key},
                    timeout=4.0,
                )
                if r_td.status_code == 200 and r_td.json().get("price"):
                    live_price = float(r_td.json()["price"])
            except Exception:
                pass

        if live_price is None:
            try:
                r_yf = await client.get(
                    f"https://query1.finance.yahoo.com/v8/finance/chart/{yf_sym}",
                    params={"interval": "1d", "range": "1d"},
                    timeout=4.0,
                )
                if r_yf.status_code == 200:
                    res_arr = r_yf.json().get("chart", {}).get("result", [])
                    if res_arr:
                        p = res_arr[0].get("meta", {}).get("regularMarketPrice")
                        if p and float(p) > 0:
                            live_price = float(p)
            except Exception:
                pass

        if live_price is not None and live_price > 0:
            self._commodity_tick_cache[yf_sym] = (now, live_price)
            return {"commodity": matched_key, "ticker": yf_sym, "exchange_price_usd": round(live_price, 4)}
        return None

    async def _fetch_open_prices_receipt_proofs(
        self, client: httpx.AsyncClient, curr: str, country_code: str, keywords: List[str]
    ) -> List[float]:
        """Food-gated and per-currency deduplicated Open Prices receipt proofs."""
        kw_clean = [k.lower() for k in keywords if len(k) >= 3]
        if not kw_clean or not any(any(fk in kw for fk in _FOOD_KEYWORDS) for kw in kw_clean):
            return []

        c_up = curr.upper()
        lock = self._open_prices_locks.setdefault(c_up, asyncio.Lock())
        async with lock:
            cached = self._open_prices_cache.get(c_up)
            if cached and (time.time() - cached[0]) < 1800:
                items = cached[1]
            else:
                items = []
                try:
                    res = await client.get(
                        "https://prices.openfoodfacts.org/api/v1/prices",
                        params={"currency": c_up, "size": 50, "order_by": "-date"},
                        timeout=4.5,
                    )
                    if res.status_code == 200:
                        items = res.json().get("items", []) or []
                except Exception as e:
                    logger.debug(f"Open Prices receipt ledger pivot ({c_up}): {e}")
                self._open_prices_cache[c_up] = (time.time(), items)

        receipt_prices: List[float] = []
        cc_up = (country_code or "").upper()
        for it in items:
            price_val = it.get("price")
            if not isinstance(price_val, (int, float)) or price_val <= 0:
                continue
            loc_obj = it.get("location") or {}
            item_cc = str(loc_obj.get("osm_address_country_code") or "").upper()
            if cc_up and item_cc and item_cc != cc_up:
                continue
            prod_obj = it.get("product") or {}
            searchable = " ".join([
                str(prod_obj.get("product_name") or ""),
                str(it.get("product_name") or ""),
                str(it.get("category_tag") or ""),
            ]).lower()
            if any(k in searchable for k in kw_clean):
                receipt_prices.append(round(float(price_val), 2))
        return receipt_prices

    async def _resolve_live_ppp_and_street_parity(
        self, country_code: str, fx_rate_per_usd: float, official_spot_rate: float = 0.0
    ) -> Optional[float]:
        """
        Real World Bank PPP Price Level Ratio (`PA.NUS.PPPC.RF` via `mrnev=1`, with fallback
        to `PA.NUS.PPP / fx_rate_per_usd`). Accepts ratios down to `0.05` for high-inflation/devalued FX.
        Cached 30 days in SQLite under `wb_ppp_v2:`.
        """
        cc = (country_code or "US").strip().upper()
        if cc == "US":
            return 1.0
        if len(cc) != 2:
            return None

        cache_key = f"wb_ppp_v2:{cc}"
        base_ppp = llm_router.get_cached(cache_key)
        if base_ppp is None:
            async with httpx.AsyncClient(timeout=5.0, follow_redirects=True) as client:
                try:
                    r_rf = await client.get(
                        f"https://api.worldbank.org/v2/country/{cc.lower()}/indicator/PA.NUS.PPPC.RF",
                        params={"format": "json", "mrnev": 1},
                    )
                    if r_rf.status_code == 200:
                        payload = r_rf.json()
                        if isinstance(payload, list) and len(payload) > 1 and isinstance(payload[1], list):
                            for entry in payload[1]:
                                val = entry.get("value")
                                if val is not None and 0.05 <= float(val) <= 2.5:
                                    base_ppp = round(float(val), 3)
                                    break
                except Exception:
                    pass

                if base_ppp is None and fx_rate_per_usd > 0:
                    try:
                        r_cf = await client.get(
                            f"https://api.worldbank.org/v2/country/{cc.lower()}/indicator/PA.NUS.PPP",
                            params={"format": "json", "mrnev": 1},
                        )
                        if r_cf.status_code == 200:
                            payload = r_cf.json()
                            if isinstance(payload, list) and len(payload) > 1 and isinstance(payload[1], list):
                                for entry in payload[1]:
                                    val = entry.get("value")
                                    if val is not None and float(val) > 0:
                                        ratio = float(val) / fx_rate_per_usd
                                        if 0.05 <= ratio <= 2.5:
                                            base_ppp = round(ratio, 3)
                                            break
                    except Exception:
                        pass

            if base_ppp is not None:
                llm_router.set_cached(cache_key, base_ppp, ttl_seconds=2592000)

        if not isinstance(base_ppp, (int, float)):
            return None

        fx_spread_mod = 1.0
        if official_spot_rate > 0 and fx_rate_per_usd > 0:
            fx_spread_mod = max(0.85, min(1.35, fx_rate_per_usd / official_spot_rate))
        return round(max(0.05, min(2.5, float(base_ppp) * fx_spread_mod)), 3)

    async def _resolve_live_currency_tokens(
        self, currency_code: str, country_code: str = ""
    ) -> Tuple[str, List[str]]:
        curr = currency_code.upper().strip()
        cc = (country_code or "").upper().strip()
        cache_key = f"curr_tok_v2:{curr}:{cc}"
        if cache_key in self._currency_meta_cache:
            return self._currency_meta_cache[cache_key]

        cached = llm_router.get_cached(cache_key)
        if isinstance(cached, dict) and cached.get("tokens"):
            res_tuple = (str(cached["short_sym"]), list(cached["tokens"]))
            self._currency_meta_cache[cache_key] = res_tuple
            return res_tuple

        tokens: Set[str] = {curr}
        short_symbols: List[str] = []
        for g_sym in _GUARANTEED_CURRENCY_SYMBOLS.get(curr, []):
            tokens.add(g_sym)
            if g_sym not in short_symbols:
                short_symbols.append(g_sym)

        async with httpx.AsyncClient(timeout=4.5, follow_redirects=True) as client:
            try:
                if AbsolutePhysicalPricingEngine._world_countries_cache is None:
                    r_cdn = await client.get("https://cdn.jsdelivr.net/npm/world-countries@latest/countries.json")
                    if r_cdn.status_code == 200 and isinstance(r_cdn.json(), list):
                        AbsolutePhysicalPricingEngine._world_countries_cache = r_cdn.json()
                for c_item in AbsolutePhysicalPricingEngine._world_countries_cache or []:
                    c_dict = c_item.get("currencies", {})
                    if isinstance(c_dict, dict) and curr in c_dict:
                        sym = str(c_dict[curr].get("symbol") or "").strip()
                        if sym and len(sym) <= 5:
                            if not (len(sym) == 1 and sym.isascii() and sym.isalpha()):
                                tokens.add(sym)
                            if sym not in short_symbols and len(sym) <= 4:
                                short_symbols.append(sym)
            except Exception:
                pass

            try:
                sparql = (
                    f'SELECT DISTINCT ?sym ?alt WHERE {{ '
                    f'?curr wdt:P498 "{curr}" . '
                    f'OPTIONAL {{ ?curr wdt:P5061 ?sym . }} '
                    f'OPTIONAL {{ '
                    f'  ?country wdt:P297 "{cc}" ; wdt:P37 ?lang . '
                    f'  ?lang wdt:P424 ?langCode . '
                    f'  ?curr skos:altLabel ?alt . '
                    f'  FILTER((LANG(?alt) = ?langCode || LANG(?alt) = "en") && STRLEN(STR(?alt)) <= 5) '
                    f'}} '
                    f'}} LIMIT 15'
                )
                r_wd = await client.get(
                    "https://query.wikidata.org/sparql",
                    params={"query": sparql, "format": "json"},
                    headers={
                        "Accept": "application/sparql-results+json",
                        "User-Agent": "StreetAI-PricingEngine/9.3 (https://streetai.io; contact@streetai.io) httpx/0.27",
                    },
                )
                if r_wd.status_code == 200:
                    for b in r_wd.json().get("results", {}).get("bindings", []):
                        for field in ("sym", "alt"):
                            val = b.get(field, {}).get("value", "").strip()
                            if val and 1 <= len(val) <= 5 and "'" not in val:
                                if not (len(val) == 1 and val.isascii() and val.isalpha()):
                                    tokens.add(val)
                                if field == "sym" and len(val) <= 4 and val not in short_symbols:
                                    short_symbols.append(val)
            except Exception:
                pass

        short_sym = next(
            (s for s in short_symbols if not (len(s) == 1 and s.isascii() and s.isalpha())),
            curr,
        )
        token_list = sorted(list(tokens), key=len, reverse=True)
        llm_router.set_cached(cache_key, {"short_sym": short_sym, "tokens": token_list}, ttl_seconds=2592000)
        self._currency_meta_cache[cache_key] = (short_sym, token_list)
        return short_sym, token_list

    @staticmethod
    def _strip_scripts_and_tags(raw_html: str) -> str:
        no_scripts = re.sub(
            r"<(script|style|noscript|svg|head)[^>]*>.*?</\1>",
            " ",
            raw_html,
            flags=re.DOTALL | re.IGNORECASE,
        )
        no_tags = re.sub(r"<[^>]+>", " ", no_scripts)
        unesc = html.unescape(no_tags).replace("\xa0", " ").replace("\u202f", " ")
        return re.sub(r"\s+", " ", unesc).strip()

    @staticmethod
    def _parse_localized_number(raw_num_str: str, fx_rate_per_usd: float) -> Optional[float]:
        s = raw_num_str.strip().rstrip(".,;")
        if not s:
            return None
        if re.match(r"^\d{1,3}(?:\.\d{3})+$", s) and (fx_rate_per_usd >= 20.0 or len(s) >= 5):
            s = s.replace(".", "")
        elif "," in s and "." in s:
            if s.rfind(",") > s.rfind("."):
                s = s.replace(".", "").replace(",", ".")
            else:
                s = s.replace(",", "")
        elif "," in s:
            parts = s.split(",")
            if len(parts[-1]) == 2 and len(parts) == 2:
                s = s.replace(",", ".")
            else:
                s = s.replace(",", "")

        try:
            val = float(s)
            if 0.5 < val <= 100_000_000.0 and not (1985 <= val <= 2035):
                return val
        except ValueError:
            return None
        return None

    def _extract_prices_from_text(
        self, text: str, currency_tokens: List[str], fx_rate_per_usd: float
    ) -> List[float]:
        extracted: List[float] = []
        if not currency_tokens or not text:
            return extracted

        num_pat = r"\d[\d.,]*\d|\d+"
        sym_tokens = [re.escape(t) for t in currency_tokens if t and not t.isascii()]
        ascii_tokens = [re.escape(t) for t in currency_tokens if t and t.isascii()]

        # 1. Non-ASCII currency symbols (¥, 円, ₩, 원, ₦, €, £, ₺, ₹, ฿, ₫) — no ASCII space boundary required
        if sym_tokens:
            sym_group = "(?:" + "|".join(sym_tokens) + ")"
            sym_pattern = rf"{sym_group}\s*({num_pat})|({num_pat})\s*{sym_group}"
            for m_tuple in re.findall(sym_pattern, text, flags=re.IGNORECASE):
                raw = m_tuple[0] or m_tuple[1]
                parsed_val = self._parse_localized_number(raw, fx_rate_per_usd)
                if parsed_val is not None:
                    extracted.append(parsed_val)

        # 2. ASCII currency codes/symbols (USD, JPY, NGN, kr, $, R$) — strict boundaries
        if ascii_tokens:
            asc_group = "(?:" + "|".join(ascii_tokens) + ")"
            asc_pattern = rf"(?:^|[\s(/>:;\"']){asc_group}\s*({num_pat})\b|\b({num_pat})\s*{asc_group}(?:[\s.,;)<\"']|$)"
            for m_tuple in re.findall(asc_pattern, text, flags=re.IGNORECASE):
                raw = m_tuple[0] or m_tuple[1]
                parsed_val = self._parse_localized_number(raw, fx_rate_per_usd)
                if parsed_val is not None:
                    extracted.append(parsed_val)

        return extracted

    def _extract_prices_priceghost_4layer(
        self,
        raw_html: str,
        curr: str,
        currency_tokens: List[str],
        fx_rate_per_usd: float = 1.0,
    ) -> List[Tuple[float, int]]:
        """
        Schema-Priority Retail Extractor returning `(price, observed_sold_weight)` pairs:
          - Tier 1: `<script type="application/ld+json">` `@type: Product/Offer` with strict `priceCurrency == curr`.
          - Tier 2: OpenGraph / Microdata (`product:price:amount`, `itemprop="price"`) with currency check.
          - Tier 3 (only if Tier 1 & 2 empty AND page has no bullion/service cues): Visible text native currency regex.
        """
        curr_up = curr.upper()
        tier1_prices: List[Tuple[float, int]] = []
        tier2_prices: List[Tuple[float, int]] = []

        sold_weight = 1
        m_sold = re.search(
            r"\b(\d+(?:\.\d+)?)\s*([kKmM])?\+?\s*(?:sold|terjual|vendidos|bought in past month)\b",
            raw_html[:120000],
            flags=re.IGNORECASE,
        )
        if m_sold:
            sv = float(m_sold.group(1))
            mult = 1000.0 if (m_sold.group(2) or "").lower() == "k" else (1_000_000.0 if (m_sold.group(2) or "").lower() == "m" else 1.0)
            sold_weight = max(1, min(15, int(math.log10(max(10.0, sv * mult)) * 3.0)))

        # Tier 1: Strict JSON-LD Product/Offer traversal
        for m_ld in re.finditer(
            r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
            raw_html,
            flags=re.DOTALL | re.IGNORECASE,
        ):
            try:
                blob = json.loads(m_ld.group(1).strip())
                stack = [blob] if isinstance(blob, dict) else (blob if isinstance(blob, list) else [])
                while stack:
                    node = stack.pop()
                    if isinstance(node, list):
                        stack.extend(node)
                    elif isinstance(node, dict):
                        ntype = str(node.get("@type") or "").lower()
                        p_curr = str(node.get("priceCurrency") or "").upper()
                        if p_curr and p_curr != curr_up:
                            continue
                        is_offer_like = any(t in ntype for t in ("offer", "product")) or bool(p_curr)
                        if is_offer_like:
                            for pk in ("price", "lowPrice", "highPrice"):
                                if pk in node and node[pk] is not None:
                                    pv = self._parse_localized_number(str(node[pk]), fx_rate_per_usd)
                                    if pv is not None:
                                        tier1_prices.append((pv, sold_weight))
                        for v in node.values():
                            if isinstance(v, (dict, list)):
                                stack.append(v)
            except Exception:
                pass

        if tier1_prices:
            return tier1_prices

        # Tier 2: Microdata & OpenGraph structured product tags with currency verification
        for m_json in re.finditer(
            r'(?:"price"|"lowPrice"|"highPrice"|"final_price"|"salePrice"|itemprop\s*=\s*["\']price["\'][^>]{0,40}content|product:price:amount|og:price:amount|data-price)\s*(?:content\s*=\s*|[:=]\s*)["\']?(\d{1,9}(?:[.,]\d{1,3})?)["\']?',
            raw_html,
            flags=re.IGNORECASE,
        ):
            ctx_win = raw_html[max(0, m_json.start() - 220): min(len(raw_html), m_json.end() + 220)]
            cur_m = re.search(
                r'(?:"priceCurrency"|product:price:currency|og:price:currency|itemprop\s*=\s*["\']priceCurrency["\'][^>]{0,30}content)\s*(?:content\s*=\s*|[:=]\s*)["\']([A-Z]{3})["\']',
                ctx_win,
                flags=re.IGNORECASE,
            )
            if cur_m and cur_m.group(1).upper() != curr_up:
                continue
            p_val = self._parse_localized_number(m_json.group(1), fx_rate_per_usd)
            if p_val is not None:
                tier2_prices.append((p_val, sold_weight))

        if tier2_prices:
            return tier2_prices

        # Tier 3: Visible text fallback — strictly gated against bullion tables & service blogs
        vis_text = self._strip_scripts_and_tags(raw_html)
        vis_low = vis_text[:4000].lower()
        if any(cue in vis_low for cue in self._NON_RETAIL_PAGE_CUES):
            return []

        return [(p, 1) for p in self._extract_prices_from_text(vis_text, currency_tokens, fx_rate_per_usd)]

    async def _crawl_relevant_commerce_urls(
        self,
        client: httpx.AsyncClient,
        search_hits: List[Dict[str, str]],
        product_tokens: Set[str],
        country_code: str,
        curr: str,
        currency_tokens: List[str],
        fx_rate_per_usd: float,
        target_item: str = "",
        already_crawled: Optional[Set[str]] = None,
        max_urls: int = 8,
        structured_only: bool = False,
    ) -> List[Dict[str, Any]]:
        """
        Strict relevance-gated crawler: ONLY fetches URLs whose host is not in the non-commerce
        blocklist, passes the non-USD cross-border dollar guard, passes the commercial-equipment
        contamination filter, AND matches at least one product keyword.
        """
        cc_low = (country_code or "").lower()
        curr_up = curr.upper()
        candidate_urls: List[str] = []

        # Prioritize product/shop paths & local ccTLD, cap 2 URLs per host, crawl up to max_urls
        _comm_path_cues = ("/product", "/produit", "/shop", "/p/", "/dp/", "/item", "/acheter", "/buy", "/store", "/catalog", "/collection", "/fashion", "/jewel", "/luxury", "/boutique")
        scored_urls: List[Tuple[int, str, str]] = []
        seen_u: Set[str] = set(already_crawled or set())
        for hit in search_hits:
            url = hit.get("href", "").strip()
            if not url.startswith("http") or url in seen_u:
                continue
            parsed = urlparse(url)
            host = (parsed.hostname or "").lower()
            path_low = (parsed.path or "").lower()
            if not host or any(bad in host for bad in _NON_COMMERCE_HOST_SUBSTRINGS):
                continue
            if any(bad_p in path_low for bad_p in ("/support/", "/help/", "/contact", "/register", "/login", "/privacy", "/terms")):
                continue
            combined_meta = f"{hit.get('title', '')} {hit.get('body', '')} {url}".lower()
            if self._is_foreign_usd_leak(url, combined_meta, curr_up, country_code):
                continue
            if is_equipment_contamination(combined_meta, target_item):
                continue
            url_low = url.lower()
            if any(junk in url_low for junk in (
                "hali-yikama", "yikama", "dry-cleaning", "carpet-cleaning", "cleaning-price",
                "repair-cost", "tamir-fiyat", "imalati_", "laser-cutting", "carbon-fiber",
                "wholesale-saree-markets", "instadahab", "anlikfiyat", "dahabpulse",
                "gold-price", "zigwheels", "hyundaimobil", "otodana", "harga-mobil",
            )):
                continue
            is_finished_jewelry = any(
                k in product_tokens
                for k in ("necklace", "pendant", "chain", "ring", "bracelet", "jewelry", "kolye", "altın", "gold", "silver", "قلادة", "سلسلة")
            )
            if is_finished_jewelry and any(calc in url_low for calc in (
                "gold-rate", "goldrate", "globalgoldrate", "gold-price-today", "current-gold-price",
                "livepriceofgold", "goldbroker", "thegoldprice", "goldprice", "silver-price",
                "/prices/silver", "altin-fiyatlari", "canlialtin", "kuyumaltin", "bullion",
                "spot-price", "calculator", "per-gram", "turkey-gold-price", "egy.gold",
            )):
                continue
            if not structured_only and product_tokens and not any(tok in combined_meta for tok in product_tokens):
                continue
            score = (3 if (cc_low and host.endswith(f".{cc_low}")) else 0) + (2 if any(c in path_low for c in _comm_path_cues) else 0)
            scored_urls.append((score, host, url))
            seen_u.add(url)

        scored_urls.sort(key=lambda x: x[0], reverse=True)
        host_counts: Dict[str, int] = {}
        candidate_urls = []
        for _sc, _h, _u in scored_urls:
            if host_counts.get(_h, 0) >= 2:
                continue
            candidate_urls.append(_u)
            host_counts[_h] = host_counts.get(_h, 0) + 1
            if len(candidate_urls) >= max_urls:
                break

        samples: List[Dict[str, Any]] = []
        if candidate_urls:
            if already_crawled is not None:
                already_crawled.update(candidate_urls)
            tasks = [client.get(u, timeout=6.0) for u in candidate_urls]
            responses = await asyncio.gather(*tasks, return_exceptions=True)
            for p_res in responses:
                if (
                    isinstance(p_res, httpx.Response)
                    and p_res.status_code == 200
                    and p_res.text
                    and "consent.google.com" not in str(p_res.url)
                ):
                    final_url = str(p_res.url)
                    title_m = re.search(r"<title[^>]*>(.*?)</title>", p_res.text[:8000], flags=re.DOTALL | re.IGNORECASE)
                    page_title = html.unescape(title_m.group(1)).strip() if title_m else ""
                    if is_equipment_contamination(f"{page_title} {final_url}", target_item):
                        continue
                    if structured_only and product_tokens and not any(tok in f"{page_title} {final_url}".lower() for tok in product_tokens):
                        continue
                    chunk = p_res.text[:450000]
                    if structured_only:
                        if "application/ld+json" not in chunk.lower() and "product:price:amount" not in chunk.lower() and "og:price:amount" not in chunk.lower():
                            continue
                    weighted_pts = self._extract_prices_priceghost_4layer(
                        chunk, curr, currency_tokens, fx_rate_per_usd
                    )
                    for pv, wt in weighted_pts:
                        for _ in range(min(3, max(1, wt))):
                            samples.append({"price": pv, "title": page_title, "url": final_url, "snippet": ""})
        return samples

    @staticmethod
    def _compute_order_book_clearing_stats(
        ask_prices: List[float], receipt_prices: List[float]
    ) -> Dict[str, Any]:
        all_pts = sorted(ask_prices + receipt_prices)
        if not all_pts:
            return {"clearing_price": 0.0, "p25": 0.0, "p50": 0.0, "p75": 0.0, "spread_pct": 0.0, "verified_count": 0}

        n = len(all_pts)
        q1 = all_pts[n // 4]
        q3 = all_pts[(n * 3) // 4]
        iqr = q3 - q1
        lower = q1 - (1.5 * iqr)
        upper = q3 + (1.5 * iqr)
        filtered = [p for p in all_pts if lower <= p <= upper] or all_pts
        m = len(filtered)

        p25 = round(filtered[m // 4], 2)
        p50 = round(filtered[m // 2], 2)
        p75 = round(filtered[(m * 3) // 4], 2)
        spread_pct = round(((p75 - p25) / max(1e-6, p50)) * 100.0, 1)

        valid_receipts = [p for p in receipt_prices if lower <= p <= upper]
        if valid_receipts:
            rec_med = sorted(valid_receipts)[len(valid_receipts) // 2]
            clearing = round((rec_med * 0.70) + (p50 * 0.30), 2)
        else:
            clearing = round((2.0 * p25 * p50) / max(1e-6, (p25 + p50)), 2) if p25 > 0 else p50

        return {
            "clearing_price": clearing,
            "p25": p25,
            "p50": p50,
            "p75": p75,
            "spread_pct": spread_pct,
            "verified_count": m,
        }

    @classmethod
    def _extract_clean_city_name(cls, location_label: str) -> str:
        parts = [p.strip() for p in location_label.split(",") if p.strip()]
        non_coord_parts = [
            p for p in parts if not re.match(r"^-?\d+(?:\.\d+)?$", p) and any(c.isalpha() for c in p)
        ]
        raw_city = non_coord_parts[-2] if len(non_coord_parts) >= 2 else (non_coord_parts[0] if non_coord_parts else "")
        cleaned = re.sub(
            r"^(?:Special Capital Region of|Metropolitan City of|Province of)\s+",
            "",
            raw_city,
            flags=re.IGNORECASE,
        ).strip()
        return cls._AMBIGUOUS_DISTRICT_TO_CITY.get(cleaned.lower(), cleaned)

    @staticmethod
    def _simplify_product_query(raw_item: str) -> str:
        clean = re.sub(r"\([^)]*\)", " ", raw_item)
        clean = re.sub(r"[\u2010-\u2015,;/]", " ", clean)
        clean = re.sub(
            r"\b(receipt|slip|voucher|withdrawal|transaction|monthly|bill|payment|single|unit|standard|model|size|piece|per|medium|plain|red|custom|made|genuine|packaged|fresh|0\.5kg|2\.5m|10kg|25kg|500g)\b",
            " ",
            clean,
            flags=re.IGNORECASE,
        )
        words = [w for w in clean.split() if len(w) >= 2 and not w.isdigit()]
        return " ".join(words[:3]) if words else "market goods"

    async def _scrape_single_sector_price(
        self,
        search_item: str,
        search_item_native: str,
        location_label: str,
        curr: str,
        short_sym: str,
        currency_tokens: List[str],
        country_code: str = "US",
        fx_rate_per_usd: float = 1.0,
        is_wholesale_band: bool = False,
        sector_emp_anchor: float = 0.0,
        sector_name: str = "",
        ppp_ratio: Optional[float] = None,
    ) -> Dict[str, Any]:
        import random as _random

        city_part = self._extract_clean_city_name(location_label)
        _asc = lambda x: re.sub(r"[\u2010-\u2015\u2212]", "-", str(x or "")).replace("\u2019", "'").replace("\u2018", "'").replace("\u00a0", " ")
        clean_en = self._simplify_product_query(_asc(search_item))
        commercial_lang = resolve_commercial_language(country_code, fallback="en")
        clean_native = (
            clean_en
            if commercial_lang == "en"
            else self._simplify_product_query(_asc(search_item_native or search_item))
        )
        item_low = f"{clean_en} {clean_native}".lower()
        product_tokens = _build_product_match_tokens(clean_en, clean_native)
        native_price_word = _NATIVE_PRICE_WORD.get(commercial_lang, "price")
        native_sym = (_GUARANTEED_CURRENCY_SYMBOLS.get(curr.upper(), [short_sym])[-1]) if commercial_lang in ("ja", "ko", "zh") else short_sym

        if commercial_lang in ("ja", "ko", "zh"):
            q_ddg_native = f"{clean_native} {native_price_word} {native_sym}".strip()
        else:
            q_ddg_native = f"{clean_native} {native_price_word} {city_part} {native_sym}".strip()
        q_ddg_en = f"buy {clean_en} price {city_part} {curr}".strip()

        _buy_cue = {
            "fr": "acheter prix en ligne", "es": "comprar precio online", "pt": "comprar preço online",
            "de": "kaufen preis online", "it": "acquista prezzo online", "nl": "kopen prijs online",
            "tr": "satın al fiyat", "ar": "شراء سعر", "ja": "購入 価格 通販",
            "ko": "구매 가격", "zh": "购买 价格", "en": "buy shop price online",
        }.get(commercial_lang, "buy price online")

        ask_samples: List[Dict[str, Any]] = []
        seen_pairs: Set[Tuple[str, float]] = set()
        crawled_urls: Set[str] = set()
        receipt_candidates: List[float] = []
        exchange_tick: Optional[Dict[str, Any]] = None
        curr_up = curr.upper()
        cc_low = (country_code or "").strip().lower()
        _reg_cc = "uk" if cc_low == "gb" else cc_low
        _reg_lang = {"ja": "jp", "ko": "kr"}.get(commercial_lang, commercial_lang)
        ddgs_region = f"{_reg_cc}-{_reg_lang}" if len(_reg_cc) == 2 and len(_reg_lang) == 2 else "us-en"
        stages_run = 1
        s2_hits_count = 0
        all_hits: List[Dict[str, str]] = []
        _guard_stats: Dict[str, int] = {}

        def _add_sample(price_v: float, title: str, url: str, snippet: str, lo: float, hi: float):
            pv = round(float(price_v or 0.0), 2)
            if not (lo <= pv <= hi):
                return
            key = (url.strip(), pv)
            if key in seen_pairs:
                return
            seen_pairs.add(key)
            ask_samples.append({"price": pv, "title": title, "url": url, "snippet": snippet[:160]})

        def _harvest_hits(hits: List[Dict[str, str]], lo: float, hi: float):
            for hit in hits:
                hit_url = hit.get("href", "").strip()
                snippet_txt = f"{hit.get('title', '')} {hit.get('body', '')}"
                snippet_low = snippet_txt.lower()
                if self._is_foreign_usd_leak(hit_url, snippet_low, curr_up, country_code):
                    continue
                if is_equipment_contamination(f"{hit_url} {snippet_txt}", clean_en):
                    continue
                if product_tokens and not any(tok in snippet_low for tok in product_tokens):
                    continue
                for p_val in self._extract_prices_from_text(snippet_txt, currency_tokens, fx_rate_per_usd):
                    _add_sample(p_val, hit.get("title", ""), hit_url, hit.get("body", ""), lo, hi)

        effective_sector = "wholesale_lot" if is_wholesale_band else (sector_name or search_item)

        async with httpx.AsyncClient(
            timeout=httpx.Timeout(6.5, connect=3.5),
            follow_redirects=True,
            headers=self.browser_headers,
            cookies=GOOGLE_CONSENT_COOKIES,
        ) as client:
            ddg_nat_res, ddg_en_res, rec_res, tick_res = await asyncio.gather(
                llm_router.fast_ddgs_text(q_ddg_native, max_results=12, region=ddgs_region),
                llm_router.fast_ddgs_text(q_ddg_en, max_results=12, region=ddgs_region),
                self._fetch_open_prices_receipt_proofs(
                    client, curr, country_code, clean_en.split() + clean_native.split()
                ),
                self._fetch_live_commodity_exchange_tick_usd(client, item_low),
                return_exceptions=True,
            )

            if isinstance(tick_res, dict):
                exchange_tick = tick_res
                if exchange_tick["ticker"] == "GC=F" and fx_rate_per_usd > 0:
                    gram_local = (exchange_tick["exchange_price_usd"] / 31.1035) * 0.916 * fx_rate_per_usd
                    if sector_emp_anchor < gram_local:
                        sector_emp_anchor = round(gram_local * (20.0 if is_wholesale_band else 4.0), 2)

            fx_floor_local = round(fx_rate_per_usd * 0.35, 2) if fx_rate_per_usd > 0 else 0.5
            if sector_emp_anchor > 0:
                min_local = max(fx_floor_local, 1.0, round(sector_emp_anchor * 0.025, 2))
                max_local = max(min_local * 10.0, round(sector_emp_anchor * 6.0, 2))
            else:
                min_local = max(fx_floor_local, 0.5, round(fx_rate_per_usd * 0.5, 2))
                max_local = max(500.0, round(fx_rate_per_usd * 8_000.0, 2))

            if isinstance(rec_res, list):
                for p_val in rec_res:
                    if min_local <= p_val <= max_local:
                        receipt_candidates.append(round(p_val, 2))

            all_hits: List[Dict[str, str]] = []
            if isinstance(ddg_nat_res, list):
                all_hits.extend(ddg_nat_res)
            if isinstance(ddg_en_res, list):
                all_hits.extend(ddg_en_res)

            # Transient empty-search protection (single jittered retry)
            if not all_hits:
                await asyncio.sleep(0.35 + _random.uniform(0.1, 0.35))
                r1, r2 = await asyncio.gather(
                    llm_router.fast_ddgs_text(f"{clean_native} {native_price_word}", max_results=12, region=ddgs_region),
                    llm_router.fast_ddgs_text(f"buy {clean_en} {curr_up}", max_results=12, region=ddgs_region),
                    return_exceptions=True,
                )
                if isinstance(r1, list): all_hits.extend(r1)
                if isinstance(r2, list): all_hits.extend(r2)

            _harvest_hits(all_hits, min_local, max_local)

            if len(ask_samples) < 6 and all_hits:
                deep_samples = await self._crawl_relevant_commerce_urls(
                    client, all_hits, product_tokens, country_code, curr,
                    currency_tokens, fx_rate_per_usd, target_item=clean_en,
                    already_crawled=crawled_urls, max_urls=8,
                )
                for ds in deep_samples:
                    _add_sample(ds.get("price"), ds.get("title", ""), ds.get("url", ""), ds.get("snippet", ""), min_local, max_local)

            ask_candidates, _guard_stats = filter_scraped_prices(
                ask_samples, sector_name=effective_sector, item_name=clean_en,
                fx_local_per_usd=fx_rate_per_usd, ppp_ratio=ppp_ratio,
            )

            # Stage 2: Country-level native-language ecommerce ladder (drops hyper-local neighborhood noise)
            if len(ask_samples) < 3 or len(ask_candidates) < 2:
                stages_run = 2
                head_words = " ".join(clean_native.split()[:3])
                s2_queries = [
                    f"{clean_native} {_buy_cue} {native_sym}".strip(),
                    f"{head_words} {native_price_word} {curr_up}".strip(),
                ]
                if len(cc_low) == 2 and cc_low not in ("us", "eu", "gb"):
                    s2_queries.append(f"site:.{cc_low} {head_words} {native_price_word}".strip())
                elif cc_low == "gb":
                    s2_queries.append(f"site:.co.uk {head_words} price".strip())
                else:
                    s2_queries.append(f"{clean_en} price shop {curr_up}".strip())

                s2_res = await asyncio.gather(
                    *(llm_router.fast_ddgs_text(q, max_results=12, region=ddgs_region) for q in s2_queries),
                    return_exceptions=True,
                )
                s2_hits: List[Dict[str, str]] = []
                for block in s2_res:
                    if isinstance(block, list):
                        s2_hits.extend(block)
                s2_hits_count = len(s2_hits)
                _harvest_hits(s2_hits, min_local, max_local)
                if s2_hits:
                    s2_deep = await self._crawl_relevant_commerce_urls(
                        client, s2_hits, product_tokens, country_code, curr,
                        currency_tokens, fx_rate_per_usd, target_item=clean_en,
                        already_crawled=crawled_urls, max_urls=8, structured_only=True,
                    )
                    for ds in s2_deep:
                        _add_sample(ds.get("price"), ds.get("title", ""), ds.get("url", ""), ds.get("snippet", ""), min_local, max_local)
                ask_candidates, _guard_stats = filter_scraped_prices(
                    ask_samples, sector_name=effective_sector, item_name=clean_en,
                    fx_local_per_usd=fx_rate_per_usd, ppp_ratio=ppp_ratio,
                )

        stats = self._compute_order_book_clearing_stats(ask_candidates, receipt_candidates)
        stats["receipt_samples"] = len(receipt_candidates)
        stats["exchange_tick"] = exchange_tick
        stats["query_stages_run"] = stages_run
        stats["raw_hits_count"] = len(all_hits) + s2_hits_count
        stats["raw_samples_count"] = len(ask_samples)
        stats["guard_stats"] = _guard_stats
        stats["search_item_used"] = clean_en
        logger.info(
            f"PriceSector [{sector_name} | q='{clean_en}' | stage={stages_run}] "
            f"hits={stats['raw_hits_count']} samples={len(ask_samples)} kept={stats.get('verified_count', 0)} "
            f"receipts={len(receipt_candidates)} guard={_guard_stats} q_en='{q_ddg_en}'"
        )
        return stats

    async def get_absolute_street_price(
        self,
        lat: float,
        lon: float,
        commodity: str,
        currency: str,
        resolved_sku_data: Optional[Dict[str, Any]] = None,
        country_code: str = "US",
        fx_rate_per_usd: float = 1.0,
        empirical_scope: Optional[Dict[str, Any]] = None,
        _allow_ecosystem_fallback: bool = True,
    ) -> Dict[str, Any]:
        curr = currency.upper().strip()
        (short_sym, currency_tokens), ppp_ratio = await asyncio.gather(
            self._resolve_live_currency_tokens(curr, country_code),
            self._resolve_live_ppp_and_street_parity(country_code, fx_rate_per_usd),
        )

        if not resolved_sku_data or "sector_portfolio" not in resolved_sku_data:
            from engine.spatial_product_resolver import SpatialProductResolver
            resolver = SpatialProductResolver()
            resolved_sku_data = await resolver.resolve_market_ground_truth(
                lat, lon, commodity, local_currency=curr, fx_rate_per_usd=fx_rate_per_usd
            )

        portfolio = resolved_sku_data.get("sector_portfolio", [])
        loc_label = resolved_sku_data.get("location_label", f"{lat:.4f},{lon:.4f}")
        scope_mode = resolved_sku_data.get("scope_mode", "LOCATION_ECOSYSTEM")

        emp_stall_ticket = float((empirical_scope or {}).get("typical_stall_ticket_local") or 0.0)
        emp_visitor_spend = float((empirical_scope or {}).get("typical_visitor_spend_local") or 0.0)
        emp_wholesale_ticket = float((empirical_scope or {}).get("wholesale_lot_ticket_local") or 0.0)
        base_emp_ticket = emp_stall_ticket if emp_stall_ticket > 0 else (emp_visitor_spend * 0.58)

        tasks = []
        sector_anchors: List[float] = []
        for s in portfolio:
            is_ws = (
                "WHOLESALE" in str(s.get("trade_band", "")).upper()
                or "BULK" in str(s.get("sector_name", "")).upper()
            )
            specific_sec_ticket = float(s.get("sector_clearing_ticket_local", 0.0) or 0.0)
            if specific_sec_ticket > 0:
                sec_anchor = specific_sec_ticket
            elif is_ws and emp_wholesale_ticket > 0:
                sec_anchor = emp_wholesale_ticket
            else:
                sec_anchor = base_emp_ticket

            sector_anchors.append(sec_anchor)
            s_en = str(s.get("search_item") or s.get("search_query") or commodity)
            s_nat = str(s.get("search_item_native") or s_en)

            tasks.append(
                self._scrape_single_sector_price(
                    search_item=s_en,
                    search_item_native=s_nat,
                    location_label=loc_label,
                    curr=curr,
                    short_sym=short_sym,
                    currency_tokens=currency_tokens,
                    country_code=country_code,
                    fx_rate_per_usd=fx_rate_per_usd,
                    is_wholesale_band=is_ws,
                    sector_emp_anchor=sec_anchor,
                    sector_name=str(s.get("sector_name") or commodity),
                    ppp_ratio=ppp_ratio,
                )
            )
        sector_results = await asyncio.gather(*tasks)

        priced_sectors: List[Dict[str, Any]] = []
        total_verified_points = 0
        total_receipt_samples = 0
        p25_vals: List[float] = []
        p75_vals: List[float] = []
        exchange_ticks: List[Dict[str, Any]] = []

        for sector_meta, stats, sec_anchor in zip(portfolio, sector_results, sector_anchors):
            w = max(0.01, float(sector_meta.get("weight", 1.0)))
            s_item = str(sector_meta.get("search_item") or sector_meta.get("search_query") or commodity)
            scraped_clearing = float(stats.get("clearing_price", 0.0) or 0.0)
            pts = int(stats.get("verified_count", 0) or 0)
            rec_pts = int(stats.get("receipt_samples", 0) or 0)

            if stats.get("exchange_tick"):
                exchange_ticks.append(stats["exchange_tick"])

            if scraped_clearing > 0 and (pts >= 3 or (pts > 0 and rec_pts >= 1)):
                final_sector_price = scraped_clearing
                verified_pts = pts
                is_verified = True
                total_verified_points += pts
                total_receipt_samples += rec_pts
                if stats["p25"] > 0:
                    p25_vals.append(stats["p25"])
                if stats["p75"] > 0:
                    p75_vals.append(stats["p75"])
            elif sec_anchor > 0:
                final_sector_price = round(sec_anchor, 2)
                verified_pts = 0
                is_verified = False
            else:
                final_sector_price = 0.0
                verified_pts = 0
                is_verified = False

            priced_sectors.append({
                "sector_name": sector_meta.get("sector_name", commodity),
                "search_item": s_item,
                "weight": w,
                "median_clearing_price_local": final_sector_price,
                "p25_local": stats["p25"] if is_verified else None,
                "p75_local": stats["p75"] if is_verified else None,
                "order_flow_spread_pct": stats["spread_pct"] if is_verified else None,
                "verified_nodes": verified_pts,
                "raw_nodes": pts,
                "receipt_proofs": rec_pts,
                "is_empirically_verified": is_verified,
            })

        # Guard against single raw-material units pricing below retail unit
        retail_sec = next((s for s in priced_sectors if "STANDARD" in s["sector_name"].upper()), None)
        bulk_sec = next(
            (s for s in priced_sectors if "BULK" in s["sector_name"].upper() or "WHOLESALE" in s["sector_name"].upper()),
            None,
        )
        if (
            retail_sec
            and bulk_sec
            and retail_sec.get("is_empirically_verified")
            and retail_sec["median_clearing_price_local"] > 0
            and 0 < bulk_sec["median_clearing_price_local"] < retail_sec["median_clearing_price_local"]
        ):
            bulk_sec["price_unit_note"] = "SCRAPED_RAW_UNIT_BELOW_RETAIL_EXCLUDED"
            bulk_sec["is_empirically_verified"] = False
            bulk_sec["verified_nodes"] = 0
        total_verified_points = sum(int(x.get("verified_nodes") or 0) for x in priced_sectors if x.get("is_empirically_verified"))

        # WEIGHTED GEOMETRIC CLEARING LOCK (immune to both cheap-item harmonic collapse & low-coverage skew):
        live_priced_sectors = [
            s for s in priced_sectors
            if s.get("is_empirically_verified") and float(s.get("median_clearing_price_local") or 0.0) > 0
        ]
        total_portfolio_w = sum(max(0.01, float(s.get("weight") or 0.0)) for s in priced_sectors) or 1.0
        live_weight_share = sum(max(0.01, float(s.get("weight") or 0.0)) for s in live_priced_sectors) / total_portfolio_w

        blend_sectors = [
            s for s in priced_sectors
            if float(s.get("median_clearing_price_local") or 0.0) > 0
        ]
        unverified_anchored = [s for s in blend_sectors if not s.get("is_empirically_verified")]
        live_geo = 0.0
        if live_priced_sectors:
            lw_sum = sum(float(s["weight"]) for s in live_priced_sectors)
            llog_sum = sum(float(s["weight"]) * math.log(float(s["median_clearing_price_local"])) for s in live_priced_sectors)
            live_geo = round(math.exp(llog_sum / max(1e-6, lw_sum)), 2) if lw_sum > 0 else 0.0
        blend_geo = 0.0
        if blend_sectors:
            bw_sum = sum(float(s["weight"]) for s in blend_sectors)
            blog_sum = sum(float(s["weight"]) * math.log(float(s["median_clearing_price_local"])) for s in blend_sectors)
            blend_geo = round(math.exp(blog_sum / max(1e-6, bw_sum)), 2) if bw_sum > 0 else 0.0

        use_live_only = False
        if live_priced_sectors and not unverified_anchored and live_geo > 0:
            use_live_only = True
        elif (
            live_priced_sectors
            and live_weight_share >= 0.75
            and blend_geo > 0
            and (0.40 <= (live_geo / blend_geo) <= 2.50)
        ):
            use_live_only = True
        elif (
            live_priced_sectors
            and live_weight_share >= 0.50
            and len(live_priced_sectors) >= 2
            and blend_geo > 0
            and (0.40 <= (live_geo / blend_geo) <= 2.50)
        ):
            use_live_only = True

        live_coverage_pct = round((len(live_priced_sectors) / max(1, len(portfolio))) * 100.0, 1)
        min_samples_required = max(12, len(portfolio) * 3)
        min_sectors_ok = (len(live_priced_sectors) >= 2) if len(portfolio) >= 2 else (len(live_priced_sectors) >= 1)
        sample_depth_gate_passed = (total_verified_points >= min_samples_required) and min_sectors_ok
        is_price_empirically_verified = bool(live_priced_sectors) and (live_coverage_pct >= 75.0) and sample_depth_gate_passed
        price_quality_flags: List[str] = []
        dominant_sector: Optional[str] = None
        dominant_sector_share_pct: float = 0.0
        sector_dominance_alert: bool = False
        if live_priced_sectors and total_verified_points >= 10:
            _top_sec = max(live_priced_sectors, key=lambda x: int(x.get("verified_nodes") or 0))
            dominant_sector = str(_top_sec.get("sector_name") or "")
            dominant_sector_share_pct = round((int(_top_sec.get("verified_nodes") or 0) / max(1, total_verified_points)) * 100.0, 1)
            if dominant_sector_share_pct >= 65.0:
                sector_dominance_alert = True
                price_quality_flags.append(f"SECTOR_DOMINANCE:{dominant_sector}={dominant_sector_share_pct}%")
                logger.warning(f"⚠️ Sector sample dominance at {loc_label}: {dominant_sector} holds {dominant_sector_share_pct}% of {total_verified_points} pts")
        price_verification_tier = "FULL_LIVE" if is_price_empirically_verified else ("PARTIAL_LIVE" if live_priced_sectors else "UNVERIFIED_ZERO")
        composite_clearing_price = live_geo if (live_priced_sectors and live_geo > 0) else 0.0
        clearing_method = "LIVE_ONLY_GEOMETRIC_MEAN" if is_price_empirically_verified else ("PARTIAL_LIVE_ONLY_GEOMEAN" if (live_priced_sectors and live_geo > 0) else "UNVERIFIED_ZERO")

        sectors_log = ", ".join(
            f"{s['sector_name']}: {curr} {s['median_clearing_price_local']:,.2f} "
            f"({'LIVE ' + str(s['verified_nodes']) + ' pts' if s['is_empirically_verified'] else 'UNVERIFIED_EXCLUDED ' + str(s.get('raw_nodes', 0)) + ' raw pts'})"
            for s in priced_sectors
        )
        
        if (total_verified_points == 0 or not live_priced_sectors) and scope_mode == "SPECIFIC_COMMODITY" and _allow_ecosystem_fallback:
            logger.info(
                f"🔄 Specific commodity '{commodity}' returned 0 verified listings; falling back to LOCATION_ECOSYSTEM."
            )
            from engine.spatial_product_resolver import SpatialProductResolver
            eco_sku_data = await SpatialProductResolver().resolve_market_ground_truth(
                lat=lat,
                lon=lon,
                requested_commodity="general_merchandise",
                local_currency=curr,
                fx_rate_per_usd=fx_rate_per_usd,
                target_name=loc_label.split(",")[0].strip(),
            )
            return await self.get_absolute_street_price(
                lat=lat,
                lon=lon,
                commodity="general_merchandise",
                currency=curr,
                resolved_sku_data=eco_sku_data,
                country_code=country_code,
                fx_rate_per_usd=fx_rate_per_usd,
                empirical_scope=empirical_scope,
                _allow_ecosystem_fallback=False,
            )

        logger.info(
            f"💵 Physical Price Matrix Locked ({scope_mode} | Live PPP={ppp_ratio} | Live Coverage={live_coverage_pct}% | Verified={is_price_empirically_verified} | Tier={price_verification_tier}): "
            f"{curr} {composite_clearing_price:,.2f} {clearing_method} "
            f"({total_verified_points} verified listings, {total_receipt_samples} OpenPrices receipts | Sectors: [{sectors_log}])"
        )

        return {
            "price": composite_clearing_price,
            "clearing_method": clearing_method,
            "live_only_geomean_local": live_geo,
            "blended_geomean_local": blend_geo,
            "is_price_empirically_verified": is_price_empirically_verified,
            "price_verification_tier": price_verification_tier,
            "currency": curr,
            "world_bank_ppp_price_level_ratio": ppp_ratio,
            "scope_mode": scope_mode,
            "resolved_commodity": resolved_sku_data.get("resolved_sku", commodity),
            "sector_breakdown": priced_sectors,
            "verified_data_points": total_verified_points,
            "sectors_locked": len(live_priced_sectors),
            "sectors_total": len(portfolio),
            "price_quality_flags": price_quality_flags,
            "sector_dominance_alert": sector_dominance_alert,
            "dominant_sector": dominant_sector,
            "dominant_sector_share_pct": dominant_sector_share_pct,
            "min_samples_required": min_samples_required,
            "sample_depth_gate_passed": sample_depth_gate_passed,
            "open_prices_receipt_samples": total_receipt_samples,
            "commodity_exchange_ticks": exchange_ticks,
            "live_data_coverage_pct": live_coverage_pct,
            "basket_price_distribution": {
                "p25_local": round(sum(p25_vals) / len(p25_vals), 2) if p25_vals else None,
                "p50_clearing_local": composite_clearing_price if (total_verified_points > 0 and composite_clearing_price > 0) else None,
                "p75_local": round(sum(p75_vals) / len(p75_vals), 2) if p75_vals else None,
            },
            "provenance": (
                "Schema-Priority JSON-LD/OG Volume-Weighted Extractor + Live-Only Harmonic Clearing + "
                "Open Prices Food Receipts + Live Commodity Futures + World Bank PPP"
            ),
        }