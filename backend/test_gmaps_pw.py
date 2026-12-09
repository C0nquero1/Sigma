import sys
import asyncio
import logging
from dotenv import load_dotenv

load_dotenv(override=True)
logging.basicConfig(level=logging.INFO)

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

from engine.llm_router import llm_router
from engine.live_occupancy_browser import live_occupancy_browser


async def main():
    # Expire any prior cached entry for Grand Bazaar so Playwright actually fires
    for tag in ("auth", "anon"):
        llm_router.set_cached(f"gmaps_tch_v5:{tag}:41.011:28.968:grand bazaar", {}, ttl_seconds=-1)

    res = await live_occupancy_browser.fetch_live_place_telemetry(
        41.0109, 28.9680, "Grand Bazaar", "Istanbul", 14
    )
    print("\n--- GMaps Live Result ---")
    for k in (
        "browser_verified",
        "limited_view_detected",
        "is_open_now",
        "observed_hours_text",
        "observed_live_busyness_pct",
        "observed_current_hour_occupancy_pct",
        "observed_trading_window_occupancy_pct",
        "observed_dwell_minutes",
        "hourly_histogram",
    ):
        print(f"{k}: {res.get(k)}")


if __name__ == "__main__":
    asyncio.run(main())