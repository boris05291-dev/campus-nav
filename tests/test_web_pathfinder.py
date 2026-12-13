# tests/test_web_pathfinder.py
# 負責：比對網頁版（docs/pathfinder.js）和 Python 版的三種演算法，結果要一模一樣。
# 在真正的校園地圖上，33 個可以選的地點兩兩配對（1056 組），最短和最省力兩種模式、三種演算法都跑一次，
# 比對路線、總花費（容許 10^-9 的誤差）、處理幾個地點、檢查幾次道路、每一步的搜尋過程（動畫用的）；
# 也比對導航步驟（站點、距離、轉彎）、上下坡、步行時間、Pareto 路線，和搜尋地點的結果。
# 這個測試要用 Node.js 執行 JavaScript；電腦沒有裝 Node.js 就自動跳過。

import json
import os
import re
import shutil
import subprocess
import tempfile
import unittest

import config
from core.graph import CampusGraph
from core.pathfinder import a_star, bellman_ford, dijkstra, pareto_routes
from core.route import build_stops, load_surveyed, reliability_lines, route_reliability, route_summary, walk_minutes

PATHFINDER_JS = os.path.join(os.path.dirname(__file__), "..", "docs", "pathfinder.js")

# 用 Node.js 執行的程式：讀地圖、跑全部組合，把結果用 JSON 印出來
# 每一筆結果是 [路線, 總花費, 處理幾個地點, 檢查幾次道路, 搜尋過程]
NODE_SCRIPT = """
var fs = require("fs");
var pf = require(process.argv[1]);
var data = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
var graph = pf.buildGraph(data);
var places = data.nodes.filter(function (n) { return n.type !== "junction"; }).map(function (n) { return n.id; });
var algorithms = [pf.dijkstra, pf.aStar, pf.bellmanFord];
var results = [];
places.forEach(function (start) {
  places.forEach(function (end) {
    if (start === end) return;
    [false, true].forEach(function (useSlope) {
      algorithms.forEach(function (algorithm) {
        var counter = {};
        var answer = algorithm(graph, start, end, useSlope, counter);
        results.push([answer[0], answer[1], counter.visited, counter.checked, counter.steps]);
      });
    });
  });
});
process.stdout.write(JSON.stringify(results));
"""

# 用 Node.js 跑網頁版的「整理導航步驟」和「搜尋地點」：
# 每組起終點的 Dijkstra 路線（最短、最省力）輸出 [buildStops, routeSummary, walkMinutes]；
# 每個搜尋字輸出 [suggest, findPlace]
SEARCH_WORDS = ["", "j", "J", "6", "b", "c", "圖書", "學生 停車", "出納", "註冊", "宿舍", "教授 宿舍",
                "7-11", "停車", "球場", "籃球", "  圖書  ", "沒有這個地方"]
NODE_ROUTE_SCRIPT = """
var fs = require("fs");
var pf = require(process.argv[1]);
var data = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
var words = JSON.parse(process.argv[3]);
var graph = pf.buildGraph(data);
var places = data.nodes.filter(function (n) { return n.type !== "junction"; }).map(function (n) { return n.id; });
var routes = [];
places.forEach(function (start) {
  places.forEach(function (end) {
    if (start === end) return;
    [false, true].forEach(function (useSlope) {
      var path = pf.dijkstra(graph, start, end, useSlope)[0];
      routes.push([pf.buildStops(graph, path), pf.routeSummary(graph, path), pf.walkMinutes(graph, path)]);
    });
  });
});
var search = words.map(function (w) { return [pf.suggest(graph, w), pf.findPlace(graph, w)]; });
process.stdout.write(JSON.stringify({ routes: routes, search: search }));
"""

# 用 Node.js 跑網頁版的 Pareto 路線：每組起終點輸出 [路線清單, 拿出幾個標籤, 檢查幾次道路]
NODE_PARETO_SCRIPT = """
var fs = require("fs");
var pf = require(process.argv[1]);
var data = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
var graph = pf.buildGraph(data);
var places = data.nodes.filter(function (n) { return n.type !== "junction"; }).map(function (n) { return n.id; });
var results = [];
places.forEach(function (start) {
  places.forEach(function (end) {
    if (start === end) return;
    var counter = {};
    var routes = pf.paretoRoutes(graph, start, end, counter);
    results.push([routes, counter.labels, counter.checked]);
  });
});
process.stdout.write(JSON.stringify(results));
"""


