# workout3d 專案交接文件（Handoff）

> **更新時間**：2026-12-30 20:51（台灣時間 Asia/Taipei）  
> **目前進度**：**T0 ～ T9 全部完成並部署上線（MVP + 3D 播放器 + 1:1 原型 UI/UX 對齊 + 統計日曆與趨勢圖 + Firebase Google 同步＋背景單筆自動上雲 + 舊版 101 動作／963 筆歷史一鍵遷移 + PWA 啞鈴圖示與離線快取 + 共存版 Firestore 安全規則 + 1:1 Android 手勢返回 + 7 項操作體驗升級 + 怪獸拉起真頁轉場 + 修復手機拖曳排序殘影 + T9 遞減組顯示/補記/點擊組號切熱身/上次容量/全部頁籤依訓練次數排序）**。  
> **Git 最新 Commit**：`e6120ca`（`bard0228/workout3d`，分支 `main`，已推送；另有本次 `handoff.md` 更新 commit）  
> **線上正式網址**：https://workout3d-bard.web.app （最新 Hosting release `1798635045125000`，`2026-12-30T12:50:45.125Z`）  
> **3D 靜態資產 CDN**：https://workout3d-assets-bard.web.app （2,984 檔＋`equipment/gym3d-LICENSE.txt`，CORS `*`，Immutable Cache）

---

## 1. 快速接手指南（給下一個 AI）

- **專案路徑**：`/home/antigravity/bard0228/workout3d`（GitHub：`https://github.com/bard0228/workout3d`）
- **舊版專案（禁止破壞）**：`/home/antigravity/bard0228/workout`（GitHub：`bard0228/workout`）
- **Firebase 專案**：`iron-ledger-bard`
  - 前端 Hosting Site：`workout3d-bard`（`https://workout3d-bard.web.app`）
  - 3D 資產 Hosting Site：`workout3d-assets-bard`（`https://workout3d-assets-bard.web.app`）
  - Firestore 隔離集合：`users/{uid}/v2_exercises`、`users/{uid}/v2_history`（**絕不碰觸舊版 `exercises/history/combos`**）
  - Firestore 安全規則：已部署共存版 `firestore.rules`（ruleset `d101fd33-6984-40e8-953d-0ade9972f631`，經 `firebase-rules-auditor` 審查評分 **4 / 5**，完整保留舊 3 條規則＋新增 `v2_*` 2 條規則）
  - Authorized Domains 已加入：`workout3d-bard.web.app`、`workout3d-bard.firebaseapp.com`
- **本機常用驗證指令**：
  ```bash
  npm run lint     # tsc --noEmit
  npm run test     # vitest run (目前 15/15 passed)
  npm run build    # vite build (dist 約 2.3MB，publicDir 在 build 時自動關閉以避免打包 304MB 3D 資產，改由 pwaAssetsPlugin 複製 pwa/ 至 dist/)
  ```
- **部署注意事項（非常重要）**：
  - `$GOOGLE_APPLICATION_CREDENTIALS_JSO` 屬於其他專案 `trip-notes-6af70`，對 `iron-ledger-bard` 會回傳 HTTP 403。
  - 部署請使用已連線的 `gcloud auth print-access-token --quiet` 搭配 header `X-Goog-User-Project: iron-ledger-bard` 呼叫 Firebase Hosting REST API（或使用 `firebase-tools` 搭配正確專案授權）。
- **知識圖譜**：已建置於 `.code-graph/graph.json`（39 files, 98 edges）。
  ```bash
  python3 ~/.gemini/skills/graph/scripts/build_graph.py build .
  python3 ~/.gemini/skills/graph/scripts/build_graph.py impact src/components/<File>.tsx
  ```

---

## 2. 雲端硬碟資源清單（Google Drive `蘆筍手卷/`）

Folder ID：`1xJ9BRdb1ipXGLMqgwgPzE5OTFmG3mgOs`

