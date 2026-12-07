# tests/test_route.py
# 負責：用 unittest 測試 core/route.py 的 build_stops、route_via、plan_route，
# 確認路口會被跳過、路口那幾段的距離會加到下一站、轉彎判斷正確。

import os
import unittest

from core.graph import CampusGraph
from core.pathfinder import dijkstra
import config
from core.route import build_stops, load_surveyed, plan_route, reliability_lines, route_reliability, route_via

# 測試地圖放在這個測試檔旁邊（和其他測試共用）
TEST_MAP = os.path.join(os.path.dirname(__file__), "test_map.json")


class TestBuildStops(unittest.TestCase):

    # 每個測試開始前重新讀測試地圖，再加一個路口 J1，讓「體育館 → J1 → 宿舍」走得通
    # J1 在體育館正下方（畫面座標 y 往下變大），從餐廳往右走到體育館再往 J1，是右轉
    def setUp(self):
        self.graph = CampusGraph(TEST_MAP)
        self.graph.places["J1"] = {"name": "路口", "type": "junction", "x": 20, "y": 10}
        self.graph.adjacency["J1"] = []
        self.graph.add_road("GYM", "J1", 5)
        self.graph.add_road("J1", "DORM", 6)

    # 沒有路口：每一站都列出來，距離就是每一段道路的長度
    # 圖書館→餐廳那條路是彎的（經過 (5, 5)），到餐廳時是往右上走，接著往右走，所以是右轉
    # 如果只看地點連成的直線（三個地點都在 y=0），會誤判成直走
    def test_no_junction(self):
        stops = build_stops(self.graph, ["LIB", "EAT", "GYM"])
        self.assertEqual(stops, [("LIB", 0, None), ("EAT", 4, None), ("GYM", 3, "右轉")])

    # 路口要跳過，路口前後兩段的距離（5 + 6）加到下一站
    def test_junction_skipped(self):
        stops = build_stops(self.graph, ["GYM", "J1", "DORM"])
        self.assertEqual(stops, [("GYM", 0, None), ("DORM", 11, None)])

    # 轉彎要看「離開上一站的那條路」：從體育館往下走到 J1，是右轉
    def test_turn_after_stop(self):
        stops = build_stops(self.graph, ["EAT", "GYM", "J1", "DORM"])
        self.assertEqual(stops, [("EAT", 0, None), ("GYM", 3, None), ("DORM", 11, "右轉")])

    # 只有起點（起點等於終點）：只有一站，距離 0
    def test_single_place(self):
        self.assertEqual(build_stops(self.graph, ["LIB"]), [("LIB", 0, None)])


class TestRouteVia(unittest.TestCase):

    # 每個測試開始前，都重新讀一次測試地圖
    def setUp(self):
        self.graph = CampusGraph(TEST_MAP)

    # 餐廳 → 圖書館（4）→ 體育館（圖書館→餐廳→體育館 7），共 11；餐廳會經過兩次
    def test_via_detour(self):
        path, total = route_via(self.graph, "EAT", "LIB", "GYM")
        self.assertEqual(path, ["EAT", "LIB", "EAT", "GYM"])
        self.assertEqual(total, 11)

    # 途經點本來就在最短路線上：結果和直接走一樣，途經點只出現一次
    def test_via_on_the_way(self):
        self.assertEqual(route_via(self.graph, "LIB", "EAT", "GYM"), (["LIB", "EAT", "GYM"], 7))

    # 途經點和起點或終點一樣：等於沒有途經點
    def test_via_same_as_start_or_end(self):
        expected = dijkstra(self.graph, "LIB", "GYM")
        self.assertEqual(route_via(self.graph, "LIB", "LIB", "GYM"), expected)
        self.assertEqual(route_via(self.graph, "LIB", "GYM", "GYM"), expected)

    # 起點到途經點、或途經點到終點走不到（宿舍沒有道路）：回傳走不到
    def test_via_unreachable(self):
        self.assertEqual(route_via(self.graph, "LIB", "DORM", "GYM"), ([], float("inf")))
        self.assertEqual(route_via(self.graph, "DORM", "LIB", "GYM"), ([], float("inf")))

    # 有傳 counter 時，兩段的搜尋過程要接起來，第二段的檢查次數接在第一段後面
    def test_via_counter_steps(self):
        counter = {}
        route_via(self.graph, "LIB", "EAT", "GYM", False, dijkstra, counter)
        self.assertEqual(counter["steps"][0][0], ["LIB"])
        self.assertEqual(counter["steps"][-1][0], ["GYM"])
        self.assertEqual(counter["steps"][-1][1], counter["checked"])
        # 檢查次數只會越來越多，不會變少
        for i in range(len(counter["steps"]) - 1):
            self.assertLessEqual(counter["steps"][i][1], counter["steps"][i + 1][1])


