from __future__ import annotations
from typing import Dict, Optional, Tuple

# Deterministic active ISO-4217 sovereign currencies by ISO-3166 alpha-2 country code.
# Note: Zimbabwe (ZW) settles >80% of physical retail/wholesale trade in USD alongside ZWG;
# using USD prevents FX sensor blackouts and erroneous EUR/local fallbacks.
SOVEREIGN_CURRENCY_BY_ISO2: Dict[str, str] = {
    # Africa
    "DZ": "DZD", "AO": "AOA", "BJ": "XOF", "BW": "BWP", "BF": "XOF", "BI": "BIF",
    "CV": "CVE", "CM": "XAF", "CF": "XAF", "TD": "XAF", "KM": "KMF", "CG": "XAF",
    "CD": "CDF", "CI": "XOF", "DJ": "DJF", "EG": "EGP", "GQ": "XAF", "ER": "ERN",
    "SZ": "SZL", "ET": "ETB", "GA": "XAF", "GM": "GMD", "GH": "GHS", "GN": "GNF",
    "GW": "XOF", "KE": "KES", "LS": "LSL", "LR": "LRD", "LY": "LYD", "MG": "MGA",
    "MW": "MWK", "ML": "XOF", "MR": "MRU", "MU": "MUR", "MA": "MAD", "MZ": "MZN",
    "NA": "NAD", "NE": "XOF", "NG": "NGN", "RW": "RWF", "ST": "STN", "SN": "XOF",
    "SC": "SCR", "SL": "SLE", "SO": "SOS", "ZA": "ZAR", "SS": "SSP", "SD": "SDG",
    "TZ": "TZS", "TG": "XOF", "TN": "TND", "UG": "UGX", "ZM": "ZMW", "ZW": "USD",
    # Europe
    "AL": "ALL", "AD": "EUR", "AT": "EUR", "BY": "BYN", "BE": "EUR", "BA": "BAM",
    "BG": "EUR", "HR": "EUR", "CY": "EUR", "CZ": "CZK", "DK": "DKK", "EE": "EUR",
    "FI": "EUR", "FR": "EUR", "DE": "EUR", "GR": "EUR", "HU": "HUF", "IS": "ISK",
    "IE": "EUR", "IT": "EUR", "XK": "EUR", "LV": "EUR", "LI": "CHF", "LT": "EUR",
    "LU": "EUR", "MT": "EUR", "MD": "MDL", "MC": "EUR", "ME": "EUR", "NL": "EUR",
    "MK": "MKD", "NO": "NOK", "PL": "PLN", "PT": "EUR", "RO": "RON", "RU": "RUB",
    "SM": "EUR", "RS": "RSD", "SK": "EUR", "SI": "EUR", "ES": "EUR", "SE": "SEK",
    "CH": "CHF", "UA": "UAH", "GB": "GBP", "UK": "GBP", "VA": "EUR",
    # Americas
    "AG": "XCD", "AR": "ARS", "BS": "BSD", "BB": "BBD", "BZ": "BZD", "BO": "BOB",
    "BR": "BRL", "CA": "CAD", "CL": "CLP", "CO": "COP", "CR": "CRC", "CU": "CUP",
    "DM": "XCD", "DO": "DOP", "EC": "USD", "SV": "USD", "GD": "XCD", "GT": "GTQ",
    "GY": "GYD", "HT": "HTG", "HN": "HNL", "JM": "JMD", "MX": "MXN", "NI": "NIO",
    "PA": "USD", "PY": "PYG", "PE": "PEN", "KN": "XCD", "LC": "XCD", "VC": "XCD",
    "SR": "SRD", "TT": "TTD", "US": "USD", "UY": "UYU", "VE": "VES", "PR": "USD",
    # Asia & Middle East
    "AF": "AFN", "AM": "AMD", "AZ": "AZN", "BH": "BHD", "BD": "BDT", "BT": "BTN",
    "BN": "BND", "KH": "KHR", "CN": "CNY", "GE": "GEL", "HK": "HKD", "IN": "INR",
    "ID": "IDR", "IR": "IRR", "IQ": "IQD", "IL": "ILS", "JP": "JPY", "JO": "JOD",
    "KZ": "KZT", "KW": "KWD", "KG": "KGS", "LA": "LAK", "LB": "LBP", "MO": "MOP",
    "MY": "MYR", "MV": "MVR", "MN": "MNT", "MM": "MMK", "NP": "NPR", "OM": "OMR",
    "PK": "PKR", "PS": "ILS", "PH": "PHP", "QA": "QAR", "SA": "SAR", "SG": "SGD",
    "KR": "KRW", "LK": "LKR", "SY": "SYP", "TW": "TWD", "TJ": "TJS", "TH": "THB",
    "TL": "USD", "TR": "TRY", "TM": "TMT", "AE": "AED", "UZ": "UZS", "VN": "VND",
    "YE": "YER",
    # Oceania
    "AU": "AUD", "FJ": "FJD", "KI": "AUD", "MH": "USD", "FM": "USD", "NR": "AUD",
    "NZ": "NZD", "PW": "USD", "PG": "PGK", "WS": "WST", "SB": "SBD", "TO": "TOP",
    "TV": "AUD", "VU": "VUV",
}

