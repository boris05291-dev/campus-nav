# tests/test_pareto.py
# 負責：測試多目標（Pareto）路線 pareto_routes。
# - 回傳的路線兩兩互不支配，依距離排好
# - 距離最小的那條 = Dijkstra 最短距離；爬升最小的那條 = 用「爬升」當權重跑 Dijkstra 的結果
# - 在小地圖上，用「列出所有簡單路徑」的暴力法算出的 Pareto 路線要一樣
# - 起點等於終點、走不到、打錯字，行為和 dijkstra 一致

import os
import unittest

import config
from core.graph import CampusGraph
from core.pathfinder import climb_up, dijkstra, merge_close_routes, pareto_routes
from core.route import pareto_summary

TESTS = os.path.dirname(__file__)
SMALL_MAPS = [os.path.join(TESTS, "test_map.json"), os.path.join(TESTS, "pareto_map.json")]


# 把每條路的權重換成「往上爬幾公尺」的圖，拿來跑 dijkstra，找出爬升最少的路線
# dijkstra 只用到 adjacency、neighbors、step_cost，所以只要有這三個就能用
class ClimbGraph:

    # 記住原本的圖；adjacency 直接用原本的（dijkstra 用它檢查地點存不存在）
    def __init__(self, graph):
        self.graph = graph
        self.adjacency = graph.adjacency

    # 鄰居和原本一樣，但「距離」換成往上爬的公尺數
    def neighbors(self, place):
        return [(n, climb_up(self.graph, place, n)) for n, distance in self.graph.neighbors(place)]

    # 不看坡度：花費就是上面換好的權重
    def step_cost(self, a, b, weight, use_slope):
        return weight


# 一條路線的 (距離, 爬升)
def route_values(graph, path):
    distance = 0
    up = 0
    for i in range(len(path) - 1):
        distance = distance + graph.distance_between(path[i], path[i + 1])
        up = up + climb_up(graph, path[i], path[i + 1])
    return distance, up


# 暴力法：用深度優先搜尋列出 start → end 的所有簡單路徑（不重複經過同一個地點），
# 留下沒有被支配的，再用一樣的規則合併幾乎一樣的路線
def brute_force_pareto(graph, start, end):
    all_routes = []

    # 從 path 的最後一個地點繼續往沒走過的鄰居走，走到終點就記下來
    def walk(path):
        if path[-1] == end:
            distance, up = route_values(graph, path)
            all_routes.append((list(path), distance, up))
            return
        for neighbor, distance in graph.neighbors(path[-1]):
            if neighbor not in path:
                path.append(neighbor)
                walk(path)
                path.pop()

    walk([start])
    all_routes.sort(key=lambda route: (route[1], route[2]))
    front = []
    for route in all_routes:
        # 照 (距離, 爬升) 排好後，爬升比前面留下的都小，才沒有被支配
        if len(front) == 0 or route[2] < front[-1][2] - 1e-9:
            front.append(route)
    return merge_close_routes(front)


# 只比較 (距離, 爬升)：同樣好的路線可能不只一條，不同方法挑到的路線可以不同
def values_only(routes):
    return [(distance, round(up, 6)) for path, distance, up in routes]