| 檔案名稱 | Google Drive ID | 說明 |
| --- | --- | --- |
| **`handoff.md`** | `1jY0mWj5NU7gkVijD_LyJ69vnGyyxx3Qn` | 本交接文件（最新 T0–T9 完整版） |
| **`prototype_monster_full.html`** | `1d8Qy1QeEH821Mg96nGMNkuSSjkv1a_5z` | **已定案 v4 最高 UI/UX 視覺真源**（5 大頁面＋所有抽屜與動畫） |
| **`exercise_3d_mapping.json`** | `1oPx2ItGZ9pE7fuulPHv1jP8deOJlpNuI` | 101 動作 × 81 個 3D Clip 對照表（已內嵌至 `src/data/exercise_3d_mapping.json`） |
| **`exercise_3d_mapping.md`** | `1r-dLsowQy3Z2_FBkTv2TcZrdJML0nwvR` | 101 動作對照審閱文件 |
| **`talktofit-3d-exercises-v2.0.0-archive...`** | `10IyQbTHKMKW3xwPyGBnZQWLzkJ6HmPRU` | 148.7 MB 3D 原始資產壓縮包（已發佈至 `workout3d-assets-bard.web.app`） |
| **`pro_fit_backup_2026-12-25.json`** | `1w0N69sz12hRh1CBvy79_n3vp2T--tBl7` | 使用者舊版實測備份（101 動作＋963 筆歷史，已實測 101/101 對照成功匯入） |
| **`workout3d_backup_2026-12-28_bb843bc.tar.gz`** | `1XjiFEIX8tV7eK_Urpr1n19X--uR5qIUu` | T5 歷史原始碼備份 |
| **`workout3d_backup_2026-12-29_c55d106.tar.gz`** | `1TdR-tICaLgArOOTYTU2qLyDDdBA0mq3q` | T8 歷史原始碼備份 |
| **`workout3d_backup_2026-12-30_e6120ca.tar.gz`** | `1Ke9VV_UN3bQmkiDYUpd-DVclujfoF42Q` | **最新**完整原始碼、E2E 測試與知識圖譜備份（208 KB，不含 `node_modules` / `dist` / `public/3d-data` / `.git`） |

---

## 3. 已完成階段與 Commit 歷程

