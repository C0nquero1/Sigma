import os
import re
import json
import math
import asyncio
import logging
from typing import Optional, Dict, Any, List, Tuple
import httpx
from pydantic import BaseModel, ConfigDict
from engine.llm_router import llm_router, locationiq_pool

logger = logging.getLogger("StreetAI.QueryCompiler")

NOMINATIM_LOCK = asyncio.Lock()
CITY_ANCHOR_CACHE: Dict[str, Tuple[float, float]] = {}
LOCATION_CACHE: Dict[str, Tuple[float, float, Optional[str]]] = {}

HEADERS = {
    "User-Agent": "StreetAI-QueryCompiler/9.4 (https://streetai.io; contact@streetai.io)",
    "Accept-Language": "en-US,en;q=0.9",
}


class SpatialDirective(BaseModel):
    model_config = ConfigDict(extra="allow")
    raw_location_query: str = ""
    inferred_subdistrict: Optional[str] = None
    inferred_city: Optional[str] = None
    country_hint_iso2: Optional[str] = None
    verified_lat: Optional[float] = None
    verified_lon: Optional[float] = None
    h3_resolution: int = 9
    search_radius_km: float = 1.5


class EconomicDirective(BaseModel):
    model_config = ConfigDict(extra="allow")
    primary_commodity: str = "general_merchandise"
    intent_type: str = "cashflow_location"
    target_sector: str = "general_commerce"


class ExecutionPlan(BaseModel):
    model_config = ConfigDict(extra="allow")
    raw_prompt: str = ""
    requires_disambiguation: bool = False
    spatial: SpatialDirective = SpatialDirective()
    economic: EconomicDirective = EconomicDirective()


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2.0) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2.0) ** 2
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


async def _resolve_city_anchor(
    city_name: Optional[str], country_iso2: Optional[str]
) -> Optional[Tuple[float, float]]:
    if not city_name:
        return None
    key = f"city_anchor_v1:{city_name.strip().lower()}_{(country_iso2 or '').strip().lower()}"
    if key in CITY_ANCHOR_CACHE:
        return CITY_ANCHOR_CACHE[key]

    persisted = llm_router.get_cached(key)
    if isinstance(persisted, list) and len(persisted) == 2:
        anchor = (float(persisted[0]), float(persisted[1]))
        CITY_ANCHOR_CACHE[key] = anchor
        return anchor

    # Tier 1: Open-Meteo Global GeoNames City Anchor
    try:
        async with httpx.AsyncClient(timeout=6.0, headers=HEADERS) as client:
            r_om = await client.get(
                "https://geocoding-api.open-meteo.com/v1/search",
                params={"name": city_name, "count": 5, "language": "en", "format": "json"},
            )
            if r_om.status_code == 200:
                for item in r_om.json().get("results", []):
                    cc_item = (item.get("country_code") or "").upper()
                    if country_iso2 and len(country_iso2) == 2 and cc_item and cc_item != country_iso2.upper():
                        continue
                    anchor = (float(item["latitude"]), float(item["longitude"]))
                    CITY_ANCHOR_CACHE[key] = anchor
                    llm_router.set_cached(key, list(anchor), ttl_seconds=2592000)
                    return anchor
    except Exception:
        pass

    # Tier 2: Photon Komoot OSM
    try:
        q_str = f"{city_name}, {country_iso2}" if country_iso2 else city_name
        async with httpx.AsyncClient(timeout=6.0, headers=HEADERS) as client:
            r = await client.get("https://photon.komoot.io/api/", params={"q": q_str, "limit": 1})
            if r.status_code == 200:
                feats = r.json().get("features", [])
                if feats:
                    coords = feats[0].get("geometry", {}).get("coordinates", [])
                    if len(coords) >= 2:
                        anchor = (float(coords[1]), float(coords[0]))
                        CITY_ANCHOR_CACHE[key] = anchor
                        llm_router.set_cached(key, list(anchor), ttl_seconds=2592000)
                        return anchor
    except Exception:
        pass

    # Tier 3: Nominatim OSM
    async with NOMINATIM_LOCK:
        try:
            params: Dict[str, Any] = {"q": city_name, "format": "json", "addressdetails": 1, "limit": 1}
            if country_iso2 and len(country_iso2) == 2:
                params["countrycodes"] = country_iso2.lower()
            async with httpx.AsyncClient(timeout=6.5, headers=HEADERS) as client:
                r = await client.get("https://nominatim.openstreetmap.org/search", params=params)
                await asyncio.sleep(1.0)
                if r.status_code == 200 and r.json():
                    top = r.json()[0]
                    anchor = (float(top["lat"]), float(top["lon"]))
                    CITY_ANCHOR_CACHE[key] = anchor
                    llm_router.set_cached(key, list(anchor), ttl_seconds=2592000)
                    return anchor
        except Exception:
            pass
    return None


