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

_MARKET_QUALIFIER_GROUP = (
    r"(?:marketplace|market|bazaar|bazar|souk|souq|mercato|mercado|mercadillo|"
    r"pasar|mall|plaza|arcade|emporium|supermarket|hypermarket|mart|galleria|"
    r"agora|feira|feirinha|hall)"
)
_GENERAL_POI_QUALIFIER_GROUP = (
    r"(?:station|terminal|depot|junction|complex|hub|centre|center|square)"
)
_STREET_QUALIFIER_GROUP = (
    r"(?:street|st\.?|road|rd\.?|avenue|ave\.?|boulevard|blvd\.?|lane|ln\.?|"
    r"drive|dr\.?|parkway|pkwy\.?|highway|hwy\.?|terrace|ter\.?|way|alley|"
    r"allee|rue|calle|avenida|rua|jalan)"
)
_ADDRESS_NUM_PAT = re.compile(
    r"\b(\d{2,6})\s+(?:[nsew]{1,2}\.?\s+)?(?:\d+(?:st|nd|rd|th)|[a-z]+)"
    r"(?:\s+[a-z]+)?\s+(?:street|st\.?|road|rd\.?|avenue|ave\.?|boulevard|"
    r"blvd\.?|lane|ln\.?|drive|dr\.?|parkway|pkwy\.?|way)\b",
    re.IGNORECASE,
)
_CORRIDOR_NOISE_RE = re.compile(
    r"\b(?:retail|commercial|shopping|trade|pedestrian|urban)\s+corridor\b|"
    r"\bcorridor\b",
    re.IGNORECASE,
)
_HIGHWAY_NOISE_VALS = {
    "motorway", "trunk", "motorway_link", "trunk_link", "primary_link",
    "secondary_link", "tertiary_link", "industrial",
}
_PREFIX_POI_GROUP = (
    r"(?:mercado|mercato|mercadillo|souk|souq|bazaar|bazar|plaza|mall|galleria|"
    r"pasar|feira|feirinha|galerie|galeria)"
)

_MARKET_PAT = re.compile(rf"\b{_MARKET_QUALIFIER_GROUP}\b", re.IGNORECASE)
_STREET_PAT = re.compile(rf"\b{_STREET_QUALIFIER_GROUP}\b", re.IGNORECASE)
_POI_QUALIFIER_PAT = re.compile(
    rf"\b(?:{_MARKET_QUALIFIER_GROUP}|{_GENERAL_POI_QUALIFIER_GROUP}|{_STREET_QUALIFIER_GROUP})\b",
    re.IGNORECASE,
)

