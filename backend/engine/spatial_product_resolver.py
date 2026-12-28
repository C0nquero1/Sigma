import re
import math
import logging
from typing import Dict, Any, List, Optional
from engine.overture_engine import LiveInfrastructureEngine
from engine.llm_router import llm_router
from engine.sovereign_registry import resolve_commercial_language

logger = logging.getLogger("StreetAI.ProductResolver")


def _clean_admin_city(raw_city: str) -> str:
    c = re.sub(
        r"^(?:Special Capital Region of|Metropolitan City of|Federal Capital Territory|Province of|State of|Governorate of)\s+",
        "",
        (raw_city or "").strip(),
        flags=re.IGNORECASE,
    )
    return c.split(",")[0].strip()


class SpatialProductResolver:
    """
    100% Universal Multi-Sector Ecosystem & Native SKU Resolver (Zero Hardcoded Test-Market Hints).
    - Uses `llm_router.fast_ddgs_text` (kills Bing RSS!) + multi-provider `llm_router.complete_json` (3 Groq + 2 Gemini + 2 OpenRouter).
    - Anchors on `{target_name}, {city}, {country}` (omitting hyper-local Nominatim street names like
      `Takkeciler Sokağı` when `target_name` is a named market complex so Grand Bazaar resolves to
      Gold, Carpets, Leather & Ceramics instead of hats/gloves!).
    """

    async def _fetch_live_market_specialty_context(self, market_query: str) -> str:
        clean_q = re.sub(r"^-?\d+\.\d+,-?\d+\.\d+$", "", market_query).strip()
        if not clean_q:
            return ""
        q = f'"{clean_q}" famous for selling main products goods shops'
        rows = await llm_router.fast_ddgs_text(q, max_results=8)
        chunks = [f"{r.get('title', '')}: {r.get('body', '')}" for r in rows if r.get("title") or r.get("body")]
        return " | ".join(chunks)[:2400]

    async def resolve_market_ground_truth(
        self,
        lat: float,
        lon: float,
        requested_commodity: str = "general_merchandise",
        spatial_snapshot: Optional[Dict[str, Any]] = None,
        local_currency: str = "USD",
        fx_rate_per_usd: float = 1.0,
        target_name: str = "",
    ) -> Dict[str, Any]:
        if not spatial_snapshot:
            spatial_snapshot = await LiveInfrastructureEngine.get_coalesced_spatial_snapshot(lat, lon)

        loc_meta = spatial_snapshot.get("location_meta", {})
        city_clean = _clean_admin_city(str(loc_meta.get("city") or ""))
        country_str = str(loc_meta.get("country") or "").strip()
        country_code = str(loc_meta.get("country_code") or "US").upper()
        commercial_lang = resolve_commercial_language(country_code, fallback="en")
        full_loc_label = loc_meta.get("label") or loc_meta.get("display_name") or f"{lat:.4f},{lon:.4f}"

        pois = spatial_snapshot.get("gmaps_pois", [])
        osm_names = spatial_snapshot.get("osm_venue_names", [])
        wiki_geo = spatial_snapshot.get("wikidata_geo_entities", [])

        effective_target = (target_name or "").strip()
        if (not effective_target or re.match(r"^-?\d+\.\d+", effective_target)) and wiki_geo:
            effective_target = wiki_geo[0]["title"]

        # CRITICAL: When a named market complex is queried (e.g. "Grand Bazaar"), use `{target}, {city}, {country}`
        # instead of Nominatim's tiny micro-street (`Takkeciler Sokağı`), preventing sector narrowing!
        if effective_target and not re.match(r"^-?\d+\.\d+", effective_target):
            hub_parts = [p for p in (effective_target, city_clean, country_str) if p]
            hub_search_name = ", ".join(dict.fromkeys(hub_parts))
            display_label = hub_search_name
        else:
            hub_search_name = full_loc_label
            display_label = full_loc_label

        market_specialty_context = await self._fetch_live_market_specialty_context(hub_search_name)

        type_gravity: Dict[str, float] = {}
        poi_evidence: List[str] = []
        for p in pois:
            title = str(p.get("title") or "").strip()
            p_type = str(p.get("type") or "merchant").strip()
            reviews = int(p.get("reviews") or 0)
            gravity = 1.0 + (math.log1p(reviews) if reviews > 0 else 0.0)
            type_gravity[p_type] = round(type_gravity.get(p_type, 0.0) + gravity, 2)
            if title:
                rev_tag = f", {reviews} reviews" if reviews > 0 else ""
                poi_evidence.append(f"{title} [{p_type}{rev_tag}]")

        for name in osm_names[:15]:
            if name not in poi_evidence:
                poi_evidence.append(f"{name} [OSM/LocationIQ/Overture Node]")

        for wg in wiki_geo[:4]:
            wg_title = str(wg.get("title") or "").strip()
            if wg_title:
                poi_evidence.append(f"{wg_title} [Wikimedia Landmark {wg.get('dist_m')}m]")

        clean_req = (requested_commodity or "general_merchandise").replace("_", " ").strip()
        req_low = clean_req.lower()
        is_ecosystem = (
            req_low in (
                "general merchandise", "general", "all", "all sectors", "everything", "market", "cashflow"
            )
            or any(
                cue in req_low
                for cue in ("ecosystem", "retail & consumer", "consumer goods", "street market", " goods hub", " market hub")
            )
            or (bool(effective_target) and effective_target.lower() in req_low and len(req_low.split()) >= 2)
        )

        sorted_empirical_types = sorted(type_gravity.items(), key=lambda x: x[1], reverse=True)
        curr_str = (local_currency or "USD").upper()
        fx_str = f"1 USD = {fx_rate_per_usd:,.2f} {curr_str}"

        if not is_ecosystem:
            prompt = (
                f"Target Commercial Area: {hub_search_name} ({lat}, {lon}) | Country: {country_code} | "
                f"Commercial E-Commerce Language: {commercial_lang} | Currency: {curr_str} ({fx_str})\n"
                f"Live Web Reconnaissance on Area Commerce: {market_specialty_context[:1600]}\n"
                f"Verified Ground Merchants & Landmarks: {'; '.join(poi_evidence[:16])}\n"
                f"Target Commodity Vertical: '{clean_req}'\n\n"
                "Decompose this specific commodity at this exact market into 2 concrete physical SKUs:\n"
                "1. Standard walk-in retail finished product SKU (NOT raw per-gram bullion rate).\n"
                "2. Commercial bulk/wholesale multi-unit lot SKU (always higher total value than a single retail unit).\n"
                "CRITICAL:\n"
                "- 'search_item': 2-3 word concise English product name (no weights/units like '0.5kg' or '2.5m').\n"
                f"- 'search_item_native': 2-3 word product name in ISO language '{commercial_lang}' used on local e-commerce.\n"
                f"- 'sector_clearing_ticket_local': realistic street transaction price in {curr_str} at {fx_str} (or 0.0 if unknown).\n"
                "Return strictly valid JSON:\n"
                "{\n"
                '  "resolved_sku": "Specific localized commodity name",\n'
                '  "sectors": [\n'
                '    {"sector_name": "Standard Unit Trade", "search_item": "2-3 word English item", "search_item_native": "2-3 word local commercial item", "weight": 0.65, "trade_band": "RETAIL_UNIT", "sector_clearing_ticket_local": 0.0},\n'
                '    {"sector_name": "Bulk/Wholesale Lot Trade", "search_item": "2-3 word wholesale lot", "search_item_native": "2-3 word local wholesale lot", "weight": 0.35, "trade_band": "WHOLESALE_LOT", "sector_clearing_ticket_local": 0.0}\n'
                "  ]\n"
                "}"
            )
            scope_mode = "SPECIFIC_COMMODITY"
        else:
            prompt = (
                f"Target Commercial Area: {hub_search_name} ({lat}, {lon}) | Country: {country_code} | "
                f"Commercial E-Commerce Language: {commercial_lang} | Currency: {curr_str} ({fx_str})\n"
                f"Live Web Reconnaissance on Area Commerce: {market_specialty_context[:1800]}\n"
                f"Verified Ground Merchants & Landmarks: {'; '.join(poi_evidence[:18])}\n\n"
                "Decompose the commercial area into up to 6 TRUE dominant real-world retail/product sectors (never call a street/riverwalk/square a Market) "
                "(do NOT narrow a giant market down to a single side alley).\n"
                "CRITICAL:\n"
                "- Name each sector by the real-world physical goods or consumer retail traded there (NOT generic labels like 'Shopping Center', and NEVER include banks, ATMs, financial services, insurance, travel insurance, travel/tourism services, airlines, ticketing, accounting, legal, or real estate offices).\n"
                "- NEVER output wholesale, bulk lot, plumbing/pipe, industrial supply, or unrelated foreign specialty food sectors for a retail high street, mall, or plaza unless explicitly supported by Verified Ground Merchants above or requested directly.\n"
                "- Ground every sector strictly in Verified Ground Merchants & Landmarks and Live Web Reconnaissance above -- NEVER infer ethnicity, cuisine, or goods from the etymology of a street or square name alone.\n"
                "- 'search_item': 2-3 word specific, searchable single retail SKU using plain ASCII characters (NO non-breaking hyphens). NEVER use vague umbrella phrases ('household essentials', 'skincare items', 'casual clothing', 'general items', 'daily essentials', 'fashion items', 'produce') or cheap accessory anchors ('phone case', 'screen protector', 'usb cable', 'charger') — use exact primary e-commerce nouns like 'laundry detergent', 'body lotion', 'cotton t-shirt', 'leather sneakers', 'smartphone', 'fresh apples', or 'basmati rice'.\n"
                f"- 'search_item_native': 2-3 word concrete product name in ISO language '{commercial_lang}' used on local e-commerce/classifieds.\n"
                f"- 'sector_clearing_ticket_local': realistic local street clearing price in {curr_str} at {fx_str} (or 0.0 if unknown).\n"
                "Return strictly valid JSON:\n"
                "{\n"
                '  "resolved_sku": "Descriptive name of the commercial corridor (omit Market unless truly a marketplace)",\n'
                '  "sectors": [\n'
                '    {"sector_name": "Specific Product Sector Name", "search_item": "2-3 word English item", "search_item_native": "2-3 word local commercial item", "weight": 0.35, "trade_band": "ANCHOR_TRADE", "sector_clearing_ticket_local": 0.0}\n'
                "  ]\n"
                "}"
            )
            scope_mode = "LOCATION_ECOSYSTEM"

        parsed_sectors: List[Dict[str, Any]] = []
        resolved_title = clean_req
        _comm_norm = re.sub(r"[^a-z0-9]+", "_", str(clean_req or "general_merchandise").strip().lower()).strip("_") or "general_merchandise"
        _sku_cache_key = f"sku_portfolio_v6:{round(lat, 3)}:{round(lon, 3)}:{str(local_currency or 'USD').upper()}:{_comm_norm}"
        _cached_sku = llm_router.get_cached(_sku_cache_key)
        if isinstance(_cached_sku, dict) and _cached_sku.get("parsed_sectors"):
            resolved_title = str(_cached_sku.get("resolved_title") or clean_req).strip()
            parsed_sectors = list(_cached_sku["parsed_sectors"])
            if _cached_sku.get("scope_mode"):
                scope_mode = str(_cached_sku["scope_mode"])
            data = None
        else:
            data = await llm_router.complete_json(prompt, max_tokens=900, cache_ttl_seconds=86400)
            if not isinstance(data, dict) or not data.get("sectors"):
                logger.warning(f"ProductResolver LLM empty/invalid response at {display_label}; retrying once uncached.")
                data = await llm_router.complete_json(prompt, max_tokens=1100, cache_ttl_seconds=0)
        if data:
            resolved_title = str(data.get("resolved_sku") or clean_req).strip()
            raw_list = data.get("sectors", [])
            if isinstance(raw_list, list) and len(raw_list) > 0:
                _req_low = str(clean_req or "").lower()
                _poi_blob = " ".join(poi_evidence).lower()
                _allow_ws = any(k in _req_low for k in ("wholesale", "bulk", "b2b", "industrial", "plumbing", "pipe"))
                _blocked_sec_terms = (
                    "wholesale corridor", "wholesale general merchandise", "fresh produce wholesale",
                    "bulk goods", "plumbing & home improvement", "british specialty",
                    "travel insurance", "insurance", "travel & tourism", "tourism services",
                    "airlines", "ticketing",
                )
                _filtered_raw = []
                for _cand in raw_list:
                    _sn = str(_cand.get("sector_name") or "").strip().lower()
                    _si = str(_cand.get("search_item") or "").strip().lower()
                    _comb = f"{_sn} {_si}"
                    if scope_mode == "LOCATION_ECOSYSTEM" and not _allow_ws:
                        if any(t in _comb for t in _blocked_sec_terms):
                            logger.info(f"🧹 Dropped noise sector at {display_label}: {_cand.get('sector_name')} ({_cand.get('search_item')})")
                            continue
                        if ("wholesale" in _sn or "bulk " in _comb or "copper pipe" in _comb) and _poi_blob.count("wholesale") < 2 and "plumbing" not in _poi_blob:
                            logger.info(f"🧹 Dropped ungrounded wholesale/pipe sector at {display_label}: {_cand.get('sector_name')}")
                            continue
                    _filtered_raw.append(_cand)
                _use_list = (_filtered_raw or raw_list)[:4]
                w_sum = sum(float(s.get("weight", 0.0) or 0.0) for s in _use_list) or 1.0
                for s in _use_list:
                    _norm_u = lambda x: re.sub(r"[\u2010-\u2015\u2212]", "-", str(x or "")).replace("\u2019", "'").replace("\u2018", "'").replace("\u00a0", " ").strip()
                    s_name = _norm_u(s.get("sector_name"))
                    s_item = _norm_u(s.get("search_item"))
                    s_native = s_item if commercial_lang == "en" else _norm_u(s.get("search_item_native") or s_item)
                    s_ticket = float(s.get("sector_clearing_ticket_local", 0.0) or 0.0)
                    if s_name and s_item:
                        parsed_sectors.append({
                            "sector_name": s_name,
                            "search_item": s_item,
                            "search_item_native": s_native,
                            "weight": round(float(s.get("weight", 0.25)) / w_sum, 3),
                            "trade_band": str(s.get("trade_band") or "COMMERCIAL"),
                            "sector_clearing_ticket_local": round(max(0.0, s_ticket), 2),
                        })

        if data and parsed_sectors:
            llm_router.set_cached(
                _sku_cache_key,
                {
                    "resolved_title": resolved_title,
                    "parsed_sectors": parsed_sectors,
                    "scope_mode": scope_mode,
                },
                ttl_seconds=86400,
            )

        if not parsed_sectors:
            logger.warning(f"ProductResolver fell back to raw commodity '{clean_req}' at {display_label} after retry.")
            parsed_sectors = [{
                "sector_name": clean_req.title(),
                "search_item": clean_req,
                "search_item_native": clean_req,
                "weight": 1.0,
                "trade_band": "SPECIFIC",
                "sector_clearing_ticket_local": 0.0,
            }]

        logger.info(
            f"🌐 Multi-Sector Ecosystem Locked at {display_label}: {resolved_title} | "
            f"Sectors: {[(s['sector_name'], s['weight']) for s in parsed_sectors]}"
        )

        return {
            "scope_mode": scope_mode,
            "resolved_sku": resolved_title,
            "location_label": display_label,
            "empirical_poi_gravity": dict(sorted_empirical_types[:8]),
            "sector_portfolio": parsed_sectors,
        }