# Remaps retired/obsolete ISO-4217 codes that leak from unfiltered Wikidata P38 statements
OBSOLETE_CURRENCY_MAP: Dict[str, str] = {
    "PLZ": "PLN", "TRL": "TRY", "ROL": "RON", "BYR": "BYN", "BYB": "BYN",
    "VEF": "VES", "VEB": "VES", "SLL": "SLE", "MRO": "MRU", "STD": "STN",
    "ZWD": "USD", "ZWR": "USD", "ZWL": "USD", "ZWG": "USD",
    "HRK": "EUR", "BGN": "EUR", "LTL": "EUR", "LVL": "EUR", "EEK": "EUR",
    "SKK": "EUR", "SIT": "EUR", "CYP": "EUR", "MTL": "EUR", "GRD": "EUR",
    "DEM": "EUR", "FRF": "EUR", "ITL": "EUR", "ESP": "EUR", "NLG": "EUR",
    "ATS": "EUR", "BEF": "EUR", "FIM": "EUR", "IEP": "EUR", "PTE": "EUR",
    "LUF": "EUR", "GHC": "GHS", "ZMK": "ZMW", "MZM": "MZN", "SDD": "SDG",
    "AZM": "AZN", "TMM": "TMT", "RUR": "RUB", "MXP": "MXN", "BRC": "BRL",
    "BRR": "BRL", "ECS": "USD", "SVC": "USD",
}

# Dominant commercial/e-commerce search language per country (prevents Gaelic/regional traps)
COMMERCIAL_LANGUAGE_BY_ISO2: Dict[str, str] = {
    "IE": "en", "GB": "en", "UK": "en", "US": "en", "CA": "en", "AU": "en", "NZ": "en",
    "SG": "en", "IN": "en", "PH": "en", "PK": "en", "MY": "en", "NG": "en", "GH": "en",
    "KE": "en", "UG": "en", "TZ": "en", "ZW": "en", "ZA": "en", "ZM": "en", "BW": "en",
    "NA": "en", "MW": "en", "RW": "en", "HK": "en", "AE": "en", "QA": "en", "BH": "en",
    "PL": "pl", "DE": "de", "AT": "de", "CH": "de", "FR": "fr", "BE": "fr", "NL": "nl",
    "ES": "es", "MX": "es", "CO": "es", "AR": "es", "CL": "es", "PE": "es", "EC": "es",
    "IT": "it", "PT": "pt", "BR": "pt", "DK": "da", "SE": "sv", "NO": "no", "FI": "fi",
    "TR": "tr", "KR": "ko", "JP": "ja", "CN": "zh", "TW": "zh", "TH": "th", "VN": "vi",
    "ID": "id", "MA": "fr", "TN": "fr", "DZ": "fr", "EG": "ar", "SA": "ar", "SN": "fr",
    "CI": "fr", "CM": "fr", "CD": "fr", "GR": "el", "CZ": "cs", "HU": "hu", "RO": "ro",
    "UA": "uk", "RU": "ru", "IL": "he",
}

# Rank- and end-date-filtered Wikidata fallback (never returns historical currencies)
ACTIVE_CURRENCY_SPARQL_TEMPLATE = (
    'SELECT ?countryLabel ?isoCurr WHERE {{ '
    '?country wdt:P297 "{iso2}" ; p:P38 ?stmt . '
    '?stmt a wikibase:BestRank ; ps:P38 ?curr . '
    'FILTER NOT EXISTS {{ ?stmt pq:P582 ?endDate . }} '
    '?curr wdt:P498 ?isoCurr . '
    'FILTER(STRLEN(STR(?isoCurr)) = 3) '
    'SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }} '
    '}} LIMIT 1'
)


def normalize_currency_code(code: Optional[str], country_iso2: Optional[str] = None) -> str:
    """Resolve authoritative active ISO-4217 currency; never returns retired codes."""
    iso2 = (country_iso2 or "").strip().upper()
    if iso2 in SOVEREIGN_CURRENCY_BY_ISO2:
        return SOVEREIGN_CURRENCY_BY_ISO2[iso2]

    raw = (code or "").strip().upper()
    if raw in OBSOLETE_CURRENCY_MAP:
        return OBSOLETE_CURRENCY_MAP[raw]
    if len(raw) == 3 and raw.isalpha():
        return raw
    return "USD"


def resolve_commercial_language(country_iso2: Optional[str], fallback: str = "en") -> str:
    """Return dominant commercial e-commerce language for scraping."""
    iso2 = (country_iso2 or "").strip().upper()
    return COMMERCIAL_LANGUAGE_BY_ISO2.get(iso2, fallback)


def resolve_sovereign_profile(
    country_iso2: Optional[str],
    candidate_currency: Optional[str] = None,
) -> Tuple[str, str]:
    """Return (active_iso4217_currency, commercial_lang_code)."""
    return (
        normalize_currency_code(candidate_currency, country_iso2),
        resolve_commercial_language(country_iso2),
    )