| Commit | 階段 | 內容摘要 |
| --- | --- | --- |
| `b12601f` | **T1** | 初始化 `workout3d`（React 19 + Vite 6 + TS 5.8 + Tailwind 3.4 + Vitest）；完成可愛怪獸粗框風 UI、6 種部位怪獸動畫（2s 自動復原、平滑毛邊、4 指手/腳）、首頁有效組數（ADR-02 22 肌群連續權重）、7 部位推擠擴張＋單段染色資料夾、獨立動作時間戳記倒數、切換動作（2 自動 / 3+ 彈窗）、`結束` 留在隨機剩餘動作。 |
| `d8df730` | **T2** | 整合 Three.js `ExercisePlayer`（`src/player/{index,asset,paint,skin}.ts`），含 ADR-01 `Content-Type` 防呆、unmount `<canvas>` + `dispose()`、`webglcontextlost` 重建；建立 `catalogIndex.json`（680 動作）、101 動作對照、3D 演示抽屜、22 肌群連續權重編輯器與器材照壓縮。 |
| `7556b60` | **Hosting** | 新增 Firebase Multi-site 雙 Target 設定並發佈 `workout3d-bard` 與 `workout3d-assets-bard`。 |
| `3ce64fc` | **T2-fix + T3** | 新增可動畫下滑關閉且防手機 Pull-to-Refresh 的 `BottomSheet.tsx`；**143 種 3D 常見錯誤姿勢 100% 繁中化**（`src/lib/mistakeZh.ts`）；3D 拖曳旋轉後浮現**復原視角圖示鈕**；`vite.config.ts` production build 排除 304MB `public/3d-data`；實作 `SortableJS` 把手拖曳排序、`HistoryEditSheet` 逐組編刪、`StatsCalendarView` 訓練日曆／補登／`html2canvas` 截圖分享。 |
| `440f600` | **T4 + 1:1 對齊** | 依 `prototype_monster_full.html` **1:1 還原**：新增 `MonsterDropdown.tsx`（`.m-dd` 手風琴搜尋下拉）、兩顆獨立分頁鈕（`.seg-bar`）、**固定置中縱軸＋橫向可滑動多點折線趨勢圖**（`e1RM / 最大 / 容量`、PR、3 次停滯警示）、週一起始實心薄荷綠訓練日曆、簡潔 3 欄補登抽屜、訓練頁「上次最佳紀錄」卡與遞減組 `.drop-accordion`。 |
| `1dbcbeb` | **實機 8 項修正** | 1) `BottomSheet` 偵測內層可捲動容器，滑動 `.m-dd-list` 不再誤關抽屜；2) 日曆移除綠點並新增「回到今日」復原圖示鈕；3) 怪獸下半身 SVG 改 `xMidYMin meet` 並向上延伸至 `y=-60` 徹底消除頂部斷層；4) 遞減組展開動畫；5) **全站所有刪除操作（含移除發力肌群）皆彈出確認視窗**；6) 補回組別／重量／次數／RIR 表頭；7) `.toast` 下移避開「切換動作」鈕且 `pointer-events: none`；8) `html2canvas` 僅於 `onclone` 離屏 DOM 補償文字基線裁切（不動正常畫面）。 |
| `bb843bc` | **T5** | 移除表頭「刪」字（保留 `組別 / 重量 / 次數 / RIR`）；建立 1:1 原型 `SettingsView.tsx`；整合 Firebase Auth Google 登入＋`persistentLocalCache`＋`users/{uid}/v2_*` 分批（≤400 筆）雙向同步；實作 `migration.ts` 一鍵遷移舊版 `pro_fit_backup`（實測 **101/101 動作對照 3D + 963 筆歷史**）、匯出 v2 JSON 與 UTF-8 BOM CSV。 |
| `b682abd` | **T6** | 1) **PWA 啞鈴圖示與離線殼層**：於 `pwa/` 新增 `manifest.webmanifest`、`sw.js` 與 5 份左上角啞鈴徽章圖示（含 maskable 與 apple-touch-icon），並於 `vite.config.ts` 加入 `pwaAssetsPlugin`；2) **共存版 Firestore 安全規則**：部署 `firestore.rules`（保留舊 3 條＋追加 `v2_exercises`/`v2_history`，審查 4/5 通過，解決登入後 `PERMISSION_DENIED`）；3) **背景單筆自動同步＋防覆蓋**：新增 `pushCloudV2History`/`pushCloudV2Exercise`/`pushCloudV2ExercisesBatch`，登入維持只拉不推並將預設種子 `updatedAt` 改為 `0`；4) **1:1 深度追蹤 Android 手勢返回**：重構 `backNav.ts`（`popstate` 內絕不 `pushState`），修復開抽屜→刪除確認連按 2 次返回誤關 App；5) **部位頁籤自動記憶＋進入置頂**：從首頁進選擇頁切今日推薦，練完他部位回到選擇頁切該部位，且一律自動置頂；6) **7 項操作升級**：`SmartNumberInput`（禁開頭 0、聚焦自動覆寫）、確認開練空白照片點擊上傳、開練自動記憶上次重量/次數/遞減組（無紀錄預設 0）、重量卡左上「第 X 組」徽章、怪獸雙手拉起選擇動作頁動畫（眼珠下看）、6 點拖曳排序改長按 420ms 防誤觸。 |
| `f1136fb` | **T7 拉起轉場改真頁** | 怪獸雙手拉起改為直接掛上**真正的** `ExercisePickerView`（同一 DOM、同 412px 框線殼層，不再另開 480px 預覽覆蓋層），`.picker-pull-live` 由底部拉上、`.monster-stage[data-pose="pull"]` 整隻怪獸同步上升並從頂端離場；新增 `tests/e2e/pull-transition.py`（寬度一致／同節點／怪獸位移）。 |
| `c55d106` | **T8 修復手機拖曳排序殘影** | SortableJS 啟用 `forceFallback: true`、`fallbackOnBody: true`、`fallbackTolerance: 3` 與獨立 `dragClass`/`fallbackClass`；移除 `.ex-row-chosen` 的 `transition: transform 0.14s` 並強制分身 `transition: none`，解決手機拖曳時分身嚴重落後手指的殘影；新增 `tests/e2e/drag-reorder.py`。 |
| `e6120ca` | **T9 遞減組與排序體驗升級** | 1) 本次已記組數補上遞減組子列（12px 小字體、淺珊瑚底、去除前置「遞減」框，僅留重量/次數輸入框＋後方「遞減組」與 `×`）；2) 點擊組號（如 `#1`）直接切換「熱身」，並於訓練頁與歷史編輯 `×` 左側新增 `+` 按鈕補記遞減組；3) 訓練頁「上次最佳紀錄」卡新增「上次容量」（含遞減組、排除熱身組、自動換算單位）；4) 選擇動作「全部」頁籤依訓練次數降冪排序並隱藏／停用拖曳排序；新增 `tests/e2e/verify-4-updates.py`。 |

