# tools/copy_map_data.py
# 負責：把 data/map_data.json 複製成網頁版用的 docs/map_data.js（data/elevation_sources.json 也一樣複製成 docs/elevation_sources.js），
#       並把 Python 版的底圖（ui/scenery.py）和地圖樣式（config.py）複製成 docs/scenery.js，
#       網頁版和 Python 版才會用同一份資料畫出一樣的地圖。
# 為什麼不直接讀 JSON：直接雙擊打開 HTML（網址是 file://）時，瀏覽器不准用 fetch 讀檔案，
# 但可以用 <script> 載入 .js，所以把資料包成 `var MAP_DATA = {...};`，教室沒網路也能用。
# 改了 data/map_data.json 之後執行一次：python tools/copy_map_data.py
# 改了 ui/scenery.py 或 config.py 的地圖樣式也要執行一次
# （tests/test_web_pathfinder.py 會檢查兩份資料一不一樣，忘了執行測試就會失敗）

import json
import os
import sys

# 讓這個檔案找得到上一層的 config.py（因為它放在 tools/ 資料夾裡）
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

import config
from ui import scenery

SOURCE = config.MAP_DATA_PATH   # 地圖資料的路徑只在 config.py 寫一次
TARGET = os.path.join(ROOT, "docs", "map_data.js")

HEADER = "// 由 tools/copy_map_data.py 從 data/map_data.json 產生，不要直接改這個檔案\nvar MAP_DATA = "

# 海拔來源和實地修正值（survey），網頁版算路線可靠度用
ELEVATION_SOURCE = config.ELEVATION_SOURCES_PATH
ELEVATION_TARGET = os.path.join(ROOT, "docs", "elevation_sources.js")
ELEVATION_HEADER = "// 由 tools/copy_map_data.py 從 data/elevation_sources.json 產生，不要直接改這個檔案\nvar ELEVATION_SOURCES = "

SCENERY_TARGET = os.path.join(ROOT, "docs", "scenery.js")
SCENERY_HEADER = ("// 由 tools/copy_map_data.py 從 ui/scenery.py 和 config.py 產生，不要直接改這個檔案\n"
                  "// 底圖的形狀（OpenStreetMap，© OpenStreetMap contributors）和地圖樣式，網頁版的 map.js 用它畫地圖\n"
                  "var SCENERY = ")


# 把 ui/scenery.py 的底圖形狀和 config.py 的地圖樣式整理成一個字典（網頁版的 SCENERY）
# 座標的 tuple 換成 list，JSON 才寫得出來
def scenery_data():
    def points(shape):
        return [[x, y] for x, y in shape]
    return {
        "land": points(scenery.LAND),
        "lakes": [points(lake) for lake in scenery.LAKES],
        "parking": [points(shape) for shape in scenery.PARKING],
        "courts": [[color, points(shape)] for color, shape in scenery.COURTS],
        "trackOuter": points(scenery.TRACK_OUTER),
        "trackInner": points(scenery.TRACK_INNER),
        "fields": [list(field) for field in scenery.FIELDS],
        "buildingShapes": [[color, points(shape)] for color, shape in scenery.BUILDING_SHAPES],
        "buildings": [list(building) for building in scenery.BUILDINGS],
        "treeColors": scenery.TREE_COLORS,
        "mapLabels": config.MAP_LABELS,
        "labelSides": config.LABEL_SIDES,
        "colors": {
            "land": config.LAND_COLOR, "lake": config.LAKE_COLOR, "lakeEdge": config.LAKE_EDGE_COLOR,
            "shadow": config.SHADOW_COLOR, "road": config.ROAD_COLOR, "roadEdge": config.ROAD_EDGE_COLOR,
            "stairs": config.STAIRS_COLOR, "text": config.TEXT_COLOR, "labelBg": config.LABEL_BG_COLOR,
            "placeOutline": config.PLACE_OUTLINE, "places": config.PLACE_COLORS,
        },
    }


# 產生 docs/scenery.js 的內容（測試也用它檢查檔案是不是最新的）
def scenery_js_text():
    return SCENERY_HEADER + json.dumps(scenery_data(), ensure_ascii=False) + ";\n"


# 讀 JSON、先確定格式沒錯，再包成 JS 寫出去（地圖資料和海拔來源各一個檔案）
def main():
    for source, target, header in [(SOURCE, TARGET, HEADER), (ELEVATION_SOURCE, ELEVATION_TARGET, ELEVATION_HEADER)]:
        with open(source, "r", encoding="utf-8") as f:
            text = f.read()
        json.loads(text)   # JSON 有錯就在這裡停下來，不要寫出壞掉的檔案
        with open(target, "w", encoding="utf-8", newline="\n") as f:
            f.write(header + text.strip() + ";\n")
        print("已更新 " + os.path.normpath(target))
    with open(SCENERY_TARGET, "w", encoding="utf-8", newline="\n") as f:
        f.write(scenery_js_text())
    print("已更新 " + os.path.normpath(SCENERY_TARGET))


if __name__ == "__main__":
    main()
