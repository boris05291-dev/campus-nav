// node render.js：把新鏡頭逐格截圖、交給 ffmpeg 做成小段影片（放在系統暫存資料夾）
// node render.js 101 108.8：只重做 101～108.8 秒碰到的小段（之前要先全部做過一次）
const {open} = require("./cdp.js"), fs = require("fs"), os = require("os"), path = require("path"), {spawn} = require("child_process");
const {pathToFileURL} = require("url");
const SEGMENTS = require("./segments.json"), FPS = 30, WORKERS = 6;  // segments：換掉原片的哪幾格（結尾那格不含）
const DIR = path.join(os.tmpdir(), "campus_nav_video", "parts");

// 把所有區段切成大約 18 份，才能好幾個瀏覽器同時做
const total = SEGMENTS.reduce((sum, [a, b]) => sum + b - a, 0), parts = [];
for (const [a, b] of SEGMENTS) {
  const n = Math.max(1, Math.round((b - a) / Math.ceil(total / 18)));
  for (let i = 0; i < n; i++) parts.push([a + Math.round((b - a) * i / n), a + Math.round((b - a) * (i + 1) / n)]);
}
const [from, to] = process.argv.length > 3 ? process.argv.slice(2).map(Number) : [0, Infinity];
const queue = parts.filter(([a, b]) => a / FPS < to && b / FPS > from);

// 做一小段：第 a 格到第 b-1 格
async function renderPart(b, [first, end]) {
  const f = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-",
    "-vf", "scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p",
    "-c:v", "libx264", "-preset", "ultrafast", "-crf", "8", "-r", String(FPS), path.join(DIR, first + ".mkv")],
    {stdio: ["pipe", "inherit", "inherit"]});
  const done = new Promise((ok, fail) => { f.on("error", fail); f.on("close", code => code ? fail(new Error("ffmpeg 失敗")) : ok()); });
  for (let n = first; n < end; n++) {
    await b.ev(`show(${n}/${FPS})`);
    if (!f.stdin.write(await b.shot("jpeg", 96))) await new Promise(r => f.stdin.once("drain", r));
  }
  f.stdin.end();
  await done;
  console.log(`完成第 ${first}～${end - 1} 格`);
}

// 一個瀏覽器：一直拿下一小段來做，做到沒有為止
async function worker(k) {
  const b = await open(pathToFileURL(path.join(__dirname, "stage.html")).href, 1920, 1080, 1, 9600 + k);
  await b.ev("ready()");
  for (let part; (part = queue.shift());) await renderPart(b, part);
  await b.close();
}

fs.mkdirSync(DIR, {recursive: true});
fs.writeFileSync(path.join(DIR, "parts.json"), JSON.stringify(parts));
Promise.all([...Array(WORKERS).keys()].map(worker)).then(() => console.log("全部完成，接著執行 python assemble.py"))
  .catch(e => { console.error(e); process.exit(1); });
