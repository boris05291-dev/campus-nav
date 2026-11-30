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

// 建立一條沿著折線 points 的圓頭線，放進 parent（道路、路線、動畫都用它）
function svgLine(points, color, width, parent) {
  return el("polyline", {
    points: pointsText(points), fill: "none", stroke: color, "stroke-width": width,
    "stroke-linecap": "round", "stroke-linejoin": "round"
  }, parent);
}

// 畫道路：先畫全部的綠色邊線，再畫白色路面，路口才會接得乾淨
function drawRoads(svg, graph) {
  [["#8CA872", 8], ["#FFFFFF", 5]].forEach(function (style) {
    graph.edges.forEach(function (e) { svgLine(e.path, style[0], style[1], svg); });
  });
}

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

// 檢查兩個方框 {x, y, width, height} 有沒有重疊
function overlap(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

// 畫可以選的地點（圓點 + 名稱）；點下去會呼叫 onPick(地點 id)，不需要點選就傳 null
// 名稱依序試「下、右、左、上」，都不行再試「更下面、更上面」，用第一個不會蓋到別的名稱或圓點的位置
// 排名稱要一直量文字大小（getBBox），很花時間；同一頁的每張地圖排出來都一樣，所以第一張排好就記在
// labelSpots（地點 id → 用第幾個位置），簡報的 7 張地圖之後就直接照用
var LABEL_POSITIONS = [[0, 9, "middle", "hanging"], [9, 0, "start", "middle"], [-9, 0, "end", "middle"],
                       [0, -9, "middle", "auto"], [0, 28, "middle", "hanging"], [0, -28, "middle", "auto"]];
var labelSpots = null;

function drawPlaces(svg, graph, onPick) {
  var ids = Object.keys(graph.places).filter(function (id) { return graph.places[id].type !== "junction"; });
  var taken = [];   // 已經被圓點或名稱佔用的範圍
  var groups = Object.create(null);   // 用地點 id 當鍵，不用 {}，見 pathfinder.js buildGraph 的說明

  // 第一輪：畫圓點
  ids.forEach(function (id) {
    var p = graph.places[id];
    var g = el("g", { "class": "place", tabindex: 0, role: "button", "aria-label": p.name }, svg);
    el("title", {}, g).textContent = p.name;   // 滑鼠移上去會顯示全名
    el("circle", { cx: p.x, cy: p.y, r: 16, fill: "transparent" }, g);   // 看不見的大圓，手機比較好點
    el("circle", { cx: p.x, cy: p.y, r: 6, fill: PLACE_COLORS[p.type] || PLACE_COLORS.facility, stroke: "#fff", "stroke-width": 2 }, g);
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
    taken.push({ x: p.x - 6, y: p.y - 6, width: 12, height: 12 });
    groups[id] = g;
  });

  // 第二輪：放名稱
  var firstMap = labelSpots === null;
  if (firstMap) labelSpots = Object.create(null);
  ids.forEach(function (id) {
    var p = graph.places[id];
    var text = el("text", {}, groups[id]);
    text.textContent = shortName(graph, id).split("、")[0];
    // 把名稱放到第 i 個位置；第一張地圖才量它佔的範圍
    function placeAt(i) {
      var pos = LABEL_POSITIONS[i];
      text.setAttribute("x", p.x + pos[0]);
      text.setAttribute("y", p.y + pos[1]);
      text.setAttribute("text-anchor", pos[2]);
      text.setAttribute("dominant-baseline", pos[3]);
      return firstMap ? text.getBBox() : null;
    }
    if (!firstMap) {
      placeAt(labelSpots[id]);
      return;
    }
    // 找第一個不重疊的位置；六個都重疊就用「下面」
    var spot = 0, box = null;
    for (var i = 0; i < LABEL_POSITIONS.length && box === null; i++) {
      var b = placeAt(i);
      if (!taken.some(function (t) { return overlap(b, t); })) { spot = i; box = b; }
    }
    if (box === null) box = placeAt(0);
    taken.push(box);
    labelSpots[id] = spot;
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
