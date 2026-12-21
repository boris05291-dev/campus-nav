# 負責：把 render.js 做好的新鏡頭疊回原本的影片，並把字幕燒進新鏡頭。
# 旁白、音樂、章節都直接用原片的，不重新壓縮。做好的影片放在系統暫存資料夾，看過沒問題再自己複製過來。
import json
import os
import re
import subprocess
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SUBTITLE = os.path.join(HERE, "..", "影片素材", "介紹影片字幕.srt")
WORK = os.path.join(tempfile.gettempdir(), "campus_nav_video")
# 換鏡頭之前的影片：從 git 拿，才不會在做過的影片上一再壓縮、越來越糊
ORIGINAL = "7c1cabd:report/影片素材/介紹影片.mp4"
FPS = 30
QR_TIME = 257.5     # 這一秒之後下面有 QR code，字幕要往上移
STYLE = "Microsoft JhengHei,54,&H00FFFFFF,&H00FFFFFF,&H38141E19,&H00000000,-1,0,0,0,100,100,1,0,3,16,0"


# 執行一個指令，失敗就停下來
def run(command, **options):
    return subprocess.run(command, check=True, **options)


# 從 git 拿出原本的影片，拿過就不用再拿
def get_original():
    if not os.path.exists("orig.mp4"):
        with open("orig.tmp", "wb") as f:
            run(["git", "-C", HERE, "show", ORIGINAL], stdout=f)
        os.replace("orig.tmp", "orig.mp4")


# 數一段影片有幾格
def count_frames(path):
    result = run(["ffprobe", "-v", "error", "-count_packets", "-show_entries", "stream=nb_read_packets",
                  "-of", "csv=p=0", path], capture_output=True, text=True)
    return int(result.stdout.strip().strip(","))


# 把同一個區段的小段接起來，格數不對就報錯（通常是 render.js 沒做完）
def join_parts(segments):
    with open("parts/parts.json", encoding="utf-8") as f:
        parts = sorted(json.load(f))
    for first, end in parts:
        if count_frames(f"parts/{first}.mkv") != end - first:
            raise SystemExit(f"parts/{first}.mkv 的格數不對，請重新執行 node render.js")
    for i, (first, end) in enumerate(segments):
        with open(f"list{i}.txt", "w", encoding="utf-8") as f:
            f.writelines(f"file 'parts/{a}.mkv'\n" for a, b in parts if first <= a < end)
        run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", f"list{i}.txt", "-c", "copy", f"seg{i}.mkv"])


# 把「時:分:秒,毫秒」變成秒數
def to_seconds(text):
    hours, minutes, seconds = text.replace(",", ".").split(":")
    return int(hours) * 3600 + int(minutes) * 60 + float(seconds)


# 把秒數變成 .ass 字幕檔的時間格式
def ass_time(seconds):
    return "%d:%02d:%05.2f" % (seconds // 3600, seconds // 60 % 60, seconds % 60)


# 把 .srt 字幕轉成有樣式的 .ass 字幕，樣式和原片燒進去的一樣
def write_subtitles():
    lines = ["[Script Info]", "ScriptType: v4.00+", "PlayResX: 1920", "PlayResY: 1080",
             "ScaledBorderAndShadow: yes", "YCbCr Matrix: TV.709", "", "[V4+ Styles]",
             "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, "
             "Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, "
             "MarginL, MarginR, MarginV, Encoding",
             f"Style: Sub,{STYLE},2,120,120,46,1", f"Style: SubHigh,{STYLE},2,120,120,190,1", "", "[Events]",
             "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
    with open(SUBTITLE, encoding="utf-8-sig") as f:
        text = f.read()
    for start, end, words in re.findall(r"(\S+) --> (\S+)\n(.+)", text):
        style = "SubHigh" if to_seconds(start) > QR_TIME else "Sub"
        lines.append(f"Dialogue: 0,{ass_time(to_seconds(start))},{ass_time(to_seconds(end))},{style},,0,0,0,,{words}")
    with open("subs.ass", "w", encoding="utf-8-sig") as f:
        f.write("\n".join(lines) + "\n")


# 疊上新鏡頭後壓縮兩次：第一次分析畫面，第二次才真的輸出
def encode(segments):
    inputs, filters, last = ["-i", "orig.mp4"], [], "0:v"
    for i, (first, end) in enumerate(segments):
        inputs += ["-i", f"seg{i}.mkv"]
        filters.append(f"[{i + 1}:v]setpts=(N+{first})/{FPS}/TB,setparams=color_primaries=bt709:color_trc=bt709:"
                       f"colorspace=bt709:range=tv,ass=subs.ass:fontsdir='C\\:/Windows/Fonts'[s{i}]")
        filters.append(f"[{last}][s{i}]overlay=0:0:eof_action=pass:enable='between(n,{first},{end - 1})'[v{i}]")
        last = f"v{i}"
    base = ["ffmpeg", "-v", "error", "-y"] + inputs + ["-filter_complex", ";".join(filters), "-map", f"[{last}]"]
    video = ("-c:v libx264 -preset medium -b:v 1400k -maxrate 5000k -bufsize 10000k -profile:v high -level 4.1 "
             "-pix_fmt yuv420p -g 60 -x264-params aq-mode=3 -color_range tv -colorspace bt709 "
             f"-color_primaries bt709 -color_trc bt709 -r {FPS}").split()
    run(base + video + ["-pass", "1", "-an", "-f", "mp4", os.devnull])
    run(base + ["-map", "0:a", "-map_metadata", "0", "-map_chapters", "0"] + video +
        ["-pass", "2", "-c:a", "copy", "-metadata:s:v:0", "language=zho", "-metadata:s:a:0", "language=zho",
         "-movflags", "+faststart", "new.mp4"])


# 照順序做完全部步驟
def main():
    with open(os.path.join(HERE, "segments.json"), encoding="utf-8") as f:
        segments = json.load(f)
    if not os.path.exists(os.path.join(WORK, "parts", "parts.json")):
        raise SystemExit("還沒有新鏡頭，請先執行 node render.js")
    os.chdir(WORK)
    get_original()
    join_parts(segments)
    write_subtitles()
    encode(segments)
    print("做好了：" + os.path.join(WORK, "new.mp4"))


if __name__ == "__main__":
    main()
