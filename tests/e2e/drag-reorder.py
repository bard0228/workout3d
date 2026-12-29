"""E2E check: mobile touch long-press drag reorder must move the drag clone WITH the finger (no stuck ghost at origin).

Usage: python3 tests/e2e/drag-reorder.py http://localhost:4173/
Exit 0 = pass, 1 = fail.
"""
import sys
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173/"
SHOT_PATH = sys.argv[2] if len(sys.argv) > 2 else "/tmp/drag-mid.png"
fails = []
errors = []

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = b.new_context(
        viewport={"width": 412, "height": 915},
        has_touch=True,
        is_mobile=True,
        device_scale_factor=2,
    )
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
    pg.goto(URL, wait_until="networkidle")

    # Enter picker via monster trigger
    pg.wait_for_selector("#monster-trigger")
    pg.click("#monster-trigger")
    pg.wait_for_timeout(900)
    pg.wait_for_selector(".ex-row-card")

    # Pick a category with plenty of items (e.g. 腿部 if exists, else stay)
    leg_tab = pg.locator('.folder-tab[data-cat="腿部"]')
    if leg_tab.count() > 0:
        leg_tab.click()
        pg.wait_for_timeout(200)

    cards = pg.locator(".ex-row-card")
    count = cards.count()
    if count < 4:
        print(f"FAIL: expected >=4 cards, got {count}")
        sys.exit(1)

    first_name_before = cards.nth(0).locator("div").first.inner_text().strip()
    h0 = cards.nth(0).locator(".ex-drag-handle").bounding_box()
    h2 = cards.nth(2).locator(".ex-drag-handle").bounding_box()
    assert h0 and h2

    sx, sy = h0["x"] + h0["width"] / 2, h0["y"] + h0["height"] / 2
    tx, ty = h2["x"] + h2["width"] / 2, h2["y"] + h2["height"] / 2

    # Dispatch real TouchEvents via CDP so SortableJS runs its touch fallback path
    cdp = ctx.new_cdp_session(pg)
    cdp.send("Input.dispatchTouchEvent", {
        "type": "touchStart",
        "touchPoints": [{"x": sx, "y": sy, "id": 1}],
    })
    # Hold past 420ms long-press delay
    pg.wait_for_timeout(560)

    # Move slowly down to the 3rd card's position
    steps = 12
    for i in range(1, steps + 1):
        ny = sy + (ty - sy) * (i / steps)
        cdp.send("Input.dispatchTouchEvent", {
            "type": "touchMove",
            "touchPoints": [{"x": sx, "y": ny, "id": 1}],
        })
        pg.wait_for_timeout(25)

    # Inspect IMMEDIATELY while finger is at target (mid-drag)
    state = pg.evaluate("""() => {
      const fb = document.querySelector('.sortable-fallback, .ex-row-fallback');
      const ghost = document.querySelector('.ex-row-ghost');
      const chosen = document.querySelector('.ex-row-chosen');
      const cs = fb ? getComputedStyle(fb) : null;
      return {
        hasFallback: !!fb,
        fallbackTop: fb ? fb.getBoundingClientRect().top : null,
        fallbackParent: fb ? fb.parentElement?.tagName : null,
        fallbackTransition: cs ? cs.transition : null,
        fallbackTransform: cs ? cs.transform : null,
        ghostTop: ghost ? ghost.getBoundingClientRect().top : null,
        chosenTop: chosen ? chosen.getBoundingClientRect().top : null,
        chosenTransition: chosen ? getComputedStyle(chosen).transition : null,
      };
    }""")
    pg.screenshot(path=SHOT_PATH)

    cdp.send("Input.dispatchTouchEvent", {
        "type": "touchEnd",
        "touchPoints": [],
    })
    pg.wait_for_timeout(350)

    first_name_after = pg.locator(".ex-row-card").nth(0).get_attribute("data-id")
    print(f"sy={sy:.1f} ty={ty:.1f} state={state} first_before={first_name_before!r} first_after={first_name_after!r}")

    if not state["hasFallback"]:
        fails.append("no sortable fallback element created during touch drag")
    else:
        fb_top = state["fallbackTop"]
        # Fallback center should be near ty (within 90px), NOT stuck near sy
        if abs(fb_top - (ty - h0["height"] / 2)) > 90:
            fails.append(f"fallback clone stuck/lagging: fallbackTop={fb_top:.1f}, expected near {ty - h0['height']/2:.1f} (start sy={sy:.1f})")
        if state["fallbackParent"] != "BODY":
            fails.append(f"fallback clone not mounted on BODY (parent={state['fallbackParent']}), risking overflow/transform clipping")
        if state["fallbackTransition"] and "transform" in state["fallbackTransition"] and not state["fallbackTransition"].startswith("all 0s") and "0s" not in state["fallbackTransition"].split(",")[0]:
            fails.append(f"fallback clone has active CSS transform transition: {state['fallbackTransition']}")

    if first_name_after == first_name_before:
        fails.append("order did not update after touch drag release")
    if errors:
        fails.append(f"console/page errors: {errors}")

    b.close()

if fails:
    print("FAIL:\n - " + "\n - ".join(fails))
    sys.exit(1)
print("PASS drag reorder")