async def _pre_verify_physical_location(
    target_query: str,
    city_hint: Optional[str] = None,
    country_iso2: Optional[str] = None,
) -> Optional[Tuple[float, float, Optional[str]]]:
    """
    100% Zero-SerpAPI 4-Tier Live Physical Geocoder (30-day SQLite cached):
      Tier 1: Photon Komoot OSM (city-center proximity & POI-type ranked)
      Tier 1B: LocationIQ Forward Geocoding
      Tier 2: Esri ArcGIS World GeocodeServer (immune to Photon 503 bursts)
      Tier 3: Open-Meteo Global GeoNames
      Tier 4: OpenStreetMap Nominatim
    """
    clean_q = (target_query or "").strip()
    if not clean_q:
        return None

    cache_key = f"geo_v4:{clean_q.lower()}_{(city_hint or '').lower()}_{(country_iso2 or '').lower()}"
    if cache_key in LOCATION_CACHE:
        return LOCATION_CACHE[cache_key]

    persisted = llm_router.get_cached(cache_key)
    if isinstance(persisted, list) and len(persisted) == 3:
        res_tuple = (float(persisted[0]), float(persisted[1]), persisted[2])
        LOCATION_CACHE[cache_key] = res_tuple
        return res_tuple

    city_anchor = await _resolve_city_anchor(city_hint or clean_q, country_iso2)

    def _within_city(lat_c: float, lon_c: float) -> bool:
        if not city_anchor:
            return True
        return _haversine_km(city_anchor[0], city_anchor[1], lat_c, lon_c) <= 65.0

    full_q = clean_q
    if city_hint and city_hint.lower() not in clean_q.lower():
        full_q = f"{clean_q}, {city_hint}"
    full_q_cc = f"{full_q}, {country_iso2.upper()}" if (country_iso2 and len(country_iso2) == 2) else full_q

    def _pick_best_photon_feature(features: list, query_text: str) -> Optional[dict]:
        """
        Ranks Photon OSM candidates so specific markets, streets, and neighborhoods
        near the target city center outrank monuments and distant suburban namesakes.
        """
        if not features:
            return None
        q_low = (query_text or "").lower()
        q_tokens = {
            w for w in re.findall(r"[a-zA-Z0-9\u00C0-\u024F]{3,}", q_low)
            if w not in ("market", "street", "road", "near", "the", "and")
        }
        wants_market = any(k in q_low for k in ("market", "bazaar", "souk", "emporium", "mercato", "pasar", "mall", "plaza"))
        wants_street = any(k in q_low for k in ("street", "road", "rue", "avenida", "calle", "rua", "jalan", "allee", "lane"))

        best_feat = features[0]
        best_score = -999
        for feat in features:
            props = feat.get("properties") or {}
            coords = (feat.get("geometry") or {}).get("coordinates") or []
            osm_key = str(props.get("osm_key") or "").lower()
            osm_val = str(props.get("osm_value") or "").lower()
            name_low = str(props.get("name") or "").lower()
            score = 0

            if q_tokens:
                score += sum(3 for tok in q_tokens if tok in name_low)
            if wants_market and (osm_val in ("marketplace", "mall", "department_store", "commercial", "retail") or osm_key == "shop"):
                score += 8
            if wants_street and osm_key == "highway":
                score += 8
            if osm_val in ("monument", "memorial", "city", "administrative", "county", "state"):
                score -= 5
            if osm_val in ("neighbourhood", "suburb", "quarter", "commercial", "retail"):
                score += 3

            # City-center proximity bonus (prevents suburban street namesakes 20km+ away from winning)
            if city_anchor and len(coords) >= 2:
                d_km = _haversine_km(city_anchor[0], city_anchor[1], float(coords[1]), float(coords[0]))
                if d_km <= 5.0:
                    score += 8
                elif d_km <= 12.0:
                    score += 4
                elif d_km > 25.0:
                    score -= 12
                elif d_km > 18.0:
                    score -= 7

            if score > best_score:
                best_score = score
                best_feat = feat
        return best_feat

    stripped_q = re.sub(r"^(?:calle|avenida|av\.?|rua|rue)\s+", "", clean_q, flags=re.IGNORECASE).strip()
    photon_variants = [full_q, clean_q]
    if stripped_q and stripped_q.lower() != clean_q.lower() and city_hint:
        photon_variants.append(f"{stripped_q}, {city_hint}")
    if city_hint:
        photon_variants.append(city_hint)

    best_distant_fallback: Optional[Tuple[float, float, Optional[str], float, str]] = None

    def _record_or_accept(
        lat_f: float, lon_f: float, cc_val: Optional[str], source_name: str
    ) -> Optional[Tuple[float, float, Optional[str]]]:
        nonlocal best_distant_fallback
        if not _within_city(lat_f, lon_f):
            return None
        d_km = _haversine_km(city_anchor[0], city_anchor[1], lat_f, lon_f) if city_anchor else 0.0
        if not city_anchor or d_km <= 12.0:
            res_tuple = (round(lat_f, 6), round(lon_f, 6), cc_val)
            LOCATION_CACHE[cache_key] = res_tuple
            llm_router.set_cached(cache_key, list(res_tuple), ttl_seconds=2592000)
            logger.info(f"📍 Physical Reality Locked: '{clean_q}' -> ({lat_f:.4f}, {lon_f:.4f}) via {source_name}")
            return res_tuple
        if best_distant_fallback is None or d_km < best_distant_fallback[3]:
            best_distant_fallback = (round(lat_f, 6), round(lon_f, 6), cc_val, d_km, source_name)
        return None

    async with httpx.AsyncClient(timeout=6.5, headers=HEADERS) as client:
        # ------------------------------------------------------------------
        # TIER 1: Photon Komoot OpenStreetMap API (City-Biased & Proximity-Gated)
        # ------------------------------------------------------------------
        for variant in photon_variants:
            if not variant:
                continue
            try:
                photon_params: Dict[str, Any] = {"q": variant, "limit": 8}
                if city_anchor:
                    photon_params["lat"] = round(city_anchor[0], 5)
                    photon_params["lon"] = round(city_anchor[1], 5)
                r = await client.get("https://photon.komoot.io/api/", params=photon_params)
                if r.status_code == 200:
                    valid_feats: List[Dict[str, Any]] = []
                    for feat in r.json().get("features", []) or []:
                        coords = (feat.get("geometry") or {}).get("coordinates") or []
                        props = feat.get("properties") or {}
                        if len(coords) >= 2:
                            lon_f, lat_f = float(coords[0]), float(coords[1])
                            cc_feat = (props.get("countrycode") or country_iso2 or "").upper() or None
                            if country_iso2 and len(country_iso2) == 2 and cc_feat and cc_feat != country_iso2.upper():
                                continue
                            if _within_city(lat_f, lon_f):
                                valid_feats.append(feat)

                    chosen = _pick_best_photon_feature(valid_feats, clean_q)
                    if chosen:
                        coords = chosen["geometry"]["coordinates"]
                        props = chosen.get("properties") or {}
                        lon_f, lat_f = float(coords[0]), float(coords[1])
                        cc_feat = (props.get("countrycode") or country_iso2 or "").upper() or None
                        accepted = _record_or_accept(lat_f, lon_f, cc_feat, "Photon OSM")
                        if accepted:
                            return accepted
            except Exception as e:
                logger.debug(f"Photon geocode pivot ({variant}): {e}")

        # ------------------------------------------------------------------
        # TIER 1B: LocationIQ Forward Geocoding
        # ------------------------------------------------------------------
        liq_key = locationiq_pool.next_key()
        if liq_key:
            for variant in [full_q_cc, full_q, clean_q]:
                if not variant:
                    continue
                try:
                    liq_params: Dict[str, Any] = {
                        "key": liq_key,
                        "q": variant,
                        "format": "json",
                        "addressdetails": 1,
                        "limit": 5,
                    }
                    if country_iso2 and len(country_iso2) == 2:
                        liq_params["countrycodes"] = country_iso2.lower()
                    r_liq = await client.get("https://us1.locationiq.com/v1/search", params=liq_params)
                    if r_liq.status_code == 429:
                        locationiq_pool.mark_cooldown(liq_key, 15.0)
                        liq_key = locationiq_pool.next_key() or liq_key
                        continue
                    if r_liq.status_code == 200 and isinstance(r_liq.json(), list):
                        for item in r_liq.json():
                            lat_f, lon_f = float(item["lat"]), float(item["lon"])
                            cc_item = (item.get("address", {}).get("country_code") or country_iso2 or "").upper() or None
                            accepted = _record_or_accept(lat_f, lon_f, cc_item, "LocationIQ")
                            if accepted:
                                return accepted
                except Exception as e:
                    logger.debug(f"LocationIQ geocode pivot ({variant}): {e}")

        # ------------------------------------------------------------------
        # TIER 2: Esri ArcGIS World GeocodeServer
        # ------------------------------------------------------------------
        for variant in [full_q_cc, full_q, clean_q]:
            if not variant:
                continue
            try:
                arc_params: Dict[str, Any] = {
                    "SingleLine": variant,
                    "maxLocations": 5,
                    "outFields": "Country",
                    "f": "json",
                }
                if city_anchor:
                    arc_params["location"] = f"{city_anchor[1]},{city_anchor[0]}"
                r_arc = await client.get(
                    "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates",
                    params=arc_params,
                )
                if r_arc.status_code == 200:
                    for cand in r_arc.json().get("candidates", []):
                        loc = cand.get("location", {})
                        c_lat, c_lon = loc.get("y"), loc.get("x")
                        if c_lat is not None and c_lon is not None:
                            accepted = _record_or_accept(float(c_lat), float(c_lon), country_iso2, "Esri ArcGIS")
                            if accepted:
                                return accepted
            except Exception as e:
                logger.debug(f"ArcGIS geocode pivot ({variant}): {e}")

        if best_distant_fallback is not None:
            lat_f, lon_f, cc_val, _, src_name = best_distant_fallback
            res_tuple = (lat_f, lon_f, cc_val)
            LOCATION_CACHE[cache_key] = res_tuple
            llm_router.set_cached(cache_key, list(res_tuple), ttl_seconds=2592000)
            logger.info(f"📍 Physical Reality Locked (Extended Metro): '{clean_q}' -> ({lat_f:.4f}, {lon_f:.4f}) via {src_name}")
            return res_tuple

        # ------------------------------------------------------------------
        # TIER 3: Open-Meteo Global GeoNames Spatial Database
        # ------------------------------------------------------------------
        for variant in [clean_q, city_hint]:
            if not variant:
                continue
            try:
                r_om = await client.get(
                    "https://geocoding-api.open-meteo.com/v1/search",
                    params={"name": variant, "count": 5, "language": "en", "format": "json"},
                )
                if r_om.status_code == 200:
                    for item in r_om.json().get("results", []):
                        lat_f, lon_f = float(item["latitude"]), float(item["longitude"])
                        cc_item = (item.get("country_code") or country_iso2 or "").upper() or None
                        if country_iso2 and len(country_iso2) == 2 and cc_item and cc_item != country_iso2.upper():
                            continue
                        if _within_city(lat_f, lon_f):
                            res_tuple = (round(lat_f, 6), round(lon_f, 6), cc_item)
                            LOCATION_CACHE[cache_key] = res_tuple
                            llm_router.set_cached(cache_key, list(res_tuple), ttl_seconds=2592000)
                            logger.info(
                                f"📍 Physical Reality Locked: '{clean_q}' -> ({lat_f:.4f}, {lon_f:.4f}) via GeoNames OSINT"
                            )
                            return res_tuple
            except Exception:
                pass

    # ------------------------------------------------------------------
    # TIER 4: OpenStreetMap Nominatim API
    # ------------------------------------------------------------------
    async with NOMINATIM_LOCK:
        async with httpx.AsyncClient(timeout=7.0, headers=HEADERS) as client:
            for variant in [full_q, clean_q, city_hint]:
                if not variant:
                    continue
                try:
                    params: Dict[str, Any] = {"q": variant, "format": "json", "addressdetails": 1, "limit": 3}
                    if country_iso2 and len(country_iso2) == 2:
                        params["countrycodes"] = country_iso2.lower()
                    r = await client.get("https://nominatim.openstreetmap.org/search", params=params)
                    await asyncio.sleep(1.0)
                    if r.status_code == 200 and isinstance(r.json(), list):
                        for item in r.json():
                            lat_f, lon_f = float(item["lat"]), float(item["lon"])
                            cc_item = (item.get("address", {}).get("country_code") or country_iso2 or "").upper() or None
                            if _within_city(lat_f, lon_f):
                                res_tuple = (round(lat_f, 6), round(lon_f, 6), cc_item)
                                LOCATION_CACHE[cache_key] = res_tuple
                                llm_router.set_cached(cache_key, list(res_tuple), ttl_seconds=2592000)
                                logger.info(
                                    f"📍 Physical Reality Locked: '{clean_q}' -> ({lat_f:.4f}, {lon_f:.4f}) via Nominatim OSM"
                                )
                                return res_tuple
                except Exception:
                    pass

    logger.warning(f"📍 Physical Pre-Verification FAILED: '{clean_q}' could not be resolved across live OSINT tiers.")
    return None


