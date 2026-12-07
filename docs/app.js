// docs/app.js
// 負責：網頁版的畫面。讀 map_data.js → 畫地圖（SVG）→ 推薦清單、點地圖選地點 →
// 按下「開始導航」畫出路線；按下「列出所有選擇」列出距離和爬升的每一種取捨（Pareto 路線）；
// 按下「比較三種演算法」播放搜尋過程動畫、畫長條圖。
// 計算的部分（建圖、三種演算法、整理站點、上下坡）在 pathfinder.js；畫地圖在 map.js；搜尋過程動畫在 animate.js。

var graph = null;
var surveyed = null;   // 海拔依實地修正過的地點（elevation_sources.js），算路線可靠度用
var svg = document.getElementById("map");
var startInput = document.getElementById("start");
var viaInput = document.getElementById("via");
var endInput = document.getElementById("end");
var resultBox = document.getElementById("result");
var slopeBox = document.getElementById("slope");          // 「最省力路線」勾選框
var statusBox = document.getElementById("map-status");    // 地圖左上角的動畫說明
var routeLayer = null;   // 放路線和動畫的圖層，要清掉路線時只清這一層
var player = null;       // 搜尋過程動畫的播放器（animate.js）
var compareResults = null;   // 上一次比較的結果，按「播放」按鈕時要用

// 讓一個輸入框有「推薦清單」（對應 Python 版的 SearchBox）
// 點進去或打字就用 suggest 推薦地點；↑↓ 移動、Enter 選定、Esc 收起；選好後執行 onEnter
function setupSearchBox(input, onEnter) {
  var list = document.getElementById(input.id + "-list");
  var suggestions = [];
  var selected = 0;

  // 依照輸入框的字重新產生推薦清單，預設選第一筆（最像的）
  // 輸入框是空的就不預選（selected = -1），按 Enter 才能維持空白，例如把途經點清掉
  function update() {
    suggestions = suggest(graph, input.value);
    selected = input.value.trim() === "" ? -1 : 0;
    list.innerHTML = "";
    suggestions.forEach(function (id, index) {
      var li = document.createElement("li");
      li.id = input.id + "-opt-" + index;
      li.setAttribute("role", "option");
      li.textContent = graph.places[id].name;
      // 用 mousedown 而不是 click：click 發生前輸入框就失去焦點、清單已經收起來了
      li.addEventListener("mousedown", function (event) {
        event.preventDefault();
        selected = index;
        choose();
      });
      list.appendChild(li);
    });
    if (suggestions.length === 0) hide();
    else { list.hidden = false; input.setAttribute("aria-expanded", "true"); highlight(); }
  }

  // 標出目前選到的那一筆，並捲到看得見的地方
  function highlight() {
    for (var i = 0; i < list.children.length; i++) {
      list.children[i].setAttribute("aria-selected", i === selected ? "true" : "false");
    }
    if (selected < 0) return input.removeAttribute("aria-activedescendant");
    input.setAttribute("aria-activedescendant", input.id + "-opt-" + selected);
    list.children[selected].scrollIntoView({ block: "nearest" });
  }

  // 收起推薦清單
  function hide() {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }

  // 把選到的地點填進輸入框，收起清單，然後做下一步
  function choose() {
    if (!list.hidden && selected >= 0) input.value = graph.places[suggestions[selected]].name;
    hide();
    onEnter();
  }

  input.addEventListener("focus", update);
  input.addEventListener("input", update);
  input.addEventListener("blur", hide);
  input.addEventListener("keydown", function (event) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (list.hidden) return update();
      var step = event.key === "ArrowDown" ? 1 : -1;
      selected = Math.max(0, Math.min(selected + step, suggestions.length - 1));
      highlight();
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose();
    } else if (event.key === "Escape") {
      hide();
    }
  });
}

// 點地圖上的地點（和 Python 版 fill_from_map 一樣）
// 起點還空著、或起終點都已經填好（要重新開始）→ 填進起點並清掉終點；只有起點填好 → 填進終點並直接找路線
function pickFromMap(id) {
  var name = graph.places[id].name;
  if (startInput.value.trim() === "" || endInput.value.trim() !== "") {
    startInput.value = name;
    endInput.value = "";
    clearRoute();
    drawMarker(graph, routeLayer, id, START_COLOR);
    resultBox.innerHTML = '<p class="note">已選起點，請再點一個地點當終點。</p>';
  } else {
    endInput.value = name;
    findRoute();
  }
}

