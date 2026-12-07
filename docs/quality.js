// docs/quality.js
// 負責：資料品質儀表板（quality.html）。讀 map_data.js 和 elevation_sources.js，
// 用 pathfinder.js 的 dataQuality 算確認率、海拔來源，再用 map.js 畫地圖、把道路依「有沒有實地確認」上色。
// 數字都是從資料算出來的，不另外抄一份；還沒實測的項目寫「待實測」，不放估計值。

var CHECKED_COLOR = "#1565C0";     // 實地確認過的路（藍）
var UNCHECKED_COLOR = "#E8A33D";   // 還沒確認的路（橘黃）

// 四捨五入成整數百分比（和 reliability_lines 一樣「加 0.5 取整數」）；分母是 0 就回傳 0
function percent(part, whole) {
  return whole > 0 ? Math.floor(part * 100 / whole + 0.5) : 0;
}

// 在 id 那一格寫數字；html 是可以含 <b> 的字串（內容都是程式算的數字，不是使用者輸入）
function fill(id, html) {
  document.getElementById(id).innerHTML = html;
}

// 在地圖的路線圖層上，把每條路依有沒有確認過畫成不同顏色；粗細用螢幕像素，和主頁的道路一樣
function colorRoads(graph, layer) {
  graph.edges.forEach(function (e) {
    var line = svgLine(e.path, e.checked !== null ? CHECKED_COLOR : UNCHECKED_COLOR, 5, layer);
    line.setAttribute("vector-effect", "non-scaling-stroke");
    var title = document.createElementNS(SVG_NS, "title");   // 滑鼠移上去顯示是哪條路、哪天確認
    title.textContent = e.from + " – " + e.to + "：" + e.distance + " 公尺，" +
                        (e.checked !== null ? e.checked + " 實地確認" : "還沒實地確認");
    line.appendChild(title);
  });
}

// 程式開始：算數字 → 填進畫面 → 畫地圖
try {
  var graph = buildGraph(MAP_DATA);
  var q = dataQuality(graph, ELEVATION_SOURCES);

  fill("road-count", "<b>" + percent(q.checked_roads, q.roads) + "%</b>" +
       "<span>" + q.checked_roads + " / " + q.roads + " 條路實地確認過</span>");
  fill("road-length", "<b>" + percent(q.checked_m, q.total_m) + "%</b>" +
       "<span>" + q.checked_m.toLocaleString() + " / " + q.total_m.toLocaleString() + " 公尺實地確認過</span>");
  fill("stairs", "<b>" + q.stairs + "</b><span>段樓梯</span>");
  fill("short", "<b>" + q.unchecked_short + "</b><span>段沒確認過、短於 " + SHORT_ROAD_M + " 公尺的路</span>");
  fill("measured", "<b>" + q.measured + "</b><span>個地點：實際量測</span>");
  fill("corrected", "<b>" + q.corrected + "</b><span>個地點：依實地坡度修正</span>");
  fill("satellite", "<b>" + q.satellite + "</b><span>個地點：只用衛星資料</span>");
  fill("place-total", String(q.places));

  colorRoads(graph, drawCampusMap(document.getElementById("map"), graph, null, { screen: true }));
} catch (error) {
  document.getElementById("error").hidden = false;
  document.getElementById("error").textContent = "資料讀取失敗：" + error.message;
}
