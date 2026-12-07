# tools/fetch_elevation.py
# 負責：用每個地點的經緯度，向三個公開的地形資料來源查海拔，存成 data/elevation_sources.json，
#       再把三個來源的「中位數」寫回 data/map_data.json 的 elevation。
#
# 三個來源（都是衛星量的「地表高度」，會把樹和屋頂也量進去）：
#   copernicus90：Copernicus GLO-90，90 公尺一格（Open-Meteo 提供，原本只用這個）
#   srtm30：      NASA SRTM，30 公尺一格（Open Topo Data 提供）
#   aster30：     NASA／日本 ASTER GDEM，30 公尺一格（Open Topo Data 提供）
# 30 公尺的兩個來源用「雙線性內插」：用周圍 4 格依距離加權，不會因為跨格突然跳很多。
#
# 平滑：只查地點正上方一個點，雜訊很大（樹、屋頂、格子邊界），算出來的坡度會亂跳。
# 所以每個來源都在地點周圍查 3×3 共 9 個點（間隔 SPACING 公尺），用 1-2-1 的二項式權重加權平均：
#     權重  1 2 1
#           2 4 2   ÷ 16
#           1 2 1
# 中間的點最重要，越遠越不重要；這是常用的「高斯平滑」的簡化版。
#
# 為什麼用中位數：三個數字排序取中間那個。只要三個來源裡有一個量錯（例如剛好量到樹頂），
# 中位數不會被它拉走；平均數就會被拉走。
#
# 用法：
#   python tools/fetch_elevation.py           查詢並寫回（要有網路）
#   python tools/fetch_elevation.py --offline 不上網，用已經存好的 data/elevation_sources.json 重新寫回
# 寫回後要執行 python tools/copy_map_data.py，網頁版的資料才會一起更新。

import json
import math
import os
import re
import sys
import tempfile
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

import config

SOURCES_PATH = os.path.join(ROOT, "data", "elevation_sources.json")
SOURCE_NAMES = ["copernicus90", "srtm30", "aster30"]
BATCH = 100   # 兩個服務一次最多都查 100 個點
SPACING = 30  # 平滑用的 3×3 格點間隔（公尺）
# 3×3 格點的 (往北幾格, 往東幾格, 權重)
KERNEL = [(dn, de, (2 - abs(dn)) * (2 - abs(de))) for dn in (-1, 0, 1) for de in (-1, 0, 1)]


# 向網址要 JSON；連線失敗時等一下再試，最多 4 次（免費服務偶爾會忙線）
def get_json(url):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=30) as response:
                return json.loads(response.read().decode("utf-8"))
        except OSError:
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)


# 檢查 API 回傳的海拔：筆數要和查的點數一樣、每個都是正常的數字
# 為什麼：少一筆時，後面的點會整個錯位（第 2 個地點拿到第 1 個地點的格點），平滑時 zip 也不會報錯，
# 算出來的海拔看起來正常、其實是錯的；NaN 混進去則會讓中位數、坡度都變成 NaN
def check_heights(heights, count, source):
    if len(heights) != count:
        raise ValueError(f"{source} 回傳 {len(heights)} 筆海拔，但查了 {count} 個點")
    for h in heights:
        if not math.isfinite(h):
            raise ValueError(f"{source} 回傳的海拔不是正常的數字：{h}")
    return heights


