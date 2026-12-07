# tools/make_report.py
# 負責：把 README.md（期末報告的正本）和 report/ 裡的企劃書、程式說明、影片介紹（.md）轉成 Word 和 PDF，加上封面和目錄。
# 做法：先把 README 的 Markdown 轉成 HTML，再請電腦裡的 Microsoft Word 打開它、加目錄、另存成 .docx 和 .pdf。
# 只用 Python 內建功能，但需要 Windows 和 Microsoft Word（用 PowerShell 操作 Word）。
# 改了 README 或 report/ 的 .md 之後執行一次：python tools/make_report.py
# 產生的檔案：report/期末報告、企劃書、程式說明、影片介紹 的 .docx 和 .pdf
# shortcut: 只會轉 README 用到的 Markdown 語法（標題、段落、清單、表格、程式碼、引用、圖片、粗體、行內程式碼、連結），
#           README 開始用新語法（例如刪除線、腳註）時要在 markdown_to_html 補上

import base64
import html
import os
import re
import struct
import subprocess
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
README = os.path.join(ROOT, "README.md")
OUT_DIR = os.path.join(ROOT, "report")
# (Markdown 正本, 產生的檔名)；每份的開頭都和 README 一樣：# 標題 — 校名、> 大一…、> - 組員
DOCUMENTS = [
    (README, "期末報告"),
    (os.path.join(OUT_DIR, "企劃書.md"), "企劃書"),
    (os.path.join(OUT_DIR, "程式說明.md"), "程式說明"),
    (os.path.join(OUT_DIR, "影片介紹.md"), "影片介紹"),
]
PAGE_WIDTH_PX = 600   # A4 扣掉左右邊界大約 15.9 公分，96 dpi 下約 600 像素，圖片縮到這個寬度

STYLE = """
body { font-family: "Microsoft JhengHei", sans-serif; font-size: 11pt; line-height: 1.5; }
h1 { font-size: 28pt; text-align: center; margin-top: 160pt; }
h2 { font-size: 16pt; color: #1E4634; margin-top: 18pt; }
h3 { font-size: 13pt; color: #1E4634; }
table { border-collapse: collapse; margin: 6pt 0; }
th, td { border: 1px solid #999; padding: 3pt 6pt; font-size: 10pt; }
th { background: #E8EDDF; }
pre { font-family: Consolas, "Microsoft JhengHei"; font-size: 8pt; background: #F4F6EF; padding: 6pt; margin-bottom: 12pt; }
code { font-family: Consolas, "Microsoft JhengHei"; }
.cover { text-align: center; font-size: 14pt; }
.caption { text-align: center; font-size: 9pt; color: #555; }
"""


# 讀 PNG 的寬和高（檔頭第 16～24 個位元組），用來把圖片等比例縮到頁面寬度
def png_size(path):
    with open(path, "rb") as f:
        head = f.read(24)
    return struct.unpack(">II", head[16:24])


# 一行裡面的格式：`程式碼`、**粗體**、[連結](網址)、<網址>、![圖片](路徑)、\* 跳脫
def inline(text):
    parts = re.split(r"(`[^`]+`)", text)
    out = []
    for part in parts:
        if part.startswith("`") and part.endswith("`") and len(part) > 1:
            out.append("<code>" + html.escape(part[1:-1]) + "</code>")
            continue
        s = html.escape(part, quote=False)
        s = re.sub(r"&lt;(https?://[^&\s]+)&gt;", r'<a href="\1">\1</a>', s)
        s = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', s)
        s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
        s = s.replace("\\*", "*")
        out.append(s)
    return "".join(out)


# 圖片獨立成一段：GIF 印在紙上不會動，跳過（後面都有一張 PNG）；PNG 縮到頁面寬度，下面加說明
# SVG（例如規模實驗的圖）Word 不一定能轉，改用旁邊同名的 PNG
def image(alt, src):
    if src.lower().endswith(".gif"):
        return ""
    if src.lower().endswith(".svg"):
        src = src[:-4] + ".png"
    path = os.path.join(ROOT, src)
    width, height = png_size(path)
    w = min(width, PAGE_WIDTH_PX)
    h = round(height * w / width)
    return ('<p style="text-align:center"><img src="' + html.escape(path) + '" width="' + str(w) +
            '" height="' + str(h) + '"></p><p class="caption">' + inline(alt) + "</p>")


# 把一組清單行（可能有縮排的子清單）轉成 <ul>/<ol>
def list_html(lines):
    out = []
    stack = []   # 目前開著的清單：[(縮排, 標籤), ...]
    for line in lines:
        m = re.match(r"(\s*)([-*]|\d+\.)\s+(.*)", line)
        indent, tag = len(m.group(1)), ("ol" if m.group(2)[0].isdigit() else "ul")
        while stack and stack[-1][0] > indent:
            out.append("</li></" + stack.pop()[1] + ">")
        if stack and stack[-1][0] == indent:
            out.append("</li>")
        else:
            out.append("<" + tag + ">")
            stack.append((indent, tag))
        out.append("<li>" + inline(m.group(3)))
    while stack:
        out.append("</li></" + stack.pop()[1] + ">")
    return "".join(out)


