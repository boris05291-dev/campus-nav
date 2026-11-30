# tools/benchmark.py
# 負責：規模實驗。校園地圖只有 110 個點，三種演算法都不到 1 毫秒，看不出差別；
# 所以再拿更大的地圖來跑，看「地圖變大時，工作量和時間怎麼增加」，和理論的複雜度比較。
#
# 三種地圖：
# 1. 校園地圖（110 點，data/map_data.json）
# 2. 10 公尺小段的校園地圖（data/road_pieces.json，每條路切成約 10 公尺一段，約 540 點）
# 3. 方格地圖：k × k 個點，上下左右相連，k = 10、20、50、100、200、316（100 到約 10 萬點）
#
# 每種地圖隨機選 30 組起終點，每組每種演算法跑 5 次取平均時間；
# 另外量每次搜尋最多用到多少記憶體（tracemalloc，Python 內建）；
# 統計平均 ± 標準差、95% 信賴區間，用最小平方法在 log-log 座標擬合「點數 → 檢查道路次數」的斜率，
# 最後畫成 docs/images/benchmark.svg（自己寫 SVG，不用 matplotlib）。
# 隨機數用固定的 seed，每次執行選到的起終點、方格的權重都一樣，結果可以重現（時間會因電腦不同而不同）。
#
# 執行方式（在專案資料夾裡）：python tools/benchmark.py        → 全部跑完大約要 10～20 分鐘
#                             python tools/benchmark.py --quick → 只跑小的地圖，幾秒鐘，檢查程式用
# 這個工具不會改到地圖資料，導航程式也不會用到它。

import json
import math
import os
import random
import sys
import time
import tracemalloc

# 讓 tools/ 裡的程式也能 import core/ 和 config.py
PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, PROJECT_DIR)

import config  # noqa: E402
from core.graph import CampusGraph  # noqa: E402
from core.pathfinder import a_star, bellman_ford, dijkstra, pareto_routes  # noqa: E402

PIECES_PATH = os.path.join(PROJECT_DIR, "data", "road_pieces.json")
SVG_PATH = os.path.join(PROJECT_DIR, "docs", "images", "benchmark.svg")

SEED = 2026
PAIRS = 30                # 每張地圖隨機選幾組起終點
RUNS = 5                  # 每組每種演算法跑幾次取平均時間
GRID_SIZES = [10, 20, 50, 100, 200, 316]
GRID_SPACING = 10         # 方格的格距（公尺）
BF_MAX_POINTS = 10000     # Bellman-Ford 只跑到這麼多點；再大一張圖要跑好幾個小時
ALL_PAIRS_RUNS = 20       # README 第七章的表：33 個地點兩兩配對（1056 組），每組跑幾次

ALGORITHMS = [("Dijkstra", dijkstra), ("A*", a_star), ("Bellman-Ford", bellman_ford)]
COLORS = {"Dijkstra": "#E53935", "A*": "#1E63C8", "Bellman-Ford": "#F29D0E", "Pareto": "#6A3FA0"}


# 規模實驗用的小地圖類別：pathfinder 的四個函式只用到 adjacency、neighbors、step_cost、straight_distance
# （Pareto 還會用 climb），所以只要有這些，演算法一行都不用改
class SimpleGraph:

    # position：地點 -> (x, y)；height：地點 -> 海拔；guess_scale：直線距離要乘多少才當 A* 的估計值
    def __init__(self, guess_scale=1):
        self.adjacency = {}
        self.position = {}
        self.height = {}
        self.guess_scale = guess_scale

    # 加一個地點
    def add_place(self, place, x, y, height=0):
        self.adjacency[place] = []
        self.position[place] = (x, y)
        self.height[place] = height

    # 加一條雙向道路，長度 length
    def add_road(self, a, b, length):
        self.adjacency[a].append((b, length))
        self.adjacency[b].append((a, length))

    # 鄰居清單（不會被改，直接回傳，不用複製）
    def neighbors(self, place):
        return self.adjacency[place]

    # 規模實驗只比較最短距離，花費就是距離
    def step_cost(self, a, b, distance, use_slope):
        return distance

    # A* 的估計值：兩點的直線距離 × guess_scale（guess_scale 讓估計值不會比真正的距離大，見各地圖的說明）
    def straight_distance(self, a, b):
        (x1, y1), (x2, y2) = self.position[a], self.position[b]
        return math.hypot(x2 - x1, y2 - y1) * self.guess_scale

    # 從 a 到 b 爬升幾公尺（Pareto 用）
    def climb(self, a, b):
        return self.height[b] - self.height[a]