# 一次更新好幾個檔案（{路徑: 新內容}），要嘛全部換成新的，要嘛全部維持舊的，不會一個新一個舊
# 1. 先把每個新內容寫到「同一個資料夾」的暫存檔（名字是隨機的，兩個工具同時跑也不會互相蓋掉）；
#    這一步出錯（例如硬碟滿了），正式檔案都還沒動
# 2. 記住每個正式檔案原本的內容，再一個一個用 os.replace 換掉（os.replace 是一口氣換掉，不會只剩半個檔案）
# 3. 換到一半失敗（例如第二個檔案被別的程式鎖住），就把已經換掉的檔案改回原本的內容，再把錯誤丟出去
def write_files_safely(files):
    temps = {}
    try:
        for path, text in files.items():
            handle, temp_path = tempfile.mkstemp(dir=os.path.dirname(os.path.abspath(path)),
                                                 prefix=os.path.basename(path) + ".", suffix=".tmp")
            temps[path] = temp_path
            with os.fdopen(handle, "w", encoding="utf-8", newline="\n") as f:
                f.write(text)
        backups = {}
        for path in files:
            if os.path.exists(path):
                with open(path, "rb") as f:
                    backups[path] = f.read()
        replaced = []
        try:
            for path in files:
                os.replace(temps[path], path)
                # 換成功才從清單拿掉；換失敗時暫存檔還在清單裡，最後的 finally 才會把它刪掉
                del temps[path]
                replaced.append(path)
        except BaseException:
            for path in replaced:
                if path in backups:
                    with open(path, "wb") as f:
                        f.write(backups[path])
                else:
                    os.remove(path)
            raise
    finally:
        # 沒用到的暫存檔（出錯時留下的）刪掉
        for temp_path in temps.values():
            if os.path.exists(temp_path):
                os.remove(temp_path)


# 查一批經緯度的海拔，回傳和 points 一樣長的清單（筆數不對、或有不正常的數字就報錯）
def fetch_batch(source, points):
    lats = ",".join(f"{lat:.6f}" for lat, lng in points)
    lngs = ",".join(f"{lng:.6f}" for lat, lng in points)
    if source == "copernicus90":
        data = get_json(f"https://api.open-meteo.com/v1/elevation?latitude={lats}&longitude={lngs}")
        return check_heights([float(h) for h in data["elevation"]], len(points), source)
    dataset = {"srtm30": "srtm30m", "aster30": "aster30m"}[source]
    locations = "|".join(f"{lat:.6f},{lng:.6f}" for lat, lng in points)
    data = get_json(f"https://api.opentopodata.org/v1/{dataset}?locations={locations}&interpolation=bilinear")
    time.sleep(1.1)   # Open Topo Data 規定每秒最多查一次
    return check_heights([float(r["elevation"]) for r in data["results"]], len(points), source)


# 地點周圍 3×3 格點的經緯度
# 緯度 1 度約 111,320 公尺；經度 1 度要再乘 cos(緯度)，因為越靠近北極，經線越靠攏
def kernel_points(lat, lng):
    d_lat = SPACING / 111320
    d_lng = SPACING / (111320 * math.cos(math.radians(lat)))
    return [(lat + dn * d_lat, lng + de * d_lng) for dn, de, w in KERNEL]


# 查全部地點、全部來源，回傳 {地點 id: {來源: 平滑後的海拔, 來源_center: 正中間那一點的海拔}}
def fetch_all(nodes):
    points = []
    for node in nodes:
        points.extend(kernel_points(node["lat"], node["lng"]))
    result = {node["id"]: {} for node in nodes}
    total_weight = sum(w for dn, de, w in KERNEL)
    for source in SOURCE_NAMES:
        heights = []
        for i in range(0, len(points), BATCH):
            heights.extend(fetch_batch(source, points[i:i + BATCH]))
        for k, node in enumerate(nodes):
            nine = heights[k * 9:(k + 1) * 9]
            smooth = sum(h * w for h, (dn, de, w) in zip(nine, KERNEL)) / total_weight
            result[node["id"]][source] = round(smooth, 1)
            result[node["id"]][source + "_center"] = round(nine[4], 1)
        print(f"{source}：查完 {len(nodes)} 個地點（每個 9 點）")
    return result


