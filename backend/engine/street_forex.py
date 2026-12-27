import os
import time
import math
import statistics
import httpx
import logging
import asyncio
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any, Tuple
from engine.resilience_bus import EnterpriseResilienceBus
from engine.overture_engine import LiveInfrastructureEngine
from engine.llm_router import llm_router
from engine.sovereign_registry import normalize_currency_code

logger = logging.getLogger("StreetAI.Forex")


def _trim_outliers(prices: List[float]) -> List[float]:
    clean = sorted(p for p in prices if p > 0)
    if len(clean) < 5:
        return clean
    med = clean[len(clean) // 2]
    kept = [p for p in clean if (0.65 * med) <= p <= (1.55 * med)]
    return kept or clean


class LiveStreetForex:
    """
    Real-Time Multi-Source Interbank FX & Two-Sided OTC Orderbook Engine.
    - Interbank spot: parallel median of Open-ER + Frankfurter v2 + Currency-API CDN (15m TTL).
    - OTC orderbooks: two-sided BUY/SELL aggregation across OKX, Binance, and Bybit
      (never Binance-only, so active OKX markets yield live bid/ask spread & OFI).
    """
    _otc_locks: Dict[str, asyncio.Lock] = {}

    def __init__(self, db_ledger=None):
        self.binance_p2p_url = "https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search"
        self.bybit_p2p_url = "https://api2.bybit.com/fiat/otc/item/online"
        self.okx_p2p_url = "https://www.okx.com/v3/c2c/tradingOrders/books"
        self.coingecko_url = "https://api.coingecko.com/api/v3/simple/price"
        self.open_er_url = "https://open.er-api.com/v6/latest/USD"
        self.frankfurter_url = "https://api.frankfurter.dev/v2/rates?base=USD"
        self.cdn_fx_url = (
            "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json"
        )
        self.db_ledger = db_ledger
        self._rate_memory: Dict[str, Tuple[float, float]] = {}
        self.bus = EnterpriseResilienceBus()
        self.headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
            ),
            "Content-Type": "application/json",
            "Accept": "application/json, text/plain, */*",
            "Accept-Language": "en-US,en;q=0.9",
        }

    @staticmethod
    def _get_otc_proxy() -> Optional[str]:
        raw = os.getenv("OTC_PROXY_URL", "").strip()
        if not raw:
            return None
        import logging as _lg, socket as _sk, time as _tm
        from urllib.parse import urlsplit as _us
        _now = _tm.monotonic()
        _pr = getattr(LiveStreetForex, "_otc_proxy_probe", None)
        if _pr and _pr[0] == raw and (_now - _pr[1]) < 60.0:
            return raw if _pr[2] else None
        _u = _us(raw)
        _ok = False
        if _u.hostname and _u.port:
            try:
                with _sk.create_connection((_u.hostname, int(_u.port)), 0.35):
                    _ok = True
            except OSError:
                _ok = False
        LiveStreetForex._otc_proxy_probe = (raw, _now, _ok)
        if not _ok:
            _lg.getLogger("StreetAI.Forex").warning(
                f"OTC_PROXY_URL ({_u.hostname}:{_u.port}) down; using direct."
            )
        return raw if _ok else None

    async def _query_binance_p2p(self, fiat: str, country_code: str = "") -> Dict[str, Any]:
        methods = set()
        buy_prices: List[float] = []
        sell_prices: List[float] = []
        buy_liq = 0.0
        sell_liq = 0.0
        ad_count = 0
        cc_list = (
            [country_code.upper()]
            if (country_code and len(country_code) == 2 and fiat in ("EUR", "USD", "XOF", "XAF"))
            else []
        )
        otc_proxy = self._get_otc_proxy()
        _ckw = {"proxy": otc_proxy} if otc_proxy else {}
        try:
            async with httpx.AsyncClient(timeout=5.5, headers=self.headers, **_ckw) as client:
                async def _fetch_sides(countries_filter: List[str]):
                    return await asyncio.gather(
                        *[
                            client.post(
                                self.binance_p2p_url,
                                json={
                                    "fiat": fiat,
                                    "page": 1,
                                    "rows": 20,
                                    "tradeType": side,
                                    "asset": "USDT",
                                    "countries": countries_filter,
                                    "payTypes": [],
                                    "publisherType": None,
                                },
                            )
                            for side in ("BUY", "SELL")
                        ],
                        return_exceptions=True,
                    )

                responses = await _fetch_sides(cc_list)
                has_ads = any(
                    isinstance(r, httpx.Response)
                    and r.status_code == 200
                    and (r.json().get("data") or [])
                    for r in responses
                )
                if cc_list and not has_ads:
                    responses = await _fetch_sides([])

                for side, res in zip(("BUY", "SELL"), responses):
                    if isinstance(res, Exception) or not isinstance(res, httpx.Response):
                        continue
                    if res.status_code != 200:
                        continue
                    for ad in (res.json().get("data") or []):
                        adv = ad.get("adv", {})
                        p = float(adv.get("price", 0.0) or 0.0)
                        surplus = float(adv.get("surplusAmount", 0.0) or 0.0)
                        if p > 0 and surplus > 0:
                            ad_count += 1
                            if side == "BUY":
                                buy_prices.append(p)
                                buy_liq += surplus * p
                            else:
                                sell_prices.append(p)
                                sell_liq += surplus * p
                        for m in adv.get("tradeMethods", []):
                            ident = m.get("tradeMethodName") or m.get("identifier")
                            if ident:
                                methods.add(str(ident))
        except Exception as e:
            logger.debug(f"Binance P2P degraded for {fiat}: {type(e).__name__}: {e}")

        bp = _trim_outliers(buy_prices)
        sp = _trim_outliers(sell_prices)
        all_p = sorted(bp + sp)
        return {
            "venue": "binance",
            "median_price": round(float(statistics.median(all_p)), 4) if all_p else None,
            "buy_median": round(float(statistics.median(bp)), 4) if bp else None,
            "sell_median": round(float(statistics.median(sp)), 4) if sp else None,
            "buy_liq": round(buy_liq, 2),
            "sell_liq": round(sell_liq, 2),
            "total_liq": round(buy_liq + sell_liq, 2),
            "methods": list(methods),
            "ad_count": ad_count,
        }

    async def _query_bybit_p2p(self, fiat: str) -> Dict[str, Any]:
        methods = set()
        buy_prices: List[float] = []
        sell_prices: List[float] = []
        buy_liq = 0.0
        sell_liq = 0.0
        otc_proxy = self._get_otc_proxy()
        _ckw = {"proxy": otc_proxy} if otc_proxy else {}
        try:
            async with httpx.AsyncClient(timeout=4.0, headers=self.headers, **_ckw) as client:
                res_list = await asyncio.gather(
                    client.post(
                        self.bybit_p2p_url,
                        json={"userId": "", "tokenId": "USDT", "currencyId": fiat,
                              "payment": [], "side": "1", "size": "20", "page": "1", "amount": ""},
                    ),
                    client.post(
                        self.bybit_p2p_url,
                        json={"userId": "", "tokenId": "USDT", "currencyId": fiat,
                              "payment": [], "side": "0", "size": "20", "page": "1", "amount": ""},
                    ),
                    return_exceptions=True,
                )
                for side_tag, res in zip(("SELL", "BUY"), res_list):
                    if isinstance(res, Exception) or not isinstance(res, httpx.Response):
                        continue
                    if res.status_code != 200:
                        continue
                    items = (res.json().get("result") or {}).get("items") or []
                    for item in items:
                        p = float(item.get("price", 0.0) or 0.0)
                        qty = float(item.get("lastQuantity", 0.0) or 0.0)
                        if p > 0 and qty > 0:
                            if side_tag == "BUY":
                                buy_prices.append(p)
                                buy_liq += qty * p
                            else:
                                sell_prices.append(p)
                                sell_liq += qty * p
                        for pm in (item.get("payments") or []):
                            _pm = str(pm or "").strip()
                            if _pm and not _pm.isdigit():
                                methods.add(_pm)
        except Exception as e:
            logger.debug(f"Bybit P2P degraded for {fiat}: {type(e).__name__}: {e}")

        bp = _trim_outliers(buy_prices)
        sp = _trim_outliers(sell_prices)
        all_p = sorted(bp + sp)
        return {
            "venue": "bybit",
            "median_price": round(float(statistics.median(all_p)), 4) if all_p else None,
            "buy_median": round(float(statistics.median(bp)), 4) if bp else None,
            "sell_median": round(float(statistics.median(sp)), 4) if sp else None,
            "buy_liq": round(buy_liq, 2),
            "sell_liq": round(sell_liq, 2),
            "total_liq": round(buy_liq + sell_liq, 2),
            "methods": list(methods),
            "ad_count": len(buy_prices) + len(sell_prices),
        }

    async def _query_okx_p2p(self, fiat: str) -> Dict[str, Any]:
        """Two-sided keyless public OKX P2P orderbook sweep."""
        methods = set()
        buy_prices: List[float] = []
        sell_prices: List[float] = []
        buy_liq = 0.0
        sell_liq = 0.0
        otc_proxy = self._get_otc_proxy()
        _ckw = {"proxy": otc_proxy} if otc_proxy else {}
        hdrs = {"User-Agent": self.headers["User-Agent"], "Accept": "application/json"}
        try:
            async with httpx.AsyncClient(timeout=7.0, headers=hdrs, **_ckw) as client:
                res_list = await asyncio.gather(
                    client.get(
                        self.okx_p2p_url,
                        params={"quoteCurrency": fiat.upper(), "baseCurrency": "USDT",
                                "side": "sell", "paymentMethod": "all", "userType": "all"},
                    ),
                    client.get(
                        self.okx_p2p_url,
                        params={"quoteCurrency": fiat.upper(), "baseCurrency": "USDT",
                                "side": "buy", "paymentMethod": "all", "userType": "all"},
                    ),
                    return_exceptions=True,
                )
                for side_key, res in zip(("sell", "buy"), res_list):
                    if isinstance(res, Exception) or not isinstance(res, httpx.Response):
                        continue
                    if res.status_code != 200:
                        continue
                    body = res.json()
                    data_obj = body.get("data") or {}
                    orders = data_obj.get(side_key) or []
                    for ord_item in orders[:20]:
                        p = float(ord_item.get("price", 0.0) or 0.0)
                        qty = float(ord_item.get("availableAmount", 0.0) or 0.0)
                        if p > 0 and qty > 0:
                            if side_key == "buy":
                                buy_prices.append(p)
                                buy_liq += qty * p
                            else:
                                sell_prices.append(p)
                                sell_liq += qty * p
                        for pm in (ord_item.get("paymentMethods") or []):
                            if pm:
                                methods.add(str(pm))
        except Exception as e:
            logger.debug(f"OKX P2P degraded for {fiat}: {type(e).__name__}: {e}")

        bp = _trim_outliers(buy_prices)
        sp = _trim_outliers(sell_prices)
        all_p = sorted(bp + sp)
        return {
            "venue": "okx",
            "median_price": round(float(statistics.median(all_p)), 4) if all_p else None,
            "buy_median": round(float(statistics.median(bp)), 4) if bp else None,
            "sell_median": round(float(statistics.median(sp)), 4) if sp else None,
            "buy_liq": round(buy_liq, 2),
            "sell_liq": round(sell_liq, 2),
            "total_liq": round(buy_liq + sell_liq, 2),
            "methods": list(methods),
            "ad_count": len(buy_prices) + len(sell_prices),
        }

    async def _fetch_coalesced_otc_books(self, fiat: str, country_code: str) -> Dict[str, Any]:
        f_up = fiat.upper()
        cc_tag = (
            country_code.upper()
            if (country_code and len(country_code) == 2 and f_up in ("EUR", "USD"))
            else "ALL"
        )
        otc_ck = f"otc_book_v3:{f_up}:{cc_tag}"

        cached = llm_router.get_cached(otc_ck)
        if isinstance(cached, dict) and int(cached.get("total_p2p_ads", 0) or 0) > 0:
            return cached

        lock = self._otc_locks.setdefault(otc_ck, asyncio.Lock())
        async with lock:
            cached2 = llm_router.get_cached(otc_ck)
            if isinstance(cached2, dict) and int(cached2.get("total_p2p_ads", 0) or 0) > 0:
                return cached2

            venues = await asyncio.gather(
                self._query_binance_p2p(f_up, country_code),
                self._query_bybit_p2p(f_up),
                self._query_okx_p2p(f_up),
            )
            active_venues = [v for v in venues if v["ad_count"] > 0]
            total_p2p_ads = sum(v["ad_count"] for v in venues)
            p2p_candidates = [v["median_price"] for v in venues if v["median_price"] and v["median_price"] > 0]
            p2p_raw_price = round(float(statistics.median(p2p_candidates)), 4) if p2p_candidates else None
            p2p_book_liquidity = round(sum(v["total_liq"] for v in venues), 2)

            buy_meds = [v["buy_median"] for v in venues if v.get("buy_median")]
            sell_meds = [v["sell_median"] for v in venues if v.get("sell_median")]
            agg_buy_med = float(statistics.median(buy_meds)) if buy_meds else None
            agg_sell_med = float(statistics.median(sell_meds)) if sell_meds else None

            bid_ask_spread_pct = 0.0
            if agg_buy_med and agg_sell_med and min(agg_buy_med, agg_sell_med) > 0:
                bid_ask_spread_pct = round(
                    abs(agg_sell_med - agg_buy_med) / min(agg_buy_med, agg_sell_med) * 100.0, 2
                )

            agg_buy_liq = sum(v["buy_liq"] for v in venues)
            agg_sell_liq = sum(v["sell_liq"] for v in venues)
            ofi_denom = agg_buy_liq + agg_sell_liq
            ofi_imbalance = round((agg_buy_liq - agg_sell_liq) / ofi_denom, 3) if ofi_denom > 0 else 0.0

            p2p_methods: List[str] = []
            for v in venues:
                p2p_methods.extend(v["methods"])
            p2p_methods = list(dict.fromkeys(p2p_methods))

            venue_breakdown = {
                v["venue"]: {"ads": v["ad_count"], "median": v["median_price"], "liq": v["total_liq"]}
                for v in venues
            }
            snapshot = {
                "p2p_raw_price": p2p_raw_price,
                "p2p_book_liquidity": float(p2p_book_liquidity),
                "total_p2p_ads": int(total_p2p_ads),
                "active_venues_count": len(active_venues),
                "venue_breakdown": venue_breakdown,
                "ofi_imbalance": float(ofi_imbalance),
                "bid_ask_spread_pct": float(bid_ask_spread_pct),
                "buy_median": round(agg_buy_med, 4) if agg_buy_med else None,
                "sell_median": round(agg_sell_med, 4) if agg_sell_med else None,
                "p2p_methods": p2p_methods,
                "fetched_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            }
            logger.info(
                f"OTC sweep {f_up}: total={total_p2p_ads} "
                f"(bin={venues[0]['ad_count']}, byb={venues[1]['ad_count']}, okx={venues[2]['ad_count']}) "
                f"spread={bid_ask_spread_pct}% ofi={ofi_imbalance:+.3f}"
            )
            if total_p2p_ads > 0 and p2p_book_liquidity > 0:
                llm_router.set_cached(otc_ck, snapshot, ttl_seconds=300)
            return snapshot

    async def _fetch_institutional_spot_rate(self, fiat: str) -> Tuple[Optional[float], str, Dict[str, Any]]:
        f_up = fiat.upper()
        f_low = fiat.lower()
        now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        if f_up == "USD":
            return 1.0, "USD Sovereign Base", {
                "spot_sources_count": 1, "spot_sources": ["USD_BASE"],
                "fx_fetched_at_utc": now_iso, "fx_age_sec": 0,
            }

        cached = llm_router.get_cached("fx_spot_table_v2")
        if isinstance(cached, dict) and isinstance(cached.get("rates"), dict) and f_up in cached["rates"]:
            val = float(cached["rates"][f_up] or 0.0)
            if val > 0:
                age = int(max(0, time.time() - float(cached.get("ts", time.time()))))
                src_cnt = int(cached.get("source_count", 1))
                return val, f"Median Interbank Spot ({src_cnt} live feeds, {age}s old)", {
                    "spot_sources_count": src_cnt,
                    "spot_sources": cached.get("sources") or [],
                    "fx_fetched_at_utc": cached.get("fetched_at_utc", now_iso),
                    "fx_age_sec": age,
                }

        async with httpx.AsyncClient(timeout=6.5) as client:
            r_er, r_ff, r_cdn = await asyncio.gather(
                client.get(self.open_er_url),
                client.get(self.frankfurter_url),
                client.get(self.cdn_fx_url),
                return_exceptions=True,
            )

        tables: List[Tuple[str, Dict[str, float]]] = []
        if isinstance(r_er, httpx.Response) and r_er.status_code == 200:
            try:
                raw = r_er.json().get("rates") or {}
                t = {k.upper(): float(v) for k, v in raw.items() if v and float(v) > 0}
                if t:
                    tables.append(("open_er", t))
            except Exception:
                pass
        if isinstance(r_ff, httpx.Response) and r_ff.status_code == 200:
            try:
                rows = r_ff.json()
                if isinstance(rows, list):
                    t = {
                        str(x.get("quote", "")).upper(): float(x.get("rate") or 0.0)
                        for x in rows
                        if x.get("quote") and float(x.get("rate") or 0.0) > 0
                    }
                    if t:
                        tables.append(("frankfurter_v2", t))
            except Exception:
                pass
        if isinstance(r_cdn, httpx.Response) and r_cdn.status_code == 200:
            try:
                raw = r_cdn.json().get("usd") or {}
                t = {k.upper(): float(v) for k, v in raw.items() if v and float(v) > 0}
                if t:
                    tables.append(("currency_api_cdn", t))
            except Exception:
                pass

        if tables:
            all_keys = set().union(*[t.keys() for _, t in tables])
            merged: Dict[str, float] = {}
            for k in all_keys:
                vals = [t[k] for _, t in tables if k in t and t[k] > 0]
                if vals:
                    merged[k] = round(float(statistics.median(vals)), 6)
            src_names = [n for n, _ in tables]
            llm_router.set_cached(
                "fx_spot_table_v2",
                {"rates": merged, "sources": src_names, "source_count": len(src_names),
                 "ts": time.time(), "fetched_at_utc": now_iso},
                ttl_seconds=900,
            )
            if f_up in merged and merged[f_up] > 0:
                per_src = [n for n, t in tables if f_up in t]
                return merged[f_up], f"Median Live Interbank Spot ({', '.join(per_src)})", {
                    "spot_sources_count": len(per_src),
                    "spot_sources": per_src,
                    "fx_fetched_at_utc": now_iso,
                    "fx_age_sec": 0,
                }

        try:
            async with httpx.AsyncClient(timeout=6.5) as client:
                res = await client.get(
                    self.coingecko_url,
                    params={"ids": "tether,usd-coin", "vs_currencies": f"{f_low},usd"},
                )
                if res.status_code == 200:
                    data = res.json()
                    rate = float(
                        data.get("tether", {}).get(f_low, 0.0)
                        or data.get("usd-coin", {}).get(f_low, 0.0)
                    )
                    if rate > 0:
                        return rate, "CoinGecko Live Spot Ticker", {
                            "spot_sources_count": 1, "spot_sources": ["coingecko"],
                            "fx_fetched_at_utc": now_iso, "fx_age_sec": 0,
                        }
        except Exception:
            pass

        mem = self._rate_memory.get(f_up)
        if mem:
            age = int(max(0, time.time() - mem[0]))
            return mem[1], f"Stale Memory Spot Cache ({age}s old)", {
                "spot_sources_count": 0, "spot_sources": ["stale_memory"],
                "fx_fetched_at_utc": now_iso, "fx_age_sec": age,
            }

        return None, "", {"spot_sources_count": 0, "spot_sources": [], "fx_fetched_at_utc": now_iso, "fx_age_sec": -1}

    async def get_realtime_rate(
        self,
        country_code: str,
        local_currency: str,
        lat: float,
        lon: float,
        empirical_scope: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        fiat = normalize_currency_code(local_currency, country_code)

        otc_data, (spot_rate, spot_prov, spot_meta), spatial_snapshot = await asyncio.gather(
            self._fetch_coalesced_otc_books(fiat, country_code),
            self._fetch_institutional_spot_rate(fiat),
            LiveInfrastructureEngine.get_coalesced_spatial_snapshot(lat, lon),
        )

        from engine.telco_telemetry import sanitize_cico_rail_names
        local_poi_rails = sanitize_cico_rail_names([
            p["title"]
            for p in spatial_snapshot.get("cico_pois", []) + spatial_snapshot.get("gmaps_pois", [])
            if any(w in str(p.get("type", "")).lower() for w in ("bank", "atm", "financial", "exchange"))
            and p.get("title")
        ], limit=10)
        p2p_clean_methods = sanitize_cico_rail_names(list(otc_data.get("p2p_methods") or []), limit=10)
        discovered_methods = list(dict.fromkeys(local_poi_rails + p2p_clean_methods))

        total_p2p_ads = int(otc_data.get("total_p2p_ads", 0) or 0)
        active_venues = int(otc_data.get("active_venues_count", 0) or 0)
        p2p_raw_price = otc_data.get("p2p_raw_price")
        p2p_book_liquidity = float(otc_data.get("p2p_book_liquidity", 0.0) or 0.0)
        bid_ask_spread_pct = float(otc_data.get("bid_ask_spread_pct", 0.0) or 0.0)
        ofi_imbalance = float(otc_data.get("ofi_imbalance", 0.0) or 0.0)

        otc_vs_spot_pct = 0.0
        if spot_rate and spot_rate > 0 and p2p_raw_price and total_p2p_ads >= 3:
            otc_vs_spot_pct = round(((float(p2p_raw_price) - float(spot_rate)) / float(spot_rate)) * 100.0, 2)

        if fiat == "USD":
            best_rate = 1.0
            if total_p2p_ads >= 4:
                spread_mode = "USD_PARITY_OTC_MONITORED"
                _vs = "s" if active_venues != 1 else ""
                provenance = (
                    f"USD Base Parity (1.00) · USDT/USD Shadow "
                    f"({total_p2p_ads} makers, {active_venues} venue{_vs})"
                )
            else:
                spread_mode = "USD_BASE_PARITY"
                provenance = "USD Base Parity (1.00)"
        elif spot_rate and spot_rate > 0:
            if p2p_raw_price and total_p2p_ads >= 4 and abs(p2p_raw_price - spot_rate) / spot_rate <= 0.35:
                best_rate = round(float(p2p_raw_price), 2)
                spread_mode = "LIVE_MULTI_EXCHANGE_OTC" if active_venues >= 2 else "LIVE_SINGLE_VENUE_OTC"
                provenance = f"Live OTC Orderbook + Interbank Median ({total_p2p_ads} makers, {active_venues} venue{'s' if active_venues != 1 else ''})"
            else:
                best_rate = round(spot_rate, 2)
                spread_mode = "LIVE_INTERBANK_ONLY"
                provenance = f"{spot_prov}"
        elif p2p_raw_price and p2p_raw_price > 0:
            best_rate = round(float(p2p_raw_price), 2)
            spread_mode = "LIVE_OTC_ONLY"
            provenance = f"Live P2P OTC Orderbook ({total_p2p_ads} active market makers)"
        else:
            raise RuntimeError(f"CRITICAL LOSS OF TELEMETRY: All FX & OTC sensors unreachable for {fiat}. Halting.")

        self._rate_memory[fiat] = (time.time(), best_rate)
        official_rounded = round(spot_rate or best_rate, 2)

        logger.info(
            f"FX Locked [{spread_mode}]: 1 USD = {best_rate:,.2f} {fiat} (Spot: {official_rounded:,.2f}, "
            f"OTC/Spot: {otc_vs_spot_pct:+.2f}%, Bid/Ask: {bid_ask_spread_pct}%, OFI: {ofi_imbalance:+.3f}, "
            f"Makers: {total_p2p_ads}, SpotSrcs: {spot_meta.get('spot_sources_count', 0)})"
        )

        return {
            "pair": f"USD/{fiat}",
            "clearing_price": best_rate,
            "street_rate": best_rate,
            "effective_rate": best_rate,
            "official_rate": official_rounded,
            "official_spot_rate": official_rounded,
            "physical_liquidity_available": p2p_book_liquidity,
            "zonal_liquidity_local": p2p_book_liquidity,
            "otc_orderbook_escrow_liquidity_local": p2p_book_liquidity,
            "orderbook_bid_ask_spread_pct": bid_ask_spread_pct,
            "otc_vs_spot_spread_pct": otc_vs_spot_pct,
            "orderbook_ofi_imbalance": ofi_imbalance,
            "active_market_makers_count": total_p2p_ads,
            "active_venues_count": active_venues,
            "venue_breakdown": otc_data.get("venue_breakdown") or {},
            "spread_mode": spread_mode,
            "spot_sources_count": spot_meta.get("spot_sources_count", 0),
            "spot_sources": spot_meta.get("spot_sources") or [],
            "fx_fetched_at_utc": spot_meta.get("fx_fetched_at_utc"),
            "fx_age_sec": spot_meta.get("fx_age_sec", 0),
            "active_networks_detected": discovered_methods,
            "physical_bank_rails": local_poi_rails,
            "p2p_payment_methods": p2p_clean_methods,
            "provenance": provenance,
        }