# 方格地圖：k × k 個點，每個點和上下左右相連，每條路長 = 格距 × (1 + 0～0.5 的隨機數)
# 估計值用歐幾里得距離（guess_scale = 1）：每條路都 ≥ 格距 ≥ 兩端的直線距離，
# 再用三角不等式，任何路線的長度 ≥ 起點到終點的直線距離，所以估計值不會高估（可採納）
def make_grid(k, rng):
    graph = SimpleGraph()
    for i in range(k):
        for j in range(k):
            graph.add_place((i, j), i * GRID_SPACING, j * GRID_SPACING)
    for i in range(k):
        for j in range(k):
            if i + 1 < k:
                graph.add_road((i, j), (i + 1, j), GRID_SPACING * (1 + rng.random() * 0.5))
            if j + 1 < k:
                graph.add_road((i, j), (i, j + 1), GRID_SPACING * (1 + rng.random() * 0.5))
    return graph


# 10 公尺小段的校園地圖：由 data/road_pieces.json 建圖
# - 每條路的小段依序接起來；中間的切點取名「起點-終點#第幾個切點」，兩端是原本的地點
# - 海拔：用 map_data.json 兩端地點的海拔，照走過的長度比例內插（road_pieces.json 裡的海拔是舊資料，不用）
# - 估計值：位置用像素座標，guess_scale = 所有小段「長度 ÷ 頭尾像素直線距離」的最小值，
#   這樣每一小段都 ≥ guess_scale × 直線距離，再用三角不等式，估計值不會高估
def make_pieces_graph(campus):
    with open(PIECES_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)
    graph = SimpleGraph()
    for place_id, place in campus.places.items():
        graph.add_place(place_id, place["x"], place["y"], place["elevation"] or 0)

    pieces_list = []   # [(a, b, 長度), ...]，最後才算 guess_scale
    for road in data["roads"]:
        pieces = road["pieces"]
        total = sum(piece["length_m"] for piece in pieces)
        start_height = graph.height[road["from"]]
        end_height = graph.height[road["to"]]
        previous = road["from"]
        walked = 0
        for n in range(len(pieces)):
            piece = pieces[n]
            walked = walked + piece["length_m"]
            if n == len(pieces) - 1:
                here = road["to"]
            else:
                here = road["from"] + "-" + road["to"] + "#" + str(n + 1)
                height = start_height + (end_height - start_height) * walked / total
                graph.add_place(here, piece["end"][0], piece["end"][1], height)
            pieces_list.append((previous, here, piece["length_m"]))
            previous = here

    ratios = []
    for a, b, length in pieces_list:
        graph.add_road(a, b, length)
        chord = math.hypot(graph.position[a][0] - graph.position[b][0], graph.position[a][1] - graph.position[b][1])
        if chord > 0:
            ratios.append(length / chord)
    graph.guess_scale = min(ratios)
    return graph


# 平均和樣本標準差（除以 n - 1）
def mean_sd(values):
    n = len(values)
    mean = sum(values) / n
    if n < 2:
        return mean, 0.0
    variance = sum((v - mean) ** 2 for v in values) / (n - 1)
    return mean, math.sqrt(variance)


# 95% 信賴區間的半寬：1.96 × 標準差 ÷ √n（n 夠大時平均數近似常態分布）
def ci95(values):
    mean, sd = mean_sd(values)
    return 1.96 * sd / math.sqrt(len(values))


# 最小平方法擬合 y = a + b·x，回傳 (a, b)
# b = Σ(x − x̄)(y − ȳ) ÷ Σ(x − x̄)²，a = ȳ − b·x̄
def least_squares(xs, ys):
    n = len(xs)
    x_mean = sum(xs) / n
    y_mean = sum(ys) / n
    sxy = sum((x - x_mean) * (y - y_mean) for x, y in zip(xs, ys))
    sxx = sum((x - x_mean) ** 2 for x in xs)
    slope = sxy / sxx
    return y_mean - slope * x_mean, slope


# 隨機選 count 組不同的起終點
def random_pairs(graph, count, rng):
    places = list(graph.adjacency)
    pairs = []
    while len(pairs) < count:
        start, end = rng.sample(places, 2)
        pairs.append((start, end))
    return pairs


