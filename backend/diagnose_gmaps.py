import sys
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())


async def main():
    profile = Path("secrets/gmaps_profile").resolve()
    async with async_playwright() as p:
        channel_used = "chrome"
        try:
            ctx = await p.chromium.launch_persistent_context(
                user_data_dir=str(profile),
                channel="chrome",
                headless=False,
                ignore_default_args=["--enable-automation"],
                args=["--disable-blink-features=AutomationControlled"],
                viewport={"width": 1280, "height": 900},
            )
        except Exception as e:
            channel_used = f"msedge (chrome failed: {e})"
            ctx = await p.chromium.launch_persistent_context(
                user_data_dir=str(profile),
                channel="msedge",
                headless=False,
                viewport={"width": 1280, "height": 900},
            )

        page = ctx.pages[0] if ctx.pages else await ctx.new_page()
        await page.goto(
            "https://www.google.com/maps/search/Grand+Bazaar+Istanbul/@41.0109,28.968,16z?hl=en",
            wait_until="domcontentloaded",
            timeout=35000,
        )
        await page.wait_for_timeout(6000)

        cookies = await ctx.cookies("https://www.google.com")
        auth_names = sorted(
            {
                c["name"]
                for c in cookies
                if c["name"]
                in ("SID", "HSID", "SSID", "APISID", "SAPISID", "__Secure-1PSID", "__Secure-3PSID")
            }
        )
        acct_labels = await page.evaluate(
            """() => Array.from(document.querySelectorAll('[aria-label]'))
                .map(e => e.getAttribute('aria-label') || '')
                .filter(s => /google account|sign in|busy/i.test(s))"""
        )
        body = await page.inner_text("body")
        low = body.lower()
        idx_lv = low.find("limited view")
        idx_pt = low.find("popular times")

        print("CHANNEL:", channel_used)
        print("AUTH_COOKIES_IN_PROFILE:", auth_names)
        print("ACCOUNT_AND_BUSY_ARIAS:", acct_labels[:12])
        print("URL:", page.url[:110])
        if idx_lv != -1:
            print("LIMITED_VIEW_CONTEXT:", repr(body[max(0, idx_lv - 80) : idx_lv + 260]))
        if idx_pt != -1:
            print("POPULAR_TIMES_CONTEXT:", repr(body[max(0, idx_pt - 40) : idx_pt + 260]))
        if idx_lv == -1 and idx_pt == -1:
            print("BODY_HEAD:", repr(body[:400]))

        await ctx.close()


if __name__ == "__main__":
    asyncio.run(main())