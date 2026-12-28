from __future__ import annotations
import math
import re
import statistics
from typing import Any, Dict, List, Optional, Tuple

# Commercial equipment / heavy appliance tokens that pollute street-level retail scrapes
COMMERCIAL_EQUIPMENT_RE = re.compile(
    r"\b("
    r"espresso\s+machine|coffee\s+machine|coffee\s+maker|bean\s+to\s+cup|commercial\s+grinder|"
    r"coffee\s+roaster|vending\s+machine|display\s+fridge|commercial\s+oven|ice\s+maker|"
    r"refrigerator|chest\s+freezer|washing\s+machine|dishwasher|air\s+conditioner|"
    r"oled\s+tv|qled\s+tv|smart\s+tv|\b(?:55|65|75|85)\s*inch\b|macbook|gaming\s+laptop|"
    r"workstation|desktop\s+pc|generator|solar\s+inverter|wholesale\s+pallet|container\s+load|"
    r"sofa\s+set|sectional\s+sofa|king\s+mattress|treadmill|forklift"
    r")\b",
    re.IGNORECASE,
)

PLUMBING_INDUSTRIAL_NOISE_RE = re.compile(
    r"\b(copper\s+pipe|pvc\s+pipe|pex\s+pipe|drain\s+pipe|conduit\s+pipe|steel\s+rebar|bulk\s+lot|wholesale\s+lot|pallet\s+lot)\b",
    re.IGNORECASE,
)

ACCESSORY_PART_NOISE_RE = re.compile(
    r"\b(socks?|shoelaces?|shoe\s+laces?|insoles?|shoe\s+cleaner|shoe\s+polish|shoe\s+horn|shoe\s+tree|heel\s+grip|dust\s+bag|ear\s*tips?|ear\s*pads?|silicone\s+case|protective\s+case|carrying\s+case|hard\s+case|travel\s+case|charging\s+case|phone\s+case|screen\s+protector|tempered\s+glass|cable\s+only|usb\s+cable|replacement\s+(?:cable|ear|pad|cushion|band|strap|battery|tip)|sticker|decal)\b",
    re.IGNORECASE,
)

MOQ_WHOLESALE_NOISE_RE = re.compile(
    r"(\bminimum\s+order(?:\s+quantity)?\b|\bmin\.?\s*order\b|\bmoq\b|\bwholesale\s+only\b|\bminimum\s+purchase\s+qty\b|1688inter\.com|1688\.com|made-in-china\.com|alibaba\.com|china-t-shirts\.com|globalsources\.com|indiamart\.com|dhgate\.com|tradeindia\.com)",
    re.IGNORECASE,
)

# Realistic single-transaction retail USD bounds per sector bucket (before PPP scaling)
SECTOR_USD_BOUNDS: Dict[str, Tuple[float, float]] = {
    "food_beverage": (0.40, 48.0),
    "produce_staples": (0.25, 38.0),
    "books_media": (1.50, 55.0),
    "apparel_secondhand": (0.50, 48.0),
    "apparel_retail": (2.50, 195.0),
    "accessories_souvenirs": (1.00, 85.0),
    "mobile_accessories": (1.50, 95.0),
    "handicrafts_home": (2.00, 260.0),
    "electronics_consumer": (8.00, 550.0),
    "wholesale_lot": (8.00, 950.0),
    "luxury_fashion": (35.00, 6500.0),
    "luxury_jewelry_watches": (45.00, 15000.0),
    "footwear_retail": (28.00, 420.0),
    "audio_electronics": (22.00, 650.0),
    "smartphone_device": (65.00, 1400.0),
    "general_retail": (1.00, 210.0),
}


def infer_sector_bucket(sector_name: str, item_name: str = "") -> str:
    txt = f"{sector_name} {item_name}".lower()
    if any(k in txt for k in ("lot", "bulk", "wholesale", "bale", "bundle", "carton")):
        return "wholesale_lot"
    if any(k in txt for k in ("second-hand", "secondhand", "vintage", "thrift", "used jeans", "mitumba")):
        return "apparel_secondhand"
    if any(k in txt for k in ("coffee", "beverage", "snack", "street food", "bakery", "cafe", "food & beverage", "drink")):
        return "food_beverage"
    if any(k in txt for k in ("produce", "fruit", "vegetable", "spice", "herb", "grain", "maize", "staple", "grocery")):
        return "produce_staples"
    if any(k in txt for k in ("book", "novel", "stationery", "media")):
        return "books_media"
    if any(k in txt for k in ("phone case", "charger", "cable", "smartphone accessor", "mobile accessor")):
        return "mobile_accessories"
    if any(k in txt for k in (
        "jewelry & watch", "watches & jewelry", "fine jewelry", "luxury jewelry",
        "gold watch", "silver watch", "luxury watch", "diamond watch", "wristwatch",
        "chronograph", "montre", "rolex", "omega", "cartier", "tiffany", "patek",
        "18k", "14k", "24k", "karat", "high jewelry", "horology",
    )):
        return "luxury_jewelry_watches"
    if any(k in txt for k in (
        "luxury fashion", "luxury apparel", "luxury handbag", "designer handbag",
        "designer bag", "haute couture", "louis vuitton", "chanel", "hermes",
        "hermès", "gucci", "dior", "prada", "balenciaga", "saint laurent",
        "sac de luxe", "sac main",
    )):
        return "luxury_fashion"
    if any(k in txt for k in ("souvenir", "keychain", "jewelry", "bracelet", "eyewear", "sunglass")):
        return "accessories_souvenirs"
    if any(k in txt for k in ("rug", "carpet", "lantern", "ceramic", "mug", "artisan", "handicraft", "kitchenware", "leather")):
        return "handicrafts_home"
    sec_l, item_l = (sector_name or "").lower(), (item_name or "").lower()
    if any(k in item_l for k in ("smartphone", "iphone", "galaxy", "pixel", "android phone")):
        return "smartphone_device"
    if any(k in item_l for k in ("headphone", "earbud", "earphone", "bluetooth speaker")):
        return "audio_electronics"
    if any(k in item_l for k in ("sneaker", "boot", "loafer", "heel", "sandal", "footwear")) or ("footwear" in sec_l and "apparel" not in sec_l):
        return "footwear_retail"
    if any(k in txt for k in ("apparel", "clothing", "fashion", "shoe", "blouse", "fabric", "textile")):
        return "apparel_retail"
    if any(k in txt for k in ("electronic", "hardware", "gadget", "mobile phone")):
        return "electronics_consumer"
    return "general_retail"