---

## 4. 關鍵檔案架構圖

```text
workout3d/
├── firestore.rules                    # 共存版 Firestore 安全規則（保留舊 3 條 + v2_* 2 條，審查 4/5）
├── pwa/                               # PWA 靜態資源（build 時由 pwaAssetsPlugin 複製至 dist/）
│   ├── manifest.webmanifest           # standalone / zh-Hant / 薄荷綠主題
│   ├── sw.js                          # 輕量 App Shell 離線快取（不干擾 Firebase 與 3D CDN）
│   └── icons/                         # 左上角啞鈴徽章多尺寸圖示（192/512/maskable/apple-touch/svg）
├── src/
│   ├── App.tsx                        # 主狀態管理、5 頁面路由、Firebase Auth/Sync、背景單筆同步、怪獸拉起轉場
│   ├── types.ts                       # v2 資料結構（ExerciseV2 / HistoryEntryV2 / SetDataV2 / ActiveWorkoutV2）
│   ├── vite-env.d.ts                  # Vite client 型別宣告
│   ├── styles/monster.css             # 可愛怪獸粗框風 CSS 真源（零陰影、動畫、響應式 412px）
│   ├── components/
│   │   ├── HomeView.tsx               # 首頁（有效組數週切換、歷史紀錄點擊編輯、底部怪獸入口）
│   │   ├── MonsterStage.tsx           # 寬版探頭怪獸 SVG + 6 部位動作 + pull 眼珠下看姿勢
│   │   ├── ExercisePickerView.tsx     # 7 部位推擠染色資料夾 + 長按 420ms 拖曳排序 + 自動置頂 + 空白照片點擊上傳
│   │   ├── WorkoutSessionView.tsx     # 訓練頁（第 X 組徽章、SmartNumberInput、熱身/遞減、RIR、獨立倒數、上次最佳）
│   │   ├── SmartNumberInput.tsx       # 全站共用智慧數字輸入（禁開頭 0、允許 0.x、聚焦輸入自動覆寫）
│   │   ├── Demo3DSheet.tsx            # 3D 骨架播放器抽屜（360°、男女、倍速、肌群點擊、143 繁中錯誤對比、復原視角）
│   │   ├── ExerciseEditorSheet.tsx    # 新增/編輯動作（模式、預設休息、.m-dd 選部位與 680 模型、22 肌群權重、器材照）
│   │   ├── HistoryEditSheet.tsx       # 歷史紀錄逐組編刪抽屜（全確認彈窗）
│   │   ├── StatsCalendarView.tsx      # 統計頁（強度趨勢圖 + 停滯/PR + 週一起始日曆 + 回到今日 + 補登 + html2canvas 分享）
│   │   ├── SettingsView.tsx           # 設定與備份頁（Google 登入同步、舊版 JSON 遷移、JSON/CSV 匯出、MIT 授權）
│   │   ├── BottomSheet.tsx            # 共用動畫滑動關閉抽屜（防 Pull-to-Refresh + 手勢返回）
│   │   └── MonsterDropdown.tsx        # 共用 .m-dd 粗框手風琴下拉選單（含快速搜尋）
│   ├── data/
│   │   ├── catalog.ts                 # 680 動作庫載入、101 對照映射（預設 updatedAt=0）、3D 熱區判斷
│   │   ├── catalogIndex.json          # 680 動作索引（含 143 錯誤姿勢 label）
│   │   ├── exercise_3d_mapping.json   # 101 動作 × 81 3D Clip 對照表
│   │   └── defaultData.ts             # 部位資料夾定義與預設範例紀錄（預設 updatedAt=0）
│   ├── lib/
│   │   ├── backNav.ts                 # 1:1 深度追蹤 Android 手勢返回管理器與 useBackHandler
│   │   ├── firebaseSync.ts            # Google Auth、persistentLocalCache、v2_* 批次＋單筆背景同步
│   │   ├── migration.ts               # 舊版備份一鍵遷移、v2 JSON 匯出、UTF-8 BOM CSV 匯出
│   │   ├── mistakeZh.ts               # 143 組 3D 錯誤姿勢 100% 繁中字典
│   │   ├── muscles.ts                 # 22 標準肌群繁中與怪獸 6 部位姿勢映射
│   │   ├── stats.ts                   # ADR-02 每週有效組數、e1RM、3 次停滯偵測
│   │   ├── workout.ts                 # 容量計算、推薦部位、getLastExerciseDefaults、reorderExercisesByIds
│   │   ├── date.ts                    # Asia/Taipei 台灣時間與週一～週日區間
│   │   ├── rir.ts                     # RIR 格式化（RIRX，無 @ 前綴）
│   │   ├── imageUtils.ts              # 器材照壓縮
│   │   └── storage.ts                 # localStorage 持久化（含 ActiveSession）
│   └── player/                        # Three.js 播放器（index.ts 含 onUserOrbit 與 resetView()）
└── tests/workout.test.ts              # 13 項單元測試（含 143 翻譯、遷移、1:1 手勢返回、種子防覆蓋、數字正規化、上次紀錄記憶）
```

