// docs/map.js
// 負責：在 SVG 上畫校園地圖（風景、樹、道路、地點和名稱）。網頁主頁（app.js）和簡報（slides/）共用。
// 用法：var routeLayer = drawCampusMap(svg, graph, onPick, options);
//       回傳一個放在道路上面、地點下面的圖層，路線和動畫畫在這一層，才不會蓋住地點名稱
// 底圖的形狀、顏色、短名稱、名稱位置都來自 scenery.js（由 tools/copy_map_data.py 從 ui/scenery.py 和 config.py 產生），
// 畫法照 Python 版的 ui/map_view.py 和 ui/scenery.py，所以兩邊的地圖長得一樣。要先載入 scenery.js。

var SVG_NS = "http://www.w3.org/2000/svg";
var PLACE_COLORS = SCENERY.colors.places;

// Python 版在 1920 寬的螢幕上，地圖大約放大 1.33 倍；Python 版用「像素」寫的大小（道路粗細、圓點、樹）
// 除以這個倍數，換成地圖座標，網頁版畫出來的比例才會和 Python 版一樣
var PY_SCALE = 1.33;
var MAP_MARGIN = 30 / PY_SCALE;   // 地圖四周留白（config.MAP_MARGIN = 30 像素）
var PLACE_RADIUS = 7 / PY_SCALE;  // 地點圓點的半徑（config.PLACE_RADIUS = 7 像素）
var ROAD_EDGE_PX = 8;             // 道路邊線、路面的粗細（config.ROAD_EDGE_WIDTH、ROAD_WIDTH，螢幕像素）
var ROAD_PX = 5;
var LABEL_PX = 13;                // 主頁的地點名稱：螢幕上固定 13 像素，不管地圖放大縮小
var LABEL_UNITS = 16;             // 簡報的地點名稱：用地圖座標（簡報整頁一起縮放）

// 建立一個 SVG 元素，attrs 是屬性，例如 {cx: 10, fill: "red"}
function el(tag, attrs, parent) {
  var node = document.createElementNS(SVG_NS, tag);
  for (var key in attrs) node.setAttribute(key, attrs[key]);
  parent.appendChild(node);
  return node;
}

// 把 [[x, y], ...] 變成 "x,y x,y ..."，給 polyline、polygon 用
function pointsText(points) {
  return points.map(function (p) { return p[0] + "," + p[1]; }).join(" ");
}

// 把外框點變成圓滑的封閉曲線（和 tkinter 的 smooth=True 一樣：曲線經過相鄰兩點的中點）
function smoothPath(points) {
  var n = points.length;
  function mid(i) {
    var a = points[i % n], b = points[(i + 1) % n];
    return ((a[0] + b[0]) / 2) + "," + ((a[1] + b[1]) / 2);
  }
  var d = "M" + mid(0);
  for (var i = 1; i <= n; i++) d += " Q" + points[i % n][0] + "," + points[i % n][1] + " " + mid(i);
  return d + "Z";
}

// 建立一條沿著折線 points 的圓頭線，放進 parent（道路、路線、動畫都用它）
function svgLine(points, color, width, parent) {
  return el("polyline", {
    points: pointsText(points), fill: "none", stroke: color, "stroke-width": width,
    "stroke-linecap": "round", "stroke-linejoin": "round"
  }, parent);
}

// 地圖的範圍：和 Python 版的 compute_scale 一樣，包住所有地點和道路折線，四周再留白
// 回傳 [左, 上, 寬, 高]，直接當 SVG 的 viewBox
function mapViewBox(graph) {
  var xs = [], ys = [];
  graph.order.forEach(function (id) { xs.push(graph.places[id].x); ys.push(graph.places[id].y); });
  graph.edges.forEach(function (e) { e.path.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); });
  var left = Math.min.apply(null, xs) - MAP_MARGIN, top = Math.min.apply(null, ys) - MAP_MARGIN;
  return [left, top, Math.max.apply(null, xs) + MAP_MARGIN - left, Math.max.apply(null, ys) + MAP_MARGIN - top];
}

// ===== 底圖（照 ui/scenery.py 的 draw_ground）=====

// 畫一個多邊形；smooth 是 true 時畫成圓滑曲線（湖、綠地）
function shape(points, attrs, parent, smooth) {
  if (smooth) {
    attrs.d = smoothPath(points);
    return el("path", attrs, parent);
  }
  attrs.points = pointsText(points);
  return el("polygon", attrs, parent);
}