// 清掉地圖上的路線、起終點標記和動畫；正在播的動畫也會停下來
function clearRoute() {
  player.stop();
  statusBox.hidden = true;
}

// 在地圖左上角顯示動畫的說明，外框用演算法的顏色（給 animate.js 呼叫）
function showStatus(text, color) {
  statusBox.textContent = text;
  statusBox.style.borderColor = color;
  statusBox.style.color = color;
  statusBox.hidden = false;
}

// 顯示一行錯誤訊息
function showError(message) {
  clearRoute();
  resultBox.innerHTML = '<p class="error">' + escapeHtml(message) + "</p>";
}

// 檢查輸入框的選擇並找路線（plan_route）；有問題就顯示錯誤、回傳 null
// 沒問題回傳 {path 路線, via 途經點 id（沒填是 null）}，比較三種演算法時要用到 via
function plan() {
  var hasVia = viaInput.value.trim() !== "";
  var via = hasVia ? findPlace(graph, viaInput.value) : null;
  var answer = planRoute(graph, findPlace(graph, startInput.value), findPlace(graph, endInput.value), hasVia, via, slopeBox.checked);
  if (answer[2] !== null) {
    showError(answer[2]);
    return null;
  }
  return { path: answer[0], via: via };
}

// 兩站之間的平均坡度說明，例如「（上坡 4%）」、「（下坡 9%，陡）」；幾乎是平的就回傳空字串（對應 slope_note）
function slopeNote(a, b, distance) {
  if (distance === 0) return "";
  var percent = climb(graph, a, b) / distance * 100;
  if (Math.abs(percent) < 1) return "";
  var note = (percent > 0 ? "上坡 " : "下坡 ") + Math.round(Math.abs(percent)) + "%";
  if (Math.abs(percent) >= SLOPE.STEEP_SLOPE) note += "，陡";
  return "（" + note + "）";
}

// 按下「開始導航」：找路線 → 畫紅線 → 列出總距離、上下坡、步行時間和每一站、轉彎、方向、坡度
function findRoute() {
  var planned = plan();
  if (planned === null) return;
  var path = planned.path;

  showPath(path);

  // 最省力模式下 planRoute 回傳的是花費，所以實際距離、上下坡另外算；步行時間依坡度換算（和 Python 版一樣）
  var summary = routeSummary(graph, path);
  var stairs = stairsCount(graph, path);
  var html = (slopeBox.checked ? '<p class="mode">最省力路線</p>' : "") +
             '<div class="summary"><div><b>' + summary[0] + '</b><span>公尺</span></div>' +
             '<div><b>' + walkMinutes(graph, path).toFixed(1) + '</b><span>分鐘步行</span></div></div>' +
             '<p class="climb">上坡 ' + summary[1].toFixed(1) + " 公尺、下坡 " + summary[2].toFixed(1) + " 公尺" +
             (stairs > 0 ? "<br>會經過 " + stairs + " 段樓梯" : "") + '</p>' +
             '<p class="reliability"><b>資料可靠度</b><br>' +
             reliabilityLines(routeReliability(graph, path, surveyed)).join("<br>") + '</p><ol class="trail">';
  var stops = buildStops(graph, path);
  stops.forEach(function (stop, index) {
    // 每一站前面先寫「怎麼轉、往哪個方向、走幾公尺」，第一站是起點所以不用（和 Python 版 show_result 一樣）
    if (index > 0) {
      var previous = stops[index - 1][0];
      var a = graph.places[previous], b = graph.places[stop[0]];
      var arrow = directionText(a.x, a.y, b.x, b.y);
      var turn = stop[2] === null ? "" : "<b>" + stop[2] + "</b>，";
      html += '<li class="leg">' + turn + arrow + " 走 " + stop[1] + " 公尺" + slopeNote(previous, stop[0], stop[1]) + "</li>";
    }
    html += '<li class="stop">' + escapeHtml(shortName(graph, stop[0])) + "</li>";
  });
  resultBox.innerHTML = html + "</ol>";
}

// 在地圖上畫一條路線（從起點畫到終點），再標上起點、終點
function showPath(path) {
  clearRoute();
  drawRoute(graph, routeLayer, path, "#D7262B", 6, true);   // map.js
  drawEnds(graph, routeLayer, path);
  scrollToPath(path);
}

