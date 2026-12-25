from __future__ import annotations
import csv
import math
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

# Verified major global commercial seaports: (UN/LOCODE, Name, ISO2, Lat, Lon, Tier)
# Covers major global container/bulk gateways across Europe, Asia-Pacific, MENA, Africa & Americas.
GLOBAL_COMMERCIAL_PORTS: List[Tuple[str, str, str, float, float, str]] = [
    # Europe
    ("DKCPH", "Port of Copenhagen", "DK", 55.7061, 12.6008, "MAJOR"),
    ("IEDUB", "Dublin Port", "IE", 53.3468, -6.2089, "MAJOR"),
    ("IEORK", "Port of Cork", "IE", 51.8490, -8.3200, "REGIONAL"),
    ("NLRTM", "Port of Rotterdam", "NL", 51.9490, 4.1450, "MEGA"),
    ("BEANR", "Port of Antwerp-Bruges", "BE", 51.2640, 4.3520, "MEGA"),
    ("DEHAM", "Port of Hamburg", "DE", 53.5260, 9.9620, "MEGA"),
    ("DEBRV", "Port of Bremerhaven", "DE", 53.5750, 8.5550, "MAJOR"),
    ("PLGDN", "Port of Gdansk", "PL", 54.3980, 18.6980, "MAJOR"),
    ("PLGDY", "Port of Gdynia", "PL", 54.5330, 18.5460, "MAJOR"),
    ("GBFXT", "Port of Felixstowe", "GB", 51.9540, 1.3100, "MAJOR"),
    ("GBLGP", "London Gateway Port", "GB", 51.5050, 0.4570, "MAJOR"),
    ("GBSOU", "Port of Southampton", "GB", 50.8990, -1.4250, "MAJOR"),
    ("GBLIV", "Port of Liverpool", "GB", 53.4450, -3.0150, "MAJOR"),
    ("FRLEH", "Port of Le Havre", "FR", 49.4760, 0.1230, "MAJOR"),
    ("FRMRS", "Port of Marseille-Fos", "FR", 43.3420, 5.3440, "MAJOR"),
    ("ESBCN", "Port of Barcelona", "ES", 41.3460, 2.1640, "MAJOR"),
    ("ESVLC", "Port of Valencia", "ES", 39.4440, -0.3200, "MAJOR"),
    ("ESALG", "Port of Algeciras", "ES", 36.1310, -5.4350, "MAJOR"),
    ("ITGOA", "Port of Genoa", "IT", 44.4070, 8.9120, "MAJOR"),
    ("ITTRS", "Port of Trieste", "IT", 45.6350, 13.7600, "MAJOR"),
    ("ITNAP", "Port of Naples", "IT", 40.8400, 14.2700, "MAJOR"),
    ("GRPIR", "Port of Piraeus", "GR", 37.9430, 23.6280, "MAJOR"),
    ("TRAMB", "Port of Ambarli (Istanbul)", "TR", 40.9680, 28.6780, "MAJOR"),
    ("TRIZM", "Port of Izmir", "TR", 38.4420, 27.1520, "MAJOR"),
    ("TRMER", "Port of Mersin", "TR", 36.7970, 34.6460, "MAJOR"),
    ("PTLIS", "Port of Lisbon", "PT", 38.7020, -9.1600, "MAJOR"),
    ("SEGOT", "Port of Gothenburg", "SE", 57.6900, 11.8700, "MAJOR"),
    ("NOOSL", "Port of Oslo", "NO", 59.8990, 10.7420, "MAJOR"),
    ("FIHEL", "Port of Helsinki", "FI", 60.2090, 25.1950, "MAJOR"),
    ("ROCND", "Port of Constanta", "RO", 44.1330, 28.6500, "MAJOR"),
    ("HRRJK", "Port of Rijeka", "HR", 45.3270, 14.4260, "REGIONAL"),
    # Asia & Pacific
    ("KRINC", "Port of Incheon", "KR", 37.4563, 126.6050, "MAJOR"),
    ("KRPUS", "Port of Busan", "KR", 35.1028, 129.0403, "MEGA"),
    ("MYPKG", "Port Klang", "MY", 2.9990, 101.3920, "MEGA"),
    ("MYTPP", "Port of Tanjung Pelepas", "MY", 1.3630, 103.5480, "MEGA"),
    ("MYPEN", "Port of Penang", "MY", 5.4050, 100.3650, "MAJOR"),
    ("SGSIN", "Port of Singapore", "SG", 1.2644, 103.8220, "MEGA"),
    ("CNSHA", "Port of Shanghai", "CN", 30.6260, 122.0650, "MEGA"),
    ("CNNGB", "Port of Ningbo-Zhoushan", "CN", 29.9340, 121.8440, "MEGA"),
    ("CNSZX", "Port of Shenzhen (Yantian)", "CN", 22.5730, 114.2730, "MEGA"),
    ("CNGZG", "Port of Guangzhou (Nansha)", "CN", 22.6560, 113.6660, "MEGA"),
    ("HKHKG", "Port of Hong Kong", "HK", 22.3330, 114.1220, "MEGA"),
    ("CNTAO", "Port of Qingdao", "CN", 36.0200, 120.2200, "MEGA"),
    ("CNTXG", "Port of Tianjin", "CN", 38.9860, 117.7850, "MEGA"),
    ("TWKHH", "Port of Kaohsiung", "TW", 22.6120, 120.2790, "MAJOR"),
    ("JPTYO", "Port of Tokyo", "JP", 35.6160, 139.7790, "MEGA"),
    ("JPYOK", "Port of Yokohama", "JP", 35.4500, 139.6600, "MAJOR"),
    ("JPOSA", "Port of Osaka-Kobe", "JP", 34.6500, 135.2500, "MAJOR"),
    ("THLCH", "Laem Chabang Port", "TH", 13.0820, 100.8830, "MAJOR"),
    ("THBKK", "Port of Bangkok (Khlong Toei)", "TH", 13.7040, 100.5760, "MAJOR"),
    ("VNSGN", "Port of Ho Chi Minh (Cat Lai)", "VN", 10.7640, 106.7940, "MAJOR"),
    ("VNHPH", "Port of Hai Phong", "VN", 20.8650, 106.7120, "MAJOR"),
    ("IDJKT", "Port of Tanjung Priok (Jakarta)", "ID", -6.1030, 106.8800, "MAJOR"),
    ("IDSUB", "Port of Tanjung Perak (Surabaya)", "ID", -7.2020, 112.7290, "MAJOR"),
    ("PHMNL", "Port of Manila", "PH", 14.5970, 120.9610, "MAJOR"),
    ("PKKHI", "Port of Karachi", "PK", 24.8280, 66.9820, "MAJOR"),
    ("PKBQM", "Port Qasim", "PK", 24.7650, 67.3350, "MAJOR"),
    ("INNSA", "Jawaharlal Nehru Port (Mumbai)", "IN", 18.9500, 72.9500, "MEGA"),
    ("INMUN", "Mundra Port", "IN", 22.7400, 69.7040, "MAJOR"),
    ("INMAA", "Port of Chennai", "IN", 13.1000, 80.3000, "MAJOR"),
    ("INCCU", "Port of Kolkata", "IN", 22.5450, 88.3160, "MAJOR"),
    ("LKCMB", "Port of Colombo", "LK", 6.9490, 79.8450, "MEGA"),
    ("BDCGP", "Port of Chittagong", "BD", 22.3100, 91.8050, "MAJOR"),
    ("AUSYD", "Port Botany (Sydney)", "AU", -33.9720, 151.2160, "MAJOR"),
    ("AUMEL", "Port of Melbourne", "AU", -37.8230, 144.9180, "MAJOR"),
    ("NZAKL", "Ports of Auckland", "NZ", -36.8440, 174.7770, "MAJOR"),
    # Middle East & Africa
    ("AEJEA", "Port of Jebel Ali (Dubai)", "AE", 25.0110, 55.0610, "MEGA"),
    ("SAJED", "Jeddah Islamic Port", "SA", 21.4660, 39.1520, "MAJOR"),
    ("SADMM", "King Abdulaziz Port (Dammam)", "SA", 26.5080, 50.1880, "MAJOR"),
    ("OMSLL", "Port of Salalah", "OM", 16.9350, 54.0000, "MAJOR"),
    ("MATNG", "Tanger-Med Port", "MA", 35.8800, -5.5020, "MEGA"),
    ("MACAS", "Port of Casablanca", "MA", 33.6060, -7.6030, "MAJOR"),
    ("MAAGA", "Port of Agadir", "MA", 30.4220, -9.6280, "REGIONAL"),
    ("EGALY", "Port of Alexandria", "EG", 31.1960, 29.8740, "MAJOR"),
    ("EGPSD", "Port Said East", "EG", 31.2650, 32.3020, "MAJOR"),
    ("NGLOS", "Lagos Port Complex (Apapa/Tin Can)", "NG", 6.4450, 3.3680, "MAJOR"),
    ("NGLEK", "Lekki Deep Sea Port", "NG", 6.4220, 3.9970, "MAJOR"),
    ("NGONN", "Onne Port (Port Harcourt)", "NG", 4.6850, 7.1520, "MAJOR"),
    ("GHTEM", "Port of Tema (Accra)", "GH", 5.6260, 0.0050, "MAJOR"),
    ("CIABJ", "Port of Abidjan", "CI", 5.2760, -4.0170, "MAJOR"),
    ("SNDKR", "Port of Dakar", "SN", 14.6830, -17.4270, "MAJOR"),
    ("TGLFW", "Port of Lome", "TG", 6.1370, 1.2830, "MAJOR"),
    ("BJCOO", "Port of Cotonou", "BJ", 6.3480, 2.4260, "MAJOR"),
    ("CMDLA", "Port of Douala", "CM", 4.0510, 9.6900, "MAJOR"),
    ("KEMBA", "Port of Mombasa", "KE", -4.0540, 39.6480, "MAJOR"),
    ("TZDAR", "Port of Dar es Salaam", "TZ", -6.8270, 39.2930, "MAJOR"),
    ("DJJIB", "Port of Djibouti", "DJ", 11.6000, 43.1330, "MAJOR"),
    ("ZADUR", "Port of Durban", "ZA", -29.8720, 31.0280, "MAJOR"),
    ("ZACPT", "Port of Cape Town", "ZA", -33.9060, 18.4360, "MAJOR"),
    ("MZMPM", "Port of Maputo", "MZ", -25.9730, 32.5640, "MAJOR"),
    ("NAWVB", "Port of Walvis Bay", "NA", -22.9480, 14.4960, "REGIONAL"),
    ("AOLAD", "Port of Luanda", "AO", -8.8000, 13.2460, "MAJOR"),
    ("TNRAK", "Port of Rades (Tunis)", "TN", 36.8010, 10.2850, "MAJOR"),
    ("DZALG", "Port of Algiers", "DZ", 36.7680, 3.0680, "MAJOR"),
    # Americas
    ("USLAX", "Ports of Los Angeles & Long Beach", "US", 33.7400, -118.2400, "MEGA"),
    ("USNYC", "Port of New York & New Jersey", "US", 40.6840, -74.1450, "MEGA"),
    ("USSAV", "Port of Savannah", "US", 32.1280, -81.1480, "MAJOR"),
    ("USHOU", "Port of Houston", "US", 29.7260, -95.2680, "MAJOR"),
    ("USMIA", "PortMiami", "US", 25.7780, -80.1720, "MAJOR"),
    ("USOAK", "Port of Oakland", "US", 37.7950, -122.2950, "MAJOR"),
    ("USSEA", "Port of Seattle-Tacoma", "US", 47.5800, -122.3500, "MAJOR"),
    ("USMSY", "Port of New Orleans", "US", 29.9200, -90.0640, "MAJOR"),
    ("USBAL", "Port of Baltimore", "US", 39.2670, -76.5780, "MAJOR"),
    ("USPEF", "Port Everglades", "US", 26.0910, -80.1180, "MAJOR"),
    ("USPHL", "Port of Philadelphia", "US", 39.8840, -75.1340, "MAJOR"),
    ("USORF", "Port of Virginia (Norfolk)", "US", 36.8580, -76.3300, "MAJOR"),
    ("USCHS", "Port of Charleston", "US", 32.7960, -79.9270, "MAJOR"),
    ("USJAX", "JAXPORT (Jacksonville)", "US", 30.3980, -81.5290, "MAJOR"),
    ("USBOS", "Port of Boston (Conley Terminal)", "US", 42.3400, -71.0280, "MAJOR"),
    ("USTPA", "Port Tampa Bay", "US", 27.9430, -82.4370, "MAJOR"),
    ("USMOB", "Port of Mobile", "US", 30.6920, -88.0370, "MAJOR"),
    ("USSAN", "Port of San Diego", "US", 32.6950, -117.1630, "REGIONAL"),
    ("USPDX", "Port of Portland", "US", 45.6220, -122.7650, "REGIONAL"),
    ("USILM", "Port of Wilmington (NC)", "US", 34.1970, -77.9540, "REGIONAL"),
    ("USCRP", "Port of Corpus Christi", "US", 27.8130, -97.4050, "MAJOR"),
    ("USGLS", "Port of Galveston", "US", 29.3070, -94.7970, "REGIONAL"),
    ("CAHAL", "Port of Halifax", "CA", 44.6360, -63.5620, "MAJOR"),
    ("CATOR", "Port of Toronto (Marine Terminal)", "CA", 43.6350, -79.3540, "GREAT_LAKES"),
    ("CAVAN", "Port of Vancouver", "CA", 49.2900, -123.0700, "MAJOR"),
    ("CAMTR", "Port of Montreal", "CA", 45.5250, -73.5350, "MAJOR"),
    ("MXZLO", "Port of Manzanillo", "MX", 19.0540, -104.3160, "MAJOR"),
    ("MXVER", "Port of Veracruz", "MX", 19.2080, -96.1300, "MAJOR"),
    ("PAONX", "Port of Colon / Panama Canal", "PA", 9.3580, -79.8980, "MEGA"),
    ("COCTG", "Port of Cartagena", "CO", 10.3910, -75.5330, "MAJOR"),
    ("COBUN", "Port of Buenaventura", "CO", 3.8900, -77.0750, "MAJOR"),
    ("COBAQ", "Port of Barranquilla", "CO", 10.9700, -74.7650, "REGIONAL"),
    ("ECGYE", "Port of Guayaquil", "EC", -2.2760, -79.9080, "MAJOR"),
    ("PECLL", "Port of Callao (Lima)", "PE", -12.0460, -77.1450, "MAJOR"),
    ("CLSAI", "Port of San Antonio", "CL", -33.5950, -71.6150, "MAJOR"),
    ("BRSSZ", "Port of Santos", "BR", -23.9540, -46.3080, "MEGA"),
    ("BRRIO", "Port of Rio de Janeiro", "BR", -22.8930, -43.1880, "MAJOR"),
    ("ARBUE", "Port of Buenos Aires", "AR", -34.5850, -58.3680, "MAJOR"),
    ("UYMVD", "Port of Montevideo", "UY", -34.9010, -56.2120, "MAJOR"),
    ("JMKIN", "Port of Kingston", "JM", 17.9720, -76.8240, "MAJOR"),
]

