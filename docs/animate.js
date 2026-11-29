// docs/animate.js
// 負責：在 SVG 地圖上播放演算法的「搜尋過程」動畫（對應 Python 版 ui/map_view.py 的 play_search）。
// 網頁主頁和簡報共用這個檔案，所以兩邊的動畫一定一樣。
// 用法：var player = makeSearchPlayer(graph, layer, showStatus);
//       player.play(名稱, 顏色, 路線, 搜尋過程, 播完要做的事);   player.stop();
// 一張地圖建立一個播放器；簡報要兩張地圖同時播時，就建立兩個，互不干擾。

var SEARCH_COLORS = ["#E53935", "#1E63C8", "#F29D0E"];   // Dijkstra 紅、A* 藍、Bellman-Ford 橘，和 config.py 一樣
var STEP_MS = 250;    // Dijkstra、A*：每處理一個地點停多久（毫秒）
var ROUND_MS = 700;   // Bellman-Ford：每一輪停多久，每輪要檢查全部道路，所以停久一點
var SWEEP_MS = 350;   // Bellman-Ford 每一輪「全部道路閃一下」持續多久
var PAUSE_MS = 1500;  // 依序播放時，播完一種演算法停多久再播下一種

// 建立一個 SVG 元素；有給 parent 就放進去
function svgNode(tag, attrs, parent) {
  var node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (var key in attrs) node.setAttribute(key, attrs[key]);
  if (parent) parent.appendChild(node);
  return node;
}

// 建立一條沿著折線 points 的線
function svgLine(points, color, width, parent) {
  return svgNode("polyline", {
    points: points.map(function (p) { return p[0] + "," + p[1]; }).join(" "),
    fill: "none", stroke: color, "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round"
  }, parent);
}

// 建立一個播放器
// graph：buildGraph 建好的圖；layer：畫動畫用的 SVG 圖層（<g>），清掉動畫時只清這一層
// showStatus(文字, 顏色)：顯示說明文字的函式，由使用的頁面決定顯示在哪裡；傳 null 就不顯示
function makeSearchPlayer(graph, layer, showStatus) {
  var timer = null;   // 下一步的計時器，停止時要取消

  // 說明裡用的地點名稱：路口沒有名字，就寫「路口」
  function placeName(id) {
    return graph.places[id].type === "junction" ? "路口" : shortName(graph, id);
  }

  // 停止正在播的動畫，清掉畫面上的動畫
  function stop() {
    clearTimeout(timer);
    timer = null;
    layer.innerHTML = "";
  }

  // 開始播放：name 演算法名稱、color 顏色、path 找到的路線、
  // steps 搜尋過程 [[這一步處理的地點清單, 到這一步為止檢查了幾次道路], ...]、onDone 播完要做的事（可不填）
  function play(name, color, path, steps, onDone) {
    stop();
    var isBellman = name === "Bellman-Ford";
    var lit = {};        // 已經亮起來（處理過）的地點
    var litCount = 0;
    // 分成幾層，後面的蓋在前面上面：閃一下的道路 → 找到的路線 → 處理過的地點 → 正在處理的外框 → 起終點
    var sweep = svgNode("g", {}, layer);
    var routeLayer = svgNode("g", {}, layer);
    var dots = svgNode("g", {}, layer);
    var rings = svgNode("g", {}, layer);
    var markers = svgNode("g", {}, layer);
    [[path[0], "#2E7D32"], [path[path.length - 1], "#C62828"]].forEach(function (m) {
      var p = graph.places[m[0]];
      svgNode("circle", { cx: p.x, cy: p.y, r: 9, fill: m[1], stroke: "#fff", "stroke-width": 3 }, markers);
    });

    // 動畫的第 i 步：把這一步處理的地點畫成彩色圓點，正在處理的加一圈外框，寫出說明，排好下一步
    function showStep(i) {
      var places = steps[i][0], checked = steps[i][1];
      rings.innerHTML = "";
      places.forEach(function (id) {
        var p = graph.places[id];
        if (!lit[id]) {
          lit[id] = true;
          litCount = litCount + 1;
          svgNode("circle", { cx: p.x, cy: p.y, r: 6, fill: color, stroke: "#fff", "stroke-width": 1 }, dots);
        }
        svgNode("circle", { cx: p.x, cy: p.y, r: 11, fill: "none", stroke: color, "stroke-width": 3 }, rings);
      });

      var text, delay;
      if (isBellman) {
        // 每一輪都檢查全部道路：讓全部道路閃一下顏色，看得出它每輪都「掃全圖」
        graph.edges.forEach(function (e) { svgLine(e.path, color, 5, sweep); });
        setTimeout(function () { sweep.innerHTML = ""; }, SWEEP_MS);
        text = "Bellman-Ford　第 " + (i + 1) + " 輪：把全部道路檢查一遍\n這一輪有 " + places.length +
               " 個地點變近，累計檢查道路 " + checked + " 次";
        delay = ROUND_MS;
      } else {
        text = name + "　第 " + (i + 1) + " 步：處理「" + placeName(places[0]) + "」\n已處理 " + litCount +
               " 個地點，累計檢查道路 " + checked + " 次";
        delay = STEP_MS;
      }
      if (showStatus) showStatus(text, color);
      timer = setTimeout(i + 1 < steps.length ? function () { showStep(i + 1); } : finish, delay);
    }

    // 動畫最後：畫出找到的路線、寫出總結；有 onDone 的話，停一下再執行它
    function finish() {
      rings.innerHTML = "";
      svgLine(routePoints(graph, path), color, 6, routeLayer);
      var work = isBellman ? "跑了 " + steps.length + " 輪" : "處理了 " + litCount + " 個地點";
      if (showStatus) {
        showStatus(name + "　完成！" + work + "\n總共檢查道路 " + steps[steps.length - 1][1] + " 次，畫出找到的路線", color);
      }
      timer = onDone ? setTimeout(onDone, PAUSE_MS) : null;
    }

    showStep(0);
  }

  return { play: play, stop: stop };
}

// 依序播放好幾種演算法：results 是 compareAlgorithms 的結果，indices 是要播的編號，例如 [0, 1, 2] 或 [2]
function playInOrder(player, results, indices) {
  var r = results[indices[0]];
  var rest = indices.slice(1);
  player.play(r.name, SEARCH_COLORS[indices[0]], r.path, r.steps,
              rest.length > 0 ? function () { playInOrder(player, results, rest); } : null);
}
