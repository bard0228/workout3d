"""E2E check: monster pull-up transition must BE the real picker page and move the monster body.

Usage: python3 tests/e2e/pull-transition.py http://localhost:4173/
Exit 0 = pass, 1 = fail.
"""
import sys
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173/"
fails = []
errors = []

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 412, "height": 915}, device_scale_factor=2)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
    pg.goto(URL, wait_until="networkidle")
    pg.wait_for_selector("#monster-trigger")

    stage_before = pg.eval_on_selector("#monster-stage", "e => e.getBoundingClientRect().top")
    pg.click("#monster-trigger")
    pg.wait_for_timeout(320)  # mid-animation

    # Width of the moving page during transition vs. real picker page after transition
    mid = pg.evaluate("""() => {
      const bar = [...document.querySelectorAll('.top-bar')].find(el => el.textContent.includes('選擇動作'));
      const stage = document.querySelector('#monster-stage');
      const search = document.querySelector('input[placeholder*="搜尋"]');
      return {
        barW: bar ? bar.getBoundingClientRect().width : null,
        barL: bar ? bar.getBoundingClientRect().left : null,
        searchW: search ? search.getBoundingClientRect().width : null,
        stageTop: stage ? stage.getBoundingClientRect().top : null,
        searchId: search ? (search.dataset.pullProbe = 'mid') : null,
      };
    }""")
    pg.screenshot(path=sys.argv[2] if len(sys.argv) > 2 else "/tmp/pull-mid.png")
    pg.wait_for_timeout(900)
    end = pg.evaluate("""() => {
      const bar = [...document.querySelectorAll('.top-bar')].find(el => el.textContent.includes('選擇動作'));
      const search = document.querySelector('input[placeholder*="搜尋"]');
      return {
        barW: bar ? bar.getBoundingClientRect().width : null,
        barL: bar ? bar.getBoundingClientRect().left : null,
        searchW: search ? search.getBoundingClientRect().width : null,
        sameNode: search ? search.dataset.pullProbe === 'mid' : false,
        overflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    }""")
    print("before stageTop", stage_before, "mid", mid, "end", end)

    if mid["barW"] is None or end["barW"] is None:
        fails.append("picker top-bar not found mid/end")
    else:
        if abs(mid["barW"] - end["barW"]) > 0.5 or abs(mid["barL"] - end["barL"]) > 0.5:
            fails.append(f"transition width {mid['barW']}@{mid['barL']} != real {end['barW']}@{end['barL']}")
        if abs((mid["searchW"] or 0) - (end["searchW"] or 0)) > 0.5:
            fails.append(f"search width mid {mid['searchW']} != end {end['searchW']}")
    if not end["sameNode"]:
        fails.append("transition page is not the same DOM as the real picker page (remount/duplicate)")
    if mid["stageTop"] is None or stage_before - mid["stageTop"] < 100:
        fails.append(f"monster body did not move up with the page (before {stage_before}, mid {mid['stageTop']})")
    if end["overflow"]:
        fails.append("horizontal overflow at 412px")
    if errors:
        fails.append(f"console/page errors: {errors}")
    b.close()

if fails:
    print("FAIL:\n - " + "\n - ".join(fails))
    sys.exit(1)
print("PASS pull transition")
