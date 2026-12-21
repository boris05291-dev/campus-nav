// node capture.js：重拍結尾合照用的三張網頁截圖（網頁版、手機版、資料品質儀表板），存到 img/
const {open} = require("./cdp.js"), fs = require("fs"), path = require("path"), {pathToFileURL} = require("url");
const page = name => pathToFileURL(path.join(__dirname, "../../docs", name)).href;
const wait = ms => `new Promise(r => setTimeout(r, ${ms}))`;
const route = `startInput.value = "F"; endInput.value = "L"; document.getElementById("go").click();`;

// 開一個網頁、做完動作後截圖
async function capture(file, name, w, h, dpr, port, action) {
  const b = await open(page(name), w, h, dpr, port);
  await b.ev(wait(1200));
  await b.ev(action + wait(2500));
  await b.ev("scrollTo(0, 0);" + wait(300));
  fs.writeFileSync(path.join(__dirname, "img", file), await b.shot());
  await b.close();
}

Promise.all([
  capture("web.png", "index.html", 1600, 900, 2, 9301, route),
  capture("phone.png", "index.html", 390, 800, 3, 9302, route),
  capture("quality.png", "quality.html", 1600, 900, 2, 9303, ""),
]);
