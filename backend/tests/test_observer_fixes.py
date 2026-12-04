import logging
from engine.sovereign_registry import normalize_currency_code, resolve_commercial_language
from engine.pricing_guard import filter_scraped_prices
from engine.port_registry import find_nearest_commercial_port
from engine.temporal_engine import enforce_clock_phase_invariant
from engine.telco_telemetry import sanitize_cico_rail_names
from main import SensitiveKeyRedactionFilter


def test_sovereign_currency_and_language_fixes():
    assert normalize_currency_code("PLZ", "PL") == "PLN"
    assert normalize_currency_code("EUR", "ZW") == "USD"
    assert normalize_currency_code("TRL", None) == "TRY"
    assert resolve_commercial_language("IE") == "en"
    assert resolve_commercial_language("PL") == "pl"


def test_pricing_guard_kills_dublin_908_coffee():
    samples = [
        {"price": 3.80, "title": "Flat White Coffee Dublin", "url": "https://redrooster.ie/coffee"},
        {"price": 4.50, "title": "Artisan Espresso Bean 250g", "url": "https://dublincoffee.ie/shop"},
        {"price": 12.00, "title": "Single Origin Coffee Bag", "url": "https://dublincoffee.ie/beans"},
        {"price": 908.91, "title": "Commercial Espresso Machine Barista Pro", "url": "https://discountcoffee.ie/espresso-machine"},
        {"price": 1250.00, "title": "65 inch OLED TV", "url": "https://powercity.ie/tv"},
    ]
    clean, stats = filter_scraped_prices(samples, "Food & Beverage", "artisan coffee", fx_local_per_usd=0.92, ppp_ratio=1.05)
    assert max(clean) < 20.0
    assert stats["dropped_equipment"] == 2


def test_port_registry_kills_sea_scouts_and_false_inland():
    # Coastal hubs that previously failed
    assert find_nearest_commercial_port(53.3480, -6.2686)["port_name"] == "Dublin Port"
    assert find_nearest_commercial_port(55.6882, 12.5599)["port_name"] == "Port of Copenhagen"
    assert find_nearest_commercial_port(37.5593, 126.9773)["port_name"] == "Port of Incheon"
    assert find_nearest_commercial_port(3.1435, 101.6977)["port_name"] == "Port Klang"
    assert find_nearest_commercial_port(24.8760, 67.0630)["port_name"] == "Port of Karachi"
    # True inland cities remain inland
    assert find_nearest_commercial_port(31.6256, -7.9875)["is_coastal_port_access"] is False
    assert find_nearest_commercial_port(4.6002, -74.0803)["is_coastal_port_access"] is False
    assert find_nearest_commercial_port(0.3096, 32.5738)["is_coastal_port_access"] is False
    assert find_nearest_commercial_port(-17.8594, 31.0376)["is_coastal_port_access"] is False
    assert find_nearest_commercial_port(52.2280, 21.0119)["is_coastal_port_access"] is False


def test_morning_phase_invariant_kills_namdaemun_false_closure():
    assert enforce_clock_phase_invariant("AFTER_HOURS_CLOSED", 8, 7, 19, is_open_now=False) == "OPENING_RAMP"
    assert enforce_clock_phase_invariant("AFTER_HOURS_CLOSED", 12, 7, 19, is_open_now=False) == "ACTIVE_TRADING"
    assert enforce_clock_phase_invariant("AFTER_HOURS_CLOSED", 2, 5, 20, is_open_now=False) == "CLOSED_PRE_OPEN"
    assert enforce_clock_phase_invariant("AFTER_HOURS_CLOSED", 23, 11, 23, is_open_now=False) == "AFTER_HOURS_CLOSED"


def test_cico_sanitizer_and_log_redaction():
    raw = ["조흥은행", "moneyplanet.kr", "Saturday", "Jung District", "2ahUKEwiXnojvtLiYAxV3e2wGHfyHMQIQmBkoBXoFCBkQgwE", "Shinhan Bank"]
    assert sanitize_cico_rail_names(raw) == ["조흥은행", "Shinhan Bank"]

    flt = SensitiveKeyRedactionFilter()
    rec = logging.LogRecord("test", logging.INFO, "", 0, "GET https://api.tomtom.com?key=SECRET123&access_token=pk.abcdef12345678901234", (), None)
    flt.filter(rec)
    assert "SECRET123" not in rec.msg
    assert "pk.abcdef12345678901234" not in rec.msg