class TestPareto(unittest.TestCase):

    # 校園地圖只讀一次，全部測試共用
    @classmethod
    def setUpClass(cls):
        cls.campus = CampusGraph(config.MAP_DATA_PATH)
        cls.places = [p for p in cls.campus.places if cls.campus.places[p]["type"] != "junction"]

    # 手畫小地圖：S → T 有三條 Pareto 路線，經過 E、F 和 D-C 的被支配掉
    def test_small_map_answer(self):
        graph = CampusGraph(SMALL_MAPS[1])
        routes = pareto_routes(graph, "S", "T")
        self.assertEqual(values_only(routes), [(20, 12), (28, 8), (40, 1)])
        self.assertEqual(routes[0][0], ["S", "A", "T"])
        self.assertEqual(routes[2][0], ["S", "C", "T"])

    # 兩個小地圖的每一組起終點，結果都要和暴力法一樣
    def test_same_as_brute_force(self):
        for map_path in SMALL_MAPS:
            graph = CampusGraph(map_path)
            for start in graph.places:
                for end in graph.places:
                    if start == end:
                        continue
                    with self.subTest(map=os.path.basename(map_path), start=start, end=end):
                        self.assertEqual(values_only(pareto_routes(graph, start, end)),
                                         values_only(brute_force_pareto(graph, start, end)))

    # 校園地圖的每一組：路線兩兩互不支配、依距離排好，每條路線的距離和爬升算得對
    def test_not_dominated_on_campus(self):
        for start in self.places:
            for end in self.places:
                if start == end:
                    continue
                routes = pareto_routes(self.campus, start, end)
                for i in range(len(routes)):
                    path, distance, up = routes[i]
                    self.assertEqual((path[0], path[-1]), (start, end))
                    expected = route_values(self.campus, path)
                    self.assertEqual(distance, expected[0])
                    self.assertAlmostEqual(up, expected[1])
                    for j in range(i + 1, len(routes)):
                        # 排在後面的距離比較長，爬升就一定要比較少，不然就是被支配
                        self.assertGreater(routes[j][1], distance)
                        self.assertLess(routes[j][2], up)

    # 距離最小的那條 = Dijkstra 最短距離；爬升最小的那條 = 用爬升當權重的 Dijkstra
    # 爬升取到 0.5 公尺比較（差不到 0.5 公尺的路線會被合併，留下距離比較短的那條）
    def test_ends_match_dijkstra(self):
        climb_graph = ClimbGraph(self.campus)
        step = config.PARETO_CLIMB_STEP
        for start in self.places:
            for end in self.places:
                if start == end:
                    continue
                routes = pareto_routes(self.campus, start, end)
                with self.subTest(start=start, end=end):
                    self.assertEqual(routes[0][1], dijkstra(self.campus, start, end)[1])
                    least_climb = dijkstra(climb_graph, start, end)[1]
                    self.assertEqual(round(routes[-1][2] / step), round(least_climb / step))

    # 起點等於終點：只有一條「不用走」的路線；走不到：空的清單；打錯字：和 dijkstra 一樣丟出 KeyError
    def test_special_cases(self):
        graph = CampusGraph(SMALL_MAPS[0])
        self.assertEqual(pareto_routes(graph, "LIB", "LIB"), [(["LIB"], 0, 0)])
        self.assertEqual(dijkstra(graph, "LIB", "DORM"), ([], float("inf")))
        self.assertEqual(pareto_routes(graph, "LIB", "DORM"), [])
        for start, end in [("沒有", "LIB"), ("LIB", "沒有")]:
            with self.assertRaises(KeyError):
                pareto_routes(graph, start, end)
            with self.assertRaises(KeyError):
                dijkstra(graph, start, end)

    # counter 記錄拿出幾個標籤、檢查幾次道路
    def test_counter(self):
        counter = {}
        pareto_routes(CampusGraph(SMALL_MAPS[1]), "S", "T", counter)
        self.assertGreater(counter["labels"], 0)
        self.assertGreater(counter["checked"], 0)

    # pareto_summary：和最短路線相比多走幾公尺、少爬幾公尺，步行時間
    def test_summary(self):
        graph = CampusGraph(SMALL_MAPS[1])
        rows = pareto_summary(graph, pareto_routes(graph, "S", "T"))
        self.assertEqual([row["extra_m"] for row in rows], [0, 8, 20])
        self.assertEqual([row["less_climb"] for row in rows], [0, 4, 11])
        for row in rows:
            self.assertGreater(row["minutes"], 0)


if __name__ == "__main__":
    unittest.main()
