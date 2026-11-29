// docs/map.js
// 負責：在 SVG 上畫校園地圖（風景、道路、地點和名稱）。網頁主頁（app.js）和簡報（slides/）共用。
// 用法：var routeLayer = drawCampusMap(svg, graph, onPick);
//       回傳一個放在道路上面、地點下面的圖層，路線和動畫畫在這一層，才不會蓋住地點名稱

var SVG_NS = "http://www.w3.org/2000/svg";
var PLACE_COLORS = { building: "#2F6FB0", facility: "#3A9D5D", gate: "#D9822B" };

// 風景的座標，從 ui/scenery.py 複製過來（只是裝飾，和找路線無關）
var LAND = [[380, 250], [420, 180], [500, 130], [600, 95], [700, 60], [780, 55], [860, 70], [960, 80], [1060, 120], [1150, 150], [1260, 160], [1360, 175], [1480, 180], [1600, 185], [1600, 640], [1450, 630], [1300, 640], [1150, 650], [1050, 690], [950, 740], [860, 770], [720, 775], [690, 700], [680, 600], [640, 520], [560, 470], [470, 460], [400, 430], [370, 340]];
var LAKES = [
  [[430, 400], [470, 383], [520, 392], [575, 385], [610, 402], [585, 428], [530, 432], [485, 450], [440, 432]],
  [[1195, 375], [1220, 352], [1265, 350], [1305, 362], [1300, 395], [1260, 410], [1215, 402]]
];
var FIELDS = [[850, 600, 920, 650, "#D9C3BE"], [690, 600, 738, 700, "#D9C3BE"], [1010, 194, 1062, 232, "#D9C3BE"], [955, 298, 985, 328, "#D9C3BE"], [940, 418, 966, 442, "#B5574A"], [972, 418, 998, 442, "#B5574A"], [903, 226, 931, 240, "#4E8FB5"]];
var BUILDINGS = [["J", 0, 0, 50, 30, "#8FD3CF"], ["A", 0, 0, 30, 24, "#F2C9A8"], ["B", 0, 0, 60, 40, "#EBA58F"], ["P7", 0, 0, 30, 24, "#D9B3E0"], ["K", 0, 0, 40, 30, "#F4E7C5"], ["I", 0, 0, 70, 26, "#E6EFD0"], ["H", 0, 0, 60, 30, "#9C8CC7"], ["D", 0, 0, 44, 28, "#8FD3CF"], ["C", 0, 0, 60, 22, "#EBA58F"], ["F", 0, 0, 40, 24, "#EBA58F"], ["P6", 0, 0, 50, 30, "#8FB8DE"], ["M", 0, 17, 50, 30, "#F4EED8"], ["Nd", 7, 15, 50, 30, "#F4EED8"], ["L", 0, 0, 30, 24, "#B9D9A0"]];

// 建立一個 SVG 元素，attrs 是屬性，例如 {cx: 10, fill: "red"}
function el(tag, attrs, parent) {
  var node = document.createElementNS(SVG_NS, tag);
  for (var key in attrs) node.setAttribute(key, attrs[key]);
  parent.appendChild(node);
  return node;
}

// 把 [[x, y], ...] 變成 "x,y x,y ..."，給 polyline 用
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

// 在 svg 上畫綠地、湖、操場、場地、建築物
function drawScenery(svg, graph) {
  el("path", { d: smoothPath(LAND), fill: "#A9C48A" }, svg);
  LAKES.forEach(function (lake) {
    el("path", { d: smoothPath(lake), fill: "#5DB8A8", stroke: "#3E9886", "stroke-width": 2 }, svg);
  });
  el("ellipse", { cx: 1010, cy: 517.5, rx: 60, ry: 37.5, fill: "#C8624F", stroke: "#A84F3F" }, svg);
  el("ellipse", { cx: 1010, cy: 517.5, rx: 51, ry: 28.5, fill: "#8FBF6A", stroke: "#F0F0F0" }, svg);
  el("ellipse", { cx: 682.5, cy: 319, rx: 22.5, ry: 21, fill: "#E3D3C3", stroke: "#C9B5A3" }, svg);
  FIELDS.forEach(function (f) {
    el("rect", { x: f[0], y: f[1], width: f[2] - f[0], height: f[3] - f[1], fill: f[4], stroke: "#B8A39C" }, svg);
  });
  BUILDINGS.forEach(function (b) {
    var p = graph.places[b[0]];
    var x = p.x + b[1] - b[3] / 2, y = p.y + b[2] - b[4] / 2;
    el("rect", { x: x + 3, y: y + 3, width: b[3], height: b[4], fill: "#7E9A66" }, svg);   // 影子
    el("rect", { x: x, y: y, width: b[3], height: b[4], fill: b[5], stroke: "#7A7A7A" }, svg);
  });
}

