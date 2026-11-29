// docs/slides/slides.js
// 負責：簡報的換頁和互動頁。地圖、演算法、動畫都用網頁版的 map.js、pathfinder.js、animate.js，
// 所以簡報裡的數字和網頁主頁、Python 版完全一樣。
// 操作：→ / PageDown 下一頁，← / PageUp 上一頁，Home / End 第一頁 / 最後一頁，F 全螢幕，T 計時器歸零

var graph = buildGraph(MAP_DATA);
var deck = document.getElementById("deck");
var slides = Array.prototype.slice.call(document.querySelectorAll(".slide"));
var current = 0;
var pages = {};   // 每一頁換進來、換出去時要做的事：pages[頁的 data-id] = {enter: 函式, leave: 函式}

// 第 4～6 頁用的起點和終點；預設選 A* 和 Dijkstra 差最多的一組（Dijkstra 處理 110 個點，A* 只要 29 個）
var pair = { start: "P1", end: "gateN" };

// ===== 共用的小工具 =====

// 在 container 裡畫一張校園地圖，回傳 {svg, layer}；layer 放路線和動畫（在道路上面、地點下面）
// onPick(地點 id)：點地點時要做的事，不需要就不傳
function makeMap(container, onPick) {
  var svg = el("svg", { viewBox: "360 40 1250 750", role: "img", "aria-label": "校園地圖" }, container);
  var layer = drawCampusMap(svg, graph, onPick || null);
  return { svg: svg, layer: layer };
}

// 回傳一個「把說明寫在 container 左上角」的函式，給動畫播放器用
function statusWriter(container) {
  var box = container.querySelector(".status");
  return function (text, color) {
    box.textContent = text;
    box.style.color = color;
    box.style.borderColor = color;
  };
}

// 地點名稱：路口沒有名字，寫「路口」加上它的代號（例如「路口 jR1」），第 3 頁才分得出是哪一個
function placeName(id) {
  return graph.places[id].type === "junction" ? "路口 " + id : shortName(graph, id);
}

// 用某種演算法找 pair 的路線，回傳 {path, steps}（steps 是動畫要的搜尋過程）
function search(algorithm, useSlope) {
  var counter = {};
  var answer = algorithm(graph, pair.start, pair.end, useSlope, counter);
  return { path: answer[0], steps: counter.steps };
}

// 在 layer 上畫一條路線，animated 是 true 時從起點「畫」到終點
function drawRoute(layer, path, color, width, animated) {
  var line = svgLine(routePoints(graph, path), color, width, layer);
  if (animated) {
    var length = line.getTotalLength();
    line.style.strokeDasharray = length;
    line.style.strokeDashoffset = length;
    line.classList.add("draw");
  }
  return line;
}

// 在 layer 上畫起點（綠）和終點（紅）的圓點
function drawEnds(layer, path) {
  [[path[0], "#2E7D32"], [path[path.length - 1], "#C62828"]].forEach(function (m) {
    var p = graph.places[m[0]];
    el("circle", { cx: p.x, cy: p.y, r: 9, fill: m[1], stroke: "#fff", "stroke-width": 3 }, layer);
  });
}

// ===== 第 1 頁：封面，地圖上畫一條路線 =====
(function () {
  var map = makeMap(document.getElementById("cover-map"));
  var path = dijkstra(graph, "F", "L")[0];
  pages.cover = {
    enter: function () {
      map.layer.innerHTML = "";
      drawRoute(map.layer, path, "#D7262B", 7, true);
      drawEnds(map.layer, path);
    }
  };
})();

