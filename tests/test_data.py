# tests/test_data.py
# 負責：檢查「真正的」地圖資料 data/map_data.json 有沒有打錯。
# 其他測試用的是 4 個點的小地圖，只能確認程式邏輯；這裡確認的是資料本身，
# 以後改了 JSON（加路、改距離、改 id），跑一次測試就知道有沒有改壞。
# 也測試 core/graph.py 的 load_error_reason（讀地圖失敗時顯示的中文原因）。

import json
import math
import os
import unittest

import config
from core.graph import CampusGraph, load_error_reason
from core.pathfinder import a_star, dijkstra
from ui.scenery import BUILDINGS

# 「公尺 ÷ 像素長度」的合理範圍。目前每條路都在 0.67 ~ 1.0 之間，
# 超出這個範圍，很可能是 distance_m 或 path 打錯了
MIN_METERS_PER_PIXEL = 0.5
MAX_METERS_PER_PIXEL = 1.2

# 道路坡度的上限（%）。目前最陡的是 I 教學大樓北邊 jR7 - jN4 那段（約 33%），超過 50% 就當作打錯
MAX_SLOPE = 50

# 三個海拔來源（tools/fetch_elevation.py）的差距上限（公尺）。目前最大約 27 公尺
MAX_SOURCE_SPREAD = 35
ELEVATION_SOURCES_PATH = os.path.join(os.path.dirname(config.MAP_DATA_PATH), "elevation_sources.json")