// 畫綠地、湖、停車場、操場、球場、廣場、建築物
function drawGround(layer, graph) {
  var c = SCENERY.colors;
  shape(SCENERY.land, { fill: c.land }, layer, true);
  SCENERY.lakes.forEach(function (lake) {
    shape(lake, { fill: c.lake, stroke: c.lakeEdge, "stroke-width": 2 / PY_SCALE }, layer, true);
  });
  SCENERY.parking.forEach(function (p) { shape(p, { fill: "#D9C3BE", stroke: "#B8A39C", "stroke-width": 1 / PY_SCALE }, layer); });
  SCENERY.fields.forEach(function (f) {
    el("rect", { x: f[0], y: f[1], width: f[2] - f[0], height: f[3] - f[1], fill: f[4], stroke: "#B8A39C",
                 "stroke-width": 1 / PY_SCALE }, layer);
  });
  // 1 操場：先畫紅色的外圈（跑道），再把中間的草地蓋上去
  shape(SCENERY.trackOuter, { fill: "#C8624F" }, layer);
  shape(SCENERY.trackInner, { fill: "#8FBF6A" }, layer);
  SCENERY.courts.forEach(function (court) {
    shape(court[1], { fill: court[0], stroke: "#F0F0F0", "stroke-width": 1 / PY_SCALE }, layer);
  });
  // 5 西班牙廣場：圓形廣場
  el("ellipse", { cx: 682.5, cy: 319, rx: 22.5, ry: 21, fill: "#E3D3C3", stroke: "#C9B5A3", "stroke-width": 1 / PY_SCALE }, layer);
  // 建築物：先畫往右下偏一點的深色影子，再畫屋頂，看起來比較立體
  var d = 3 / PY_SCALE;
  SCENERY.buildingShapes.forEach(function (b) {
    var shadow = b[1].map(function (p) { return [p[0] + d, p[1] + d]; });
    shape(shadow, { fill: c.shadow }, layer);
    shape(b[1], { fill: b[0], stroke: "#7A7A7A", "stroke-width": 1 / PY_SCALE }, layer);
  });
  SCENERY.buildings.forEach(function (b) {
    var p = graph.places[b[0]];
    var x = p.x + b[1] - b[3] / 2, y = p.y + b[2] - b[4] / 2;
    el("rect", { x: x + d, y: y + d, width: b[3], height: b[4], fill: c.shadow }, layer);
    el("rect", { x: x, y: y, width: b[3], height: b[4], fill: b[5], stroke: "#7A7A7A", "stroke-width": 1 / PY_SCALE }, layer);
  });
}

// ===== 幾何的小工具（種樹、放名稱時檢查有沒有蓋到東西）=====

// 點 (x, y) 在不在多邊形 poly 裡面（射線法：往右畫一條線，穿過邊界奇數次就在裡面）
function insidePolygon(x, y, poly) {
  var inside = false;
  for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// 點 (x, y) 到線段 a-b 的距離
function segmentDistance(x, y, a, b) {
  var dx = b[0] - a[0], dy = b[1] - a[1];
  var len2 = dx * dx + dy * dy;
  var t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len2));
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}

// 方框 box {x, y, width, height} 和線段 a-b 的距離小於 pad 嗎（線段有粗細，pad 是粗細的一半）
function boxNearSegment(box, a, b, pad) {
  var x1 = box.x - pad, y1 = box.y - pad, x2 = box.x + box.width + pad, y2 = box.y + box.height + pad;
  // 先用外框快速排除，再沿著線段取點檢查（道路每段都很短，取 8 個點就夠準）
  if (Math.max(a[0], b[0]) < x1 || Math.min(a[0], b[0]) > x2 || Math.max(a[1], b[1]) < y1 || Math.min(a[1], b[1]) > y2) return false;
  for (var i = 0; i <= 8; i++) {
    var x = a[0] + (b[0] - a[0]) * i / 8, y = a[1] + (b[1] - a[1]) * i / 8;
    if (x >= x1 && x <= x2 && y >= y1 && y <= y2) return true;
  }
  return false;
}