# 量跑一次 run() 時，最多同時用到多少 KB 記憶體（只算 run 裡面新建的東西，例如距離表、heap、標籤，不含地圖本身）
# 和量時間分開跑：tracemalloc 會讓程式變慢，混在一起時間就不準了
def peak_kb(run):
    tracemalloc.start()
    run()
    peak = tracemalloc.get_traced_memory()[1]
    tracemalloc.stop()
    return peak / 1024


# 跑一種演算法：每組起終點跑 runs 次，
# 回傳 {"ms": [每組的平均毫秒], "checked": [每組檢查幾次道路], "kb": [每組最多用到幾 KB 記憶體]}
# algorithm 是 (graph, start, end, counter) → 結果 的函式
def measure(algorithm, graph, pairs, runs):
    times = []
    checked = []
    memory = []
    for start, end in pairs:
        counter = {}
        begin = time.perf_counter()
        for i in range(runs):
            algorithm(graph, start, end, counter)
        times.append((time.perf_counter() - begin) / runs * 1000)
        checked.append(counter["checked"])
        memory.append(peak_kb(lambda: algorithm(graph, start, end, {})))
    return {"ms": times, "checked": checked, "kb": memory}


# 把 pathfinder 的函式包成 measure 要的格式（最短距離模式）
def shortest(function):
    return lambda graph, start, end, counter: function(graph, start, end, False, counter)


# 跑一張地圖的全部演算法；with_pareto 是 True 時也跑 Pareto
def run_map(name, graph, rng, runs, with_pareto=False):
    points = len(graph.adjacency)
    roads = sum(len(n) for n in graph.adjacency.values()) // 2
    pairs = random_pairs(graph, PAIRS, rng)
    result = {"name": name, "points": points, "roads": roads, "algorithms": {}}
    for algo_name, function in ALGORITHMS:
        if algo_name == "Bellman-Ford" and points > BF_MAX_POINTS:
            continue
        print(f"  {name}（{points} 點）{algo_name}…", flush=True)
        result["algorithms"][algo_name] = measure(shortest(function), graph, pairs, runs)
    if with_pareto:
        print(f"  {name}（{points} 點）Pareto…", flush=True)
        result["algorithms"]["Pareto"] = measure(pareto_routes, graph, pairs, runs)
    return result


# README 第七章的表：33 個地點兩兩配對（1056 組），每組每種演算法跑 ALL_PAIRS_RUNS 次
# 回傳每種演算法的 visited、checked、ms、kb 四個清單（每組一個數字）
def all_pairs_table(campus, runs):
    places = [p for p in campus.places if campus.places[p]["type"] != "junction"]
    table = {}
    for algo_name, function in ALGORITHMS:
        rows = {"visited": [], "checked": [], "ms": [], "kb": []}
        for start in places:
            for end in places:
                if start == end:
                    continue
                counter = {}
                begin = time.perf_counter()
                for i in range(runs):
                    function(campus, start, end, False, counter)
                rows["ms"].append((time.perf_counter() - begin) / runs * 1000)
                rows["visited"].append(counter["visited"])
                rows["checked"].append(counter["checked"])
                rows["kb"].append(peak_kb(lambda: function(campus, start, end, False, {})))
        table[algo_name] = rows
    return table


# 擬合方格地圖「點數 → 平均檢查次數」的 log-log 斜率：log(檢查次數) = a + b·log(點數)，b 就是次方
def fit_slopes(grid_results):
    slopes = {}
    for algo_name in ["Dijkstra", "A*", "Bellman-Ford"]:
        xs = []
        ys = []
        for result in grid_results:
            if algo_name in result["algorithms"]:
                xs.append(math.log10(result["points"]))
                ys.append(math.log10(mean_sd(result["algorithms"][algo_name]["checked"])[0]))
        if len(xs) >= 2:
            slopes[algo_name] = least_squares(xs, ys)
    return slopes


# 數字的顯示：整數加千分位逗號，小數留 3 位有效數字
def show(value):
    if value >= 100:
        return f"{value:,.0f}"
    return f"{value:.3g}"


