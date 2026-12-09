# tests/test_video_assets.py
# 負責：測 tools/make_video_assets.py（影片的字幕、配音稿）：
# - 讀真正的影片腳本：8 段、時間接在一起、每段都有旁白
# - 字幕檔的時間照順序、不超出每段的時間
# - 數字換國字、配音稿裡不能再有阿拉伯數字
# - 片頭和封面用的是程式真的截圖，截圖檔要存在
# 不拍圖片（要開 Edge，太慢；產生時有檢查檔案存在）

import os
import re
import unittest

from tools.make_video_assets import SCREENSHOT, chinese_integer, make_cards, make_srt, make_tts, read_segments, subtitle_lines, tts_text


class TestVideoAssets(unittest.TestCase):

    # 腳本有 8 段，從 0:00 開始、5:00 結束，每段的開始等於上一段的結束
    def test_read_script(self):
        segments = read_segments()
        self.assertEqual([s["number"] for s in segments], list(range(1, 9)))
        self.assertEqual(segments[0]["start"], 0)
        self.assertEqual(segments[-1]["end"], 300)
        for previous, current in zip(segments, segments[1:]):
            self.assertEqual(previous["end"], current["start"])
        for s in segments:
            self.assertNotEqual(s["narration"], "")
            self.assertNotIn("「", s["narration"][:1])   # 頭尾的「」要拿掉

    # 字幕：時間不會倒退、不超出那一段；每行都有字
    def test_srt_times(self):
        segments = read_segments()
        cues = re.findall(r"(\d\d):(\d\d):(\d\d),(\d{3}) --> (\d\d):(\d\d):(\d\d),(\d{3})\n(.+)\n", make_srt(segments))
        self.assertGreater(len(cues), 30)
        seconds = lambda h, m, s, ms: int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000
        last_end = 0
        for cue in cues:
            start, end = seconds(*cue[0:4]), seconds(*cue[4:8])
            self.assertLessEqual(last_end - 0.002, start)
            self.assertLess(start, end)
            self.assertNotEqual(cue[8].strip(), "")
            last_end = end
        self.assertAlmostEqual(last_end, 300, delta=0.002)

    # 字幕切行：照標點切、短句合併；行尾的逗號句號拿掉
    def test_subtitle_lines(self):
        self.assertEqual(subtitle_lines("今天天氣很好，我們去走路。走到圖書館要十分鐘。"),
                         ["今天天氣很好，我們去走路", "走到圖書館要十分鐘"])

    # 國字：零、十幾、中間有零
    def test_chinese_integer(self):
        cases = {0: "零", 4: "四", 10: "十", 19: "十九", 57: "五十七", 110: "一百一十", 124: "一百二十四",
                 130: "一百三十", 663: "六百六十三", 1056: "一千零五十六", 2005: "二千零五", 1100: "一千一百"}
        for n, text in cases.items():
            self.assertEqual(chinese_integer(n), text, n)

    # 配音稿：小數、A*、數字前後的空格
    def test_tts_text(self):
        self.assertEqual(tts_text("差了 57 公尺，少爬 4.7 公尺，A* 比較快"), "差了五十七公尺，少爬四點七公尺，A star 比較快")
        # 整份配音稿（去掉「【第 N 段」的標題）不能再有阿拉伯數字
        self.assertIsNone(re.search(r"\d", re.sub(r"【第 \d 段", "", make_tts(read_segments()))))

    # 片頭、封面放真的截圖（不是畫出來的示意路線），段落卡和結尾都要有
    def test_cards(self):
        cards = make_cards(read_segments(), ["甲", "乙"])
        self.assertTrue(os.path.exists(SCREENSHOT))
        for name in ["片頭.png", "封面.png"]:
            self.assertIn(SCREENSHOT.replace("\\", "/"), cards[name])
            self.assertNotIn("<polyline", cards[name])
        self.assertEqual(len(cards), 11)   # 片頭、封面、8 段、結尾


if __name__ == "__main__":
    unittest.main()