def is_equipment_contamination(text: str, target_item: str) -> bool:
    """Reject commercial machinery/appliance listings unless the target item itself is one."""
    if not text:
        return False
    if COMMERCIAL_EQUIPMENT_RE.search(target_item or ""):
        return False
    return bool(COMMERCIAL_EQUIPMENT_RE.search(text))


FEATURE_PHONE_NOISE_RE = re.compile(
    r"(?:\bfeature\s+phone\b|\bbutton\s+phone\b|\bsmall\s+phone\b|\bkeypad\s+phone\b|"
    r"\b2g\s+(?:mobile|feature|gsm)\b|\btriple\s+sim\s+2g\b|"
    r"1\.(?:77|8)\s*(?:\"|''|inch|\s*in)\s*(?:display|screen|colour|color|qqvga))",
    re.IGNORECASE,
)


def filter_scraped_prices(
    samples: List[Dict[str, Any]],
    sector_name: str,
    item_name: str,
    fx_local_per_usd: float,
    ppp_ratio: Optional[float] = None,
) -> Tuple[List[float], Dict[str, int]]:
    """
    Clean raw scraped listings:
      1. Drop commercial equipment / appliance contamination by title/URL/snippet.
      2. Enforce PPP-scaled per-sector USD ceilings and floors.
      3. Trim extreme tail spikes via log-space Median Absolute Deviation (MAD).
    Each sample dict expects: {"price": float, "title": str, "url": str}.
    """
    fx = max(float(fx_local_per_usd or 1.0), 1e-6)
    ppp_scale = 1.0
    if isinstance(ppp_ratio, (int, float)) and ppp_ratio > 0:
        ppp_scale = max(0.30, min(1.35, float(ppp_ratio)))

    bucket = infer_sector_bucket(sector_name, item_name)
    min_usd, max_usd = SECTOR_USD_BOUNDS[bucket]
    _min_ppp_floor = 0.95 if bucket == "smartphone_device" else (0.65 if bucket == "audio_electronics" else 0.0)
    min_local = min_usd * max(_min_ppp_floor, ppp_scale) * fx
    max_local = max_usd * max(0.75, ppp_scale) * fx

    stats = {"dropped_equipment": 0, "dropped_noise": 0, "dropped_bounds": 0, "dropped_mad": 0}
    _allow_industrial = bool(re.search(r"\b(pipe|plumb|hardware|rebar|conduit|wholesale|bulk|lot)\b", f"{sector_name} {item_name}", re.IGNORECASE))
    _allow_accessory = bool(re.search(r"\b(sock|lace|insole|cleaner|polish|horn|tree|grip|eartip|ear\s*tip|earpad|ear\s*pad|case|cover|protector|glass|cable|charger|adapter|strap|sticker|decal|replacement)\b", f"{sector_name} {item_name}", re.IGNORECASE))
    bounded: List[float] = []

    for s in samples:
        price = float(s.get("price") or 0.0)
        if price <= 0:
            continue
        blob = f"{s.get('title', '')} {s.get('url', '')} {s.get('snippet', '')}"
        if is_equipment_contamination(blob, item_name):
            stats["dropped_equipment"] += 1
            continue
        if not _allow_industrial and PLUMBING_INDUSTRIAL_NOISE_RE.search(blob):
            stats["dropped_noise"] += 1
            continue
        if not _allow_accessory and ACCESSORY_PART_NOISE_RE.search(blob):
            stats["dropped_noise"] += 1
            continue
        if not _allow_industrial and MOQ_WHOLESALE_NOISE_RE.search(blob):
            stats["dropped_noise"] += 1
            continue
        if bucket == "smartphone_device" and FEATURE_PHONE_NOISE_RE.search(blob):
            stats["dropped_noise"] += 1
            continue
        if price < min_local or price > max_local:
            stats["dropped_bounds"] += 1
            continue
        bounded.append(price)

    if len(bounded) < 4:
        return bounded, stats

    logs = [math.log(p) for p in bounded]
    med_log = statistics.median(logs)
    mad_log = statistics.median([abs(x - med_log) for x in logs])
    # Floor MAD at 0.35 (~1.4x) so tight clusters don't over-prune legitimate price dispersion
    sigma_log = max(0.35, 1.4826 * mad_log)
    cleaned: List[float] = []
    for p, lp in zip(bounded, logs):
        if abs(lp - med_log) <= 2.5 * sigma_log:
            cleaned.append(p)
        else:
            stats["dropped_mad"] += 1

    return (cleaned or bounded), stats