# 用 Node.js 跑網頁版的路線可靠度：每組起終點的 Dijkstra 路線（最短、最省力）輸出 [routeReliability, reliabilityLines]
NODE_RELIABILITY_SCRIPT = """
var fs = require("fs");
var pf = require(process.argv[1]);
var data = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
var surveyed = pf.surveyedPlaces(JSON.parse(fs.readFileSync(process.argv[3], "utf8")));
var graph = pf.buildGraph(data);
var places = data.nodes.filter(function (n) { return n.type !== "junction"; }).map(function (n) { return n.id; });
var results = [];
places.forEach(function (start) {
  places.forEach(function (end) {
    if (start === end) return;
    [false, true].forEach(function (useSlope) {
      var r = pf.routeReliability(graph, pf.dijkstra(graph, start, end, useSlope)[0], surveyed);
      results.push([r, pf.reliabilityLines(r)]);
    });
  });
});
process.stdout.write(JSON.stringify(results));
"""


# 用 Node.js 跑網頁版品質儀表板的 dataQuality（真正的地圖和海拔來源）
NODE_QUALITY_SCRIPT = """
var fs = require("fs");
var pf = require(process.argv[1]);
var graph = pf.buildGraph(JSON.parse(fs.readFileSync(process.argv[2], "utf8")));
process.stdout.write(JSON.stringify(pf.dataQuality(graph, JSON.parse(fs.readFileSync(process.argv[3], "utf8")))));
"""


# 用 Node.js 讀網頁版的道路：每條路輸出 [from, to, checked, isChecked(from, to), isChecked(to, from)]
NODE_CHECKED_SCRIPT = """
var fs = require("fs");
var pf = require(process.argv[1]);
var graph = pf.buildGraph(JSON.parse(fs.readFileSync(process.argv[2], "utf8")));
process.stdout.write(JSON.stringify(graph.edges.map(function (e) {
  return [e.from, e.to, e.checked, pf.isChecked(graph, e.from, e.to), pf.isChecked(graph, e.to, e.from)];
})));
"""

# 讀 tests/bad_maps.json（和 Python 的 test_graph.py 共用），每張地圖丟給 buildGraph，
# 印出 [正確的那張有沒有讀成功, 每張壞地圖的錯誤訊息（沒報錯就是 null）,
#       特別 id 那張圖上任兩點 × 兩種模式 × 三種演算法的 [路線, 花費]]
NODE_BAD_MAPS_SCRIPT = """
var fs = require("fs");
var pf = require(process.argv[1]);
var maps = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
function tryBuild(data) {
  try { pf.buildGraph(data); return null; } catch (e) { return String(e.message); }
}
var strange = pf.buildGraph(maps.ok_strange_ids);
var routes = [];
strange.order.forEach(function (start) {
  strange.order.forEach(function (end) {
    [false, true].forEach(function (useSlope) {
      [pf.dijkstra, pf.aStar, pf.bellmanFord].forEach(function (algorithm) {
        routes.push(algorithm(strange, start, end, useSlope).slice(0, 2));
      });
    });
  });
});
process.stdout.write(JSON.stringify([tryBuild(maps.ok), maps.bad.map(function (c) { return tryBuild(c[1]); }), routes]));
"""
BAD_MAPS = os.path.join(os.path.dirname(__file__), "bad_maps.json")