// ===== 第 3 頁：圖。滑鼠移到道路上看距離，點一個點看鄰接表 =====
(function () {
  var info = document.getElementById("graph-info");
  var map = makeMap(document.getElementById("graph-map"), showAdjacency);
  var highlight = el("g", {}, map.layer);   // 亮起來的道路
  var hits = el("g", {}, map.layer);        // 看不見的粗線，讓滑鼠比較好移到道路上
  var junctions = el("g", {}, map.layer);   // 路口也畫出來，讓大家看到「點」不只是建築

  // 把一條道路畫成橘色
  function light(edge) {
    svgLine(edge.path, "#F29D0E", 7, highlight);
  }

  graph.edges.forEach(function (edge) {
    var line = svgLine(edge.path, "transparent", 16, hits);
    line.style.cursor = "pointer";
    line.addEventListener("mouseenter", function () {
      highlight.innerHTML = "";
      light(edge);
      info.innerHTML = "<b>" + placeName(edge.from) + " ─ " + placeName(edge.to) + "</b><br>這條邊的權重：<b>" +
                       edge.distance + " 公尺</b>" + (edge.stairs ? "（樓梯）" : "");
    });
  });
  graph.order.forEach(function (id) {
    var p = graph.places[id];
    if (p.type !== "junction") return;
    var dot = el("circle", { cx: p.x, cy: p.y, r: 5, fill: "#8D8D8D", stroke: "#fff", "stroke-width": 1.5 }, junctions);
    dot.style.cursor = "pointer";
    dot.addEventListener("click", function () { showAdjacency(id); });
  });

  // 顯示某個點的鄰接表：它連到哪些點、各多遠，並把那些道路畫亮
  function showAdjacency(id) {
    highlight.innerHTML = "";
    var items = graph.adjacency[id].map(function (pair) {
      light(graph.edgeLookup[id + "|" + pair[0]]);
      return placeName(pair[0]) + "（" + pair[1] + " 公尺）";
    });
    info.innerHTML = "鄰接表：<b>" + placeName(id) + "</b> →<br>" + items.join("、");
  }
})();

// ===== 第 4 頁：Dijkstra，按「下一步」一步一步看；點地圖可以換起點和終點 =====
(function () {
  var box = document.getElementById("dijkstra-map");
  var pairText = document.getElementById("dijkstra-pair");
  var picking = null;   // 點了第一個地點（新起點）、還沒點終點時，記在這裡
  var map = makeMap(box, pick);
  var player = makeSearchPlayer(graph, map.layer, statusWriter(box));

  // 從頭開始播；manual 是 true 時等按「下一步」
  function start(manual) {
    var r = search(dijkstra, false);
    player.play("Dijkstra", SEARCH_COLORS[0], r.path, r.steps, null, manual);
    pairText.innerHTML = "起點：<b>" + placeName(pair.start) + "</b> → 終點：<b>" + placeName(pair.end) +
                         "</b><br><span class='small'>點地圖上的兩個地點可以換</span>";
  }

  // 點地圖：第一下選起點，第二下選終點，然後從頭開始
  function pick(id) {
    if (picking === null || picking === id) {
      picking = id;
      player.stop();
      pairText.innerHTML = "起點：<b>" + placeName(id) + "</b><br>請再點一個地點當終點";
      return;
    }
    pair = { start: picking, end: id };
    picking = null;
    start(true);
  }

  document.getElementById("dijkstra-next").addEventListener("click", function () { player.next(); });
  document.getElementById("dijkstra-auto").addEventListener("click", function () { start(false); });
  document.getElementById("dijkstra-reset").addEventListener("click", function () { start(true); });
  pages.dijkstra = { enter: function () { picking = null; start(true); }, leave: player.stop };
})();

// ===== 第 5 頁：Dijkstra 和 A* 並排同時播 =====
(function () {
  var boxD = document.getElementById("astar-map-d"), boxA = document.getElementById("astar-map-a");
  var playerD = makeSearchPlayer(graph, makeMap(boxD).layer, statusWriter(boxD));
  var playerA = makeSearchPlayer(graph, makeMap(boxA).layer, statusWriter(boxA));

  // 兩邊同時從頭開始播
  function play() {
    var d = search(dijkstra, false), a = search(aStar, false);
    playerD.play("Dijkstra", SEARCH_COLORS[0], d.path, d.steps);
    playerA.play("A*", SEARCH_COLORS[1], a.path, a.steps);
  }

  document.getElementById("astar-play").addEventListener("click", play);
  pages.astar = { enter: play, leave: function () { playerD.stop(); playerA.stop(); } };
})();

