# tools/make_video_assets.py
# 負責：從影片腳本 report/影片介紹.md 產生拍片用的素材，放在 report/影片素材/：
# - 字幕.srt：每段旁白切成短句，依字數平均分配到那一段的時間（Clipchamp、CapCut 都能匯入）
# - 旁白_配音用.txt：每段旁白一段，數字改成國字、A* 改成 A star，直接貼進文字轉語音不會唸錯
# - 片頭.png、封面.png（YouTube 縮圖）：用程式真的找路截圖當主視覺；第1段.png～第8段.png（段落標題卡）、
#   結尾.png（網址和 QR code）：都是 1920×1080
# 腳本改了之後執行一次：python tools/make_video_assets.py
# 圖片用 Microsoft Edge 的無頭模式把 HTML 拍成 PNG（Windows 內建 Edge）；只要字幕和配音稿可以加 --text-only
# shortcut: 字幕時間是依字數平均分的，不是照真正錄好的旁白；錄完配音後要在剪輯軟體裡微調

import html
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SCRIPT = os.path.join(ROOT, "report", "影片介紹.md")
OUT_DIR = os.path.join(ROOT, "report", "影片素材")
QR = os.path.join(ROOT, "docs", "slides", "qr.svg")
SCREENSHOT = os.path.join(ROOT, "docs", "images", "route.png")   # 程式真的找路畫面（F → L）
SITE = "boris05291-dev.github.io/campus-nav"
EDGE_PATHS = [r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
              r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"]
SUBTITLE_MAX = 20   # 一行字幕最多幾個字，太長觀眾來不及看


# "1:05" → 65（秒）
def to_seconds(text):
    minutes, seconds = text.split(":")
    return int(minutes) * 60 + int(seconds)


# 65.5 → "00:01:05,500"（SRT 的時間格式）
def srt_time(seconds):
    ms = round(seconds * 1000)
    return "%02d:%02d:%02d,%03d" % (ms // 3600000, ms // 60000 % 60, ms // 1000 % 60, ms % 1000)


# 去掉 Markdown 的跳脫（A\* → A*）
def plain(text):
    return text.replace("\\*", "*")


# 讀腳本，回傳每一段：{"number", "title", "start", "end"（秒）, "caption" 字幕重點, "narration" 旁白}
def read_segments(path=SCRIPT):
    with open(path, encoding="utf-8") as f:
        lines = f.read().split("\n")
    segments = []
    current = None
    in_narration = False
    for line in lines:
        m = re.match(r"### 第 (\d+) 段\s*(.+?)（(\d+:\d\d)～(\d+:\d\d)）", line)
        if m:
            current = {"number": int(m.group(1)), "title": m.group(2).strip(), "start": to_seconds(m.group(3)),
                       "end": to_seconds(m.group(4)), "caption": "", "narration": ""}
            segments.append(current)
            in_narration = False
        elif line.startswith("#"):
            current = None
        elif current is not None and line.startswith("- **字幕**："):
            current["caption"] = plain(line[len("- **字幕**："):].strip())
        elif current is not None and line.startswith("- **旁白**"):
            in_narration = True
        elif current is not None and in_narration and line.strip():
            # 每行旁白頭尾的「」是腳本用來標示「這是要唸的話」，不是字幕的一部分
            current["narration"] += plain(line.strip().removeprefix("「").removesuffix("」"))
    for segment in segments:
        if segment["narration"] == "":
            raise ValueError("第 " + str(segment["number"]) + " 段沒有旁白")
    return segments


# 把旁白切成一行一行的字幕：先照標點切成小句，再把相鄰的小句合併，每行不超過 SUBTITLE_MAX 個字
# 行尾的逗號、句號拿掉（字幕的慣例）；一個小句本身就超過上限時，照原樣放一行
def subtitle_lines(narration):
    pieces = [p for p in re.split(r"(?<=[。！？；，：])", narration) if p.strip()]
    lines = []
    for piece in pieces:
        if lines and len(lines[-1]) + len(piece) <= SUBTITLE_MAX:
            lines[-1] = lines[-1] + piece
        else:
            lines.append(piece)
    return [line.rstrip("。，；：") for line in lines]


# 產生 SRT：每段的字幕行依字數比例分配那一段的時間
def make_srt(segments):
    out = []
    number = 1
    for segment in segments:
        lines = subtitle_lines(segment["narration"])
        total = sum(len(line) for line in lines)
        start = segment["start"]
        span = segment["end"] - segment["start"]
        for line in lines:
            end = start + span * len(line) / total
            out.append(str(number) + "\n" + srt_time(start) + " --> " + srt_time(end) + "\n" + line + "\n")
            number = number + 1
            start = end
    return "\n".join(out)


DIGITS = "零一二三四五六七八九"


# 0～9999 的整數換成國字，例如 1056 → 一千零五十六、110 → 一百一十、19 → 十九
def chinese_integer(n):
    if n == 0:
        return "零"
    if n >= 10000:
        raise ValueError("只處理到 9999：" + str(n))
    text = ""
    need_zero = False
    for value, unit in [(1000, "千"), (100, "百"), (10, "十"), (1, "")]:
        digit = n // value % 10
        if digit == 0:
            need_zero = text != ""
            continue
        if need_zero:
            text = text + "零"
            need_zero = False
        text = text + DIGITS[digit] + unit
    # 十幾唸「十九」不唸「一十九」，但一百一十九的「一十」要保留
    if text.startswith("一十"):
        text = text[1:]
    return text


# 旁白改成配音用：數字（含小數）換國字、A* 唸成 A star
def tts_text(narration):
    def number(match):
        whole, _, decimal = match.group(1).partition(".")
        text = chinese_integer(int(whole))
        if decimal:
            text = text + "點" + "".join(DIGITS[int(d)] for d in decimal)
        return text
    # 數字前後的空格（「差了 57 公尺」）是排版用的，換成國字後一起拿掉，唸起來才連貫
    return re.sub(r" ?(\d+(?:\.\d+)?) ?", number, narration.replace("A*", "A star"))


# 配音稿：每段一個標題加一段旁白
def make_tts(segments):
    parts = []
    for segment in segments:
        parts.append("【第 " + str(segment["number"]) + " 段　" + segment["title"] + "】\n" + tts_text(segment["narration"]))
    return "\n\n".join(parts) + "\n"


# ===== 標題卡（HTML → Edge 拍成 PNG）=====

CARD_STYLE = """
body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #1E4634; color: #fff;
       font-family: "Microsoft JhengHei", "Noto Sans TC", sans-serif; }
.route { position: absolute; left: 0; bottom: 0; }
.box { position: absolute; left: 140px; top: 200px; right: 140px; }
.small { font-size: 44px; color: #A9C48A; font-weight: 700; letter-spacing: .05em; }
h1 { margin: 24px 0 0; font-size: 150px; font-weight: 900; line-height: 1.15; }
h2 { margin: 24px 0 0; font-size: 110px; font-weight: 900; line-height: 1.2; }
.line { margin-top: 48px; font-size: 54px; color: #E8EDDF; line-height: 1.5; }
.qr { position: absolute; right: 140px; top: 220px; width: 420px; height: 420px; background: #fff; padding: 24px; border-radius: 24px; }
.qr img { width: 100%; height: 100%; }
.shot { position: absolute; left: 0; bottom: 0; width: 1920px; }
.top { position: absolute; left: 100px; top: 24px; right: 100px; }
.top h1 { margin: 4px 0; font-size: 100px; line-height: 1.1; }
.top .small { font-size: 36px; }
.cover .shot { width: 2560px; left: -80px; top: -20px; bottom: auto; }
.cover .band { position: absolute; left: 0; bottom: 0; right: 0; padding: 36px 80px 44px; background: #1E4634; }
.cover h1 { margin: 0; font-size: 170px; line-height: 1.1; }
.cover .sub { margin-top: 16px; font-size: 76px; font-weight: 900; color: #FFD54F; }
.cover .tag { position: absolute; right: 50px; top: 40px; padding: 14px 32px; background: #fff; color: #1E4634;
              font-size: 56px; font-weight: 900; border: 6px solid #1E4634; }
"""

# 右下角一條紅色路線連起幾個白點，代表「找路線」；每張卡都有，看起來是同一套
ROUTE_SVG = """<svg class="route" width="1920" height="1080" viewBox="0 0 1920 1080">
<polyline points="1180,980 1340,860 1300,720 1520,640 1640,500 1820,440" fill="none" stroke="#E53935"
 stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
<g fill="#fff" stroke="#1E4634" stroke-width="6">
<circle cx="1340" cy="860" r="16"/><circle cx="1300" cy="720" r="16"/><circle cx="1520" cy="640" r="16"/><circle cx="1640" cy="500" r="16"/></g>
<circle cx="1180" cy="980" r="26" fill="#2E7D32" stroke="#fff" stroke-width="8"/>
<circle cx="1820" cy="440" r="26" fill="#C62828" stroke="#fff" stroke-width="8"/>
</svg>"""


# 組一張卡的 HTML；body 是卡片內容（已經跳脫過的 HTML）；route=False 時不畫右下角的示意路線
def card_html(body, route=True, body_class=""):
    return ('<!DOCTYPE html><html><head><meta charset="utf-8"><style>' + CARD_STYLE + '</style></head><body class="' +
            body_class + '">' + (ROUTE_SVG if route else "") + body + "</body></html>")


# 截圖的 <img>（Edge 用 file:/// 讀本機檔案）
def screenshot_img():
    return '<img class="shot" src="file:///' + html.escape(SCREENSHOT.replace("\\", "/")) + '">'


# 回傳 {檔名: HTML}：片頭、每段的標題卡、結尾
def make_cards(segments, members):
    e = html.escape
    # 片頭：上面標題，下面整張真的程式截圖（不裁切），讓觀眾一開始就看到做出來的東西
    cards = {"片頭.png": card_html(
        '<div class="top"><div class="small">大一程式設計期末專題　實踐大學高雄校區</div><h1>校園最短路徑導航</h1>'
        '<div class="small">' + e("　".join(members)) + "</div></div>" + screenshot_img(), route=False),
        # 封面（YouTube 縮圖）：截圖放大只留地圖和路線，標題字放大，縮成小圖也看得清楚
        "封面.png": card_html(
        screenshot_img() + '<div class="band"><h1>校園最短路徑導航</h1><div class="sub">最短？最省力？讓程式幫你找路</div>'
        '</div><div class="tag">實踐大學高雄校區</div>', route=False, body_class="cover")}
    for s in segments:
        time = "%d:%02d～%d:%02d" % (s["start"] // 60, s["start"] % 60, s["end"] // 60, s["end"] % 60)
        cards["第" + str(s["number"]) + "段.png"] = card_html(
            '<div class="box"><div class="small">第 ' + str(s["number"]) + " 段　" + time + "</div><h2>" +
            e(s["title"]) + '</h2><div class="line">' + e(s["caption"]) + "</div></div>")
    cards["結尾.png"] = card_html(
        '<div class="box"><div class="small">歡迎試用</div><h2>謝謝觀看</h2><div class="line">網頁版<br>' + e(SITE) +
        "<br><br>" + e("　".join(members)) + '</div></div><div class="qr"><img src="file:///' +
        e(QR.replace("\\", "/")) + '"></div>')
    return cards


# 從腳本開頭的「> - 組員」讀組員名單，和報告封面用同一份
def read_members(path=SCRIPT):
    with open(path, encoding="utf-8") as f:
        head = f.read().split("\n## ")[0]
    return re.findall(r"^> - (.+)$", head, re.M)


# 用 Edge 無頭模式把每張卡的 HTML 拍成 1920×1080 的 PNG
def render_cards(cards):
    edge = next((p for p in EDGE_PATHS if os.path.exists(p)), None)
    if edge is None:
        raise FileNotFoundError("找不到 Microsoft Edge，沒辦法產生圖片；只要字幕和配音稿請加 --text-only")
    with tempfile.TemporaryDirectory() as tmp:
        for name, page in cards.items():
            page_path = os.path.join(tmp, "card.html")
            with open(page_path, "w", encoding="utf-8") as f:
                f.write(page)
            target = os.path.join(OUT_DIR, name)
            subprocess.run([edge, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
                            "--window-size=1920,1080", "--screenshot=" + target, "file:///" + page_path.replace("\\", "/")],
                           check=True, capture_output=True)
            if not os.path.exists(target):
                raise RuntimeError("Edge 沒有產生圖片：" + target)
            print("已產生 " + target)


# 程式開始：讀腳本 → 寫字幕和配音稿 → 拍標題卡
def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    segments = read_segments()
    # SRT 用 UTF-8 加 BOM：Windows 上的剪輯軟體才不會把中文讀成亂碼
    for name, text, encoding in [("字幕.srt", make_srt(segments), "utf-8-sig"),
                                 ("旁白_配音用.txt", make_tts(segments), "utf-8")]:
        path = os.path.join(OUT_DIR, name)
        with open(path, "w", encoding=encoding, newline="\r\n") as f:
            f.write(text)
        print("已產生 " + path)
    if "--text-only" not in sys.argv:
        render_cards(make_cards(segments, read_members()))


if __name__ == "__main__":
    main()