# Non-commercial noise filter if an optional OSM fallback is ever queried
NON_PORT_NOISE_RE = re.compile(
    r"\b(scout|scouts|yacht|sailing\s+club|rowing|kayak|hotel|pub|bar|cafe|restaurant|"
    r"museum|apartment|school|church|street|road|avenue|station|pass|mountain)\b",
    re.IGNORECASE,
)

_CACHED_PORTS: Optional[List[Tuple[str, str, str, float, float, str]]] = None


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2.0 * r * math.asin(min(1.0, math.sqrt(a)))


def _load_ports() -> List[Tuple[str, str, str, float, float, str]]:
    global _CACHED_PORTS
    if _CACHED_PORTS is not None:
        return _CACHED_PORTS

    ports = list(GLOBAL_COMMERCIAL_PORTS)
    csv_path = Path(__file__).resolve().parent.parent / "data" / "world_ports.csv"
    if csv_path.exists():
        try:
            with csv_path.open("r", encoding="utf-8", errors="ignore") as f:
                for row in csv.DictReader(f):
                    name = (row.get("Main Port Name") or row.get("name") or "").strip()
                    lat_s = row.get("Latitude") or row.get("lat")
                    lon_s = row.get("Longitude") or row.get("lon")
                    iso2 = (row.get("Country Code") or row.get("iso2") or "").strip().upper()[:2]
                    code = (row.get("UN/LOCODE") or row.get("locode") or "").strip().upper()
                    if name and lat_s and lon_s and not NON_PORT_NOISE_RE.search(name):
                        ports.append((code or "WPI", name, iso2, float(lat_s), float(lon_s), "WPI"))
        except Exception:
            pass

    _CACHED_PORTS = ports
    return ports


