# tests/test_benchmark.py
# 負責：測試規模實驗（tools/benchmark.py）用的地圖和統計。
# - 方格地圖、10 公尺小段地圖上，三種演算法找到的花費都一樣
# - A* 的估計值可採納：每個點的估計值都不超過到終點的真正最短距離，而且每條路都滿足一致性
# - 最小平方法、標準差算得對
# 方格用小的 k，測試才不會變慢。

import heapq
import math
import random
import unittest

import config
from core.graph import CampusGraph
from core.pathfinder import a_star, bellman_ford, dijkstra
from tools.benchmark import least_squares, make_grid, make_pieces_graph, mean_sd


# 從 end 跑一次 Dijkstra，回傳每個點到 end 的真正最短距離（道路是雙向的，所以反過來算一樣）
def distances_to(graph, end):
    best = {end: 0}
    heap = [(0, end)]
    while heap:
        d, here = heapq.heappop(heap)
        if d > best[here]:
            continue
        for there, length in graph.neighbors(here):
            if there not in best or d + length < best[there]:
                best[there] = d + length
                heapq.heappush(heap, (d + length, there))
    return best


class TestBenchmarkGraphs(unittest.TestCase):

    # 地圖只建一次，全部測試共用
    @classmethod
    def setUpClass(cls):
        cls.grid = make_grid(8, random.Random(1))
        cls.pieces = make_pieces_graph(CampusGraph(config.MAP_DATA_PATH))

    # 方格地圖：k × k 個點、2k(k − 1) 條路，每條路在格距的 1～1.5 倍之間
    def test_grid_shape(self):
        self.assertEqual(len(self.grid.adjacency), 64)
        lengths = [length for roads in self.grid.adjacency.values() for there, length in roads]
        self.assertEqual(len(lengths), 2 * 2 * 8 * 7)
        self.assertTrue(all(10 <= length <= 15 for length in lengths))

    # 三種演算法找到的花費都一樣（方格每一組起終點；小段地圖隨機 40 組）
    def test_same_cost(self):
        rng = random.Random(2)
        places = list(self.pieces.adjacency)
        cases = [(self.grid, a, b) for a in self.grid.adjacency for b in [(0, 0), (7, 7), (3, 5)]]
        cases += [(self.pieces, *rng.sample(places, 2)) for i in range(40)]
        for graph, start, end in cases:
            costs = [algorithm(graph, start, end)[1] for algorithm in [dijkstra, a_star, bellman_ford]]
            with self.subTest(start=start, end=end):
                self.assertAlmostEqual(costs[0], costs[1], places=6)
                self.assertAlmostEqual(costs[0], costs[2], places=6)

    # A* 的估計值可採納：h(v) ≤ v 到終點的真正最短距離；也一致：每條路 h(u) ≤ w(u, v) + h(v)
    def test_guess_admissible_and_consistent(self):
        for graph in [self.grid, self.pieces]:
            for end in list(graph.adjacency)[::17]:
                truth = distances_to(graph, end)
                for place in graph.adjacency:
                    guess = graph.straight_distance(place, end)
                    self.assertLessEqual(guess, truth[place] + 1e-9)
                    for there, length in graph.neighbors(place):
                        self.assertLessEqual(guess, length + graph.straight_distance(there, end) + 1e-9)

    # 小段地圖：每條路的小段加起來等於原本的道路長度（差不到半公尺），海拔在兩端之間
    def test_pieces_match_campus(self):
        campus = CampusGraph(config.MAP_DATA_PATH)
        self.assertEqual(len(self.pieces.adjacency) - len(campus.places),
                         sum(len(n) for n in self.pieces.adjacency.values()) // 2 - len(campus.edges))
        for edge in campus.edges[:20]:
            path, length = dijkstra(self.pieces, edge["from"], edge["to"])
            self.assertLessEqual(length, edge["distance"] + 0.5)


class TestStatistics(unittest.TestCase):

    # 點都在一條線上時，最小平方法要剛好找到那條線
    def test_least_squares(self):
        a, b = least_squares([0, 1, 2, 3], [1, 3, 5, 7])
        self.assertAlmostEqual(a, 1)
        self.assertAlmostEqual(b, 2)

    # 樣本標準差（除以 n − 1）
    def test_mean_sd(self):
        mean, sd = mean_sd([2, 4, 4, 4, 5, 5, 7, 9])
        self.assertAlmostEqual(mean, 5)
        self.assertAlmostEqual(sd, math.sqrt(32 / 7))


if __name__ == "__main__":
    unittest.main()