// 手機、平板上地圖比螢幕寬，要左右滑動才看得完；畫好路線後，把地圖捲到路線的中間，不用自己找
// 地圖整張放得下（電腦）時 scrollWidth 等於 clientWidth，捲動不會有作用
function scrollToPath(path) {
  var box = svg.parentNode;   // .map-scroll
  if (box.scrollWidth <= box.clientWidth) return;
  var xs = path.map(function (id) { return graph.places[id].x; });
  var view = svg.viewBox.baseVal;
  var middle = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2;
  var scale = svg.getBoundingClientRect().width / view.width;   // 1 個地圖座標 = 幾個螢幕像素
  box.scrollTo({ left: (middle - view.x) * scale - box.clientWidth / 2, behavior: "smooth" });
}

// 按下「列出所有選擇」：找出起點到終點的所有 Pareto 路線（對應 Python 版 list_choices），
// 每條一個按鈕，寫距離、爬升、步行時間和取捨；點一條就畫在地圖上，一開始先畫最短的
// Pareto 路線只看起點和終點，有填途經點時請使用者先清空
function listChoices() {
  if (viaInput.value.trim() !== "") return showError("「列出所有選擇」只看起點和終點，請先把途經點清空。");
  var planned = plan();
  if (planned === null) return;
  var path = planned.path;
  var rows = paretoSummary(graph, paretoRoutes(graph, path[0], path[path.length - 1]));

  var html = '<p class="mode">所有選擇（共 ' + rows.length + " 條）</p>" +
             '<p class="note">每一條都是「多走一點路，換少爬一點坡」的一種取捨，沒有任何路線距離和爬升都比它好。點一條就會畫在地圖上。</p><ul class="choices">';
  rows.forEach(function (row, i) {
    var trade = i === 0 ? "最短路線" : "多走 " + row.extraM + " 公尺，少爬 " + row.lessClimb.toFixed(1) + " 公尺";
    html += '<li><button data-choice="' + i + '" aria-pressed="false"><b>' + row.distance + " 公尺</b>・爬 " + row.climb.toFixed(1) +
            " 公尺・約 " + row.minutes.toFixed(1) + " 分鐘<small>" + trade + "</small></button></li>";
  });
  html += "</ul>";
  if (rows.length === 1) html += '<p class="note">只有一條：最短的路線剛好也是爬最少的。</p>';
  resultBox.innerHTML = html;

  var buttons = resultBox.querySelectorAll("[data-choice]");
  function pick(index) {
    buttons.forEach(function (b, i) { b.setAttribute("aria-pressed", i === index ? "true" : "false"); });
    showPath(rows[index].path);
  }
  buttons.forEach(function (button, i) { button.addEventListener("click", function () { pick(i); }); });
  pick(0);
}

// 做一張橫的長條圖（HTML）：最大的值畫滿，其他照比例縮短，一眼看得出差幾倍（對應 make_bar_chart）
// texts 是每條後面要寫的字，例如「30 次」
function barChart(title, results, values, texts) {
  var biggest = Math.max.apply(null, values.concat([0.000001]));   // 避免全部是 0 時除以 0
  var html = '<h3 class="chart-title">' + title + '</h3><div class="chart">';
  results.forEach(function (r, i) {
    html += '<span class="chart-name">' + r.name + '</span><span class="chart-track">' +
            // 最長的一條也要留 5.5em 給後面的數字，數字才不會超出面板
            '<i style="width:calc((100% - 5.5em) * ' + Math.max(values[i] / biggest, 0.01) + ');background:' + SEARCH_COLORS[i] + '"></i>' +
            '<em>' + texts[i] + '</em></span>';
  });
  return html + "</div>";
}

// 依照比較結果寫幾句結論：路線花費一不一樣、誰檢查最少道路、誰最快（對應 comparison_summary）
// 比的是花費不是距離：最省力模式下，花費一樣的路線距離可能不同
function comparisonSummary(results) {
  var same = results.every(function (r) { return Math.abs(r.cost - results[0].cost) <= 0.001; });
  var least = results[0], most = results[0], fastest = results[0];
  results.forEach(function (r) {
    if (r.checked < least.checked) least = r;
    if (r.checked > most.checked) most = r;
    if (r.ms < fastest.ms) fastest = r;
  });
  return "<p>" + (same ? "三種演算法找到的路線花費一樣，都是最好的路線。" : "路線花費不一樣，請檢查程式！（正確的話三種應該一樣）") +
         "檢查道路最少的是 " + least.name + "（" + least.checked + " 次），最多的是 " + most.name + "（" + most.checked + " 次）。" +
         "跑最快的是 " + fastest.name + "。</p>" +
         "<ul><li>Dijkstra：每次從離起點最近的地點往外擴，到終點就停。</li>" +
         "<li>A*：多參考「離終點的直線距離」，往終點方向優先找，通常檢查得最少。</li>" +
         "<li>Bellman-Ford：每一輪都把全部道路檢查一遍，工作量最大。</li></ul>" +
         "<p>看動畫時注意：Dijkstra 從起點往四面八方擴散；A* 幾乎直直朝終點走；Bellman-Ford 每一輪全部道路都會閃一下，代表又全部檢查了一遍。</p>";
}