# 用經緯度算兩個地點之間的直線距離（公尺），這是球面上兩點距離的公式（haversine）
def straight_distance(a, b):
    earth_radius = 6371000
    lat1 = math.radians(a["lat"])
    lat2 = math.radians(b["lat"])
    d_lat = lat2 - lat1
    d_lng = math.radians(b["lng"] - a["lng"])
    h = math.sin(d_lat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(d_lng / 2) ** 2
    return 2 * earth_radius * math.asin(math.sqrt(h))


# 算一條折線的長度（像素）：把每一小段的長度加起來
def path_length(path):
    total = 0
    for i in range(len(path) - 1):
        total = total + math.dist(path[i], path[i + 1])
    return total


class TestMapData(unittest.TestCase):

    # 每個測試開始前，讀真正的地圖；經緯度 CampusGraph 沒有存，所以另外直接讀 JSON
    def setUp(self):
        self.graph = CampusGraph(config.MAP_DATA_PATH)
        with open(config.MAP_DATA_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        self.raw_nodes = {}
        for node in data["nodes"]:
            self.raw_nodes[node["id"]] = node

    # 每條路的「公尺 ÷ 像素長度」要在合理範圍內，太大或太小代表距離或折線打錯
    def test_distance_matches_drawn_path(self):
        for edge in self.graph.edges:
            ratio = edge["distance"] / path_length(edge["path"])
            # subTest：有錯時會告訴我們是哪一條路
            with self.subTest(road=edge["from"] + " - " + edge["to"]):
                self.assertGreaterEqual(ratio, MIN_METERS_PER_PIXEL)
                self.assertLessEqual(ratio, MAX_METERS_PER_PIXEL)

    # 沿著道路走，不可能比兩點之間的直線還短；經緯度本身有誤差，所以留 5% 的空間
    def test_road_not_shorter_than_straight_line(self):
        for edge in self.graph.edges:
            a = self.raw_nodes[edge["from"]]
            b = self.raw_nodes[edge["to"]]
            with self.subTest(road=edge["from"] + " - " + edge["to"]):
                self.assertGreaterEqual(edge["distance"], straight_distance(a, b) * 0.95)

    # A* 的估計值（graph.straight_distance）不能比走這條路真正的花費大，不然 A* 可能找錯路
    # 兩個方向、有沒有算坡度都要檢查（下坡時花費最小，最容易出問題）
    def test_a_star_guess_not_too_big(self):
        for edge in self.graph.edges:
            a = edge["from"]
            b = edge["to"]
            for here, there in [(a, b), (b, a)]:
                guess = self.graph.straight_distance(here, there)
                for use_slope in [False, True]:
                    cost = self.graph.step_cost(here, there, edge["distance"], use_slope)
                    with self.subTest(road=here + " → " + there, use_slope=use_slope):
                        self.assertLessEqual(guess, cost)

    # 每一組起點、終點，A* 找到的花費都要和 Dijkstra 一樣（有沒有算坡度都要）
    def test_a_star_same_as_dijkstra(self):
        ids = list(self.graph.places)
        for start in ids:
            for end in ids:
                for use_slope in [False, True]:
                    expected = dijkstra(self.graph, start, end, use_slope)[1]
                    result = a_star(self.graph, start, end, use_slope)[1]
                    with self.subTest(start=start, end=end, use_slope=use_slope):
                        self.assertAlmostEqual(result, expected)

    # 道路是雙向的，所以只要從一個地點走得到其他每個地點，任兩個地點之間就都走得到
    def test_all_places_reachable(self):
        places = []
        for place_id, place in self.graph.places.items():
            if place["type"] != "junction":
                places.append(place_id)
        first = places[0]
        for place_id in places[1:]:
            with self.subTest(place=place_id):
                path, total = dijkstra(self.graph, first, place_id)
                self.assertNotEqual(path, [])

    # 每個地點都要有海拔，而且在合理範圍（校區在內門山區，大約 50 ~ 250 公尺）
    def test_elevation_filled(self):
        for place_id, place in self.graph.places.items():
            with self.subTest(place=place_id):
                self.assertIsNotNone(place["elevation"])
                self.assertGreater(place["elevation"], 50)
                self.assertLess(place["elevation"], 250)

    # map_data.json 的海拔：有實地量測（"survey" 欄位，tools/check_survey.py --apply 寫的）的地點要等於量測值，
    # 其他地點要等於 data/elevation_sources.json 三個來源的中位數
    # （手動改了海拔卻沒改來源，或來源重查了卻沒寫回，這個測試會失敗）
    def test_elevation_is_median_of_sources(self):
        with open(ELEVATION_SOURCES_PATH, "r", encoding="utf-8") as f:
            sources = json.load(f)["places"]
        self.assertEqual(set(sources), set(self.graph.places))
        for place_id, values in sources.items():
            three = sorted([values["copernicus90"], values["srtm30"], values["aster30"]])
            expected = values.get("survey", three[1])
            with self.subTest(place=place_id):
                self.assertEqual(self.graph.places[place_id]["elevation"], expected)

    # 三個來源差太多（超過 MAX_SOURCE_SPREAD 公尺），代表某個來源查錯了，或經緯度打錯跑到別的地方
    def test_elevation_sources_agree(self):
        with open(ELEVATION_SOURCES_PATH, "r", encoding="utf-8") as f:
            sources = json.load(f)["places"]
        for place_id, values in sources.items():
            three = [values["copernicus90"], values["srtm30"], values["aster30"]]
            with self.subTest(place=place_id):
                self.assertLessEqual(max(three) - min(three), MAX_SOURCE_SPREAD)

    # 每條路的坡度不能超過 MAX_SLOPE；超過的話很可能是海拔或距離打錯了
    def test_slope_reasonable(self):
        for edge in self.graph.edges:
            with self.subTest(road=edge["from"] + " - " + edge["to"]):
                self.assertLessEqual(abs(self.graph.slope_percent(edge["from"], edge["to"])), MAX_SLOPE)

    # 實地確認過的樓梯（2026-11-24），JSON 裡都要標 "stairs": true；其他道路都不是樓梯
    # jR18 - jR19 是看了很陡小段清單後確認的樓梯（同一天加上）
    # jR19 - jN13、P5 - jR31、P10 - jP9、jR18 - jR17、jR19 - jR20、A - jR10 是 2026-12-07 實地量測時確認的樓梯
    def test_known_stairs(self):
        expected = [("P12", "P11"), ("P11", "P10"), ("F", "jF"), ("P5", "jN13"),
                    ("P5", "jN14"), ("jR39", "P6"), ("jR18", "jR19"), ("jR19", "jN13"),
                    ("P5", "jR31"), ("P10", "jP9"), ("jR18", "jR17"), ("jR19", "jR20"),
                    ("A", "jR10")]
        found = []
        for edge in self.graph.edges:
            if edge["stairs"]:
                found.append((edge["from"], edge["to"]))
        self.assertEqual(sorted(found), sorted(expected))

    # 實地確認過的道路（"checked": 日期），來源是 README「九、依老師建議的改善」開頭是「實地確認」的列、
    # docs/agents/量測檢查清單.md 的 S1～S14，和 git log --grep="實地" 的日期；其他道路都還沒確認
    # 2026-11-24：當天實地確認的 7 段樓梯
    # 2026-12-07：J 圖書館、jR32 → jR9、I 教學大樓和 K 學生餐廳一帶、S1～S14 陡坡和樓梯、地圖數字本來就對的路
    def test_known_checked(self):
        expected = {}
        for a, b in [("jR18", "jR19"), ("P12", "P11"), ("P11", "P10"), ("F", "jF"), ("P5", "jN13"),
                     ("P5", "jN14"), ("jR39", "P6")]:
            expected[frozenset((a, b))] = "2026-11-24"
        for a, b in [("J", "jR42"), ("jR32", "jR9"), ("jR19", "jN13"), ("jR7", "jN4"), ("jN4", "I"),
                     ("jN4", "jR41"), ("jR41", "jN5"), ("jN5", "jK"), ("jK", "jN3"), ("jN3", "K"),
                     ("jP9", "jR11"), ("P10", "jP9"), ("jR21", "jN17"), ("P5", "jR31"), ("jR18", "jR17"),
                     ("jR19", "jR20"), ("jR22", "jR16"), ("jR5", "jR12"), ("jR35", "jR7"), ("jR9", "jR2"),
                     ("P13", "jR48"), ("jR47", "jR36"), ("j13", "jR48"), ("jN3", "jN2"), ("jN3", "H"),
                     ("A", "jR10"), ("jR49", "M")]:
            expected[frozenset((a, b))] = "2026-12-07"
        # 2026-12-12：實地走過其他路，只剩下面 12 條還沒確認（使用者依 data/道路確認表.csv 回報）
        unchecked = {frozenset(pair) for pair in [
            ("jD", "jR15"), ("jSE", "jR37"), ("jR25", "gateN"), ("jR11", "jC"), ("jR40", "jLoopE"),
            ("jS1", "j14"), ("jR28", "jR24"), ("jR15", "jR13"), ("jR39", "jR1"), ("jN12", "jR25"),
            ("jSE", "jN15"), ("P1", "jN15")]}
        for edge in self.graph.edges:
            key = frozenset((edge["from"], edge["to"]))
            if key not in expected and key not in unchecked:
                expected[key] = "2026-12-12"
        found = {}
        for edge in self.graph.edges:
            a, b = edge["from"], edge["to"]
            # is_checked 兩個方向都要一樣
            self.assertEqual(self.graph.is_checked(a, b), edge["checked"] is not None)
            self.assertEqual(self.graph.is_checked(b, a), edge["checked"] is not None)
            if edge["checked"] is not None:
                found[frozenset((a, b))] = edge["checked"]
        self.assertEqual(found, expected)
        # 實地確認過的樓梯都要標 checked（樓梯都是實地看過才標的）
        for edge in self.graph.edges:
            if edge["stairs"]:
                self.assertIsNotNone(edge["checked"], edge["from"] + " - " + edge["to"])

    # 樓層資料（floors）只能填在建築和設施上，每一層至少要有一個單位，單位名稱不能是空的
    def test_floors_reasonable(self):
        for place_id, place in self.graph.places.items():
            for floor, rooms in place["floors"].items():
                with self.subTest(place=place_id, floor=floor):
                    self.assertNotEqual(place["type"], "junction")
                    self.assertGreater(len(rooms), 0)
                    for room in rooms:
                        self.assertNotEqual(room.strip(), "")

    # 行政地圖上的單位，打名稱就要找得到所在的建築（抽幾個常用的檢查）
    def test_find_offices(self):
        self.assertEqual(self.graph.find_place("出納"), "C")
        self.assertEqual(self.graph.find_place("註冊"), "C")
        self.assertEqual(self.graph.find_place("學餐"), "K")
        self.assertEqual(self.graph.find_place("觀光"), "F")
        self.assertEqual(self.graph.find_place("體育室"), "P6")
        # 「會計」C 棟和 I 棟都有，要讓使用者自己選
        self.assertEqual(sorted(self.graph.suggest("會計")), ["C", "I"])

    # scenery.py 的建築物是用地點 id 找位置，JSON 改了 id 卻忘了改這裡，程式一開就會當掉
    def test_building_ids_exist(self):
        for building in BUILDINGS:
            place_id = building[0]
            # 不用 assertIn：它失敗時會把整份地圖印出來，太長看不清楚
            self.assertTrue(place_id in self.graph.places, "JSON 裡找不到 scenery.py 用到的地點 id：" + place_id)


class TestLoadErrorReason(unittest.TestCase):

    # 每種讀地圖的錯誤，都要換成對應的中文原因
    def test_reasons(self):
        self.assertEqual(load_error_reason(FileNotFoundError()), "找不到地圖檔。")
        with self.assertRaises(json.JSONDecodeError) as caught:
            json.loads('{"nodes": [}')
        self.assertIn("第 1 行", load_error_reason(caught.exception))
        self.assertIn("nodes", load_error_reason(KeyError("nodes")))
        self.assertEqual(load_error_reason(ValueError("道路連到不存在的地點：X")), "道路連到不存在的地點：X")
        self.assertIn("格式不對", load_error_reason(TypeError("string indices must be integers")))


if __name__ == "__main__":
    unittest.main()