_BROAD_ADMIN_VALS = {
    "neighbourhood", "neighborhood", "suburb", "quarter", "city", "town",
    "village", "district", "administrative", "county", "state", "municipality",
    "region", "country", "borough", "hamlet", "locality", "subadmin",
    "postal", "postalcode",
}
_NOISE_POI_VALS = {
    "bus_stop", "platform", "station_entrance", "parking", "atm", "toilets",
    "taxi", "pharmacy", "bank", "waste_basket", "bench", "telephone",
}
_NOISE_NAME_PAT = re.compile(
    r"\b(?:bus\s+stop|taxi\s+stand|parking\s+lot|car\s+park|atm|pharmacy|roundabout|footbridge|overpass)\b",
    re.IGNORECASE,
)
_STOP_AND_NOISE_WORDS = {
    "in", "at", "of", "for", "near", "around", "on", "by", "the", "and", "or",
    "to", "from", "with", "is", "are", "was", "were", "a", "an", "my", "this",
    "that", "daily", "hourly", "weekly", "monthly", "cashflow", "cash", "flow",
    "revenue", "sales", "price", "prices", "pricing", "cost", "volume",
    "footfall", "traffic", "data", "report", "scan", "check", "analyze",
    "analyse", "analysis", "estimate", "what", "how", "much", "show", "get",
    "give", "me", "today", "now", "live", "economy", "informal", "velocity",
}
_IGNORED_Q_TOKENS = {
    "marketplace", "market", "bazaar", "bazar", "souk", "souq", "mercato",
    "mercado", "mercadillo", "pasar", "mall", "plaza", "arcade", "emporium",
    "supermarket", "hypermarket", "mart", "galleria", "agora", "feira",
    "feirinha", "hall", "street", "road", "avenue", "boulevard", "lane",
    "drive", "way", "alley", "allee", "rue", "calle", "avenida", "rua",
    "jalan", "near", "the", "and", "for", "city", "town",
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


def _restore_venue_qualifier(
    raw_prompt: str,
    raw_loc_query: str,
    subdistrict: str,
    city: str,
    intent_type: str,
) -> str:
    """
    Deterministic guardrail: prevents LLM extraction from truncating venue nouns
    (e.g., 'Wuse Market' -> 'Wuse', 'Grand Bazaar' -> 'Grand', 'Oxford Street' -> 'Oxford').
    Leaves pure district/city prompts ('Wuse, Abuja', 'Kano') untouched.
    """
    sub = (subdistrict or "").strip()
    pc = (raw_prompt or "").strip()
    m_ap = _ADDRESS_NUM_PAT.search(pc) if pc else None
    rqh = raw_loc_query.split(",", 1)[0].strip() if raw_loc_query else ""
    if m_ap and not _ADDRESS_NUM_PAT.search(sub):
        return rqh if (rqh and _ADDRESS_NUM_PAT.search(rqh) and len(rqh.split()) <= 7) else m_ap.group(0).strip()
    if not sub or _POI_QUALIFIER_PAT.search(sub):
        if rqh and _ADDRESS_NUM_PAT.search(rqh) and not _ADDRESS_NUM_PAT.search(sub) and len(rqh.split()) <= 7:
            return rqh
        return sub

    sub_low = sub.lower()
    city_low = (city or "").strip().lower()
    city_tokens = (
        set(re.findall(r"[a-zA-Z0-9\u00C0-\u024F]{2,}", city_low))
        if city_low and city_low != sub_low
        else set()
    )

    # Check 1: Preserve qualifier if LLM kept it in raw_location_query
    if raw_loc_query:
        head = raw_loc_query.split(",", 1)[0].strip()
        head_words = head.split()
        if (
            1 < len(head_words) <= 6
            and re.search(rf"\b{re.escape(sub)}\b", head, re.IGNORECASE)
            and _POI_QUALIFIER_PAT.search(head)
            and not any(w.lower() in _STOP_AND_NOISE_WORDS for w in head_words)
        ):
            return head

    # Check 2: Recover qualifier tightly attached to subdistrict in raw_prompt
    prompt_text = (raw_prompt or "").strip()
    if not prompt_text:
        return sub

    # Avoid expanding bare city names on long commodity price sentences ("Abuja market prices for rice")
    if sub_low == city_low and intent_type == "commodity_pricing" and len(prompt_text.split()) > 4:
        return sub

    # Suffix pattern: "Wuse Market", "Wuse Zone 5 Market", "Oxford Street"
    suf_group = rf"(?:{_MARKET_QUALIFIER_GROUP}|{_GENERAL_POI_QUALIFIER_GROUP}|{_STREET_QUALIFIER_GROUP})"
    suf_pat = re.compile(
        rf"\b({re.escape(sub)}((?:\s+[A-Za-z0-9\u00C0-\u024F&'\-]+){{0,2}}?)\s+{suf_group})\b",
        re.IGNORECASE,
    )
    for m in suf_pat.finditer(prompt_text):
        mid_words = [w.lower() for w in m.group(2).split() if w.strip()]
        if any(w in _STOP_AND_NOISE_WORDS or w in city_tokens for w in mid_words):
            continue
        candidate = m.group(1).strip()
        if 1 < len(candidate.split()) <= 5:
            return candidate

    # Prefix pattern: "Mercado Central", "Mall of the Emirates", "Souk El Had", "Plaza Mayor"
    pre_pat = re.compile(
        rf"\b({_PREFIX_POI_GROUP}\s+(?:of\s+(?:the\s+)?|de\s+(?:la\s+|los\s+)?|el\s+)?{re.escape(sub)})\b",
        re.IGNORECASE,
    )
    m_pre = pre_pat.search(prompt_text)
    if m_pre:
        candidate = m_pre.group(1).strip()
        if 1 < len(candidate.split()) <= 5:
            return candidate

    return sub


def _extract_query_tokens(q_text: str) -> set:
    q_low = (q_text or "").lower()
    return {
        w for w in re.findall(r"[a-zA-Z0-9\u00C0-\u024F]{3,}", q_low)
        if w not in _IGNORED_Q_TOKENS
    }


def _score_and_classify_candidate(
    primary_name: str,
    full_label: str,
    osm_key: str,
    osm_val: str,
    lat_f: float,
    lon_f: float,
    clean_q: str,
    q_tokens: set,
    wants_market: bool,
    wants_street: bool,
    city_anchor: Optional[Tuple[float, float]],
    arcgis_addr_type: str = "",
    wants_address: bool = False,
    street_number: str = "",
) -> Tuple[int, bool]:
    """
    Scores any geocoder candidate (Photon, LocationIQ, ArcGIS, Nominatim) and returns
    (score, is_specific_poi_match). Prevents district polygons and bus stops/ATMs
    from outranking or short-circuiting real markets/malls/streets.
    """
    q_low = (clean_q or "").lower().strip()
    n_low = (primary_name or "").lower().strip()
    full_low = (full_label or n_low).lower().strip()
    k_low = (osm_key or "").lower().strip()
    v_low = (osm_val or "").lower().strip()
    arc_low = (arcgis_addr_type or "").lower().strip()

    score = 0
    tok_hits = sum(1 for tok in q_tokens if tok in n_low) if q_tokens else 0
    full_tok_hits = sum(1 for tok in q_tokens if tok in full_low) if q_tokens else 0
    has_q_tok = (not q_tokens) or (tok_hits > 0)

    if n_low and n_low == q_low:
        score += 12
    elif q_low and q_low in n_low:
        score += 7

    score += tok_hits * 4
    if tok_hits == 0 and full_tok_hits > 0:
        score += full_tok_hits

    has_market_noun = bool(_MARKET_PAT.search(n_low))
    has_street_noun = bool(_STREET_PAT.search(n_low))
    has_any_poi_noun = bool(_POI_QUALIFIER_PAT.search(n_low))
    is_broad_admin = (v_low in _BROAD_ADMIN_VALS) or (
        arc_low in ("locality", "subadmin", "admin", "postal", "postalcode")
    )

    # Penalize ancillary micro-objects unless user explicitly asked for them
    if (
        v_low in _NOISE_POI_VALS
        and not re.search(rf"\b{re.escape(v_low.replace('_', ' '))}\b", q_low)
    ):
        score -= 8
    if _NOISE_NAME_PAT.search(n_low) and not _NOISE_NAME_PAT.search(q_low):
        score -= 8

    if wants_market:
        if has_q_tok and v_low in ("marketplace", "mall", "department_store", "supermarket"):
            score += 10
        elif has_q_tok and (v_low in ("commercial", "retail") or k_low == "shop"):
            score += 5
        if has_q_tok and has_market_noun:
            score += 10
        if is_broad_admin and not has_market_noun:
            score -= 10
    elif wants_street:
        if has_q_tok and k_low == "highway" and v_low not in _NOISE_POI_VALS:
            score += 10
        if has_q_tok and has_street_noun:
            score += 6
        if is_broad_admin:
            score -= 8
    else:
        if v_low in ("neighbourhood", "neighborhood", "suburb", "quarter", "commercial", "retail"):
            score += 3

    if v_low in ("monument", "memorial", "city", "administrative", "county", "state"):
        score -= 5
    if v_low in _HIGHWAY_NOISE_VALS:
        score -= 14

    has_exact_addr_num = bool(
        street_number and re.search(rf"\b{re.escape(street_number)}\b", full_low)
    )
    if wants_address:
        if has_exact_addr_num:
            score += 18
        else:
            score -= 15
        if arc_low in ("pointaddress", "streetaddress", "subaddress"):
            score += 14
        elif arc_low in ("poi", "streetname") and has_exact_addr_num:
            score += 6
        elif is_broad_admin:
            score -= 18

    if city_anchor:
        d_km = _haversine_km(city_anchor[0], city_anchor[1], lat_f, lon_f)
        if d_km <= 5.0:
            score += 8
        elif d_km <= 12.0:
            score += 4
        elif d_km <= 25.0 and wants_address and has_exact_addr_num:
            score += 2
        elif d_km > 35.0:
            score -= 12
        elif d_km > 25.0 and not (wants_address and has_exact_addr_num):
            score -= 8

    # Classify whether this candidate is truly a specific POI/address match
    is_specific = False
    if v_low in _HIGHWAY_NOISE_VALS:
        is_specific = False
    elif wants_address:
        if is_broad_admin:
            is_specific = False
        elif arc_low in ("pointaddress", "streetaddress", "subaddress") and (has_exact_addr_num or has_q_tok):
            is_specific = True
        elif has_exact_addr_num and has_q_tok:
            is_specific = True
        else:
            is_specific = False
    elif wants_market:
        if _NOISE_NAME_PAT.search(n_low) and not _NOISE_NAME_PAT.search(q_low):
            is_specific = False
        elif v_low in _NOISE_POI_VALS and not re.search(rf"\b{re.escape(v_low.replace('_', ' '))}\b", q_low):
            is_specific = False
        elif is_broad_admin and not has_market_noun:
            is_specific = False
        elif not has_q_tok:
            is_specific = False
        elif (
            v_low in ("marketplace", "mall", "department_store", "supermarket", "retail", "commercial")
            or has_market_noun
            or (arc_low == "poi" and has_any_poi_noun)
        ):
            is_specific = True
    elif wants_street:
        if not has_q_tok or is_broad_admin:
            is_specific = False
        elif (k_low == "highway" and v_low not in _NOISE_POI_VALS and v_low not in _HIGHWAY_NOISE_VALS) or has_street_noun or arc_low in ("streetname", "pointaddress", "streetaddress"):
            is_specific = True
    else:
        if (
            has_q_tok
            and not is_broad_admin
            and v_low not in _NOISE_POI_VALS
            and not (_NOISE_NAME_PAT.search(n_low) and not _NOISE_NAME_PAT.search(q_low))
        ):
            is_specific = True

    return score, is_specific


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
    100% Zero-SerpAPI 4-Tier Live Physical Geocoder (30-day SQLite cached for exact POI locks;
    1-hour cached for broad district fallbacks so temporary API misses never pin a district):
      Tier 1: Photon Komoot OSM (city-center proximity & POI-type ranked)
      Tier 1B: LocationIQ Forward Geocoding (POI-ranked)
      Tier 2: Esri ArcGIS World GeocodeServer (POI-ranked)
      Tier 4: OpenStreetMap Nominatim (POI-ranked, runs before broad district fallback)
      Tier 3: Open-Meteo Global GeoNames (last resort city/town fallback)
    """
    clean_q = (target_query or "").strip()
    if not clean_q:
        return None

    cache_key = f"geo_v8:{clean_q.lower()}_{(city_hint or '').lower()}_{(country_iso2 or '').lower()}"
    if cache_key in LOCATION_CACHE:
        return LOCATION_CACHE[cache_key]

    persisted = llm_router.get_cached(cache_key)
    if isinstance(persisted, list) and len(persisted) == 3:
        res_tuple = (float(persisted[0]), float(persisted[1]), persisted[2])
        LOCATION_CACHE[cache_key] = res_tuple
        return res_tuple

    city_anchor = await _resolve_city_anchor(city_hint or clean_q, country_iso2)
    q_low = clean_q.lower()
    addr_match = _ADDRESS_NUM_PAT.search(clean_q)
    street_num = addr_match.group(1) if addr_match else ""
    wants_address = bool(street_num)
    clean_no_corridor = re.sub(r"\s{2,}", " ", _CORRIDOR_NOISE_RE.sub("", clean_q)).strip(" ,.-")
    q_tokens = _extract_query_tokens(clean_no_corridor or clean_q)
    wants_market = bool(_MARKET_PAT.search(q_low))
    wants_street = bool(_STREET_PAT.search(q_low)) or wants_address
    is_poi_query = wants_market or wants_street or wants_address

    def _within_city(lat_c: float, lon_c: float) -> bool:
        if not city_anchor:
            return True
        return _haversine_km(city_anchor[0], city_anchor[1], lat_c, lon_c) <= 65.0

    full_q = clean_q
    if city_hint and city_hint.lower() not in clean_q.lower():
        full_q = f"{clean_q}, {city_hint}"
    full_q_cc = f"{full_q}, {country_iso2.upper()}" if (country_iso2 and len(country_iso2) == 2) else full_q

    def _dedupe(items: List[Optional[str]]) -> List[str]:
        out: List[str] = []
        seen = set()
        for it in items:
            s = (it or "").strip()
            if s and s.lower() not in seen:
                seen.add(s.lower())
                out.append(s)
        return out

    stripped_q = re.sub(r"^(?:calle|avenida|av\.?|rua|rue)\s+", "", clean_q, flags=re.IGNORECASE).strip()
    no_corr_full = (
        f"{clean_no_corridor}, {city_hint}"
        if (clean_no_corridor and city_hint and city_hint.lower() not in clean_no_corridor.lower())
        else clean_no_corridor
    )
    no_corr_cc = (
        f"{no_corr_full}, {country_iso2.upper()}"
        if (no_corr_full and country_iso2 and len(country_iso2) == 2)
        else no_corr_full
    )
    poi_variants = _dedupe([
        no_corr_full if (clean_no_corridor and clean_no_corridor.lower() != clean_q.lower()) else None,
        clean_no_corridor if (clean_no_corridor and clean_no_corridor.lower() != clean_q.lower()) else None,
        full_q,
        clean_q,
        f"{stripped_q}, {city_hint}" if (stripped_q and stripped_q.lower() != clean_q.lower() and city_hint) else None,
    ])
    full_variants_cc = _dedupe([no_corr_cc, no_corr_full, full_q_cc, full_q, clean_q])

    # Tuple format: (lat, lon, cc_val, d_km, source_name, score)
    best_distant_poi: Optional[Tuple[float, float, Optional[str], float, str, int]] = None
    best_broad_fallback: Optional[Tuple[float, float, Optional[str], float, str, int]] = None
    best_distant_fallback: Optional[Tuple[float, float, Optional[str], float, str, int]] = None

    def _better(cur, cand) -> bool:
        if cur is None:
            return True
        return (cand[5], -cand[3]) > (cur[5], -cur[3])

    def _commit(lat_f: float, lon_f: float, cc_val: Optional[str], source_name: str, ttl: int, tag: str = "") -> Tuple[float, float, Optional[str]]:
        res_tuple = (round(lat_f, 6), round(lon_f, 6), cc_val)
        LOCATION_CACHE[cache_key] = res_tuple
        llm_router.set_cached(cache_key, list(res_tuple), ttl_seconds=ttl)
        suffix = f" [{tag}]" if tag else ""
        logger.info(f"📍 Physical Reality Locked: '{clean_q}' -> ({lat_f:.4f}, {lon_f:.4f}) via {source_name}{suffix}")
        return res_tuple

    def _record_or_accept(
        lat_f: float,
        lon_f: float,
        cc_val: Optional[str],
        source_name: str,
        score: int = 0,
        is_specific_poi: bool = True,
    ) -> Optional[Tuple[float, float, Optional[str]]]:
        nonlocal best_distant_poi, best_broad_fallback, best_distant_fallback
        if not _within_city(lat_f, lon_f):
            return None
        d_km = _haversine_km(city_anchor[0], city_anchor[1], lat_f, lon_f) if city_anchor else 0.0
        cand = (round(lat_f, 6), round(lon_f, 6), cc_val, d_km, source_name, score)
        accept_radius_km = 30.0 if (wants_address and score >= 16) else 12.0
        if is_specific_poi:
            if not city_anchor or d_km <= accept_radius_km:
                return _commit(lat_f, lon_f, cc_val, source_name, ttl=2592000, tag="ADDR" if wants_address else ("POI" if is_poi_query else ""))
            if _better(best_distant_poi, cand):
                best_distant_poi = cand
            return None
        if not city_anchor or d_km <= 12.0:
            if _better(best_broad_fallback, cand):
                best_broad_fallback = cand
        else:
            if _better(best_distant_fallback, cand):
                best_distant_fallback = cand
        return None

    async with httpx.AsyncClient(timeout=6.5, headers=HEADERS) as client:
        # ------------------------------------------------------------------
        # TIER 0 (Numbered Street Addresses Only): Esri ArcGIS Rooftop Pin
        # ------------------------------------------------------------------
        if wants_address:
            for variant in full_variants_cc[:3]:
                try:
                    arc_p: Dict[str, Any] = {
                        "SingleLine": variant,
                        "maxLocations": 6,
                        "outFields": "Country,Addr_type,Match_addr",
                        "f": "json",
                    }
                    if city_anchor:
                        arc_p["location"] = f"{city_anchor[1]},{city_anchor[0]}"
                    r_a0 = await client.get(
                        "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates",
                        params=arc_p,
                    )
                    if r_a0.status_code == 200:
                        scored_a0 = []
                        for cand in r_a0.json().get("candidates", []):
                            loc = cand.get("location", {})
                            c_lat, c_lon = loc.get("y"), loc.get("x")
                            if c_lat is None or c_lon is None:
                                continue
                            lat_f, lon_f = float(c_lat), float(c_lon)
                            if not _within_city(lat_f, lon_f):
                                continue
                            attrs = cand.get("attributes") or {}
                            match_addr = str(attrs.get("Match_addr") or cand.get("address") or "")
                            addr_type = str(attrs.get("Addr_type") or "")
                            prim = match_addr.split(",", 1)[0].strip()
                            sc, spec = _score_and_classify_candidate(
                                primary_name=prim,
                                full_label=match_addr,
                                osm_key="",
                                osm_val="",
                                lat_f=lat_f,
                                lon_f=lon_f,
                                clean_q=clean_q,
                                q_tokens=q_tokens,
                                wants_market=wants_market,
                                wants_street=wants_street,
                                city_anchor=city_anchor,
                                arcgis_addr_type=addr_type,
                                wants_address=wants_address,
                                street_number=street_num,
                            )
                            scored_a0.append((spec, sc, lat_f, lon_f, addr_type))
                        scored_a0.sort(key=lambda x: (1 if x[0] else 0, x[1]), reverse=True)
                        if scored_a0 and scored_a0[0][0] and scored_a0[0][1] >= 16:
                            _, sc0, lat0, lon0, at0 = scored_a0[0]
                            accepted = _record_or_accept(
                                lat0, lon0, country_iso2, f"Esri ArcGIS ({at0})", score=sc0, is_specific_poi=True
                            )
                            if accepted:
                                return accepted
                except Exception as e:
                    logger.debug(f"ArcGIS Tier-0 address pivot ({variant}): {e}")

        # ------------------------------------------------------------------
        # TIER 1: Photon Komoot OpenStreetMap API (City-Biased & POI-Ranked)
        # ------------------------------------------------------------------
        _ABBR_MAP = {
            r"\bmkt\b": "market",
            r"\bst\b": "street",
            r"\brd\b": "road",
            r"\bave\b": "avenue",
            r"\bsq\b": "square",
            r"\bjct\b": "junction",
        }
        _expanded_variants = []
        for _v in poi_variants:
            _ev = _v
            for _pat, _rep in _ABBR_MAP.items():
                _ev = re.sub(_pat, _rep, _ev, flags=re.IGNORECASE)
            if _ev != _v:
                _expanded_variants.append(_ev)
        photon_variants = _dedupe(poi_variants + _expanded_variants) if is_poi_query else _dedupe(poi_variants + _expanded_variants + [city_hint])
        for variant in photon_variants:
            try:
                photon_params: Dict[str, Any] = {"q": variant, "limit": 10}
                if city_anchor:
                    photon_params["lat"] = round(city_anchor[0], 5)
                    photon_params["lon"] = round(city_anchor[1], 5)
                r = await client.get("https://photon.komoot.io/api/", params=photon_params)
                if r.status_code == 200:
                    scored_feats = []
                    for feat in r.json().get("features", []) or []:
                        coords = (feat.get("geometry") or {}).get("coordinates") or []
                        props = feat.get("properties") or {}
                        if len(coords) < 2:
                            continue
                        lon_f, lat_f = float(coords[0]), float(coords[1])
                        cc_feat = (props.get("countrycode") or country_iso2 or "").upper() or None
                        if country_iso2 and len(country_iso2) == 2 and cc_feat and cc_feat != country_iso2.upper():
                            continue
                        if not _within_city(lat_f, lon_f):
                            continue
                        sc, spec = _score_and_classify_candidate(
                            primary_name=str(props.get("name") or ""),
                            full_label=f"{props.get('name') or ''} {props.get('street') or ''} {props.get('district') or ''} {props.get('city') or ''}",
                            osm_key=str(props.get("osm_key") or ""),
                            osm_val=str(props.get("osm_value") or ""),
                            lat_f=lat_f,
                            lon_f=lon_f,
                            clean_q=clean_q,
                            q_tokens=q_tokens,
                            wants_market=wants_market,
                            wants_street=wants_street,
                            city_anchor=city_anchor,
                            wants_address=wants_address,
                            street_number=street_num,
                        )
                        scored_feats.append((spec, sc, lat_f, lon_f, cc_feat))
                    scored_feats.sort(key=lambda x: (1 if x[0] else 0, x[1]), reverse=True)
                    if scored_feats:
                        spec, sc, lat_f, lon_f, cc_feat = scored_feats[0]
                        accepted = _record_or_accept(lat_f, lon_f, cc_feat, "Photon OSM", score=sc, is_specific_poi=spec)
                        if accepted:
                            return accepted
            except Exception as e:
                logger.debug(f"Photon geocode pivot ({variant}): {e}")

        # ------------------------------------------------------------------
        # TIER 1B: LocationIQ Forward Geocoding (POI-Ranked)
        # ------------------------------------------------------------------
        liq_key = locationiq_pool.next_key()
        if liq_key:
            for variant in full_variants_cc:
                try:
                    liq_params: Dict[str, Any] = {
                        "key": liq_key,
                        "q": variant,
                        "format": "json",
                        "addressdetails": 1,
                        "limit": 6,
                    }
                    if country_iso2 and len(country_iso2) == 2:
                        liq_params["countrycodes"] = country_iso2.lower()
                    r_liq = await client.get("https://us1.locationiq.com/v1/search", params=liq_params)
                    if r_liq.status_code == 429:
                        locationiq_pool.mark_cooldown(liq_key, 15.0)
                        liq_key = locationiq_pool.next_key() or liq_key
                        continue
                    if r_liq.status_code == 200 and isinstance(r_liq.json(), list):
                        scored_liq = []
                        for item in r_liq.json():
                            lat_f, lon_f = float(item["lat"]), float(item["lon"])
                            if not _within_city(lat_f, lon_f):
                                continue
                            cc_item = (item.get("address", {}).get("country_code") or country_iso2 or "").upper() or None
                            disp = str(item.get("display_name") or "")
                            prim = disp.split(",", 1)[0].strip()
                            sc, spec = _score_and_classify_candidate(
                                primary_name=prim,
                                full_label=disp,
                                osm_key=str(item.get("class") or ""),
                                osm_val=str(item.get("type") or ""),
                                lat_f=lat_f,
                                lon_f=lon_f,
                                clean_q=clean_q,
                                q_tokens=q_tokens,
                                wants_market=wants_market,
                                wants_street=wants_street,
                                city_anchor=city_anchor,
                                wants_address=wants_address,
                                street_number=street_num,
                            )
                            scored_liq.append((spec, sc, lat_f, lon_f, cc_item))
                        scored_liq.sort(key=lambda x: (1 if x[0] else 0, x[1]), reverse=True)
                        if scored_liq:
                            spec, sc, lat_f, lon_f, cc_item = scored_liq[0]
                            accepted = _record_or_accept(lat_f, lon_f, cc_item, "LocationIQ", score=sc, is_specific_poi=spec)
                            if accepted:
                                return accepted
                except Exception as e:
                    logger.debug(f"LocationIQ geocode pivot ({variant}): {e}")

        # ------------------------------------------------------------------
        # TIER 2: Esri ArcGIS World GeocodeServer (POI-Ranked)
        # ------------------------------------------------------------------
        for variant in full_variants_cc:
            try:
                arc_params: Dict[str, Any] = {
                    "SingleLine": variant,
                    "maxLocations": 6,
                    "outFields": "Country,Addr_type,Match_addr",
                    "f": "json",
                }
                if city_anchor:
                    arc_params["location"] = f"{city_anchor[1]},{city_anchor[0]}"
                r_arc = await client.get(
                    "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates",
                    params=arc_params,
                )
                if r_arc.status_code == 200:
                    scored_arc = []
                    for cand in r_arc.json().get("candidates", []):
                        loc = cand.get("location", {})
                        c_lat, c_lon = loc.get("y"), loc.get("x")
                        if c_lat is None or c_lon is None:
                            continue
                        lat_f, lon_f = float(c_lat), float(c_lon)
                        if not _within_city(lat_f, lon_f):
                            continue
                        attrs = cand.get("attributes") or {}
                        match_addr = str(attrs.get("Match_addr") or cand.get("address") or "")
                        addr_type = str(attrs.get("Addr_type") or "")
                        prim = match_addr.split(",", 1)[0].strip()
                        sc, spec = _score_and_classify_candidate(
                            primary_name=prim,
                            full_label=match_addr,
                            osm_key="",
                            osm_val="",
                            lat_f=lat_f,
                            lon_f=lon_f,
                            clean_q=clean_q,
                            q_tokens=q_tokens,
                            wants_market=wants_market,
                            wants_street=wants_street,
                            city_anchor=city_anchor,
                            arcgis_addr_type=addr_type,
                            wants_address=wants_address,
                            street_number=street_num,
                        )
                        scored_arc.append((spec, sc, lat_f, lon_f))
                    scored_arc.sort(key=lambda x: (1 if x[0] else 0, x[1]), reverse=True)
                    if scored_arc:
                        spec, sc, lat_f, lon_f = scored_arc[0]
                        accepted = _record_or_accept(lat_f, lon_f, country_iso2, "Esri ArcGIS", score=sc, is_specific_poi=spec)
                        if accepted:
                            return accepted
            except Exception as e:
                logger.debug(f"ArcGIS geocode pivot ({variant}): {e}")

    # ------------------------------------------------------------------
    # TIER 4: OpenStreetMap Nominatim API (runs BEFORE broad district fallback)
    # ------------------------------------------------------------------
    nom_variants = poi_variants if is_poi_query else _dedupe(poi_variants + [city_hint])
    async with NOMINATIM_LOCK:
        async with httpx.AsyncClient(timeout=7.0, headers=HEADERS) as client:
            for variant in nom_variants:
                try:
                    params: Dict[str, Any] = {"q": variant, "format": "json", "addressdetails": 1, "limit": 5}
                    if country_iso2 and len(country_iso2) == 2:
                        params["countrycodes"] = country_iso2.lower()
                    r = await client.get("https://nominatim.openstreetmap.org/search", params=params)
                    await asyncio.sleep(1.0)
                    if r.status_code == 200 and isinstance(r.json(), list):
                        scored_nom = []
                        for item in r.json():
                            lat_f, lon_f = float(item["lat"]), float(item["lon"])
                            if not _within_city(lat_f, lon_f):
                                continue
                            cc_item = (item.get("address", {}).get("country_code") or country_iso2 or "").upper() or None
                            disp = str(item.get("display_name") or "")
                            prim = str(item.get("name") or disp.split(",", 1)[0]).strip()
                            sc, spec = _score_and_classify_candidate(
                                primary_name=prim,
                                full_label=disp,
                                osm_key=str(item.get("class") or ""),
                                osm_val=str(item.get("type") or ""),
                                lat_f=lat_f,
                                lon_f=lon_f,
                                clean_q=clean_q,
                                q_tokens=q_tokens,
                                wants_market=wants_market,
                                wants_street=wants_street,
                                city_anchor=city_anchor,
                                wants_address=wants_address,
                                street_number=street_num,
                            )
                            scored_nom.append((spec, sc, lat_f, lon_f, cc_item))
                        scored_nom.sort(key=lambda x: (1 if x[0] else 0, x[1]), reverse=True)
                        if scored_nom:
                            spec, sc, lat_f, lon_f, cc_item = scored_nom[0]
                            accepted = _record_or_accept(lat_f, lon_f, cc_item, "Nominatim OSM", score=sc, is_specific_poi=spec)
                            if accepted:
                                return accepted
                except Exception:
                    pass

    # Fallback precedence: Extended Metro POI > Local Broad District > Extended Metro Broad
    if best_distant_poi is not None:
        lat_f, lon_f, cc_val, _, src_name, _ = best_distant_poi
        return _commit(lat_f, lon_f, cc_val, src_name, ttl=2592000, tag="Extended Metro POI")

    if best_broad_fallback is not None:
        lat_f, lon_f, cc_val, _, src_name, _ = best_broad_fallback
        return _commit(lat_f, lon_f, cc_val, src_name, ttl=3600, tag="BROAD_FALLBACK")

    if best_distant_fallback is not None:
        lat_f, lon_f, cc_val, _, src_name, _ = best_distant_fallback
        return _commit(lat_f, lon_f, cc_val, src_name, ttl=3600, tag="Extended Metro")

    # ------------------------------------------------------------------
    # TIER 3: Open-Meteo Global GeoNames Spatial Database (last resort)
    # ------------------------------------------------------------------
    async with httpx.AsyncClient(timeout=6.5, headers=HEADERS) as client:
        for variant in _dedupe([clean_q, city_hint]):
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
                            return _commit(
                                lat_f,
                                lon_f,
                                cc_item,
                                "GeoNames OSINT",
                                ttl=3600 if is_poi_query else 2592000,
                                tag="BROAD_FALLBACK" if is_poi_query else "",
                            )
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
        "CRITICAL: Preserve leading street/building numbers and directionals (e.g. 2090 NW 107th Avenue, 3600 Le Jeune Road, 320 Central Main Street) in BOTH raw_location_query and inferred_subdistrict--never drop house numbers. Preserve venue type nouns (Market, Mall, Plaza, Bazaar, Souk, Mercado, Mercato, "
        "Pasar, Arcade, Terminal, Station, Junction, Square, Street, Road) inside "
        "inferred_subdistrict whenever present in the user prompt—never shorten 'X Market' to just 'X'. "
        "Strip analytics/intent words (cashflow, check, footfall, retail footfall, traffic, velocity, "
        "demand, revenue, sales, volume, analysis, report, how much money moves at) from BOTH "
        "inferred_subdistrict and primary_commodity.\n\n"
        "Return strictly valid JSON with these exact keys:\n"
        "{\n"
        '  "raw_location_query": "Full market, venue, or street location string",\n'
        '  "inferred_subdistrict": "Specific market, venue, neighborhood, or street name (keep Market/Mall/Plaza/etc.)",\n'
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
        _parts = [x.strip() for x in raw_prompt.split(",") if x.strip()]
        if len(_parts) >= 2:
            _sub = _parts[0]
            _city = _parts[1]
            _tail = _parts[-1].upper()
            _cc = "US"
            if any(k in _tail for k in ("CANADA", " ON", " BC", " QC", " AB")):
                _cc = "CA"
            elif "NIGERIA" in _tail or "LAGOS" in _city.upper():
                _cc = "NG"
            elif "FRANCE" in _tail or "PARIS" in _city.upper():
                _cc = "FR"
            elif "INDIA" in _tail or "NOIDA" in _city.upper():
                _cc = "IN"
            elif _tail in ("UK", "UNITED KINGDOM") or "LONDON" in _city.upper():
                _cc = "GB"
            parsed = {
                "raw_location_query": raw_prompt.strip(),
                "inferred_subdistrict": _sub,
                "inferred_city": _city,
                "country_hint_iso2": _cc,
                "primary_commodity": "general_merchandise",
                "intent_type": "cashflow_location",
            }
            logger.warning(f"LLM router exhausted; using deterministic address fallback for '{raw_prompt}' -> {parsed}")
        else:
            raise RuntimeError(f"CRITICAL: All live LLM providers failed to parse prompt: '{raw_prompt}'")

    raw_loc_q = str(parsed.get("raw_location_query") or "").strip()
    orig_subdistrict = str(parsed.get("inferred_subdistrict") or raw_loc_q or raw_prompt).strip()
    city = str(parsed.get("inferred_city") or orig_subdistrict).strip()
    intent_type = str(parsed.get("intent_type") or "cashflow_location")

    subdistrict = _restore_venue_qualifier(raw_prompt, raw_loc_q, orig_subdistrict, city, intent_type)
    if subdistrict != orig_subdistrict:
        logger.info(f"🛡️ Venue Qualifier Preserved: '{orig_subdistrict}' -> '{subdistrict}' (city='{city}')")

    cc_iso2 = str(parsed.get("country_hint_iso2") or "").strip().upper() or None
    if cc_iso2 and len(cc_iso2) != 2:
        cc_iso2 = None

    raw_comm = str(parsed.get("primary_commodity") or "general_merchandise").strip()
    _NON_PRODUCT_TERMS = (
        "all", "all_sectors", "everything", "none", "null", "market", "cashflow",
        "footfall", "retail footfall", "foot traffic", "traffic", "velocity",
        "demand", "revenue", "sales", "volume", "analysis", "report", "cashflow check", "",
    )
    _comm_lc = raw_comm.lower().replace("_", " ").strip()
    if raw_comm.lower() in _NON_PRODUCT_TERMS or _comm_lc in _NON_PRODUCT_TERMS:
        raw_comm = "general_merchandise"

    _geo_city_hint = city
    _m_reg = re.search(
        r",\s*\b(AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT)\b",
        raw_prompt,
    )
    if _m_reg and _m_reg.group(1).upper() not in {x.strip().upper() for x in re.split(r"[,/]", city)}:
        _geo_city_hint = f"{city}, {_m_reg.group(1).upper()}"
        logger.info(f"Region Qualifier Preserved: '{city}' -> '{_geo_city_hint}'")
    verified = await _pre_verify_physical_location(subdistrict, city_hint=_geo_city_hint, country_iso2=cc_iso2)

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
            intent_type=intent_type,
        ),
    )