// 檢查兩個方框 {x, y, width, height} 有沒有重疊
function overlap(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

// 固定種子的亂數（mulberry32），每次開網頁樹都種在一樣的地方
function seededRandom(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ===== 樹（照 ui/scenery.py 的 draw_trees）=====

// 在綠地的空位隨機種樹：只要那個位置除了綠地以外什麼都沒有（道路、湖、建築、地點、別棵樹），就種一棵
function drawTrees(layer, graph, box) {
  var rand = seededRandom(7);
  // 不能種樹的地方：湖、停車場、操場、球場、建築物
  var blocked = SCENERY.lakes.concat(SCENERY.parking, [SCENERY.trackOuter],
    SCENERY.courts.map(function (c) { return c[1]; }), SCENERY.buildingShapes.map(function (b) { return b[1]; }));
  SCENERY.fields.forEach(function (f) { blocked.push([[f[0], f[1]], [f[2], f[1]], [f[2], f[3]], [f[0], f[3]]]); });
  SCENERY.buildings.forEach(function (b) {
    var p = graph.places[b[0]], x = p.x + b[1] - b[3] / 2, y = p.y + b[2] - b[4] / 2;
    blocked.push([[x, y], [x + b[3], y], [x + b[3], y + b[4]], [x, y + b[4]]]);
  });
  blocked.push([[660, 298], [705, 298], [705, 340], [660, 340]]);   // 西班牙廣場
  var segments = [];
  graph.edges.forEach(function (e) { for (var i = 1; i < e.path.length; i++) segments.push([e.path[i - 1], e.path[i]]); });
  var trees = [];

  for (var i = 0; i < 1500; i++) {
    var x = box[0] + rand() * box[2], y = box[1] + rand() * box[3];
    var r = (4 + rand() * 3) / PY_SCALE;
    var gap = r + 2 / PY_SCALE;
    // 樹的中心和上下左右四個邊都要在綠地裡、不在湖或建築裡
    var edges = [[x, y], [x - gap, y], [x + gap, y], [x, y - gap], [x, y + gap]];
    var ok = edges.every(function (p) {
      return insidePolygon(p[0], p[1], SCENERY.land) && !blocked.some(function (poly) { return insidePolygon(p[0], p[1], poly); });
    });
    // 離道路要夠遠（道路邊線大約 5 個座標寬）、不蓋到地點的圓點和別棵樹
    ok = ok && segments.every(function (s) { return segmentDistance(x, y, s[0], s[1]) > gap + 5; });
    ok = ok && graph.order.every(function (id) {
      var p = graph.places[id];
      return Math.hypot(p.x - x, p.y - y) > gap + PLACE_RADIUS + 6;
    });
    ok = ok && trees.every(function (t) { return Math.hypot(t[0] - x, t[1] - y) > t[2] + gap; });
    var color = SCENERY.treeColors[Math.floor(rand() * SCENERY.treeColors.length)];
    if (!ok) continue;
    trees.push([x, y, r]);
    var s = 2 / PY_SCALE;
    el("circle", { cx: x + s, cy: y + s, r: r, fill: SCENERY.colors.shadow }, layer);   // 影子
    el("circle", { cx: x, cy: y, r: r, fill: color }, layer);                          // 樹冠
    el("circle", { cx: x - r / 4, cy: y - r / 4, r: r / 4, fill: "#8DB86A" }, layer);   // 左上角一點亮光
  }
}

// ===== 道路（照 ui/map_view.py 的 draw_roads）=====

// 先畫全部的邊線，再畫白色路面，路口才會接得乾淨；樓梯在路面上再畫灰色虛線，看起來像一階一階
// screen 是 true 時，線條粗細固定用螢幕像素（vector-effect），和 Python 版一樣不跟著地圖縮放
function drawRoads(layer, graph, screen) {
  var unit = screen ? 1 : 1 / PY_SCALE;
  function line(points, color, width) {
    var node = svgLine(points, color, width * unit, layer);
    if (screen) node.setAttribute("vector-effect", "non-scaling-stroke");
    return node;
  }
  graph.edges.forEach(function (e) { line(e.path, SCENERY.colors.roadEdge, ROAD_EDGE_PX); });
  graph.edges.forEach(function (e) { line(e.path, SCENERY.colors.road, ROAD_PX); });
  graph.edges.forEach(function (e) {
    if (e.stairs) line(e.path, SCENERY.colors.stairs, ROAD_PX).setAttribute("stroke-dasharray", 2 * unit + " " + 3 * unit);
  });
}

// ===== 起點、終點、路線 =====

var START_COLOR = "#2E7D32";   // 起點標記（綠），和 config.py 一樣
var END_COLOR = "#C62828";     // 終點標記（紅），和 config.py 一樣

// 在地點 id 上畫一個有白邊的大圓點（起點或終點標記）
function drawMarker(graph, layer, id, color) {
  var p = graph.places[id];
  el("circle", { cx: p.x, cy: p.y, r: 9, fill: color, stroke: "#fff", "stroke-width": 3 }, layer);
}

// 在路線的頭尾畫起點（綠）和終點（紅）標記
function drawEnds(graph, layer, path) {
  drawMarker(graph, layer, path[0], START_COLOR);
  drawMarker(graph, layer, path[path.length - 1], END_COLOR);
}

// 在 layer 上畫一條路線；animated 是 true 時從起點「畫」到終點：
// 先把虛線間隔設成整條線的長度（整條看不見），再讓頁面 CSS 的 .draw 動畫把它收回來
function drawRoute(graph, layer, path, color, width, animated) {
  var line = svgLine(routePoints(graph, path), color, width, layer);
  if (animated) {
    var length = line.getTotalLength();
    line.style.strokeDasharray = length;
    line.style.strokeDashoffset = length;
    line.classList.add("draw");
  }
  return line;
}

// ===== 地點和名稱（照 ui/map_view.py 的 draw_places、place_label）=====

// 名稱可以放的 8 個位置（和 Python 版一樣）：[往右多少 × 圓點半徑, 往下多少 × 圓點半徑, 水平對齊, 垂直對齊]
// 水平對齊：0 = 名稱的左邊對齊、0.5 = 置中、1 = 右邊對齊；垂直對齊同理（0 = 上緣）
// 右、左多留一點（Python 版是 r + 5 像素），白底才不會碰到自己的圓點
var LABEL_SPOTS = {
  "下": [0, 1.3, 0.5, 0], "右": [1.7, 0, 0, 0.5], "左": [-1.7, 0, 1, 0.5], "上": [0, -1.3, 0.5, 1],
  "右下": [1, 1, 0, 0], "左下": [-1, 1, 1, 0], "右上": [1, -1, 0, 1], "左上": [-1, -1, 1, 1]
};
var LABEL_ORDER = ["下", "右", "左", "上", "右下", "左下", "右上", "左上"];

// 量文字寬度用的畫布（不用 getBBox：簡報裡藏起來的頁面量不到大小）
var measureCanvas = null;
function textWidth(text, size, family) {
  if (measureCanvas === null) measureCanvas = document.createElement("canvas").getContext("2d");
  measureCanvas.font = "500 " + size + "px " + family;
  return measureCanvas.measureText(text).width;
}

// 地圖上顯示的名稱：config.MAP_LABELS 有寫的用更短的名稱，其他去掉「（」和「、」後面的部分
function mapLabel(graph, id) {
  return SCENERY.mapLabels[id] || shortName(graph, id).split("、")[0];
}

// 畫可以選的地點（圓點），點下去會呼叫 onPick(地點 id)，不需要點選就傳 null
// 回傳 {地點 id: 那個地點的 <g>}，名稱之後由 layoutLabels 放進去
function drawPlaces(layer, graph, onPick) {
  var groups = Object.create(null);   // 用地點 id 當鍵，不用 {}，見 pathfinder.js buildGraph 的說明
  graph.order.forEach(function (id) {
    var p = graph.places[id];
    if (p.type === "junction") return;
    var g = el("g", { "class": "place", tabindex: 0, role: "button", "aria-label": p.name }, layer);
    el("title", {}, g).textContent = p.name;   // 滑鼠移上去會顯示全名
    el("circle", { cx: p.x, cy: p.y, r: 16, fill: "transparent" }, g);   // 看不見的大圓，手機比較好點
    el("circle", { cx: p.x, cy: p.y, r: PLACE_RADIUS, fill: PLACE_COLORS[p.type] || PLACE_COLORS.facility,
                   stroke: SCENERY.colors.placeOutline, "stroke-width": 2 / PY_SCALE }, g);
    if (onPick) {
      g.addEventListener("click", function () { onPick(id); });
      // role="button" 的東西，鍵盤上 Enter 和空白鍵都要能按；空白鍵預設會捲動頁面，所以先擋掉
      g.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onPick(id);
        }
      });
    }
    groups[id] = g;
  });
  return groups;
}