# 三個數字的中位數（排序後中間那個）
def median(values):
    ordered = sorted(values)
    return ordered[len(ordered) // 2]


# 算出每個地點的新海拔（三個來源的中位數），回傳 ({地點 id: 新海拔}, 平均差距, 最大差距)
# 差距 = 三個來源裡最大值 − 最小值，代表「這個地點的海拔大概有多不確定」
# 有實地量測（"survey" 欄位，tools/check_survey.py --apply 寫的）的地點，用量測值，不用中位數
def choose_heights(sources):
    heights = {}
    spreads = []
    for place_id, values in sources.items():
        three = [values[s] for s in SOURCE_NAMES]
        heights[place_id] = values.get("survey", median(three))
        spreads.append(max(three) - min(three))
    return heights, sum(spreads) / len(spreads), max(spreads)


# 把新海拔換進 map_data.json 的文字裡
# 不用 json.dump 整個重寫，是因為原本的檔案是手動排版的（樓層清單寫在同一行），重寫會把排版全部打亂
# 做法：一行一行看，遇到 "id": "X" 就記住現在是哪個地點，遇到 "elevation": 數字 就換成這個地點的新海拔
def replace_heights(text, heights):
    lines = text.split("\n")
    current = None
    for k, line in enumerate(lines):
        found_id = re.match(r'\s*"id": "([^"]+)"', line)
        if found_id:
            current = found_id.group(1)
        elif current in heights and re.match(r'\s*"elevation": ', line):
            lines[k] = re.sub(r'(-?\d+(\.\d+)?)', str(heights[current]), line, count=1)
            current = None
    return "\n".join(lines)


# 讀地圖、查海拔（或讀存好的結果）、寫回兩個檔案
def main():
    with open(config.MAP_DATA_PATH, "r", encoding="utf-8") as f:
        text = f.read()
    data = json.loads(text)

    if "--offline" in sys.argv:
        with open(SOURCES_PATH, "r", encoding="utf-8") as f:
            sources = json.load(f)["places"]
    else:
        sources = fetch_all(data["nodes"])
        # 重新查衛星資料時，保留之前的實地量測值（不然會被蓋掉）
        if os.path.exists(SOURCES_PATH):
            with open(SOURCES_PATH, "r", encoding="utf-8") as f:
                old = json.load(f)["places"]
            for place_id, values in old.items():
                if "survey" in values and place_id in sources:
                    sources[place_id]["survey"] = values["survey"]
                    # measured 是 check_survey.py 寫的「真的用儀器量到」標記，也要一起保留
                    if values.get("measured"):
                        sources[place_id]["measured"] = True
        saved = {
            "說明": "每個地點在三個地形資料來源查到的海拔（公尺）。由 tools/fetch_elevation.py 產生。"
                    "沒有後綴的是周圍 3×3 點（間隔 30 公尺）用 1-2-1 權重平滑後的值；_center 是只查正中間一點的值。"
                    "map_data.json 的 elevation 是三個平滑值的中位數。",
            "sources": {
                "copernicus90": "Copernicus GLO-90 DSM，90 公尺解析度，Open-Meteo Elevation API",
                "srtm30": "NASA SRTM GL1，30 公尺解析度，Open Topo Data（雙線性內插）",
                "aster30": "ASTER GDEM v3，30 公尺解析度，Open Topo Data（雙線性內插）",
            },
            "places": sources,
        }

    # 先把兩個檔案的新內容都算好、檢查完，才開始寫；中途出錯就兩個都不改，不會一個新一個舊
    heights, mean_spread, max_spread = choose_heights(sources)
    new_text = replace_heights(text, heights)
    # 換完再讀一次確認：JSON 沒壞、每個地點的海拔都換成功
    check = json.loads(new_text)
    for node in check["nodes"]:
        if node["elevation"] != heights[node["id"]]:
            raise ValueError("海拔沒有換成功：" + node["id"])
    files = {config.MAP_DATA_PATH: new_text}
    if "--offline" not in sys.argv:
        files[SOURCES_PATH] = json.dumps(saved, ensure_ascii=False, indent=1) + "\n"
    write_files_safely(files)
    print(f"三個來源的差距：平均 {mean_spread:.1f} 公尺，最大 {max_spread:.1f} 公尺")
    print("已寫回 data/map_data.json，記得執行 python tools/copy_map_data.py")


if __name__ == "__main__":
    main()