# GitHub 自動測試會設 REQUIRE_NODE：那裡一定要比對，找不到 Node.js 就讓測試失敗，不能悄悄跳過
@unittest.skipUnless(shutil.which("node") or os.environ.get("REQUIRE_NODE"), "沒有安裝 Node.js，跳過網頁版的比對")
class TestWebSameAsPython(unittest.TestCase):

    # 格式錯誤的地圖，網頁版和 Python 版一樣都要報錯（規則要同步，不能只有一邊檢查）
    def test_same_data_checks_as_python(self):
        output = subprocess.run(
            ["node", "-e", NODE_BAD_MAPS_SCRIPT, os.path.abspath(PATHFINDER_JS), BAD_MAPS],
            capture_output=True, check=True,
        ).stdout
        ok_error, errors, web_routes = json.loads(output.decode("utf-8"))
        self.assertIsNone(ok_error)
        with open(BAD_MAPS, "r", encoding="utf-8") as f:
            maps = json.load(f)
        names = [name for name, data in maps["bad"]]
        self.assertEqual(len(errors), len(names))

        # id 是 __proto__、constructor、含 | 的合法地圖：兩版都要讀得進來，每一組的路線和花費都一樣
        folder = tempfile.mkdtemp()
        path = os.path.join(folder, "strange.json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(maps["ok_strange_ids"], f)
        graph = CampusGraph(path)
        shutil.rmtree(folder)
        expected = []
        for start in graph.places:
            for end in graph.places:
                for use_slope in [False, True]:
                    for algorithm in [dijkstra, a_star, bellman_ford]:
                        route, cost = algorithm(graph, start, end, use_slope)
                        expected.append([route, cost])
        self.assertEqual(len(web_routes), len(expected))
        for web, python in zip(web_routes, expected):
            self.assertEqual(web[0], python[0])
            self.assertAlmostEqual(web[1], python[1], delta=1e-9)

        for name, error in zip(names, errors):
            with self.subTest(name):
                self.assertIsNotNone(error, "網頁版沒有擋掉：" + name)
                # 要是我們自己寫的中文錯誤，不是程式當掉的英文錯誤（例如 Cannot read properties of undefined）
                self.assertRegex(error, "[一-鿿]")

    # 網頁版讀到的「實地確認」日期（checked）和 isChecked，每條路都要和 Python 版一樣
    def test_same_checked_as_python(self):
        output = subprocess.run(
            ["node", "-e", NODE_CHECKED_SCRIPT, os.path.abspath(PATHFINDER_JS), config.MAP_DATA_PATH],
            capture_output=True, check=True,
        ).stdout
        graph = CampusGraph(config.MAP_DATA_PATH)
        expected = [[e["from"], e["to"], e["checked"], graph.is_checked(e["from"], e["to"]),
                     graph.is_checked(e["to"], e["from"])] for e in graph.edges]
        self.assertEqual(json.loads(output.decode("utf-8")), expected)

    # 網頁版的路線可靠度（實地確認公尺數、短路、樓梯、海拔實地修正的地點、顯示的兩行字），1056 組 × 2 種模式都要和 Python 版一樣
    def test_same_reliability_as_python(self):
        output = subprocess.run(
            ["node", "-e", NODE_RELIABILITY_SCRIPT, os.path.abspath(PATHFINDER_JS), config.MAP_DATA_PATH,
             config.ELEVATION_SOURCES_PATH],
            capture_output=True, check=True,
        ).stdout
        web = json.loads(output.decode("utf-8"))
        graph = CampusGraph(config.MAP_DATA_PATH)
        surveyed = load_surveyed()
        places = [p for p in graph.places if graph.places[p]["type"] != "junction"]
        expected = []
        for start in places:
            for end in places:
                if start == end:
                    continue
                for use_slope in [False, True]:
                    result = route_reliability(graph, dijkstra(graph, start, end, use_slope)[0], surveyed)
                    expected.append([result, reliability_lines(result)])
        self.assertEqual(len(web), 1056 * 2)
        self.assertEqual(web, expected)

    # 品質儀表板的數字（確認率、樓梯、短路、海拔三種來源）要和 Python 直接從資料算的一樣
    def test_same_quality_as_python(self):
        output = subprocess.run(
            ["node", "-e", NODE_QUALITY_SCRIPT, os.path.abspath(PATHFINDER_JS), config.MAP_DATA_PATH,
             config.ELEVATION_SOURCES_PATH],
            capture_output=True, check=True,
        ).stdout
        graph = CampusGraph(config.MAP_DATA_PATH)
        with open(config.ELEVATION_SOURCES_PATH, "r", encoding="utf-8") as f:
            sources = json.load(f)["places"]
        checked = [e for e in graph.edges if e["checked"] is not None]
        surveyed = [p for p in graph.places if "survey" in sources.get(p, {})]
        measured = [p for p in surveyed if sources[p].get("measured") is True]
        expected = {
            "roads": len(graph.edges),
            "checked_roads": len(checked),
            "total_m": sum(e["distance"] for e in graph.edges),
            "checked_m": sum(e["distance"] for e in checked),
            "stairs": sum(1 for e in graph.edges if e["stairs"]),
            "unchecked_short": sum(1 for e in graph.edges if e["checked"] is None and e["distance"] < config.SHORT_ROAD_M),
            "places": len(graph.places),
            "measured": len(measured),
            "corrected": len(surveyed) - len(measured),
            "satellite": len(graph.places) - len(surveyed),
        }
        self.assertEqual(json.loads(output.decode("utf-8")), expected)
        # README「五、地圖資料」寫的數字：130 條裡 118 條確認過；17 個地點依實地坡度修正，還沒有實際量測
        self.assertEqual((expected["roads"], expected["checked_roads"]), (130, 118))
        self.assertEqual((expected["measured"], expected["corrected"]), (0, 17))

    # 網頁版和 Python 版跑同樣的 1056 組 × 2 種模式 × 3 種演算法，每一筆結果都要完全相同
    def test_same_results_as_python(self):
        output = subprocess.run(
            ["node", "-e", NODE_SCRIPT, os.path.abspath(PATHFINDER_JS), config.MAP_DATA_PATH],
            capture_output=True, check=True,
        ).stdout
        web_results = json.loads(output.decode("utf-8"))

        graph = CampusGraph(config.MAP_DATA_PATH)
        places = [p for p in graph.places if graph.places[p]["type"] != "junction"]
        index = 0
        for start in places:
            for end in places:
                if start == end:
                    continue
                for use_slope in [False, True]:
                    for algorithm in [dijkstra, a_star, bellman_ford]:
                        counter = {}
                        path, cost = algorithm(graph, start, end, use_slope, counter)
                        # Python 的 steps 每一步是 tuple，JSON 讀回來是 list，先換成一樣的格式再比
                        steps = [[places_in_step, checked] for places_in_step, checked in counter["steps"]]
                        expected = [path, cost, counter["visited"], counter["checked"], steps]
                        web = web_results[index]
                        # 花費要用 e^x 算（Tobler），Python 和 JavaScript 的 exp 最後一位小數可能差一點點（約 10^-14），
                        # 所以花費容許極小的誤差；路線、處理幾個地點、搜尋過程還是要完全一樣
                        same_cost = abs(web[1] - cost) <= 1e-9
                        if not same_cost or [web[0]] + web[2:] != [path] + expected[2:]:
                            self.fail(f"{algorithm.__name__} {start} → {end}（最省力：{use_slope}）結果不同：\n"
                                      f"網頁版：{web_results[index][:4]}\nPython：{expected[:4]}")
                        index = index + 1
        self.assertEqual(index, len(web_results))
        self.assertEqual(index, 1056 * 2 * 3)

    # 網頁版的導航步驟（站點、距離、轉彎）、上下坡、步行時間，和搜尋地點的結果，都要和 Python 版一樣
    def test_same_stops_and_search_as_python(self):
        output = subprocess.run(
            ["node", "-e", NODE_ROUTE_SCRIPT, os.path.abspath(PATHFINDER_JS), config.MAP_DATA_PATH, json.dumps(SEARCH_WORDS)],
            capture_output=True, check=True,
        ).stdout
        web = json.loads(output.decode("utf-8"))

        graph = CampusGraph(config.MAP_DATA_PATH)
        places = [p for p in graph.places if graph.places[p]["type"] != "junction"]
        index = 0
        for start in places:
            for end in places:
                if start == end:
                    continue
                for use_slope in [False, True]:
                    path = dijkstra(graph, start, end, use_slope)[0]
                    stops, summary, minutes = web["routes"][index]
                    where = f"{start} → {end}（最省力：{use_slope}）"
                    self.assertEqual(stops, [list(stop) for stop in build_stops(graph, path)], where)
                    # 上下坡和步行時間是小數，加法順序一樣，但還是容許極小的誤差
                    for web_value, python_value in zip(summary + [minutes], list(route_summary(graph, path)) + [walk_minutes(graph, path)]):
                        self.assertAlmostEqual(web_value, python_value, places=9, msg=where)
                    index = index + 1
        self.assertEqual(index, len(web["routes"]))

        for word, (web_suggest, web_find) in zip(SEARCH_WORDS, web["search"]):
            self.assertEqual(web_suggest, graph.suggest(word), f"推薦清單不同：「{word}」")
            self.assertEqual(web_find, graph.find_place(word), f"找到的地點不同：「{word}」")


    # 網頁版的 Pareto 路線和 Python 版跑同樣的 1056 組：路線、距離、爬升、拿出幾個標籤、檢查幾次道路都要一樣
    # 爬升是小數的加總，兩邊加的順序一樣，結果就會完全一樣
    def test_same_pareto_as_python(self):
        output = subprocess.run(
            ["node", "-e", NODE_PARETO_SCRIPT, os.path.abspath(PATHFINDER_JS), config.MAP_DATA_PATH],
            capture_output=True, check=True,
        ).stdout
        web_results = json.loads(output.decode("utf-8"))

        graph = CampusGraph(config.MAP_DATA_PATH)
        places = [p for p in graph.places if graph.places[p]["type"] != "junction"]
        index = 0
        for start in places:
            for end in places:
                if start == end:
                    continue
                counter = {}
                routes = [[path, distance, up] for path, distance, up in pareto_routes(graph, start, end, counter)]
                self.assertEqual(web_results[index], [routes, counter["labels"], counter["checked"]], f"{start} → {end}")
                index = index + 1
        self.assertEqual(index, 1056)


class TestWebConstants(unittest.TestCase):

    # 網頁版從 config.py 手抄的常數（走路速度、三種演算法的顏色）要和 Python 版一樣，改了一邊忘了改另一邊會失敗
    def test_constants_same_as_config(self):
        docs = os.path.join(os.path.dirname(__file__), "..", "docs")
        with open(os.path.join(docs, "pathfinder.js"), "r", encoding="utf-8") as f:
            pathfinder = f.read()
        with open(os.path.join(docs, "animate.js"), "r", encoding="utf-8") as f:
            animate = f.read()
        walk_speed = re.search(r"var WALK_SPEED = (\d+);", pathfinder).group(1)
        colors = re.search(r"var SEARCH_COLORS = (\[.*?\]);", animate).group(1)
        self.assertEqual(int(walk_speed), config.WALK_SPEED)
        # Pareto 路線合併的單位
        self.assertEqual(float(re.search(r"var PARETO_DISTANCE_STEP = ([\d.]+);", pathfinder).group(1)), config.PARETO_DISTANCE_STEP)
        self.assertEqual(float(re.search(r"var PARETO_CLIMB_STEP = ([\d.]+);", pathfinder).group(1)), config.PARETO_CLIMB_STEP)
        self.assertEqual(json.loads(colors), config.COMPARE_COLORS)
        # 路線可靠度的「短路」長度
        self.assertEqual(int(re.search(r"var SHORT_ROAD_M = (\d+);", pathfinder).group(1)), config.SHORT_ROAD_M)


class TestWebMapData(unittest.TestCase):

    # docs/map_data.js（網頁版用的）要和 data/map_data.json 內容一樣；
    # 不一樣代表改了資料卻忘了執行 python tools/copy_map_data.py
    def test_map_data_js_is_up_to_date(self):
        js_path = os.path.join(os.path.dirname(__file__), "..", "docs", "map_data.js")
        with open(js_path, "r", encoding="utf-8") as f:
            text = f.read()
        # 去掉前面的 `var MAP_DATA = ` 和最後的分號，剩下的就是 JSON
        web_data = json.loads(text[text.index("{"):text.rindex("}") + 1])
        with open(config.MAP_DATA_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        self.assertEqual(web_data, data, "請執行 python tools/copy_map_data.py 更新 docs/map_data.js")

    # docs/elevation_sources.js（網頁版算路線可靠度用的）要和 data/elevation_sources.json 內容一樣
    def test_elevation_sources_js_is_up_to_date(self):
        js_path = os.path.join(os.path.dirname(__file__), "..", "docs", "elevation_sources.js")
        with open(js_path, "r", encoding="utf-8") as f:
            text = f.read()
        web_data = json.loads(text[text.index("{"):text.rindex("}") + 1])
        with open(config.ELEVATION_SOURCES_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        self.assertEqual(web_data, data, "請執行 python tools/copy_map_data.py 更新 docs/elevation_sources.js")

    # docs/scenery.js（網頁版的底圖、顏色、短名稱、名稱位置）要和 ui/scenery.py、config.py 一樣，
    # 兩個版本的地圖才會長得一樣；不一樣代表改了 Python 版的底圖卻忘了執行 python tools/copy_map_data.py
    def test_scenery_js_is_up_to_date(self):
        from tools.copy_map_data import scenery_js_text
        js_path = os.path.join(os.path.dirname(__file__), "..", "docs", "scenery.js")
        with open(js_path, "r", encoding="utf-8") as f:
            text = f.read()
        self.assertEqual(text, scenery_js_text(), "請執行 python tools/copy_map_data.py 更新 docs/scenery.js")


if __name__ == "__main__":
    unittest.main()
