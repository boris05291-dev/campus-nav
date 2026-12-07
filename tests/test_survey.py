# tests/test_survey.py
# 負責：測試實地量測表 data/field_survey.csv 和比對工具 tools/check_survey.py。
# - 量測表：欄位對、Excel 打得開（UTF-8 有 BOM）、要量的點都在、回到起點、每個點都存在
# - 漂移修正和歸零：用「知道正確答案」的假資料，加上漂移和偏移後，要能算回原本的高度
# - --apply：在暫存的複本上寫回，只換量到的地點的海拔，其他內容不變
#   （用複本，跑測試不會改到真正的資料）

import csv
import json
import os
import shutil
import tempfile
import unittest
from unittest import mock

import config
from tools import check_survey
from tools.check_survey import (SURVEY_PATH, average_by_place, drift_correct, read_survey, rmse, to_minutes,
                                zero_offset)

COLUMNS = ["順序", "地點id", "名稱", "緯度", "經度", "地圖海拔", "量測海拔", "量測時間(HH:MM)", "量測方式", "備註"]
MUST_VISIT = ["jR7", "jN4", "I", "J", "jR42", "jR32", "jR9", "K", "jN3", "Nd", "A", "jR19", "jN13"]


class TestSurveySheet(unittest.TestCase):

    # 讀出量測表的每一列
    def setUp(self):
        with open(SURVEY_PATH, "r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            self.columns = reader.fieldnames
            self.rows = list(reader)

    # 開頭要有 BOM，Excel 才知道是 UTF-8，中文不會變亂碼
    def test_has_bom(self):
        with open(SURVEY_PATH, "rb") as f:
            self.assertEqual(f.read(3), b"\xef\xbb\xbf")

    # 欄位和順序都對；順序欄是 1、2、3…；第一個和最後一個點是同一個地方
    def test_columns_and_loop(self):
        self.assertEqual(self.columns, COLUMNS)
        self.assertEqual([int(row["順序"]) for row in self.rows], list(range(1, len(self.rows) + 1)))
        self.assertEqual(self.rows[0]["地點id"], self.rows[-1]["地點id"])

    # 優先要量的 13 個點都在，另外有 3～5 個平坦的對照點；每個地點都存在，地圖海拔和 map_data.json 一樣
    def test_places(self):
        ids = [row["地點id"] for row in self.rows]
        for place in MUST_VISIT:
            self.assertIn(place, ids)
        flat = [row for row in self.rows[:-1] if "平坦對照點" in row["備註"]]
        self.assertTrue(3 <= len(flat) <= 5)
        with open(config.MAP_DATA_PATH, "r", encoding="utf-8") as f:
            nodes = {node["id"]: node for node in json.load(f)["nodes"]}
        for row in self.rows:
            with self.subTest(place=row["地點id"]):
                self.assertIn(row["地點id"], nodes)
                self.assertEqual(float(row["緯度"]), nodes[row["地點id"]]["lat"])


class TestSurveyMath(unittest.TestCase):

    # 假資料：A → B → C → A，正確高度 100、110、95；手機整體多 12 公尺，30 分鐘漂移 +3 公尺
    def setUp(self):
        self.truth = {"A": 100, "B": 110, "C": 95}
        self.map_heights = {"A": 101, "B": 108, "C": 96}   # 地圖的平均和正確高度一樣（都是 305 ÷ 3）
        times = [0, 10, 20, 30]
        self.rows = []
        for n, (place, minute) in enumerate(zip(["A", "B", "C", "A"], times)):
            reading = self.truth[place] + 12 + 3 * minute / 30
            self.rows.append({"order": n + 1, "id": place, "height": reading, "minute": 540 + minute})

    # 漂移修正後，回到起點的兩次讀數一樣；再歸零後就是正確高度
    def test_drift_and_zero(self):
        corrected = drift_correct(self.rows)
        self.assertAlmostEqual(corrected[0], corrected[-1])
        survey, offset = zero_offset(average_by_place(self.rows, corrected), self.map_heights)
        self.assertAlmostEqual(offset, 12)
        for place, height in self.truth.items():
            self.assertAlmostEqual(survey[place], height)

    # 沒有回到起點，不能算漂移
    def test_must_return_to_start(self):
        with self.assertRaises(ValueError):
            drift_correct(self.rows[:-1])

    # RMSE 和時間換算
    def test_rmse_and_minutes(self):
        self.assertAlmostEqual(rmse([3, -4]), (12.5) ** 0.5)
        self.assertEqual(to_minutes("09:41"), 581)

    # 讀量測表：空白的列跳過；時間倒退要報錯
    def test_read_survey(self):
        folder = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, folder)
        path = os.path.join(folder, "survey.csv")
        lines = [COLUMNS, [1, "A", "", "", "", "", "100.5", "09:00", "", ""], [2, "B", "", "", "", "", "", "", "", ""],
                 [3, "A", "", "", "", "", "101", "09:30", "", ""]]
        with open(path, "w", encoding="utf-8-sig", newline="") as f:
            csv.writer(f).writerows(lines)
        rows = read_survey(path)
        self.assertEqual([row["id"] for row in rows], ["A", "A"])
        self.assertEqual(rows[1]["minute"] - rows[0]["minute"], 30)
        # 時間倒退、海拔是 nan 或 inf（float 會接受，但不是真的海拔），都要報錯
        for column, value in [(7, "08:00"), (6, "nan"), (6, "inf")]:
            bad = [list(line) for line in lines]
            bad[3][column] = value
            with open(path, "w", encoding="utf-8-sig", newline="") as f:
                csv.writer(f).writerows(bad)
            with self.subTest(value=value):
                with self.assertRaises(ValueError):
                    read_survey(path)

    # 打錯的時間要報錯，不能變成奇怪的分鐘數（例如 09:99 會被算成 639）
    def test_minutes_bad_format(self):
        for text in ["09:99", "24:00", "9點41", "09:41:00", "", "-1:30"]:
            with self.subTest(text=text):
                with self.assertRaises(ValueError):
                    to_minutes(text)
        self.assertEqual(to_minutes(" 0:05 "), 5)