# 印出 Markdown 表格（貼到 README 用）
def print_tables(map_results, slopes, table):
    if table is not None:
        print("\n### 校園地圖 1056 組（平均 ± 標準差）\n")
        print("| 演算法 | 平均處理地點 | 平均檢查道路次數 | 平均每次時間 | 平均最多用到的記憶體 |")
        print("|--------|-------------|-----------------|-------------|---------------------|")
        for algo_name, rows in table.items():
            unit = "輪" if algo_name == "Bellman-Ford" else "個"
            v = mean_sd(rows["visited"])
            c = mean_sd(rows["checked"])
            t = mean_sd(rows["ms"])
            m = mean_sd(rows["kb"])
            print(f"| {algo_name} | {v[0]:.1f} ± {v[1]:.1f} {unit} | {c[0]:.1f} ± {c[1]:.1f} 次 | "
                  f"{t[0]:.3f} ± {t[1]:.3f} 毫秒 | {m[0]:.1f} ± {m[1]:.1f} KB |")

    print("\n### 規模實驗（每張地圖 30 組，平均 ± 95% 信賴區間）\n")
    print("| 地圖 | 點數 | 道路數 | 演算法 | 檢查道路次數 | 時間（毫秒） | 記憶體（KB） |")
    print("|------|------|--------|--------|-------------|-------------|-------------|")
    for result in map_results:
        for algo_name, data in result["algorithms"].items():
            c = mean_sd(data["checked"])[0]
            t = mean_sd(data["ms"])[0]
            print(f"| {result['name']} | {result['points']:,} | {result['roads']:,} | {algo_name} | "
                  f"{show(c)} ± {show(ci95(data['checked']))} | {show(t)} ± {show(ci95(data['ms']))} | "
                  f"{show(mean_sd(data['kb'])[0])} ± {show(ci95(data['kb']))} |")

    print("\n### 方格地圖 log-log 擬合斜率（檢查次數 ∝ 點數^b）\n")
    for algo_name, (a, b) in slopes.items():
        print(f"- {algo_name}：b = {b:.2f}")