---

## 5. 必須嚴格遵守的 UI/UX 與工程鐵律

1. **最高視覺真源**：任何 UI/UX 修改必須先對照 `prototype_monster_full.html`（可愛怪獸粗框風、**0 box-shadow**、**0 Unicode Emoji**、`Plus Jakarta Sans` + `Noto Sans TC` + `tabular-nums`、邏輯寬 `412px` 零橫向溢位）。
2. **不擋手機捲動**：所有 `<button>` 一律 `touch-action: manipulation`；僅 `.sheet-handle-zone` 使用 `touch-action: none`，`.ex-drag-handle` 使用 `touch-action: pan-y` 搭配長按 420ms 啟動排序。
3. **防誤刪與介面細節**：
   - 全站所有刪除操作皆必須跳出背景暗化確認視窗。
   - 所有關閉按鈕一律使用粗框 `×` SVG 圖示（不寫「關閉」文字）。
   - 全站禁止原生 `<select>`，統一使用 `MonsterDropdown`。
   - RIR 顯示格式為 `RIR2`、`RIR5+`（不含 `@`）。
   - 動作庫**不放** Combo 組合按鈕。
   - 組數表頭只保留「組別／重量／次數／RIR」，不放「刪」字。
4. **ADR-01 與 Firebase 安全**：
   - 禁止將 304 MB `public/3d-data` 或 `.bin` commit 進 Git。
   - 禁止覆蓋或修改舊版 `bard0228/workout` 與舊版 Firestore collections（`exercises/history/combos`）。
   - 預設種子資料一律 `updatedAt: 0`，登入只拉不推，僅使用者主動異動時單筆背景寫入 Firestore。
5. **時間與驗收**：一律使用台灣時間 `Asia/Taipei`；每次改碼交付前皆須跑過 `npm run lint && npm run test && npm run build` 並取得 Exit 0。

---

## 6. 後續可選優化項目（非阻塞）

若使用者在正式使用後提出優化需求，可從以下方向切入：
1. **Bundle 體積優化（Code Splitting）**：目前 `index.js` 約 2.29 MB（含 `three`、`firebase`、`html2canvas`），可於 `vite.config.ts` 設定 `manualChunks` 拆分以加快首屏載入。
2. **3D 模型即時縮圖或預載快取**：使用者在常用動作間切換時可快取 `.bin` 減少網路等待。
3. **確認開練視窗更換照片**：目前支援無照片時點擊上傳，若後續有需求可加上已上傳照片長按／點角標更換。
