import json
import os
import subprocess
import sys
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
DIST_DIR = ROOT / "dist"
SCREENSHOT_DIR = Path(os.environ.get("VERIFY_SHOT_DIR", "/tmp/workout3d_verify_shots"))
SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_static_server(directory: Path):
    handler = partial(QuietHandler, directory=str(directory))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, port


def assert_no_overflow(page, label: str):
    ov = page.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
    assert ov <= 1, f"[{label}] horizontal overflow detected: {ov}px"


def main():
    assert DIST_DIR.exists(), "dist/ does not exist; run npm run build first"
    server, port = start_static_server(DIST_DIR)
    url = f"http://127.0.0.1:{port}/"
    console_errors = []
    page_errors = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path="/usr/bin/google-chrome",
                headless=True,
                args=["--no-sandbox", "--disable-gpu"],
            )
            context = browser.new_context(viewport={"width": 412, "height": 915}, device_scale_factor=2)
            page = context.new_page()
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: page_errors.append(str(e)))

            # Seed deterministic history so All tab frequency ordering & Last Volume are testable
            page.goto(url, wait_until="networkidle")
            page.evaluate(
                """() => {
                const rawEx = localStorage.getItem('workout3d_v2_exercises');
                const exs = rawEx ? JSON.parse(rawEx) : [];
                const targetEx = exs.find(e => e.category === '背部') || exs[2];
                const chestEx = exs.find(e => e.category === '胸部') || exs[0];
                const hist = [
                  {
                    id: 'h_freq_1', date: '2026-12-20', exerciseId: targetEx.id, exerciseName: targetEx.name,
                    category: targetEx.category, updatedAt: 1001,
                    detailedSets: [{ id: 's1', weight: 55, reps: 10, rir: 2, isWarmup: false, isDropSet: false, weightUnit: 'kg' }]
                  },
                  {
                    id: 'h_freq_2', date: '2026-12-22', exerciseId: targetEx.id, exerciseName: targetEx.name,
                    category: targetEx.category, updatedAt: 1002,
                    detailedSets: [{ id: 's2', weight: 60, reps: 10, rir: 2, isWarmup: false, isDropSet: false, weightUnit: 'kg' }]
                  },
                  {
                    id: 'h_freq_3', date: '2026-12-24', exerciseId: targetEx.id, exerciseName: targetEx.name,
                    category: targetEx.category, updatedAt: 1003,
                    detailedSets: [{ id: 's3', weight: 65, reps: 8, rir: 1, isWarmup: false, isDropSet: false, weightUnit: 'kg' }]
                  },
                  {
                    id: 'h_freq_4', date: '2026-12-28', exerciseId: targetEx.id, exerciseName: targetEx.name,
                    category: targetEx.category, updatedAt: 1004,
                    detailedSets: [
                      { id: 'w0', weight: 30, reps: 10, rir: 4, isWarmup: true, isDropSet: false, weightUnit: 'kg' },
                      { id: 's4', weight: 65, reps: 10, rir: 1, isWarmup: false, isDropSet: true, dropWeight: 45, dropReps: 8, weightUnit: 'kg' }
                    ]
                  },
                  {
                    id: 'h_chest_1', date: '2026-12-27', exerciseId: chestEx.id, exerciseName: chestEx.name,
                    category: chestEx.category, updatedAt: 1005,
                    detailedSets: [{ id: 'sc1', weight: 70, reps: 8, rir: 2, isWarmup: false, isDropSet: false, weightUnit: 'kg' }]
                  }
                ];
                localStorage.setItem('workout3d_v2_history', JSON.stringify(hist));
                localStorage.removeItem('workout3d_v2_active');
                window.__EXPECTED_TOP_EX = targetEx.name;
            }"""
            )
            page.reload(wait_until="networkidle")
            expected_top_ex = page.evaluate(
                "() => JSON.parse(localStorage.getItem('workout3d_v2_history'))[0].exerciseName"
            )
            assert_no_overflow(page, "home")

            # --- Check HistoryEditSheet (Requirement 2: '+' button left of '×' & drop-set editing) ---
            page.locator(".h-item-btn").first.click()
            page.wait_for_selector("#sheet-history-edit", timeout=5000)
            time.sleep(0.35)
            assert_no_overflow(page, "history-edit-sheet")

            # Click '+' on a non-drop set or check existing drop set
            plus_btns = page.locator("#sheet-history-edit button[title='補記遞減組']")
            if plus_btns.count() > 0:
                plus_btns.first.click()
                time.sleep(0.15)
            drop_rows_hist = page.locator("#sheet-history-edit .he-set-drop")
            assert drop_rows_hist.count() >= 1, "HistoryEditSheet did not show drop-set row"

            # Verify '+' is to the left of '×' and drop font-size < main font-size
            hist_metrics = page.evaluate(
                """() => {
                const mainRow = document.querySelector('#sheet-history-edit .he-set-main');
                const btns = mainRow.querySelectorAll('.he-act-btn');
                const plusBox = btns[0].getBoundingClientRect();
                const delBox = btns[1].getBoundingClientRect();
                const mainFs = parseFloat(getComputedStyle(mainRow.querySelector('.he-mini-inp')).fontSize);
                const dropFs = parseFloat(getComputedStyle(document.querySelector('#sheet-history-edit .he-drop-inp')).fontSize);
                return { plusLeft: plusBox.left, delLeft: delBox.left, mainFs, dropFs };
            }"""
            )
            assert hist_metrics["plusLeft"] < hist_metrics["delLeft"], f"HistoryEdit '+' not left of '×': {hist_metrics}"
            assert hist_metrics["dropFs"] < hist_metrics["mainFs"], f"HistoryEdit drop font not smaller: {hist_metrics}"
            page.screenshot(path=str(SCREENSHOT_DIR / "01_history_edit_dropset.png"))

            # Close HistoryEditSheet
            page.locator("#sheet-history-edit button[aria-label='關閉']").click()
            time.sleep(0.35)

            # --- Check ExercisePickerView '全部' tab (Requirement 4) ---
            page.locator(".monster-btn").click()
            page.wait_for_selector("#view-picker", timeout=5000)
            time.sleep(0.75)

            # Click '全部' tab
            page.locator("#view-picker button[data-cat='全部']").click()
            time.sleep(0.35)
            assert_no_overflow(page, "picker-all")

            first_card_title = page.locator("#view-picker .ex-row-card .ex-main-tap").first.inner_text()
            assert expected_top_ex in first_card_title, f"Expected '{expected_top_ex}' first in All tab, got: {first_card_title}"
            drag_handles_all = page.locator("#view-picker .ex-drag-handle").count()
            assert drag_handles_all == 0, f"Expected 0 drag handles in All tab, got {drag_handles_all}"
            page.screenshot(path=str(SCREENSHOT_DIR / "02_picker_all_tab.png"))

            # Verify other tab still has drag handles
            page.locator("#view-picker button[data-cat='胸部']").click()
            time.sleep(0.25)
            drag_handles_chest = page.locator("#view-picker .ex-drag-handle").count()
            assert drag_handles_chest > 0, "Expected drag handles in Chest tab"

            # Go back to '全部' and start the top exercise (which has history with drop set + warmup)
            page.locator("#view-picker button[data-cat='全部']").click()
            time.sleep(0.25)
            page.locator("#view-picker .ex-row-card .ex-main-tap").first.click()
            page.wait_for_selector(".modal-box", timeout=3000)
            page.locator(".modal-box button", has_text="確認開練").click()
            page.wait_for_selector("#view-session", timeout=5000)
            time.sleep(0.3)
            assert_no_overflow(page, "session-initial")

            # --- Check Requirement 3: 上次最佳紀錄 + 上次容量 ---
            prev_best = page.locator("#ses-prev-best").inner_text()
            prev_vol = page.locator("#ses-prev-vol").inner_text()
            assert "65 kg" in prev_best, f"Unexpected previous best: {prev_best}"
            # Last session volume: (65*10 + 45*8) = 650 + 360 = 1,010 kg (warmup excluded)
            assert "1,010 kg" in prev_vol, f"Unexpected previous volume: {prev_vol}"

            # --- Check Requirement 1 & 2 in WorkoutSessionView ---
            # Log Set #1 (defaults remembered isDropSet=true from last session, 65x10 + drop 45x8)
            page.locator("#btn-log-set").click()
            time.sleep(0.25)
            # Close rest drawer
            close_rest = page.locator("button", has_text="結束休息・開始下一組")
            if close_rest.count() > 0:
                close_rest.click()
                time.sleep(0.2)

            # Turn off drop-set toggle and log Set #2 (normal set)
            page.locator("#view-session .mode-bar button", has_text="遞減組").click()
            time.sleep(0.15)
            page.locator("#btn-log-set").click()
            time.sleep(0.25)
            close_rest = page.locator("button", has_text="結束休息・開始下一組")
            if close_rest.count() > 0:
                close_rest.click()
                time.sleep(0.2)

            # Verify Set #1 displays drop-set row with smaller font
            assert page.locator("#view-session .he-set-drop").count() == 1, "Set #1 drop-set row missing"
            ses_metrics = page.evaluate(
                """() => {
                const mainRow = document.querySelector('#view-session .he-set-main');
                const btns = mainRow.querySelectorAll('.he-act-btn');
                const plusBox = btns[0].getBoundingClientRect();
                const delBox = btns[1].getBoundingClientRect();
                const mainFs = parseFloat(getComputedStyle(mainRow.querySelector('.he-mini-inp')).fontSize);
                const dropFs = parseFloat(getComputedStyle(document.querySelector('#view-session .he-drop-inp')).fontSize);
                return { plusLeft: plusBox.left, delLeft: delBox.left, mainFs, dropFs };
            }"""
            )
            assert ses_metrics["plusLeft"] < ses_metrics["delLeft"], f"Session '+' not left of '×': {ses_metrics}"
            assert ses_metrics["dropFs"] < ses_metrics["mainFs"], f"Session drop font not smaller: {ses_metrics}"

            # Click '#1' button to toggle to '熱身'
            first_num_btn = page.locator("#view-session .he-set-num").first
            assert first_num_btn.inner_text().strip() == "#1", f"Expected #1, got {first_num_btn.inner_text()}"
            first_num_btn.click()
            time.sleep(0.15)
            assert first_num_btn.inner_text().strip() == "熱身", f"Expected 熱身 after click, got {first_num_btn.inner_text()}"

            # Click '+' on Set #2 to add drop-set row retroactively
            set2_plus = page.locator("#view-session .he-set-card").nth(1).locator("button[title='補記遞減組']")
            set2_plus.click()
            time.sleep(0.15)
            assert page.locator("#view-session .he-set-drop").count() == 2, "Set #2 drop-set row did not appear after clicking '+'"

            # Scroll down to capture logged sets + previous summary card
            page.locator("#ses-prev-card").scroll_into_view_if_needed()
            time.sleep(0.2)
            assert_no_overflow(page, "session-with-dropsets")
            page.screenshot(path=str(SCREENSHOT_DIR / "03_session_dropset_and_prev_vol.png"))

            browser.close()

        assert len(console_errors) == 0, f"Console errors: {console_errors}"
        assert len(page_errors) == 0, f"Page errors: {page_errors}"
        print(
            json.dumps(
                {
                    "status": "PASS",
                    "expected_top_ex": expected_top_ex,
                    "prev_best": prev_best,
                    "prev_vol": prev_vol,
                    "ses_metrics": ses_metrics,
                    "hist_metrics": hist_metrics,
                    "screenshots": sorted(str(x) for x in SCREENSHOT_DIR.glob("*.png")),
                },
                ensure_ascii=False,
            )
        )
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