// 放名稱（和 Python 版的 place_label 一樣）：每個地點試 8 個位置，算「重疊分數」，用分數最低的
// 蓋到別的名稱或圓點一個算 100 分（一定要避開），蓋到一條道路算 1 分（盡量避開）；分數 0 就直接用
// config.LABEL_SIDES 指定的位置先試，只要沒蓋到別的名稱或圓點（分數不到 100）就用它
// size：字的大小（地圖座標）；unit：1 個螢幕像素等於多少地圖座標（白底、間距用）；view：地圖範圍（viewBox）
function layoutLabels(svg, graph, groups, size, unit, view) {
  var family = getComputedStyle(svg).fontFamily;
  var height = size * 1.3, pad = 2 * unit, roadPad = (ROAD_EDGE_PX / 2) * unit;
  var dotR = Math.max(PLACE_RADIUS, 4 * unit);
  var taken = [];   // 已經放好的名稱（含白底）和圓點
  var ids = Object.keys(groups);
  ids.forEach(function (id) {
    var p = graph.places[id];
    taken.push({ x: p.x - dotR, y: p.y - dotR, width: 2 * dotR, height: 2 * dotR });
  });
  // 每條道路的線段，算分數時用
  var segments = [];
  graph.edges.forEach(function (e, i) { for (var k = 1; k < e.path.length; k++) segments.push([e.path[k - 1], e.path[k], i]); });

  ids.forEach(function (id) {
    var p = graph.places[id], text = mapLabel(graph, id);
    var width = textWidth(text, size, family) + 2 * pad;
    var side = SCENERY.labelSides[id];
    var order = side ? [side].concat(LABEL_ORDER.filter(function (s) { return s !== side; })) : LABEL_ORDER;
    var best = null, bestScore = 0;
    for (var i = 0; i < order.length; i++) {
      var spot = LABEL_SPOTS[order[i]];
      var ax = p.x + spot[0] * dotR, ay = p.y + spot[1] * dotR;
      var box = { x: ax - spot[2] * width, y: ay - spot[3] * height, width: width, height: height };
      var score = 0;
      // 超出地圖範圍（會被切掉）也算 100 分
      if (box.x < view[0] || box.y < view[1] || box.x + box.width > view[0] + view[2] || box.y + box.height > view[1] + view[3]) score += 100;
      taken.forEach(function (t) { if (overlap(box, t)) score += 100; });
      var roads = {};   // 同一條路的好幾段只算一次
      segments.forEach(function (s) { if (!roads[s[2]] && boxNearSegment(box, s[0], s[1], roadPad)) { roads[s[2]] = true; score += 1; } });
      // 減掉自己的圓點（taken 裡有它）：白底本來就貼著自己的圓點
      var own = { x: p.x - dotR, y: p.y - dotR, width: 2 * dotR, height: 2 * dotR };
      if (overlap(box, own)) score -= 100;
      if (best === null || score < bestScore) { best = box; bestScore = score; }
      if (bestScore <= 0) break;
      if (i === 0 && side && score < 100) break;
    }
    taken.push(best);
    // 白底和文字放在這個地點的 <g> 裡（點名稱也能選這個地點）；重新排版時先拿掉舊的
    var g = groups[id];
    Array.prototype.slice.call(g.querySelectorAll(".label-bg, text")).forEach(function (n) { g.removeChild(n); });
    el("rect", { "class": "label-bg", x: best.x, y: best.y, width: best.width, height: best.height,
                 fill: SCENERY.colors.labelBg, rx: unit }, g);
    var t = el("text", { x: best.x + pad, y: best.y + height / 2, "dominant-baseline": "central",
                         style: "font-size:" + size + "px" }, g);
    t.textContent = text;
  });
}

