import sys
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

AUTH_COOKIES = {"SID", "HSID", "SSID", "APISID", "SAPISID", "__Secure-1PSID", "__Secure-3PSID"}


async def main():
    secrets_dir = Path("secrets").resolve()
    secrets_dir.mkdir(parents=True, exist_ok=True)
    profile_dir = secrets_dir / "gmaps_profile"
    state_file = secrets_dir / "gmaps_state.json"

    async with async_playwright() as p:
        ctx = await p.chromium.launch_persistent_context(
            user_data_dir=str(profile_dir),
            channel="chrome",
            headless=False,
            ignore_default_args=["--enable-automation"],
            args=["--disable-blink-features=AutomationControlled"],
            viewport={"width": 1280, "height": 900},
        )
        page = ctx.pages[0] if ctx.pages else await ctx.new_page()
        await page.goto("https://accounts.google.com/ServiceLogin?continue=https://www.google.com/maps", wait_until="domcontentloaded")

        print("\n1. Sign into your dedicated Google account in the Chrome window.")
        print("2. Wait until Google Maps loads with your profile avatar in the top-right.")
        input("3. Press ENTER here to verify Popular Times and save session...")

        await page.goto(
            "https://www.google.com/maps/search/Grand+Bazaar+Istanbul/@41.0109,28.968,16z?hl=en",
            wait_until="domcontentloaded",
            timeout=35000,
        )
        await page.wait_for_timeout(5000)

        cookies = await ctx.cookies("https://www.google.com")
        found = sorted({c["name"] for c in cookies if c["name"] in AUTH_COOKIES})
        body_low = (await page.inner_text("body")).lower()

        print("AUTH_COOKIES_SAVED:", found)
        print("HAS_POPULAR_TIMES:", "popular times" in body_low)
        print("HAS_LIMITED_VIEW:", "limited view" in body_low)

        await ctx.storage_state(path=str(state_file))
        await page.wait_for_timeout(2000)  # allow Chrome SQLite cookie DB to flush
        await ctx.close()
        print(f"Saved session to {state_file} and {profile_dir}")


if __name__ == "__main__":
    asyncio.run(main())