class TestApply(unittest.TestCase):

    # 在暫存的複本上 --apply：量到的地點換成量測值、加上 survey 欄位，其他地點和排版都不變
    def test_apply_on_copy(self):
        folder = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, folder)
        map_copy = os.path.join(folder, "map_data.json")
        sources_copy = os.path.join(folder, "elevation_sources.json")
        shutil.copy(config.MAP_DATA_PATH, map_copy)
        shutil.copy(check_survey.SOURCES_PATH, sources_copy)

        with mock.patch.object(config, "MAP_DATA_PATH", map_copy), \
                mock.patch.object(check_survey, "SOURCES_PATH", sources_copy):
            check_survey.apply({"J": 150.04, "A": 139.96})

        with open(config.MAP_DATA_PATH, "r", encoding="utf-8") as f:
            before = f.read().split("\n")
        with open(map_copy, "r", encoding="utf-8") as f:
            after = f.read().split("\n")
        self.assertEqual(len(before), len(after))
        self.assertEqual(sum(1 for a, b in zip(before, after) if a != b), 2)   # 只改了兩行
        nodes = {node["id"]: node for node in json.loads("\n".join(after))["nodes"]}
        self.assertEqual(nodes["J"]["elevation"], 150.0)
        self.assertEqual(nodes["A"]["elevation"], 140.0)
        with open(sources_copy, "r", encoding="utf-8") as f:
            places = json.load(f)["places"]
        with open(check_survey.SOURCES_PATH, "r", encoding="utf-8") as f:
            original = json.load(f)["places"]
        self.assertEqual(places["J"]["survey"], 150.0)
        self.assertIs(places["J"]["measured"], True)   # 量到的要標 measured，儀表板才分得出「實際量測」
        # 沒量到的地點（J、A 以外）完全不變：本來沒有 survey 的不會多出來，實地確認過的也不會被改掉
        for place_id in original:
            if place_id not in ("J", "A"):
                self.assertEqual(places[place_id], original[place_id], place_id)


if __name__ == "__main__":
    unittest.main()


class TestFetchElevation(unittest.TestCase):

    # 海拔 API 回傳的筆數不對、或有 NaN，都要報錯；不然少一筆時後面的地點會整個錯位，算出看起來正常的錯海拔
    def test_check_heights(self):
        from tools.fetch_elevation import check_heights
        self.assertEqual(check_heights([1.0, 2.0], 2, "srtm30"), [1.0, 2.0])
        for heights in [[1.0], [1.0, 2.0, 3.0], [1.0, float("nan")]]:
            with self.subTest(heights=heights):
                with self.assertRaises(ValueError):
                    check_heights(heights, 2, "srtm30")

    # 一次寫兩個檔案時，第二個換不過去（例如被別的程式鎖住），第一個要改回原本的內容，暫存檔也要清掉
    def test_write_files_all_or_nothing(self):
        from tools import fetch_elevation
        folder = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, folder)
        first, second = os.path.join(folder, "a.json"), os.path.join(folder, "b.json")
        for path in [first, second]:
            with open(path, "w", encoding="utf-8") as f:
                f.write("舊的")
        real_replace = os.replace
        calls = []

        # 第一次照常換，第二次假裝失敗
        def flaky_replace(source, target):
            calls.append(target)
            if len(calls) == 2:
                raise PermissionError("假裝檔案被鎖住")
            real_replace(source, target)

        with mock.patch.object(fetch_elevation.os, "replace", flaky_replace):
            with self.assertRaises(PermissionError):
                fetch_elevation.write_files_safely({first: "新的", second: "新的"})
        for path in [first, second]:
            with open(path, encoding="utf-8") as f:
                self.assertEqual(f.read(), "舊的")
        self.assertEqual(sorted(os.listdir(folder)), ["a.json", "b.json"])

        # 沒有出錯時，兩個都換成新的
        fetch_elevation.write_files_safely({first: "新的", second: "新的"})
        for path in [first, second]:
            with open(path, encoding="utf-8") as f:
                self.assertEqual(f.read(), "新的")