// ===== 整張地圖 =====

// 畫出整張校園地圖，回傳放路線和動畫用的圖層（在道路上面、地點下面）
// onPick(地點 id)：點地點時要做的事，不需要就傳 null
// options.screen：true 時（網頁主頁）道路粗細和名稱大小固定用螢幕像素，視窗變大變小都一樣清楚，
//                 和 Python 版一樣；不傳（簡報）時整張地圖跟著頁面一起縮放
function drawCampusMap(svg, graph, onPick, options) {
  var screen = !!(options && options.screen);
  var box = mapViewBox(graph);
  svg.setAttribute("viewBox", box.join(" "));
  var ground = el("g", {}, svg);
  drawGround(ground, graph);
  drawTrees(el("g", {}, svg), graph, box);
  drawRoads(el("g", {}, svg), graph, screen);
  var routeLayer = el("g", {}, svg);
  var groups = drawPlaces(el("g", {}, svg), graph, onPick);

  if (!screen) {
    layoutLabels(svg, graph, groups, LABEL_UNITS, 1 / PY_SCALE, box);
    return routeLayer;
  }
  // 主頁：1 個螢幕像素 = 幾個地圖座標，要等地圖排好版才知道；視窗大小改變時重新排名稱
  var lastUnit = 0;
  function relayout() {
    var shown = svg.getBoundingClientRect().width;
    var unit = shown > 0 ? box[2] / shown : 1 / PY_SCALE;
    if (Math.abs(unit - lastUnit) < 0.01) return;   // 大小差不多就不用重排
    lastUnit = unit;
    layoutLabels(svg, graph, groups, LABEL_PX * unit, unit, box);
  }
  relayout();
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(relayout).observe(svg);
  else addEventListener("resize", relayout);
  return routeLayer;
}