// 畫道路：先畫全部的綠色邊線，再畫白色路面，路口才會接得乾淨
function drawRoads(svg, graph) {
  [["#8CA872", 8], ["#FFFFFF", 5]].forEach(function (style) {
    graph.edges.forEach(function (e) {
      el("polyline", { points: pointsText(e.path), fill: "none", stroke: style[0], "stroke-width": style[1], "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
    });
  });
}

// 檢查兩個方框 {x, y, width, height} 有沒有重疊
function overlap(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

// 畫可以選的地點（圓點 + 名稱）；點下去會呼叫 onPick(地點 id)，不需要點選就傳 null
// 名稱依序試「下、右、左、上」，都不行再試「更下面、更上面」，用第一個不會蓋到別的名稱或圓點的位置
function drawPlaces(svg, graph, onPick) {
  var ids = Object.keys(graph.places).filter(function (id) { return graph.places[id].type !== "junction"; });
  var taken = [];   // 已經被圓點或名稱佔用的範圍
  var groups = {};

  // 第一輪：畫圓點
  ids.forEach(function (id) {
    var p = graph.places[id];
    var g = el("g", { "class": "place", tabindex: 0, role: "button", "aria-label": p.name }, svg);
    el("title", {}, g).textContent = p.name;   // 滑鼠移上去會顯示全名
    el("circle", { cx: p.x, cy: p.y, r: 16, fill: "transparent" }, g);   // 看不見的大圓，手機比較好點
    el("circle", { cx: p.x, cy: p.y, r: 6, fill: PLACE_COLORS[p.type] || PLACE_COLORS.facility, stroke: "#fff", "stroke-width": 2 }, g);
    if (onPick) {
      g.addEventListener("click", function () { onPick(id); });
      g.addEventListener("keydown", function (event) { if (event.key === "Enter") onPick(id); });
    }
    taken.push({ x: p.x - 6, y: p.y - 6, width: 12, height: 12 });
    groups[id] = g;
  });

  // 第二輪：放名稱
  ids.forEach(function (id) {
    var p = graph.places[id];
    var text = el("text", {}, groups[id]);
    text.textContent = shortName(graph, id).split("、")[0];
    var positions = [[0, 9, "middle", "hanging"], [9, 0, "start", "middle"], [-9, 0, "end", "middle"], [0, -9, "middle", "auto"], [0, 28, "middle", "hanging"], [0, -28, "middle", "auto"]];
    for (var i = 0; i <= positions.length; i++) {
      var pos = positions[i % positions.length];   // 四個都重疊就回到「下面」
      text.setAttribute("x", p.x + pos[0]);
      text.setAttribute("y", p.y + pos[1]);
      text.setAttribute("text-anchor", pos[2]);
      text.setAttribute("dominant-baseline", pos[3]);
      var box = text.getBBox();
      if (i === positions.length || !taken.some(function (t) { return overlap(box, t); })) {
        taken.push(box);
        break;
      }
    }
  });
}

// 畫出整張校園地圖，回傳放路線和動畫用的圖層（在道路上面、地點下面）
// onPick(地點 id)：點地點時要做的事，不需要就傳 null
function drawCampusMap(svg, graph, onPick) {
  drawScenery(svg, graph);
  drawRoads(svg, graph);
  var routeLayer = el("g", {}, svg);
  drawPlaces(svg, graph, onPick);
  return routeLayer;
}