// ===== 第 6 頁：Bellman-Ford =====
(function () {
  var box = document.getElementById("bellman-map");
  var player = makeSearchPlayer(graph, makeMap(box).layer, statusWriter(box));

  // 從頭開始播
  function play() {
    var r = search(bellmanFord, false);
    player.play("Bellman-Ford", SEARCH_COLORS[2], r.path, r.steps);
  }

  document.getElementById("bellman-play").addEventListener("click", play);
  pages.bellman = { enter: play, leave: player.stop };
})();

// ===== 第 8 頁：最短路線和最省力路線切換（F 教學大樓 → L 無人機足球） =====
(function () {
  var map = makeMap(document.getElementById("slope-map"));
  var shortBtn = document.getElementById("slope-short"), easyBtn = document.getElementById("slope-easy");
  // 兩條路線先算好：[路線, 顏色]
  var routes = {
    short: [planRoute(graph, "F", "L", false, null, false)[0], "#D7262B"],
    easy: [planRoute(graph, "F", "L", false, null, true)[0], "#00897B"]
  };

  // 顯示某一條路線：另一條畫成淡淡的虛線當對照，右邊的數字跟著換
  function show(which) {
    var other = which === "short" ? "easy" : "short";
    map.layer.innerHTML = "";
    var faint = drawRoute(map.layer, routes[other][0], routes[other][1], 5, false);
    faint.setAttribute("stroke-opacity", 0.45);
    faint.setAttribute("stroke-dasharray", "10 8");
    drawRoute(map.layer, routes[which][0], routes[which][1], 7, true);
    drawEnds(map.layer, routes[which][0]);
    var summary = routeSummary(graph, routes[which][0]);
    document.getElementById("slope-distance").textContent = summary[0];
    document.getElementById("slope-up").textContent = summary[1].toFixed(1);
    document.getElementById("slope-distance").style.color = routes[which][1];
    document.getElementById("slope-up").style.color = routes[which][1];
    shortBtn.setAttribute("aria-pressed", which === "short");
    easyBtn.setAttribute("aria-pressed", which === "easy");
  }

  shortBtn.addEventListener("click", function () { show("short"); });
  easyBtn.addEventListener("click", function () { show("easy"); });
  pages.slope = { enter: function () { show("short"); } };
})();

// ===== 換頁 =====

// 換到第 n 頁（從 0 開始）：舊的那頁停下動畫，新的那頁開始
function go(n) {
  n = Math.max(0, Math.min(n, slides.length - 1));
  var oldPage = pages[slides[current].dataset.id];
  if (oldPage && oldPage.leave && n !== current) oldPage.leave();
  slides[current].classList.remove("active");
  current = n;
  var slide = slides[current];
  slide.classList.add("active");
  deck.classList.toggle("on-dark", slide.classList.contains("dark"));
  document.getElementById("progress").style.width = ((current + 1) / slides.length * 100) + "%";
  document.getElementById("page").textContent = (current + 1) + " / " + slides.length;
  history.replaceState(null, "", "#" + (current + 1));   // 重新整理後還在同一頁
  var page = pages[slide.dataset.id];
  if (page && page.enter) page.enter();
}

// 把 1280×720 的舞台縮放到剛好放進視窗
function fit() {
  var scale = Math.min(innerWidth / 1280, innerHeight / 720);
  deck.style.transform = "translate(-50%, -50%) scale(" + scale + ")";
}

// 右上角的計時器：從打開簡報（或按 T）開始算，報告時看時間用
var clockStart = Date.now();
function tick() {
  var seconds = Math.floor((Date.now() - clockStart) / 1000);
  document.getElementById("clock").textContent =
    Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

document.addEventListener("keydown", function (event) {
  if (event.key === "ArrowRight" || event.key === "PageDown") go(current + 1);
  else if (event.key === "ArrowLeft" || event.key === "PageUp") go(current - 1);
  else if (event.key === "Home") go(0);
  else if (event.key === "End") go(slides.length - 1);
  else if (event.key === "f" || event.key === "F") {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  } else if (event.key === "t" || event.key === "T") clockStart = Date.now();
  else return;
  event.preventDefault();
});
addEventListener("resize", fit);
fit();
setInterval(tick, 1000);
tick();
go((parseInt(location.hash.slice(1), 10) || 1) - 1);