# 畫 log-log 圖（SVG）：左邊「檢查道路次數」、右邊「時間」，橫軸都是點數；
# 方格地圖每種演算法一條線，誤差線是 95% 信賴區間；兩張校園地圖用空心的點另外標出來
def write_svg(map_results, slopes):
    width, height = 960, 480
    panels = [("checked", "檢查道路次數", 70), ("ms", "時間（毫秒）", 550)]
    plot_w, plot_h, top = 340, 300, 60
    grid_results = [r for r in map_results if r["name"].startswith("方格")]
    all_points = [r["points"] for r in map_results]
    x_lo = math.floor(math.log10(min(all_points)))
    x_hi = math.ceil(math.log10(max(all_points)))

    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" '
             f'font-family="Microsoft JhengHei, PingFang TC, Noto Sans CJK TC, sans-serif">',
             f'<rect width="{width}" height="{height}" fill="#fff"/>',
             f'<text x="{width / 2}" y="28" text-anchor="middle" font-size="20" font-weight="bold" fill="#222">'
             f'地圖變大時，三種演算法的工作量和時間（log-log 座標）</text>']

    for key, title, left in panels:
        values = []
        for r in map_results:
            for data in r["algorithms"].values():
                mean = mean_sd(data[key])[0]
                values.append(max(mean - ci95(data[key]), mean * 0.5))
                values.append(mean + ci95(data[key]))
        y_lo = math.floor(math.log10(min(values)))
        y_hi = math.ceil(math.log10(max(values)))

        # 把資料換成畫面座標
        def sx(points):
            return left + (math.log10(points) - x_lo) / (x_hi - x_lo) * plot_w

        def sy(value):
            return top + plot_h - (math.log10(value) - y_lo) / (y_hi - y_lo) * plot_h

        # 格線和刻度：每 10 倍一條
        for e in range(x_lo, x_hi + 1):
            x = left + (e - x_lo) / (x_hi - x_lo) * plot_w
            parts.append(f'<line x1="{x:.1f}" y1="{top}" x2="{x:.1f}" y2="{top + plot_h}" stroke="#e3e3e3"/>')
            parts.append(f'<text x="{x:.1f}" y="{top + plot_h + 20}" text-anchor="middle" font-size="13" fill="#555">10<tspan dy="-6" font-size="10">{e}</tspan></text>')
        for e in range(y_lo, y_hi + 1):
            y = top + plot_h - (e - y_lo) / (y_hi - y_lo) * plot_h
            parts.append(f'<line x1="{left}" y1="{y:.1f}" x2="{left + plot_w}" y2="{y:.1f}" stroke="#e3e3e3"/>')
            parts.append(f'<text x="{left - 8}" y="{y + 4:.1f}" text-anchor="end" font-size="13" fill="#555">10<tspan dy="-6" font-size="10">{e}</tspan></text>')
        parts.append(f'<rect x="{left}" y="{top}" width="{plot_w}" height="{plot_h}" fill="none" stroke="#999"/>')
        parts.append(f'<text x="{left + plot_w / 2}" y="{top + plot_h + 44}" text-anchor="middle" font-size="15" fill="#222">地圖的點數</text>')
        parts.append(f'<text transform="translate({left - 48},{top + plot_h / 2}) rotate(-90)" text-anchor="middle" font-size="15" fill="#222">{title}</text>')

        # 方格地圖：每種演算法一條折線，每個點加上誤差線（95% 信賴區間）
        for algo_name in ["Dijkstra", "A*", "Bellman-Ford"]:
            color = COLORS[algo_name]
            line = []
            for r in grid_results:
                if algo_name not in r["algorithms"]:
                    continue
                data = r["algorithms"][algo_name][key]
                mean = mean_sd(data)[0]
                half = ci95(data)
                x = sx(r["points"])
                line.append(f"{x:.1f},{sy(mean):.1f}")
                low = max(mean - half, mean * 0.5)
                parts.append(f'<line x1="{x:.1f}" y1="{sy(low):.1f}" x2="{x:.1f}" y2="{sy(mean + half):.1f}" stroke="{color}" stroke-width="1.5"/>')
                for y in [sy(low), sy(mean + half)]:
                    parts.append(f'<line x1="{x - 4:.1f}" y1="{y:.1f}" x2="{x + 4:.1f}" y2="{y:.1f}" stroke="{color}" stroke-width="1.5"/>')
                parts.append(f'<circle cx="{x:.1f}" cy="{sy(mean):.1f}" r="3.5" fill="{color}"/>')
            parts.append(f'<polyline points="{" ".join(line)}" fill="none" stroke="{color}" stroke-width="2.5"/>')

        # 兩張校園地圖：空心的點
        for r in map_results:
            if r["name"].startswith("方格"):
                continue
            for algo_name, data in r["algorithms"].items():
                if algo_name == "Pareto":
                    continue
                mean = mean_sd(data[key])[0]
                parts.append(f'<circle cx="{sx(r["points"]):.1f}" cy="{sy(mean):.1f}" r="5" fill="#fff" stroke="{COLORS[algo_name]}" stroke-width="2"/>')

    # 圖例
    legend_y = height - 24
    x = 40
    for algo_name in ["Dijkstra", "A*", "Bellman-Ford"]:
        label = algo_name
        if algo_name in slopes:
            label = label + f"（斜率 {slopes[algo_name][1]:.2f}）"
        parts.append(f'<line x1="{x}" y1="{legend_y - 5}" x2="{x + 28}" y2="{legend_y - 5}" stroke="{COLORS[algo_name]}" stroke-width="3"/>')
        parts.append(f'<text x="{x + 34}" y="{legend_y}" font-size="14" fill="#222">{label}</text>')
        x = x + 220
    parts.append(f'<circle cx="{x + 8}" cy="{legend_y - 5}" r="5" fill="#fff" stroke="#555" stroke-width="2"/>')
    parts.append(f'<text x="{x + 20}" y="{legend_y}" font-size="14" fill="#222">空心：校園地圖、10 公尺小段</text>')
    parts.append("</svg>")
    with open(SVG_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(parts) + "\n")


# 程式開始：依序跑每張地圖，印出表格，畫圖
def main():
    quick = "--quick" in sys.argv
    rng = random.Random(SEED)
    campus = CampusGraph(config.MAP_DATA_PATH)
    sizes = [10, 20] if quick else GRID_SIZES
    runs = 1 if quick else RUNS

    results = []
    print("校園地圖…", flush=True)
    results.append(run_map("校園", campus, rng, runs, with_pareto=True))
    results.append(run_map("校園 10 公尺小段", make_pieces_graph(campus), rng, runs, with_pareto=True))
    for k in sizes:
        results.append(run_map(f"方格 {k}×{k}", make_grid(k, rng), rng, runs))

    table = None if quick else all_pairs_table(campus, ALL_PAIRS_RUNS)
    slopes = fit_slopes([r for r in results if r["name"].startswith("方格")])
    print_tables(results, slopes, table)
    if not quick:
        write_svg(results, slopes)
        print("\n已畫好 " + SVG_PATH)


if __name__ == "__main__":
    main()