// 按下「比較三種演算法」：同一段路用三種演算法各找一次（compare_algorithms），
// 結果區顯示長條圖、播放按鈕、各自的數字和結論，地圖上依序播放三種的搜尋過程動畫
function compare() {
  var planned = plan();
  if (planned === null) return;
  var path = planned.path;
  compareResults = compareAlgorithms(graph, path[0], path[path.length - 1], planned.via, slopeBox.checked);

  var html = '<p class="mode">三種演算法比較' + (slopeBox.checked ? "（最省力路線）" : "") + "</p>" +
             '<p class="note">地圖共 ' + graph.order.length + " 個地點、" + graph.edges.length + " 條路</p>";
  html += barChart("檢查道路次數（越短越好）", compareResults,
                   compareResults.map(function (r) { return r.checked; }),
                   compareResults.map(function (r) { return r.checked + " 次"; }));
  html += barChart("平均每次花的時間", compareResults,
                   compareResults.map(function (r) { return r.ms; }),
                   compareResults.map(function (r) { return r.ms.toFixed(3) + " 毫秒"; }));
  // 播放按鈕：三種依序播放，或只播某一種
  html += '<h3 class="chart-title">搜尋過程動畫</h3><div class="play"><button data-play="0,1,2">▶ 三種依序播放</button>';
  compareResults.forEach(function (r, i) {
    html += '<button data-play="' + i + '" style="--c:' + SEARCH_COLORS[i] + '">▶ ' + r.name + "</button>";
  });
  html += '</div><dl class="algo">';
  compareResults.forEach(function (r, i) {
    html += '<dt style="--c:' + SEARCH_COLORS[i] + '">' + r.name + "</dt><dd>路線長度 " + r.distance + " 公尺・" +
            (r.byRound ? "跑了 " + r.visited + " 輪" : "處理了 " + r.visited + " 個地點") +
            "・檢查道路 " + r.checked + " 次</dd>";
  });
  resultBox.innerHTML = html + '</dl><h3 class="chart-title">結論</h3><div class="conclusion">' + comparisonSummary(compareResults) + "</div>";

  resultBox.querySelectorAll("[data-play]").forEach(function (button) {
    button.addEventListener("click", function () {
      playInOrder(player, compareResults, button.getAttribute("data-play").split(",").map(Number));
    });
  });
  playInOrder(player, compareResults, [0, 1, 2]);
}

// 程式開始：讀資料（map_data.js 裡的 MAP_DATA、elevation_sources.js 裡的 ELEVATION_SOURCES）→ 畫地圖 → 綁定按鈕
// 資料用 <script> 載入而不是 fetch，直接雙擊打開 HTML、沒有網路也能用
try {
  graph = buildGraph(MAP_DATA);
  surveyed = surveyedPlaces(ELEVATION_SOURCES);
  routeLayer = drawCampusMap(svg, graph, pickFromMap, { screen: true });   // 畫地圖（map.js），回傳放路線和動畫的圖層；道路和名稱用螢幕像素，視窗大小改變也一樣清楚
  player = makeSearchPlayer(graph, routeLayer, showStatus);
  // 起點選好跳到終點；途經點選好也跳到終點；終點選好直接找路線（和 Python 版一樣）
  setupSearchBox(startInput, function () { endInput.focus(); });
  setupSearchBox(viaInput, function () { endInput.focus(); });
  setupSearchBox(endInput, findRoute);
  document.getElementById("go").addEventListener("click", findRoute);
  document.getElementById("compare").addEventListener("click", compare);
  document.getElementById("choices").addEventListener("click", listChoices);
  // 交換起點和終點的文字；兩個都是有效地點就直接找回程（途經點不動）
  document.getElementById("swap").addEventListener("click", function () {
    var t = startInput.value;
    startInput.value = endInput.value;
    endInput.value = t;
    if (findPlace(graph, startInput.value) !== null && findPlace(graph, endInput.value) !== null) findRoute();
  });
} catch (error) {
  resultBox.innerHTML = '<p class="error">讀不到地圖資料：' + escapeHtml(error.message || error) + "</p>";
}