async def compile_user_prompt(
    raw_prompt: str, groq_client: Any = None, active_model: str = "llama-3.3-70b-versatile"
) -> ExecutionPlan:
    """
    Compiles a user prompt into a physically verified ExecutionPlan via `llm_router`
    (cached 24h in SQLite, multi-provider free failover) + 4-tier zero-SerpAPI OSINT geocoding.
    """
    prompt = (
        "Extract the physical target location and economic commodity from the user prompt below.\n"
        f"User Prompt: {raw_prompt}\n\n"
        "Return strictly valid JSON with these exact keys:\n"
        "{\n"
        '  "raw_location_query": "Full market or street location string",\n'
        '  "inferred_subdistrict": "Specific market, neighborhood, or street name",\n'
        '  "inferred_city": "City name",\n'
        '  "country_hint_iso2": "2-letter ISO country code (e.g. TR, NG, AE, IT, IN, KE, EG, ID, ET, PE)",\n'
        '  "primary_commodity": "Specific product requested, or general_merchandise if broad market scan",\n'
        '  "intent_type": "cashflow_location or commodity_pricing"\n'
        "}"
    )

    parsed = await llm_router.complete_json(prompt, max_tokens=260, cache_ttl_seconds=86400)
    if not parsed or not (
        parsed.get("inferred_subdistrict")
        or parsed.get("raw_location_query")
        or parsed.get("inferred_city")
    ):
        raise RuntimeError(f"CRITICAL: All live LLM providers failed to parse prompt: '{raw_prompt}'")

    subdistrict = str(parsed.get("inferred_subdistrict") or parsed.get("raw_location_query") or raw_prompt).strip()
    city = str(parsed.get("inferred_city") or subdistrict).strip()
    cc_iso2 = str(parsed.get("country_hint_iso2") or "").strip().upper() or None
    if cc_iso2 and len(cc_iso2) != 2:
        cc_iso2 = None

    raw_comm = str(parsed.get("primary_commodity") or "general_merchandise").strip()
    if raw_comm.lower() in ("all", "all_sectors", "everything", "none", "null", "market", "cashflow", ""):
        raw_comm = "general_merchandise"

    verified = await _pre_verify_physical_location(subdistrict, city_hint=city, country_iso2=cc_iso2)

    lat_v: Optional[float] = None
    lon_v: Optional[float] = None
    if verified:
        lat_v, lon_v, detected_cc = verified
        if detected_cc and len(detected_cc) == 2:
            cc_iso2 = detected_cc.upper()

    return ExecutionPlan(
        raw_prompt=raw_prompt,
        requires_disambiguation=(lat_v is None or lon_v is None),
        spatial=SpatialDirective(
            raw_location_query=subdistrict,
            inferred_subdistrict=subdistrict,
            inferred_city=city,
            country_hint_iso2=cc_iso2,
            verified_lat=lat_v,
            verified_lon=lon_v,
        ),
        economic=EconomicDirective(
            primary_commodity=raw_comm,
            intent_type=str(parsed.get("intent_type") or "cashflow_location"),
        ),
    )