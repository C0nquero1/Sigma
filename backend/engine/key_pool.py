import os
import threading

_LOCK = threading.Lock()
_COUNTERS: dict[str, int] = {}

def get_pooled_key(singular_var: str, plural_var: str = "", default: str = "") -> str:
    plural = plural_var or f"{singular_var}S"
    raw_items = []
    for var in (plural, singular_var):
        val = os.getenv(var, "")
        if val:
            raw_items.extend(k.strip() for k in val.split(",") if k.strip())
    keys = list(dict.fromkeys(raw_items))
    if not keys:
        return default
    if len(keys) == 1:
        return keys[0]
    with _LOCK:
        idx = _COUNTERS.get(singular_var, 0)
        _COUNTERS[singular_var] = (idx + 1) % len(keys)
    return keys[idx]