class TestPlanRoute(unittest.TestCase):

    # 每個測試開始前，都重新讀一次測試地圖
    def setUp(self):
        self.graph = CampusGraph(TEST_MAP)

    # 一般情況：沒有錯誤，結果和 dijkstra 一樣
    def test_ok(self):
        self.assertEqual(plan_route(self.graph, "LIB", "GYM", False, None), (["LIB", "EAT", "GYM"], 7, None))

    # 起點或終點找不到：錯誤訊息要說是哪一個
    def test_missing_start_or_end(self):
        self.assertIn("起點", plan_route(self.graph, None, "GYM", False, None)[2])
        self.assertIn("終點", plan_route(self.graph, "LIB", None, False, None)[2])

    # 途經點沒填：當作沒有途經點；有填卻找不到：要報錯，不能當作沒填
    def test_via_empty_or_not_found(self):
        self.assertIsNone(plan_route(self.graph, "LIB", "GYM", False, None)[2])
        self.assertIn("途經點", plan_route(self.graph, "LIB", "GYM", True, None)[2])

    # 起點等於終點：沒有途經點要報錯；有不同的途經點就可以（去了再回來）
    def test_same_start_and_end(self):
        self.assertIn("同一個", plan_route(self.graph, "LIB", "LIB", False, None)[2])
        self.assertIn("同一個", plan_route(self.graph, "LIB", "LIB", True, "LIB")[2])
        self.assertEqual(plan_route(self.graph, "LIB", "LIB", True, "EAT"), (["LIB", "EAT", "LIB"], 8, None))

    # 走不到（宿舍沒有道路）：要報錯
    def test_unreachable(self):
        self.assertEqual(plan_route(self.graph, "LIB", "DORM", False, None)[0], [])
        self.assertIn("沒有道路", plan_route(self.graph, "LIB", "DORM", False, None)[2])


# 路線可靠度：用 4 個點的小地圖手算答案
# LIB-EAT 4 公尺、EAT-GYM 3 公尺、LIB-GYM 10 公尺，三條都短於 20 公尺
class TestRouteReliability(unittest.TestCase):

    # 每個測試前重新讀小地圖，改了 checked、stairs 不會影響別的測試
    def setUp(self):
        self.graph = CampusGraph(TEST_MAP)

    # 都沒確認過：確認 0 公尺、短路 2 段；LIB-EAT 標成確認過、EAT-GYM 標成樓梯之後重算
    def test_small_map(self):
        path = ["LIB", "EAT", "GYM"]
        self.assertEqual(route_reliability(self.graph, path, set()),
                         {"checked_m": 0, "total_m": 7, "unchecked_short": 2, "stairs": 0, "surveyed_places": 0})
        self.graph.find_edge("LIB", "EAT")["checked"] = "2026-12-07"
        self.graph.find_edge("EAT", "GYM")["stairs"] = True
        # DORM 不在路線上，不算
        result = route_reliability(self.graph, path, {"EAT", "GYM", "DORM"})
        self.assertEqual(result, {"checked_m": 4, "total_m": 7, "unchecked_short": 1, "stairs": 1, "surveyed_places": 2})
        # 4 / 7 = 57.14%
        self.assertEqual(reliability_lines(result),
                         ["實地確認過的路：4 / 7 公尺（57%）", "未確認的短路 1 段、樓梯 1 段", "海拔實地修正的地點 2 個"])

    # 路線只有一個點或是空的：長度 0，百分比不顯示，不能除以 0
    def test_empty_route(self):
        for path in [[], ["LIB"]]:
            result = route_reliability(self.graph, path, {"LIB"})
            self.assertEqual(result["total_m"], 0)
            self.assertEqual(reliability_lines(result)[0], "實地確認過的路：0 / 0 公尺")

    # 起點等於終點（宿舍 → 7-11 → 宿舍那種）：同一個地點經過兩次，只算一次
    def test_same_place_counted_once(self):
        result = route_reliability(self.graph, ["LIB", "EAT", "LIB"], {"LIB"})
        self.assertEqual(result["surveyed_places"], 1)
        self.assertEqual(result["total_m"], 8)

    # 剛好 20 公尺不算短路（要「短於」SHORT_ROAD_M）
    def test_short_road_limit(self):
        self.graph.find_edge("LIB", "GYM")["distance"] = config.SHORT_ROAD_M
        self.assertEqual(route_reliability(self.graph, ["LIB", "GYM"], set())["unchecked_short"], 0)

    # .5 要進位（Python 的 round(0.5) 是 0，網頁版 Math.round 是 1，兩邊要一樣）
    def test_percent_rounds_half_up(self):
        lines = reliability_lines({"checked_m": 1, "total_m": 8, "unchecked_short": 0, "stairs": 0, "surveyed_places": 0})
        self.assertEqual(lines[0], "實地確認過的路：1 / 8 公尺（13%）")

    # 真的資料：elevation_sources.json 有 17 個地點有 survey 值
    def test_load_surveyed(self):
        surveyed = load_surveyed()
        self.assertEqual(len(surveyed), 17)
        self.assertIn("J", surveyed)
        self.assertNotIn("A", surveyed)


if __name__ == "__main__":
    unittest.main()
