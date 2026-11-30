# tests/test_graph.py
# 負責：用 unittest 測試 core/graph.py，
# 確認 CampusGraph 能正確讀取 JSON、建立鄰接表、算出權重。

import json
import os
import tempfile
import unittest

from core.graph import CampusGraph
from core.pathfinder import dijkstra

# 測試地圖放在這個測試檔旁邊（和 test_pathfinder.py 共用）
TEST_MAP = os.path.join(os.path.dirname(__file__), "test_map.json")
# 格式錯誤的小地圖，網頁版的測試（test_web_pathfinder.py）也用同一份
BAD_MAPS = os.path.join(os.path.dirname(__file__), "bad_maps.json")


class TestCampusGraph(unittest.TestCase):

    # 每個測試開始前，都重新讀一次測試地圖
    def setUp(self):
        self.graph = CampusGraph(TEST_MAP)

    # 鄰接表是雙向的：餐廳的鄰居有圖書館和體育館
    def test_neighbors(self):
        self.assertEqual(sorted(self.graph.neighbors("EAT")), [("GYM", 3), ("LIB", 4)])

    # 道路連到不存在的地點（例如 JSON 打錯字）要報錯，兩端都要檢查
    def test_add_road_unknown_place(self):
        with self.assertRaises(ValueError):
            self.graph.add_road("LIB", "不存在", 5)
        with self.assertRaises(ValueError):
            self.graph.add_road("不存在", "LIB", 5)

    # 距離是負數或 0 都要報錯：Dijkstra 不能處理負的距離；
    # 0 公尺的路會讓 A* 的估計值（直線距離）比真正的花費大，A* 可能找錯路
    def test_add_road_negative_or_zero_distance(self):
        for distance in [-1, 0]:
            with self.subTest(distance=distance):
                with self.assertRaises(ValueError):
                    self.graph.add_road("LIB", "DORM", distance)

    # 距離不是數字（JSON 裡寫成 "10"）要報中文的 ValueError，不是讓程式當掉
    def test_add_road_distance_not_number(self):
        with self.assertRaises(ValueError):
            self.graph.add_road("LIB", "DORM", "10")

    # 地圖檔最外層不是 { }（例如寫成 [ ]）要報 ValueError
    def test_load_root_not_dict(self):
        folder = tempfile.mkdtemp()
        bad_map = os.path.join(folder, "bad_map.json")
        with open(bad_map, "w", encoding="utf-8") as f:
            f.write("[]")
        with self.assertRaises(ValueError):
            CampusGraph(bad_map)
        os.remove(bad_map)
        os.rmdir(folder)

    # 兩個直接相連的地點，要回傳道路距離（兩個方向都一樣）
    def test_distance_between(self):
        self.assertEqual(self.graph.distance_between("LIB", "EAT"), 4)
        self.assertEqual(self.graph.distance_between("EAT", "LIB"), 4)

    # 沒有直接相連的道路要報錯
    def test_distance_between_not_connected(self):
        with self.assertRaises(ValueError):
            self.graph.distance_between("LIB", "DORM")

    # 照 JSON 的方向走，折線不變；反方向走，折線要倒過來
    def test_edge_points_direction(self):
        self.assertEqual(self.graph.edge_points("LIB", "EAT"), [[0, 0], [5, 5], [10, 0]])
        self.assertEqual(self.graph.edge_points("EAT", "LIB"), [[10, 0], [5, 5], [0, 0]])

    # JSON 沒給 path 的道路，用兩個地點連成直線
    def test_edge_points_default_straight(self):
        self.assertEqual(self.graph.edge_points("EAT", "GYM"), [[10, 0], [20, 0]])

    # 打完整名稱、代號（大小寫都可以）、或只有一個地點符合的部分文字，都找得到
    def test_find_place_found(self):
        self.assertEqual(self.graph.find_place("J 圖書館"), "LIB")
        self.assertEqual(self.graph.find_place("j"), "LIB")
        self.assertEqual(self.graph.find_place("圖書"), "LIB")
        self.assertEqual(self.graph.find_place("  餐廳  "), "EAT")

    # 用空白分開好幾個字：推薦清單只有一個地點時，find_place 也要找得到（兩邊規則要一樣）
    def test_find_place_multiple_words(self):
        self.assertEqual(self.graph.suggest("j 館"), ["LIB"])
        self.assertEqual(self.graph.find_place("j 館"), "LIB")

    # 同兩個地點再加一條路（不管方向）要報錯：不然演算法走的那條和查到的那條（長度、樓梯、折線）可能不一樣
    # 道路兩端是同一個地點也要報錯
    def test_add_road_parallel_or_loop(self):
        with self.assertRaises(ValueError):
            self.graph.add_road("LIB", "GYM", 2)
        with self.assertRaises(ValueError):
            self.graph.add_road("GYM", "LIB", 2, stairs=True)
        with self.assertRaises(ValueError):
            self.graph.add_road("LIB", "LIB", 1)
        self.assertEqual(self.graph.distance_between("LIB", "GYM"), 10)

    # 距離是 NaN、無限大、True（JSON 的 true）都不是正常的數字，要報錯
    def test_add_road_strange_numbers(self):
        for distance in [float("nan"), float("inf"), True]:
            with self.subTest(distance=distance):
                with self.assertRaises(ValueError):
                    self.graph.add_road("LIB", "DORM", distance)

    # 折線少於兩個點、點的格式不對，或 stairs 不是 true/false，都要報錯
    def test_add_road_bad_path_or_stairs(self):
        for path in [[[0, 0]], [[0, 0], [1]], [[0, 0], ["1", 2]], "abc"]:
            with self.subTest(path=path):
                with self.assertRaises(ValueError):
                    self.graph.add_road("LIB", "DORM", 5, path)
        with self.assertRaises(ValueError):
            self.graph.add_road("LIB", "DORM", 5, None, "yes")

    # 用格式錯誤的地圖 JSON 建 CampusGraph，要報 ValueError（中文原因），不是讓程式當掉或默默接受
    # 錯誤的例子放在 bad_maps.json（和網頁版共用）；NaN、無限大不能寫進 JSON 給網頁版讀，所以在這裡另外加
    # 也確認 bad_maps.json 裡正確的那張（ok）讀得進來，才知道報錯是因為那一個錯誤，不是底稿本身就錯
    def test_load_bad_data(self):
        with open(BAD_MAPS, "r", encoding="utf-8") as f:
            maps = json.load(f)
        nan_map = json.loads(json.dumps(maps["ok"]))
        nan_map["nodes"][0]["elevation"] = float("nan")
        inf_map = json.loads(json.dumps(maps["ok"]))
        inf_map["edges"][0]["distance_m"] = float("inf")
        cases = maps["bad"] + [["海拔是 NaN", nan_map], ["距離是無限大", inf_map]]
        folder = tempfile.mkdtemp()
        path = os.path.join(folder, "map.json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(maps["ok"], f)
        CampusGraph(path)
        for name, data in cases:
            with self.subTest(name):
                with open(path, "w", encoding="utf-8") as f:
                    json.dump(data, f)
                with self.assertRaises(ValueError):
                    CampusGraph(path)
        os.remove(path)
        os.rmdir(folder)

    # id 是 __proto__、constructor、含 | 這些合法但特別的名字，也要讀得進來、找得到路
    # （網頁版曾經把 __proto__ 誤判成重複；test_web_pathfinder.py 會比對兩版在這張圖上的結果一樣）
    def test_strange_ids(self):
        with open(BAD_MAPS, "r", encoding="utf-8") as f:
            data = json.load(f)["ok_strange_ids"]
        folder = tempfile.mkdtemp()
        path = os.path.join(folder, "map.json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f)
        graph = CampusGraph(path)
        os.remove(path)
        os.rmdir(folder)
        self.assertTrue(graph.is_stairs("a|b", "c"))
        self.assertFalse(graph.is_stairs("a", "b|c"))
        # 走一長串（5 段 × 110 = 550）比繞 hasOwnProperty（500 + 110 + 110 = 720）近
        route, total = dijkstra(graph, "__proto__", "a")
        self.assertEqual(route, ["__proto__", "constructor", "toString", "a|b", "c", "a"])
        self.assertEqual(total, 550)

    # 只有緯度、沒有經度時，直線距離當作不知道（0），不能因為讀不到 lng 而當掉
    def test_straight_distance_missing_lng(self):
        self.graph.places["LIB"]["lat"] = 22.9
        self.graph.places["EAT"]["lat"] = 22.9
        self.graph.places["EAT"]["lng"] = 120.4
        self.assertEqual(self.graph.straight_distance("LIB", "EAT"), 0)

    # 短名稱：去掉括號裡的說明；沒有括號就是原本的名稱
    def test_short_name(self):
        self.graph.places["EAT"]["name"] = "餐廳（體育館旁）"
        self.assertEqual(self.graph.short_name("EAT"), "餐廳")
        self.assertEqual(self.graph.short_name("LIB"), "J 圖書館")

    # 空白、找不到、或符合好幾個地點（圖書館和體育館都有「館」），回傳 None
    def test_find_place_not_found(self):
        self.assertIsNone(self.graph.find_place(""))
        self.assertIsNone(self.graph.find_place("教室"))
        self.assertIsNone(self.graph.find_place("館"))

    # 什麼都沒打：推薦全部地點（照名稱排）
    def test_suggest_empty_shows_all(self):
        self.assertEqual(self.graph.suggest(""), ["LIB", "DORM", "EAT", "GYM"])

    # 打代號、部分名稱、用空白分開的好幾個字，都推薦得出來；找不到就是空清單
    def test_suggest_matches(self):
        self.assertEqual(self.graph.suggest("j")[0], "LIB")
        self.assertEqual(self.graph.suggest("館"), ["LIB", "GYM"])
        self.assertEqual(self.graph.suggest("j 館"), ["LIB"])
        self.assertEqual(self.graph.suggest("教室"), [])

    # 名稱開頭就一樣的，要排在「名稱中間才有」的前面
    def test_suggest_startswith_first(self):
        # 只照名稱排的話「餐」會排在「體」前面，所以這個測試能確認是先比「像不像」
        self.graph.places["EAT"]["name"] = "餐廳（體育館旁）"
        self.assertEqual(self.graph.suggest("體育"), ["GYM", "EAT"])

    # 打樓層裡的單位名稱（例如「出納」），也要找得到那棟建築；名稱和單位可以混著打
    def test_suggest_matches_rooms(self):
        self.assertEqual(self.graph.suggest("出納"), ["EAT"])
        self.assertEqual(self.graph.find_place("出納"), "EAT")
        self.assertEqual(self.graph.suggest("餐廳 會計"), ["EAT"])
        self.assertEqual(self.graph.suggest("圖書 出納"), [])

    # 推薦清單的樓層提示：打的是單位就說在幾樓；打的是名稱本身、或沒有樓層資料，就是空字串
    def test_room_hint(self):
        self.assertEqual(self.graph.room_hint("EAT", "出納"), "2F 出納")
        self.assertEqual(self.graph.room_hint("EAT", "餐廳"), "")
        self.assertEqual(self.graph.room_hint("EAT", ""), "")
        self.assertEqual(self.graph.room_hint("LIB", "出納"), "")

    # 樓層說明：高樓層排前面；沒有樓層資料的地點回傳空清單
    def test_floor_lines(self):
        self.assertEqual(self.graph.floor_lines("EAT"), ["2F：出納、會計", "1F：學餐"])
        self.assertEqual(self.graph.floor_lines("LIB"), [])


if __name__ == "__main__":
    unittest.main()
