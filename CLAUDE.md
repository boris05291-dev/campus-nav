# 專案：校園地圖最短路徑導航（大一程式設計期末專題）

實踐大學高雄校區的校內導航程式：選起點、終點，用 Dijkstra／A*／Bellman-Ford 找路線，可以選「最省力路線」避開上坡。

## 規則

- 一律用繁體中文回答，我看不懂英文
- 程式註解全部用繁體中文，每個函式上面說明它在做什麼
- 只用 Python 3 內建功能（tkinter、json、heapq、math、time、unittest），不要安裝其他套件
- 程式寫法要用最好的解法，但註解和對我的解釋要讓大一學生看得懂
- pathfinder.py 的 Dijkstra 已依我的要求由 Claude 撰寫（2026-11-16）；2026-11-23 經我同意加入 A*、Bellman-Ford 和坡度。之後要修改前先問我
- 每次改完程式，用條列告訴我改了哪些檔案、為什麼
- 改完程式要跑一次全部測試，確定都通過再告訴我

## 執行方式

- 執行程式：`python main.py`
- 執行測試：`python -m unittest discover -s tests`

## 架構

- `data/map_data.json`：地點與道路資料（elevation 是海拔公尺、可不填，用來算坡度；x、y、path 是像素座標，當初對照 1560×839 的校園地圖描出來；stairs 標樓梯；floors 是各樓層單位；程式不使用背景圖，風景由 ui/scenery.py 自己畫）
- `config.py`：顏色、字型、走路速度、坡度係數（Tobler 健行函數的 TOBLER_*）等常數
- `core/graph.py`：CampusGraph 類別，讀 JSON、建鄰接表、算權重（含坡度 step_cost、A* 用的直線距離）
- `core/pathfinder.py`：dijkstra、a_star、bellman_ford(graph, start, end, use_slope=False, counter=None) 回傳 (路線, 總花費)；pareto_routes(graph, start, end, counter=None) 回傳距離和爬升的所有 Pareto 路線 [(路線, 距離, 爬升), ...]
- `core/route.py`：plan_route 檢查輸入再找路線、route_via 途經點、build_stops 導航步驟、route_summary 距離與上下坡、pareto_summary 整理 Pareto 路線、compare_algorithms 比較三種演算法、route_reliability 路線資料可靠度（load_surveyed 讀 elevation_sources.json 的 survey 地點，reliability_lines 是結果區的字）
- `ui/app.py`、`ui/map_view.py`、`ui/side_panel.py`、`ui/scenery.py`：tkinter 視窗（ui 只負責顯示，計算都放在 core，core 不碰視窗）
- `main.py`：程式入口
- `tools/`：檢查資料用的小工具，導航程式不會用到。split_roads.py 把道路切成約 10 公尺一小段存成 data/road_pieces.json；copy_map_data.py 把地圖資料複製成 docs/map_data.js、海拔來源複製成 docs/elevation_sources.js、把 Python 版的底圖和地圖樣式（ui/scenery.py、config.py）複製成 docs/scenery.js；make_report.py 把 README 和 report/ 的企劃書.md、程式說明.md、影片介紹.md 轉成 report/ 的 Word 和 PDF（要有 Microsoft Word）；view_pieces.py 是把小段編號、坡度畫在地圖上的檢查畫面；check_survey.py 讀 data/field_survey.csv 實地量測表、修正漂移和歸零、比較各衛星來源，--apply 把量測值寫回 map_data.json 和 elevation_sources.json 的 survey 欄位（作法見 docs/agents/實地量測說明.md）；make_video_assets.py 從 report/影片介紹.md 產生 report/影片素材/ 的字幕.srt、旁白_配音用.txt 和標題卡 PNG（要有 Microsoft Edge），影片腳本改了要執行一次；benchmark.py 是規模實驗（README 第七章、docs/images/benchmark.svg 和 .png 的數字來源，跑一次約 15 分鐘）
- `tests/`：unittest 測試（test_algorithms.py 測三種演算法與坡度；test_survey.py 測量測表和 check_survey；test_benchmark.py 測規模實驗的方格／小段地圖；test_video_assets.py 測影片字幕和配音稿；test_pareto.py 測 Pareto 路線（和暴力法比對，pareto_map.json 是 8 個點的小地圖）；test_data.py 檢查地圖資料；test_web_pathfinder.py 比對網頁版和 Python 版的結果、常數和地圖資料（沒裝 Node.js 會跳過結果比對）；test_map.json 是 4 個點的小地圖；bad_maps.json 是 Python 和網頁版共用的壞資料，兩邊讀到都要報錯）
- `docs/`：網頁版（index.html、app.js、pathfinder.js、map.js、animate.js、scenery.js，放在 GitHub Pages）；quality.html、quality.js 是資料品質儀表板（用 pathfinder.js 的 dataQuality 算，沒實測的項目寫「待實測」，不能放估計值）；`docs/slides/` 是期末報告的互動簡報（index.html、slides.js），共用 docs/ 的 js。pathfinder.js 的演算法和坡度要和 Python 版一致（tests/test_web_pathfinder.py 會比對）；map.js 畫地圖、animate.js 播搜尋過程動畫，主頁和簡報共用。簡報第 7 頁的比較數字是照 README 第七章抄的，README 的數字改了要一起改。`docs/map_data.js`、`docs/elevation_sources.js`、`docs/scenery.js` 由 `python tools/copy_map_data.py` 產生，改了 `data/map_data.json`、`data/elevation_sources.json`、`ui/scenery.py` 或 config.py 的地圖樣式要執行一次（用 .js 而不是 .json，直接雙擊 HTML、沒網路也能用）
- `report/影片製作/`：介紹影片說明動畫的製作檔（stage.html 畫面、render.js 算圖、assemble.py 疊回原片），重做步驟看 `說明.md`；stage.html 共用 docs/ 的 js，`AVG` 的數字是照 README 第七章抄的，要一起改
- `README.md`：期末報告內容（正本），圖片放在 docs/images/。改了功能或數字（測試數量、地點數、比較結果）要同步更新 README，再執行 `python tools/make_report.py` 重新產生 `report/` 的 Word 和 PDF。`report/企劃書.md`、`程式說明.md` 裡也有測試數量、地點數等數字，要一起改；`影片介紹.md` 的示範數字（F → L）也是

## Agent skills

使用 Matt Pocock 的 skills（mattpocock-skills 外掛）。這些 skill 產生的所有文件（issue、規格、GLOSSARY.md、ADR、報告）都用繁體中文寫，程式碼裡的名稱照原本的英文。

### Issue tracker

issue 和規格放在 GitHub Issues（boris05291-dev/campus-nav），用 `gh` 指令操作。詳見 `docs/agents/issue-tracker.md`。

### Triage labels

使用預設的五個標籤：`needs-triage`、`needs-info`、`ready-for-agent`、`ready-for-human`、`wontfix`。詳見 `docs/agents/triage-labels.md`。

### Domain docs

單一情境（single-context）：專案根目錄一份 `GLOSSARY.md`，設計決策放在 `docs/adr/`。詳見 `docs/agents/domain.md`。