# Markdown 轉 HTML：只處理 README 有用到的格式（標題、段落、清單、表格、程式碼、引言、圖片）
def markdown_to_html(text):
    lines = text.split("\n")
    out = []
    i = 0
    is_list = lambda s: re.match(r"\s*([-*]|\d+\.)\s+", s)
    while i < len(lines):
        line = lines[i]
        if line.startswith("```"):
            j = i + 1
            while not lines[j].startswith("```"):
                j += 1
            out.append("<pre>" + html.escape("\n".join(lines[i + 1:j])) + "</pre>")
            i = j + 1
        elif line.startswith("#"):
            level = len(line) - len(line.lstrip("#"))
            out.append("<h%d>%s</h%d>" % (level, inline(line[level:].strip()), level))
            i += 1
        elif line.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")])
                i += 1
            # 格子裡的字包在 margin:0 的 <p> 裡：不包的話 Word 會在每一格前後自動加間距，表格變得很高
            cell = lambda tag, c: "<" + tag + '><p style="margin:0">' + inline(c) + "</p></" + tag + ">"
            table = "<table><tr>" + "".join(cell("th", c) for c in rows[0]) + "</tr>"
            for row in rows[2:]:   # 第二列是 |---| 分隔線
                table += "<tr>" + "".join(cell("td", c) for c in row) + "</tr>"
            out.append(table + "</table>")
        elif line.startswith(">"):
            quote = []
            while i < len(lines) and lines[i].startswith(">"):
                quote.append(re.sub(r"^> ?", "", lines[i]))
                i += 1
            out.append("<blockquote>" + markdown_to_html("\n".join(quote)) + "</blockquote>")
        elif is_list(line):
            items = []
            while i < len(lines) and is_list(lines[i]):
                items.append(lines[i])
                i += 1
            out.append(list_html(items))
        elif re.match(r"!\[", line.strip()):
            m = re.match(r"!\[([^\]]*)\]\(([^)]+)\)", line.strip())
            out.append(image(m.group(1), m.group(2)))
            i += 1
        elif line.strip() == "":
            i += 1
        else:
            para = []
            while i < len(lines) and lines[i].strip() != "" and not re.match(r"(#|\||>|```|!\[)", lines[i]) and not is_list(lines[i]):
                para.append(lines[i].strip())
                i += 1
            out.append("<p>" + inline(" ".join(para)) + "</p>")
    return "\n".join(out)


# 組出整份 HTML：封面（標題和組員）→ 目錄的位置 → 本文（從第一個 ## 標題開始）
def build_html(source):
    with open(source, encoding="utf-8") as f:
        text = f.read()
    body_start = text.index("\n## ")
    head = text[:body_start]
    title = re.search(r"^# (.+)$", head, re.M).group(1)
    members = re.findall(r"^> - (.+)$", head, re.M)
    subtitle = re.search(r"^> (大一.+)$", head, re.M).group(1)
    page_break = '<br clear="all" style="page-break-before:always">'
    # 標題「校園最短路徑導航 — 實踐大學高雄校區」拆成主標題和校名兩行，才不會在奇怪的地方換行
    main_title, _, school = title.partition(" — ")
    cover = ('<h1>' + inline(main_title) + '</h1><p class="cover" style="font-size:20pt">' + inline(school) + '</p>' +
             '<p class="cover">' + inline(subtitle) + '</p><p class="cover">組員：' +
             "、".join(inline(m) for m in members) + "</p>")
    toc = page_break + '<p><b>目錄</b></p><p>[[TOC]]</p>' + page_break
    return ('<html><head><meta charset="utf-8"><style>' + STYLE + "</style></head><body>" +
            cover + toc + markdown_to_html(text[body_start:]) + "</body></html>")


# PowerShell 操作 Word：打開 HTML → 圖片存進文件 → [[TOC]] 換成目錄 → A4 → 存成 docx 和 pdf
PS_WORD = r"""
$ErrorActionPreference = 'Stop'
$word = New-Object -ComObject Word.Application
$word.Visible = $false
try {
  $doc = $word.Documents.Open('{html}', $false, $false, $false)
  foreach ($shape in @($doc.InlineShapes)) {
    if ($shape.LinkFormat -ne $null) { $shape.LinkFormat.SavePictureWithDocument = $true; $shape.LinkFormat.BreakLink() }
  }
  $doc.PageSetup.PaperSize = 7
  $find = $doc.Content
  if ($find.Find.Execute('[[TOC]]')) {
    $find.Text = ''
    $doc.TablesOfContents.Add($find, $true, 2, 3) | Out-Null
    $doc.TablesOfContents.Item(1).Update()
  }
  $doc.SaveAs2('{docx}', 16)
  $doc.SaveAs2('{pdf}', 17)
  $doc.Close($false)
} finally {
  $word.Quit()
}
"""


# 每份文件產生 HTML，交給 Word 轉成 docx 和 pdf
def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for source, name in DOCUMENTS:
        docx = os.path.join(OUT_DIR, name + ".docx")
        pdf = os.path.join(OUT_DIR, name + ".pdf")
        with tempfile.TemporaryDirectory() as tmp:
            html_path = os.path.join(tmp, "report.html")
            with open(html_path, "w", encoding="utf-8") as f:
                f.write(build_html(source))
            script = PS_WORD.replace("{html}", html_path).replace("{docx}", docx).replace("{pdf}", pdf)
            # 用 -EncodedCommand 傳整段程式，中文路徑和引號都不會出錯
            encoded = base64.b64encode(script.encode("utf-16-le")).decode("ascii")
            subprocess.run(["powershell", "-NoProfile", "-EncodedCommand", encoded], check=True)
        print("已產生 " + docx)
        print("已產生 " + pdf)


if __name__ == "__main__":
    main()