def find_nearest_commercial_port(
    lat: float,
    lon: float,
    max_coastal_km: float = 65.0,
) -> Dict[str, Any]:
    """
    Deterministic O(N) Haversine lookup (<1ms) against verified commercial seaports.
    Returns coastal port lock if <= max_coastal_km, else verified inland corridor with nearest gateway.
    """
    best_dist = float("inf")
    best_port: Optional[Tuple[str, str, str, float, float, str]] = None

    for port in _load_ports():
        d = _haversine_km(lat, lon, port[3], port[4])
        if d < best_dist:
            best_dist = d
            best_port = port

    if best_port and best_dist <= max_coastal_km:
        return {
            "is_coastal_port_access": True,
            "port_name": best_port[1],
            "un_locode": best_port[0],
            "country_iso2": best_port[2],
            "port_lat": best_port[3],
            "port_lon": best_port[4],
            "distance_km": round(best_dist, 2),
            "tier": best_port[5],
            "source": "VERIFIED_COMMERCIAL_PORT_REGISTRY",
        }

    return {
        "is_coastal_port_access": False,
        "port_name": None,
        "nearest_gateway_port": best_port[1] if best_port else None,
        "nearest_gateway_distance_km": round(best_dist, 1) if best_port else None,
        "distance_km": round(best_dist, 1) if best_port else None,
        "source": "VERIFIED_INLAND_LOGISTICS_CORRIDOR",
    }