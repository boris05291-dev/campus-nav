# tools/check_survey.py
# 負責：讀實地量測表 data/field_survey.csv，和衛星海拔比對，看哪個資料來源最準。
#
# 手機的氣壓高度計有兩個問題，要先修正：
# 1. 漂移：天氣會讓氣壓慢慢變，同一個地方過了半小時再量，讀數會不一樣。
#    量測表的第一個點和最後一個點是同一個地方（回到起點），兩次讀數的差就是這段時間的漂移。
#    假設漂移和時間成正比，每個點減掉 (回起點的差 × 經過的時間 ÷ 總時間)。
# 2. 歸零：手機量的「絕對高度」不準（可能整體差十幾公尺），只有「高度差」可以信。
#    所以把所有點的 (量測 − 地圖海拔) 平均起來當偏移量，每個點都扣掉，讓量測和地圖的平均高度一樣。
#    （這樣量測就不能檢查「整張地圖是不是全部偏高」，只能檢查「點和點之間的高度差」對不對，坡度看的正是高度差）
#
# 修正完之後算：
# - 每個來源（copernicus90、srtm30、aster30、中位數）的 RMSE = √(平均(誤差²))，越小越準
# - 兩端都有量到的道路：量測的坡度和地圖的坡度差多少
#
# 用法（在專案資料夾裡）：
#   python tools/check_survey.py          只顯示結果，不改任何檔案
#   python tools/check_survey.py --apply  把修正後的量測值寫回 data/map_data.json 的 elevation，
#                                          並在 data/elevation_sources.json 那個地點加 "survey" 欄位和 "measured": true
# 寫回後要執行 python tools/copy_map_data.py，網頁版的資料才會一起更新。

import csv
import json
import math
import os
import sys

# 讓 tools/ 裡的程式也能 import core/、config.py 和 fetch_elevation.py
PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, PROJECT_DIR)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config  # noqa: E402
from core.graph import CampusGraph  # noqa: E402
from fetch_elevation import SOURCE_NAMES, SOURCES_PATH, median, replace_heights, write_files_safely  # noqa: E402

SURVEY_PATH = os.path.join(PROJECT_DIR, "data", "field_survey.csv")


# "09:41" → 581（從 0 點開始算的分鐘數）
# 格式要是「時:分」，時 0～23、分 0～59；"09:99"、"9點41" 這種打錯的要報錯，不然漂移修正會用到錯的時間
def to_minutes(text):
    parts = text.strip().split(":")
    if len(parts) != 2 or not parts[0].isdigit() or not parts[1].isdigit():
        raise ValueError(f"量測時間要寫成 HH:MM（例如 09:41）：{text!r}")
    hours, minutes = int(parts[0]), int(parts[1])
    if hours > 23 or minutes > 59:
        raise ValueError(f"量測時間不合理（時 0～23、分 0～59）：{text!r}")
    return hours * 60 + minutes


# 讀量測表，只留下有填「量測海拔」的列，依「順序」排好
# 回傳 [{"order": 順序, "id": 地點 id, "height": 量測海拔, "minute": 分鐘數}, ...]
# 有填海拔卻沒填時間、或時間沒有照順序往後，都會報錯（漂移修正要用時間）
def read_survey(path):
    rows = []
    with open(path, "r", encoding="utf-8-sig", newline="") as f:
        for line in csv.DictReader(f):
            if line["量測海拔"].strip() == "":
                continue
            if line["量測時間(HH:MM)"].strip() == "":
                raise ValueError(f"第 {line['順序']} 個點有量測海拔，但沒填量測時間")
            # float() 會接受 "nan"、"inf"，它們不是真的海拔，混進去平均、RMSE 都會變成 nan
            height = float(line["量測海拔"])
            if not math.isfinite(height):
                raise ValueError(f"第 {line['順序']} 個點的量測海拔不是正常的數字：{line['量測海拔']!r}")
            rows.append({
                "order": int(line["順序"]),
                "id": line["地點id"].strip(),
                "height": height,
                "minute": to_minutes(line["量測時間(HH:MM)"]),
            })
    rows.sort(key=lambda row: row["order"])
    for before, after in zip(rows, rows[1:]):
        if after["minute"] < before["minute"]:
            raise ValueError(f"第 {after['order']} 個點的時間比前一個點早，請檢查量測時間")
    return rows


# 漂移修正：第一列和最後一列要是同一個地點；回傳每一列修正後的海拔（和 rows 同順序）
def drift_correct(rows):
    first, last = rows[0], rows[-1]
    if len(rows) < 2 or first["id"] != last["id"]:
        raise ValueError("第一個和最後一個量到的點要是同一個地方（回到起點），才能算漂移")
    total = last["minute"] - first["minute"]
    if total <= 0:
        raise ValueError("回到起點的時間要比出發晚")
    drift = last["height"] - first["height"]
    return [row["height"] - drift * (row["minute"] - first["minute"]) / total for row in rows]


# 每個地點的量測值：同一個地點量了好幾次（例如起點量兩次）就平均；回傳 {地點 id: 海拔}
def average_by_place(rows, heights):
    groups = {}
    for row, height in zip(rows, heights):
        groups.setdefault(row["id"], []).append(height)
    return {place: sum(values) / len(values) for place, values in groups.items()}


# 歸零：扣掉 (量測 − 地圖海拔) 的平均，回傳 ({地點 id: 歸零後的海拔}, 偏移量)
def zero_offset(measured, map_heights):
    offset = sum(measured[p] - map_heights[p] for p in measured) / len(measured)
    return {p: measured[p] - offset for p in measured}, offset


