// node still.js 名稱 秒 秒 …：抽幾格出來拼成一張檢查圖，改完畫面先用這個看，不用整支重做
const {open} = require("./cdp.js"), fs = require("fs"), os = require("os"), path = require("path"), {spawnSync} = require("child_process");
const {pathToFileURL} = require("url");

// 逐一跳到指定的秒數截圖，再用 ffmpeg 拼成一張
async function main() {
  const [name, ...seconds] = process.argv.slice(2);
  if (!name || !seconds.length) throw new Error("用法：node still.js 名稱 秒 秒 …，例如 node still.js 片頭 1 5 12");
  const dir = path.join(os.tmpdir(), "campus_nav_video", "still", name);
  fs.rmSync(dir, {recursive: true, force: true});
  fs.mkdirSync(dir, {recursive: true});
  const b = await open(pathToFileURL(path.join(__dirname, "stage.html")).href, 1920, 1080, 1, 9400 + process.pid % 500);
  await b.ev("ready()");
  for (const [i, t] of seconds.entries()) {
    await b.ev(`show(${Number(t)})`);
    fs.writeFileSync(path.join(dir, String(i).padStart(3, "0") + ".jpg"), await b.shot("jpeg", 92));
  }
  await b.close();
  const rows = Math.ceil(seconds.length / 4);
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(dir, "%03d.jpg"), "-vf", `scale=640:-1,tile=4x${rows}`, "-frames:v", "1", dir + ".jpg"], {stdio: "inherit"});
  if (r.status !== 0) throw new Error("ffmpeg 拼圖失敗");
  console.log("檢查圖：" + dir + ".jpg");
}
main().catch(e => { console.error(e); process.exit(1); });
