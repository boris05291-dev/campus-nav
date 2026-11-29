# tools/copy_map_data.py
# 負責：把 data/map_data.json 複製成網頁版用的 docs/map_data.js。
# 為什麼不直接讀 JSON：直接雙擊打開 HTML（網址是 file://）時，瀏覽器不准用 fetch 讀檔案，
# 但可以用 <script> 載入 .js，所以把資料包成 `var MAP_DATA = {...};`，教室沒網路也能用。
# 改了 data/map_data.json 之後執行一次：python tools/copy_map_data.py
# （tests/test_web_pathfinder.py 會檢查兩份資料一不一樣，忘了執行測試就會失敗）

import json
import os

ROOT = os.path.join(os.path.dirname(__file__), "..")
SOURCE = os.path.join(ROOT, "data", "map_data.json")
TARGET = os.path.join(ROOT, "docs", "map_data.js")

HEADER = "// 由 tools/copy_map_data.py 從 data/map_data.json 產生，不要直接改這個檔案\nvar MAP_DATA = "


# 讀 JSON、先確定格式沒錯，再包成 JS 寫出去
def main():
    with open(SOURCE, "r", encoding="utf-8") as f:
        text = f.read()
    json.loads(text)   # JSON 有錯就在這裡停下來，不要寫出壞掉的檔案
    with open(TARGET, "w", encoding="utf-8", newline="\n") as f:
        f.write(HEADER + text.strip() + ";\n")
    print("已更新 " + os.path.normpath(TARGET))


if __name__ == "__main__":
    main()