# 均方根誤差：√(平均(誤差²))；errors 是 [誤差, ...]
def rmse(errors):
    return math.sqrt(sum(e * e for e in errors) / len(errors))


# 每個來源的 (平均誤差, RMSE)；誤差 = 來源的海拔 − 量測值
def source_errors(survey, sources):
    result = {}
    for name in SOURCE_NAMES + ["median"]:
        errors = []
        for place, height in survey.items():
            values = sources[place]
            value = median([values[s] for s in SOURCE_NAMES]) if name == "median" else values[name]
            errors.append(value - height)
        result[name] = (sum(errors) / len(errors), rmse(errors))
    return result


# 兩端都有量到的道路：回傳 [(a, b, 量測坡度 %, 衛星坡度 %), ...]；衛星坡度用 map_heights（三個來源的中位數）算
def road_slopes(graph, survey, map_heights):
    result = []
    for edge in graph.edges:
        a, b = edge["from"], edge["to"]
        if a in survey and b in survey and edge["distance"] > 0:
            measured = (survey[b] - survey[a]) / edge["distance"] * 100
            mapped = (map_heights[b] - map_heights[a]) / edge["distance"] * 100
            result.append((a, b, measured, mapped))
    return result


# 把量測值寫回：map_data.json 只換 elevation 數字（保留原本的排版），elevation_sources.json 加 "survey"
def apply(survey):
    with open(config.MAP_DATA_PATH, "r", encoding="utf-8") as f:
        text = f.read()
    heights = {place: round(height, 1) for place, height in survey.items()}
    new_text = replace_heights(text, heights)
    # 換完再讀一次確認：JSON 沒壞、每個量到的地點都換成功
    for node in json.loads(new_text)["nodes"]:
        if node["id"] in heights and node["elevation"] != heights[node["id"]]:
            raise ValueError("海拔沒有換成功：" + node["id"])

    with open(SOURCES_PATH, "r", encoding="utf-8") as f:
        saved = json.load(f)
    for place, height in heights.items():
        saved["places"][place]["survey"] = height
        # 標記「這是真的量到的」，和「依實地坡度推算」的 survey 分開（品質儀表板分開算）
        saved["places"][place]["measured"] = True
    saved["說明"] = saved["說明"].split("（有 survey")[0] + \
        "（有 survey 欄位的地點是實地量測、修正漂移和歸零後的值，map_data.json 用它取代中位數；見 tools/check_survey.py）"

    # 兩個檔案的新內容都準備好、檢查過了才寫；一起換成新的，失敗就兩個都維持舊的（見 write_files_safely）
    write_files_safely({
        config.MAP_DATA_PATH: new_text,
        SOURCES_PATH: json.dumps(saved, ensure_ascii=False, indent=1) + "\n",
    })


# 程式開始：讀量測表 → 漂移修正 → 歸零 → 印出各來源的誤差和坡度比較；有 --apply 才寫回
def main():
    graph = CampusGraph(config.MAP_DATA_PATH)
    with open(SOURCES_PATH, "r", encoding="utf-8") as f:
        sources = json.load(f)["places"]
    rows = read_survey(SURVEY_PATH)
    if len(rows) == 0:
        print("量測表還沒有填任何量測海拔。")
        return
    for row in rows:
        if row["id"] not in graph.places:
            raise ValueError(f"第 {row['order']} 個點的地點id 不存在：{row['id']}")

    corrected = drift_correct(rows)
    drift = rows[-1]["height"] - rows[0]["height"]
    print(f"量到 {len(rows)} 筆，回到起點時讀數差 {drift:+.1f} 公尺"
          f"（{rows[-1]['minute'] - rows[0]['minute']} 分鐘），已照時間比例修正")

    # 歸零要和「現在的地圖海拔」比；但如果已經 --apply 過，地圖就是量測值了，所以改用中位數比
    medians = {p: median([sources[p][s] for s in SOURCE_NAMES]) for p in sources}
    survey, offset = zero_offset(average_by_place(rows, corrected), medians)
    print(f"手機和地圖的整體高度差（偏移量）{offset:+.1f} 公尺，已扣掉\n")

    print("每個來源和量測值的誤差（來源 − 量測）：")
    names = {"copernicus90": "Copernicus 90 m", "srtm30": "SRTM 30 m", "aster30": "ASTER 30 m", "median": "三個的中位數"}
    for name, (bias, error) in sorted(source_errors(survey, sources).items(), key=lambda item: item[1][1]):
        print(f"  {names[name]:<14} 平均誤差 {bias:+.1f} 公尺，RMSE {error:.1f} 公尺")

    slopes = road_slopes(graph, survey, medians)
    if slopes:
        print("\n兩端都有量到的道路（量測坡度 vs 衛星中位數的坡度）：")
        for a, b, measured, mapped in slopes:
            print(f"  {a} → {b}：量測 {measured:+.1f}%，衛星 {mapped:+.1f}%，差 {measured - mapped:+.1f}%")
        print(f"  坡度差的 RMSE：{rmse([m - p for a, b, m, p in slopes]):.1f}%")

    if "--apply" in sys.argv:
        apply(survey)
        print("\n已把量測值寫回 data/map_data.json 和 data/elevation_sources.json，記得執行 python tools/copy_map_data.py")
    else:
        print("\n（只顯示結果，沒有改檔案；確定沒問題後加 --apply 寫回）")


if __name__ == "__main__":
    main()
