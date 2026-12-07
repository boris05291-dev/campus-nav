// docs/pathfinder.js
// 負責：網頁版的「計算」部分，照 Python 版 core/graph.py、core/pathfinder.py、core/route.py 改寫。
// 這裡不碰畫面，所以也可以用 Node.js 直接執行，拿來和 Python 版比對結果（tests/test_web_pathfinder.py）。
// 三種演算法 dijkstra、aStar、bellmanFord(graph, start, end, useSlope, counter) 的用法和 Python 版一樣。

// 坡度的係數，數字和 Python 的 config.py 一樣（改了 config.py 要一起改這裡；
// tests/test_web_pathfinder.py 會比對最省力路線的花費，兩邊不一樣測試就會失敗）
var SLOPE = {
  TOBLER_MAX_SPEED: 6,      // Tobler 健行函數：最快的速度（公里/小時），算花費時會約掉
  TOBLER_DECAY: 3.5,        // 坡度離最好走的坡度越遠，速度掉得越快
  TOBLER_BEST_SLOPE: -0.05, // 最好走的坡度：下坡 5%
  STEEP_SLOPE: 8,           // 坡度達到幾 % 算陡
  STAIRS_UP_FACTOR: 2,      // 上樓梯：1 公尺當作平地走幾公尺
  STAIRS_DOWN_FACTOR: 1.5   // 下樓梯
};

// Pareto 路線合併幾乎一樣的路線時，距離取到幾公尺、爬升取到幾公尺（和 config.py 一樣）
var PARETO_DISTANCE_STEP = 1;
var PARETO_CLIMB_STEP = 0.5;

// 是不是「一般的數字」：型別是 number、不是 NaN 或無限大（對應 Python 的 is_number）
function isNumber(value) {
  return typeof value === "number" && isFinite(value);
}

// 地點的種類只能是這四種（和 Python 的 PLACE_TYPES 一樣）
var PLACE_TYPES = ["building", "facility", "gate", "junction"];

// 檢查一個地點的欄位，規則和 Python 的 check_node 一樣（tests/bad_maps.json 兩邊共用，壞資料兩邊都要報錯）
function checkNode(node) {
  var id = String(node.id);
  if (typeof node.id !== "string" || node.id === "") throw new Error("地點的 id 要是文字：" + id);
  if (typeof node.name !== "string" || node.name.trim() === "") throw new Error("地點 " + id + " 的 name 要是文字");
  if (PLACE_TYPES.indexOf(node.type) < 0) throw new Error("地點 " + id + " 的 type 只能是 " + PLACE_TYPES.join("、") + "：" + node.type);
  var floors = node.floors === undefined ? {} : node.floors;
  var floorsOk = floors !== null && typeof floors === "object" && !Array.isArray(floors) &&
    Object.keys(floors).every(function (f) {
      return Array.isArray(floors[f]) && floors[f].every(function (u) { return typeof u === "string"; });
    });
  if (!floorsOk) throw new Error("地點 " + id + " 的 floors 要寫成 {\"1F\": [\"單位\", ...], ...}");
  ["x", "y"].forEach(function (key) {
    if (!isNumber(node[key])) throw new Error("地點 " + id + " 的 " + key + " 要是數字：" + node[key]);
  });
  [["elevation", -500, 9000], ["lat", -90, 90], ["lng", -180, 180]].forEach(function (rule) {
    var value = node[rule[0]];
    if (value !== undefined && value !== null && !(isNumber(value) && value >= rule[1] && value <= rule[2])) {
      throw new Error("地點 " + id + " 的 " + rule[0] + " 要是 " + rule[1] + "～" + rule[2] + " 的數字：" + value);
    }
  });
}

// 讀進 JSON 資料，建立地點表和鄰接表（對應 Python 的 CampusGraph.load）
function buildGraph(data) {
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("地圖檔最外層要用 { } 包起來，裡面放 nodes 和 edges。");
  }
  if (!Array.isArray(data.nodes) || !Array.isArray(data.edges)) {
    throw new Error("地圖檔的 nodes 和 edges 都要是陣列（用 [ ] 包起來）。");
  }
  // 用地點 id 當鍵的物件都用 Object.create(null)（沒有原型的空物件）：一般的 {} 本來就有 __proto__、constructor、
  // toString 這些內建名稱，id 剛好取這些名字時會被誤判成「已經有了」；Python 的 dict 沒有這個問題，兩版才會一致
  var graph = {
    places: Object.create(null),      // 地點 id -> {name, type, x, y, elevation, lat, lng, rooms}
    order: [],                        // 地點 id 照 JSON 的順序排；JS 物件會把 "6" 這種數字 id 排到最前面，所以另外記
    adjacency: Object.create(null),   // 地點 id -> [[相鄰地點 id, 距離], ...]
    edges: [],                        // 所有道路
    // 兩層：edgeLookup[a][b] -> 道路，兩個方向都記（對應 Python 用 (a, b) 當鍵）。
    // 不用 a + "|" + b 接成一個字串，因為 id 裡有 | 時會撞在一起，例如 "a|b"+"c" 和 "a"+"b|c" 都是 "a|b|c"
    edgeLookup: Object.create(null)
  };

  // 第一步：登記所有地點，每個地點一開始沒有鄰居；沒填的海拔、經緯度存 null，代表「不知道」
  data.nodes.forEach(function (node, k) {
    // 每一筆要是 { }；寫成 null、數字或 [ ] 時，下面讀 node.id 會出現看不懂的英文錯誤（和 Python 版一樣）
    if (node === null || typeof node !== "object" || Array.isArray(node)) {
      throw new Error("nodes 的第 " + (k + 1) + " 筆要是 { } 包起來的地點資料：" + JSON.stringify(node));
    }
    // 同一個 id 出現兩次，後面的會蓋掉前面的，所以直接報錯（和 Python 版一樣）
    if (node.id in graph.places) throw new Error("地點 id 重複了：" + node.id);
    checkNode(node);
    graph.places[node.id] = {
      name: node.name, type: node.type, x: node.x, y: node.y,
      elevation: node.elevation === undefined ? null : node.elevation,
      lat: node.lat === undefined ? null : node.lat,
      lng: node.lng === undefined ? null : node.lng,
      // 各樓層的單位接成一個字串（小寫），搜尋用，例如打「出納」找得到 C 棟（對應 rooms_text）
      rooms: Object.keys(node.floors || {}).map(function (f) { return node.floors[f].join(" "); }).join(" ").toLowerCase()
    };
    graph.order.push(node.id);
    graph.adjacency[node.id] = [];
    graph.edgeLookup[node.id] = Object.create(null);
  });

  // 第二步：照 JSON 的順序加入雙向道路（順序要和 Python 一樣，結果才會一模一樣）
  data.edges.forEach(function (e, k) {
    if (e === null || typeof e !== "object" || Array.isArray(e)) {
      throw new Error("edges 的第 " + (k + 1) + " 筆要是 { } 包起來的道路資料：" + JSON.stringify(e));
    }
    var a = e.from, b = e.to, d = e.distance_m;
    if (!(a in graph.adjacency) || !(b in graph.adjacency)) {
      throw new Error("道路連到不存在的地點：" + a + " - " + b);
    }
    if (a === b) throw new Error("道路的兩端不能是同一個地點：" + a);
    // 同兩個地點之間只能有一條路，不然走的那條和查到的那條（長度、折線、樓梯）可能不一樣（和 Python 版一樣）
    if (b in graph.edgeLookup[a]) {
      throw new Error("同兩個地點之間已經有一條路了，請在其中一條的中間加一個路口：" + a + " - " + b);
    }
    // 距離要大於 0：負的 Dijkstra 不能處理；0 公尺會讓 A* 的直線距離估計值高估（和 Python 版一樣）
    if (!isNumber(d) || d <= 0) {
      throw new Error("道路距離要是大於 0 的一般數字：" + a + " - " + b);
    }
    // 折線至少兩個 [x, y] 點；stairs 只能是 true 或 false，不然 "yes" 這種字也會被當成樓梯
    var pathOk = e.path === undefined || e.path === null || (Array.isArray(e.path) && e.path.length >= 2 &&
      e.path.every(function (p) { return Array.isArray(p) && p.length === 2 && isNumber(p[0]) && isNumber(p[1]); }));
    if (!pathOk) throw new Error("道路的 path 要是至少兩個 [x, y] 點的陣列：" + a + " - " + b);
    if (e.stairs !== undefined && typeof e.stairs !== "boolean") {
      throw new Error("道路的 stairs 要寫 true 或 false：" + a + " - " + b);
    }
    // checked 是實地確認的日期，要寫成 "YYYY-MM-DD"（和 Python 版一樣；null 和沒寫一樣當作沒確認）
    var checked = e.checked === undefined ? null : e.checked;
    if (checked !== null && !(typeof checked === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(checked))) {
      throw new Error("道路的 checked 要寫成 \"YYYY-MM-DD\" 格式的日期：" + a + " - " + b + "：" + JSON.stringify(checked));
    }
    var path = e.path || [[graph.places[a].x, graph.places[a].y], [graph.places[b].x, graph.places[b].y]];
    graph.adjacency[a].push([b, d]);
    graph.adjacency[b].push([a, d]);
    var edge = { from: a, to: b, distance: d, path: path, stairs: e.stairs || false, checked: checked };
    graph.edges.push(edge);
    // 兩個方向都記，查的時候不用管方向（上面已經擋掉同兩點有兩條路的情況）
    graph.edgeLookup[a][b] = edge;
    graph.edgeLookup[b][a] = edge;
  });
  return graph;
}

// 比較 heap 裡的兩個項目，例如 [距離, 地點id]：先比第一個，一樣再比第二個……（和 Python 比較 tuple 的規則一樣）
function less(p, q) {
  for (var i = 0; i < p.length; i++) {
    if (p[i] < q[i]) return true;
    if (p[i] > q[i]) return false;
  }
  return false;
}

// 把一個項目放進 heap（最小堆積），對應 Python 的 heapq.heappush
function heapPush(heap, item) {
  heap.push(item);
  var i = heap.length - 1;
  // 比爸爸小就往上換
  while (i > 0) {
    var parent = Math.floor((i - 1) / 2);
    if (!less(heap[i], heap[parent])) break;
    var t = heap[i]; heap[i] = heap[parent]; heap[parent] = t;
    i = parent;
  }
}

// 拿出 heap 裡最小的項目，對應 Python 的 heapq.heappop
function heapPop(heap) {
  var top = heap[0];
  var last = heap.pop();
  if (heap.length > 0) {
    heap[0] = last;
    var i = 0;
    // 比小孩大就往下換
    while (true) {
      var left = 2 * i + 1, right = 2 * i + 2, smallest = i;
      if (left < heap.length && less(heap[left], heap[smallest])) smallest = left;
      if (right < heap.length && less(heap[right], heap[smallest])) smallest = right;
      if (smallest === i) break;
      var t = heap[i]; heap[i] = heap[smallest]; heap[smallest] = t;
      i = smallest;
    }
  }
  return top;
}

// 從 a 走到 b 要爬升幾公尺：往上是正的、往下是負的；有一邊沒填海拔就當作平路（對應 climb）
function climb(graph, a, b) {
  var ha = graph.places[a].elevation, hb = graph.places[b].elevation;
  if (ha === null || hb === null) return 0;
  return hb - ha;
}

// a、b 之間的道路是不是樓梯；沒有直接相連的道路就回傳 false（對應 is_stairs）
function isStairs(graph, a, b) {
  var edge = graph.edgeLookup[a][b];
  return edge ? edge.stairs : false;
}

// a、b 之間的道路有沒有實地確認過；沒有直接相連的道路就回傳 false（對應 is_checked）
function isChecked(graph, a, b) {
  var edge = graph.edgeLookup[a][b];
  return edge ? edge.checked !== null : false;
}

// 走一段路（從 a 到 b，長度 distance）的「花費」，等於平地走幾公尺（對應 step_cost，規則說明見 core/graph.py）
// useSlope 是 false：花費就是距離；true：花費 = 距離 × e^(3.5 × (|s + 0.05| − 0.05))（Tobler 健行函數），樓梯用固定倍數
function stepCost(graph, a, b, distance, useSlope) {
  if (!useSlope || distance === 0) return distance;
  var up = climb(graph, a, b);

  if (isStairs(graph, a, b)) {
    return up >= 0 ? distance * SLOPE.STAIRS_UP_FACTOR : distance * SLOPE.STAIRS_DOWN_FACTOR;
  }

  var slope = up / distance;
  var best = SLOPE.TOBLER_BEST_SLOPE;
  return distance * Math.exp(SLOPE.TOBLER_DECAY * (Math.abs(slope - best) - Math.abs(best)));
}

// 用經緯度算 a、b 的直線距離（haversine 公式），再打約 0.755 折當 A* 的估計值（對應 straight_distance）
// 打折的原因見 core/graph.py；沒有經緯度就回傳 0
function straightDistance(graph, a, b) {
  var pa = graph.places[a], pb = graph.places[b];
  // 四個欄位都要有；只填了緯度沒填經度也當作不知道（和 Python 版一樣）
  if (pa.lat === null || pa.lng === null || pb.lat === null || pb.lng === null) return 0;
  var toRad = Math.PI / 180;   // 和 Python 的 math.radians 一樣：乘上 π/180
  var lat1 = pa.lat * toRad, lat2 = pb.lat * toRad;
  var dLat = lat2 - lat1;
  var dLng = (pb.lng - pa.lng) * toRad;
  var s1 = Math.sin(dLat / 2), s2 = Math.sin(dLng / 2);
  var h = s1 * s1 + Math.cos(lat1) * Math.cos(lat2) * s2 * s2;
  var safe = 0.9 * Math.exp(-SLOPE.TOBLER_DECAY * Math.abs(SLOPE.TOBLER_BEST_SLOPE));
  return 2 * 6371000 * Math.asin(Math.sqrt(h)) * safe;
}

// 檢查起點和終點存不存在，打錯字時直接報錯（對應 check_places）
function checkPlaces(graph, start, end) {
  if (!(start in graph.adjacency)) throw new Error("找不到起點：" + start);
  if (!(end in graph.adjacency)) throw new Error("找不到終點：" + end);
}

// 把 counter 歸零；沒有傳 counter 時用一個用完就丟的物件（對應 start_counter）
// counter.visited：處理了幾個地點（Bellman-Ford 是幾輪）；counter.checked：檢查了幾次道路；
// counter.steps：搜尋過程，畫動畫用，每一步是 [這一步處理的地點清單, 到這一步為止檢查了幾次道路]
function startCounter(counter) {
  counter = counter || {};
  counter.visited = 0;
  counter.checked = 0;
  counter.steps = [];
  return counter;
}

// 從終點沿著 previous 往回走到起點，再反轉；終點沒走到過就回傳 [[], Infinity]（對應 build_path）
function buildPath(previous, distances, start, end) {
  if (!(end in distances)) return [[], Infinity];
  var path = [end];
  while (path[path.length - 1] !== start) {
    path.push(previous[path[path.length - 1]]);
  }
  path.reverse();
  return [path, distances[end]];
}

// Dijkstra 和 A* 只差在 heap 怎麼排，所以共用這個函式（Python 版是分開寫的兩個函式，步驟完全一樣）
// guess(地點) 回傳「估計離終點還有多遠」：Dijkstra 一律是 0，A* 用直線距離
// Dijkstra 加上 0 不會改變數字，所以 heap 的排序和 Python 版一模一樣
function heapSearch(graph, start, end, useSlope, counter, guess) {
  checkPlaces(graph, start, end);
  counter = startCounter(counter);

  var distances = Object.create(null);   // 目前找到從起點到每個地點的最小花費
  distances[start] = 0;
  var previous = Object.create(null);    // 最短路線上，每個地點是從哪裡走過來的
  var visited = Object.create(null);     // 已經確定最短距離的地點
  var heap = [[guess(start), start]];

  while (heap.length > 0) {
    var current = heapPop(heap)[1];

    // 同一個地點可能被放進 heap 好幾次，只處理第一次
    if (visited[current]) continue;
    visited[current] = true;
    counter.visited = counter.visited + 1;

    // 終點已經確定，提早結束
    if (current === end) {
      counter.steps.push([[current], counter.checked]);
      break;
    }

    graph.adjacency[current].forEach(function (pair) {
      var neighbor = pair[0], distance = pair[1];
      if (visited[neighbor]) return;
      counter.checked = counter.checked + 1;
      var newDistance = distances[current] + stepCost(graph, current, neighbor, distance, useSlope);
      if (!(neighbor in distances) || newDistance < distances[neighbor]) {
        distances[neighbor] = newDistance;
        previous[neighbor] = current;
        heapPush(heap, [newDistance + guess(neighbor), neighbor]);
      }
    });
    counter.steps.push([[current], counter.checked]);
  }

  return buildPath(previous, distances, start, end);
}

// Dijkstra：每次處理目前離起點花費最小的地點，回傳 [路線, 總花費]；走不到回傳 [[], Infinity]
function dijkstra(graph, start, end, useSlope, counter) {
  return heapSearch(graph, start, end, useSlope, counter, function () { return 0; });
}

// A*：heap 用「已走花費 + 離終點的直線距離估計」排序，會優先往終點方向找
function aStar(graph, start, end, useSlope, counter) {
  return heapSearch(graph, start, end, useSlope, counter, function (place) {
    return straightDistance(graph, place, end);
  });
}

// Bellman-Ford：不用 heap，每一輪把全部道路檢查一次，某一輪什麼都沒變就結束（對應 bellman_ford）
// counter.steps 每一步是一輪，記這一輪變近的地點
function bellmanFord(graph, start, end, useSlope, counter) {
  checkPlaces(graph, start, end);
  counter = startCounter(counter);

  var distances = Object.create(null);
  distances[start] = 0;
  var previous = Object.create(null);

  for (var round = 0; round < graph.order.length - 1; round++) {
    counter.visited = counter.visited + 1;   // 記錄跑了幾輪
    var changedPlaces = [];                   // 這一輪變近的地點
    // 照 JSON 的地點順序走（和 Python 的 dict 順序一樣），道路兩個方向都會檢查到
    graph.order.forEach(function (current) {
      if (!(current in distances)) return;    // 還沒走到的地點，不能從它出發
      graph.adjacency[current].forEach(function (pair) {
        var neighbor = pair[0], distance = pair[1];
        counter.checked = counter.checked + 1;
        var newDistance = distances[current] + stepCost(graph, current, neighbor, distance, useSlope);
        if (!(neighbor in distances) || newDistance < distances[neighbor]) {
          distances[neighbor] = newDistance;
          previous[neighbor] = current;
          if (changedPlaces.indexOf(neighbor) === -1) changedPlaces.push(neighbor);
        }
      });
    });
    // 最後一輪什麼都沒變也要記下來：它還是把全部道路檢查了一遍
    counter.steps.push([changedPlaces, counter.checked]);
    if (changedPlaces.length === 0) break;
  }

  return buildPath(previous, distances, start, end);
}

// 回傳「從 a 走到 b」的道路折線點；反方向走就把折線倒過來（對應 edge_points）
function edgePoints(graph, a, b) {
  var edge = graph.edgeLookup[a][b];
  if (edge.from === a) return edge.path;
  return edge.path.slice().reverse();
}

// 去掉括號裡的長說明，例如「C 行政＆教學大樓（視覺特效…）」→「C 行政＆教學大樓」（對應 short_name）
function shortName(graph, id) {
  return graph.places[id].name.split("（")[0];
}

// 把文字裡的 & < > " ' 換成 HTML 的寫法，放進 innerHTML 時才會當成文字顯示，不會被當成標籤或程式執行
// 地點名稱、錯誤訊息這類「資料」放進 innerHTML 之前都要先經過它（現在的地圖資料是自己的，這是預防以後資料來源改變）
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

// 依照使用者打的文字推薦地點（路口不算），回傳排好順序的 id 清單（對應 graph.py 的 suggest）
// 排序：代號完全一樣 → 代號或名稱開頭一樣 → 名稱裡有打的每一個字 → 同一級再照名稱排
function suggest(graph, text) {
  text = text.trim().toLowerCase();
  var words = text.split(/\s+/).filter(function (w) { return w !== ""; });
  var results = [];
  for (var id in graph.places) {
    var place = graph.places[id];
    if (place.type === "junction") continue;
    var name = place.name.toLowerCase();
    var code = name.split(" ")[0];
    var score;
    if (text === "" || text === code) score = 0;
    else if (code.indexOf(text) === 0 || name.indexOf(text) === 0) score = 1;
    else if (words.every(function (w) { return (name + " " + place.rooms).indexOf(w) !== -1; })) score = 2;   // 名稱或樓層單位裡有每一個字
    else continue;
    results.push([score, place.name, id]);
  }
  // 先比分數，一樣再比名稱、再比 id（和 Python 排 tuple 一樣）
  results.sort(function (a, b) {
    for (var i = 0; i < 3; i++) {
      if (a[i] < b[i]) return -1;
      if (a[i] > b[i]) return 1;
    }
    return 0;
  });
  return results.map(function (r) { return r[2]; });
}

// 用使用者打的文字找地點：名稱或代號完全一樣 → 推薦清單剛好只有一個；找不到或不只一個回傳 null（對應 find_place）
function findPlace(graph, text) {
  text = text.trim().toLowerCase();
  if (text === "") return null;
  for (var id in graph.places) {
    var place = graph.places[id];
    if (place.type === "junction") continue;
    var name = place.name.toLowerCase();
    if (text === name || text === name.split(" ")[0]) return id;
  }
  var ids = suggest(graph, text);
  return ids.length === 1 ? ids[0] : null;
}

// 「start → via → end」：跑兩次演算法再接起來，任何一段走不到就回傳 [[], Infinity]（對應 route_via）
// algorithm 不填就用 dijkstra；有傳 counter 時，兩段的工作量和搜尋過程會接起來
// via 是 null 就直接找 start → end，呼叫的地方不用再自己判斷有沒有途經點
function routeVia(graph, start, via, end, useSlope, algorithm, counter) {
  algorithm = algorithm || dijkstra;
  if (via === null) return algorithm(graph, start, end, useSlope, counter);
  var c1 = {}, c2 = {};
  var a = algorithm(graph, start, via, useSlope, c1), b = algorithm(graph, via, end, useSlope, c2);
  if (counter) {
    counter.visited = c1.visited + c2.visited;
    counter.checked = c1.checked + c2.checked;
    // 第二段的「檢查了幾次道路」要加上第一段已經檢查的次數
    counter.steps = c1.steps.concat(c2.steps.map(function (s) { return [s[0], s[1] + c1.checked]; }));
  }
  if (a[0].length === 0 || b[0].length === 0) return [[], Infinity];
  // b 的第一個點就是 via，已經在 a 的最後面了，所以跳過
  return [a[0].concat(b[0].slice(1)), a[1] + b[1]];
}

// 檢查使用者的選擇，沒問題才找路線，回傳 [路線, 總距離, 錯誤訊息]（對應 plan_route）
// start、end、via 是地點 id（找不到時是 null）；hasVia：途經點有沒有填字
// useSlope 是 true 時找最省力的路，這時「總距離」其實是花費，真正走幾公尺要用 routeSummary 算
function planRoute(graph, start, end, hasVia, via, useSlope) {
  if (start === null) return [[], null, "找不到起點。請從推薦清單選一個地點。"];
  if (end === null) return [[], null, "找不到終點。請從推薦清單選一個地點。"];
  if (!hasVia) via = null;
  else if (via === null) return [[], null, "找不到途經點。請從推薦清單選一個地點，或把它清空。"];
  if (start === end && (via === null || via === start)) return [[], null, "起點和終點是同一個地方。"];

  var answer = routeVia(graph, start, via, end, useSlope);
  if (answer[0].length === 0) return [[], null, "這兩個地點之間沒有道路可以走到。"];
  return [answer[0], answer[1], null];
}

// 兩個直接相連的地點之間的道路距離（對應 distance_between）
function distanceBetween(graph, a, b) {
  return graph.edgeLookup[a][b].distance;
}

// 整條路線的 [實際距離, 總共上坡幾公尺, 總共下坡幾公尺]（對應 route_summary）
// 最省力模式下演算法回傳的是花費，所以實際距離要沿著路線另外加
function routeSummary(graph, path) {
  var distance = 0, up = 0, down = 0;
  for (var i = 0; i < path.length - 1; i++) {
    distance = distance + distanceBetween(graph, path[i], path[i + 1]);
    var c = climb(graph, path[i], path[i + 1]);
    if (c > 0) up = up + c;
    else down = down - c;
  }
  return [distance, up, down];
}

// 步行時間（分鐘）：每段都依坡度換算成「等於平地走幾公尺」，加起來除以走路速度（對應 walk_minutes）
var WALK_SPEED = 70;   // 每分鐘 70 公尺，和 config.py 一樣
function walkMinutes(graph, path) {
  var total = 0;
  for (var i = 0; i < path.length - 1; i++) {
    total = total + stepCost(graph, path[i], path[i + 1], distanceBetween(graph, path[i], path[i + 1]), true);
  }
  return total / WALK_SPEED;
}

// 路線上有幾段樓梯（對應 stairs_count）
function stairsCount(graph, path) {
  var count = 0;
  for (var i = 0; i < path.length - 1; i++) {
    if (isStairs(graph, path[i], path[i + 1])) count = count + 1;
  }
  return count;
}

// 整張地圖的資料品質（品質儀表板 docs/quality.js 用；tests/test_web_pathfinder.py 和 Python 算的比對）
// sources 是 ELEVATION_SOURCES。回傳：
//   roads 道路幾條、checked_roads 實地確認過幾條、total_m 道路總長、checked_m 確認過的總長、
//   stairs 樓梯幾段、unchecked_short 沒確認過又短於 SHORT_ROAD_M 的路幾段、
//   places 地點幾個、measured 海拔實際量測（survey 而且 measured: true）、
//   corrected 依實地坡度修正（有 survey 但不是量測）、satellite 只用衛星資料（沒有 survey）
function dataQuality(graph, sources) {
  var q = { roads: graph.edges.length, checked_roads: 0, total_m: 0, checked_m: 0, stairs: 0, unchecked_short: 0,
            places: graph.order.length, measured: 0, corrected: 0, satellite: 0 };
  graph.edges.forEach(function (e) {
    q.total_m = q.total_m + e.distance;
    if (e.stairs) q.stairs = q.stairs + 1;
    if (e.checked !== null) {
      q.checked_roads = q.checked_roads + 1;
      q.checked_m = q.checked_m + e.distance;
    } else if (e.distance < SHORT_ROAD_M) {
      q.unchecked_short = q.unchecked_short + 1;
    }
  });
  graph.order.forEach(function (id) {
    var values = sources.places[id];
    if (values === undefined || values.survey === undefined) q.satellite = q.satellite + 1;
    else if (values.measured === true) q.measured = q.measured + 1;
    else q.corrected = q.corrected + 1;
  });
  return q;
}

// 從 ELEVATION_SOURCES（docs/elevation_sources.js）找出海拔有 survey 值的地點，回傳 { 地點 id: true }（對應 load_surveyed）
function surveyedPlaces(sources) {
  var surveyed = Object.create(null);
  Object.keys(sources.places).forEach(function (id) {
    if (sources.places[id].survey !== undefined) surveyed[id] = true;
  });
  return surveyed;
}

// 路線的資料有多可靠（對應 route_reliability）；SHORT_ROAD_M 要和 config.py 一樣（測試會比對）
var SHORT_ROAD_M = 20;
function routeReliability(graph, path, surveyed) {
  var checkedM = 0, totalM = 0, uncheckedShort = 0;
  for (var i = 0; i < path.length - 1; i++) {
    var distance = distanceBetween(graph, path[i], path[i + 1]);
    totalM = totalM + distance;
    if (isChecked(graph, path[i], path[i + 1])) checkedM = checkedM + distance;
    else if (distance < SHORT_ROAD_M) uncheckedShort = uncheckedShort + 1;
  }
  // 同一個地點經過兩次只算一次
  var seen = Object.create(null), surveyedCount = 0;
  path.forEach(function (id) {
    if (surveyed[id] && !seen[id]) surveyedCount = surveyedCount + 1;
    seen[id] = true;
  });
  return { checked_m: checkedM, total_m: totalM, unchecked_short: uncheckedShort,
           stairs: stairsCount(graph, path), surveyed_places: surveyedCount };
}

// 把 routeReliability 的結果寫成三行字（對應 reliability_lines，百分比一樣用「加 0.5 取整數」）
function reliabilityLines(r) {
  var first = "實地確認過的路：" + r.checked_m + " / " + r.total_m + " 公尺";
  if (r.total_m > 0) first = first + "（" + Math.floor(r.checked_m * 100 / r.total_m + 0.5) + "%）";
  return [first, "未確認的短路 " + r.unchecked_short + " 段、樓梯 " + r.stairs + " 段",
          "海拔實地修正的地點 " + r.surveyed_places + " 個"];
}

// 把路線每一段道路的折線接成一條，畫路線用；下一段的第一個點和上一段最後一個點一樣，所以跳過
function routePoints(graph, path) {
  var points = [];
  for (var i = 0; i < path.length - 1; i++) {
    var segment = edgePoints(graph, path[i], path[i + 1]);
    points = points.concat(i > 0 ? segment.slice(1) : segment);
  }
  return points;
}

// 三種演算法，比較時照這個順序（和 Python 的 ALGORITHMS 一樣）
// byRound：是不是「一輪一輪」檢查全部道路（Bellman-Ford）；動畫和說明文字看這個決定要寫「輪」還是「地點」
var ALGORITHMS = [
  { name: "Dijkstra", run: dijkstra, byRound: false },
  { name: "A*", run: aStar, byRound: false },
  { name: "Bellman-Ford", run: bellmanFord, byRound: true }
];

// 用三種演算法各找一次同一段路（start → via → end，via 可以是 null），比較它們的差別（對應 compare_algorithms）
// repeat：每種重複跑幾次再算平均時間，只跑一次太快，時間會是 0 或忽大忽小
// 回傳每種演算法一筆（順序和 ALGORITHMS 一樣）：{name, byRound, path, distance 實際距離, cost 花費, visited, checked, ms 平均毫秒, steps 搜尋過程}
function compareAlgorithms(graph, start, end, via, useSlope, repeat) {
  repeat = repeat || 200;
  return ALGORITHMS.map(function (algorithm) {
    var counter = {}, answer;
    var begin = performance.now();
    for (var i = 0; i < repeat; i++) answer = routeVia(graph, start, via, end, useSlope, algorithm.run, counter);
    var ms = (performance.now() - begin) / repeat;
    return {
      name: algorithm.name, byRound: algorithm.byRound, path: answer[0], distance: routeSummary(graph, answer[0])[0], cost: answer[1],
      visited: counter.visited, checked: counter.checked, ms: ms, steps: counter.steps
    };
  });
}

// 把路線整理成導航步驟：跳過路口，路口那幾段的距離加到下一站（對應 build_stops）
// 回傳 [[地點 id, 離上一站幾公尺, 離開上一站時怎麼轉], ...]；第一段不用轉，是 null
function buildStops(graph, path) {
  var stops = [[path[0], 0, null]];
  var walked = 0;
  var lastStopIndex = 0;   // 上一站在 path 裡的位置
  for (var i = 0; i < path.length - 1; i++) {
    walked = walked + distanceBetween(graph, path[i], path[i + 1]);
    var next = path[i + 1];
    if (graph.places[next].type !== "junction") {
      var turn = null;
      if (lastStopIndex > 0) {
        // 用「走進上一站的那條路」和「離開上一站的那條路」最靠近上一站的那一小段判斷轉彎
        var hereId = path[lastStopIndex];
        var roadIn = edgePoints(graph, path[lastStopIndex - 1], hereId);
        var roadOut = edgePoints(graph, hereId, path[lastStopIndex + 1]);
        var before = roadIn[roadIn.length - 2], after = roadOut[1];
        var here = graph.places[hereId];
        turn = turnText(before[0], before[1], here.x, here.y, after[0], after[1]);
      }
      stops.push([next, walked, turn]);
      walked = 0;
      lastStopIndex = i + 1;
    }
  }
  return stops;
}

// 依照兩個地點在地圖上的位置，回傳「箭頭 + 往哪個方向」，例如「↗ 往右上」（對應 direction_text）
// 畫面座標 y 往下變大，所以 dy 小於 0 是往上；一個方向比另一個大兩倍以上就只算那個方向
function directionText(x1, y1, x2, y2) {
  var dx = x2 - x1, dy = y2 - y1;
  if (Math.abs(dx) > 2 * Math.abs(dy)) return dx > 0 ? "→ 往右" : "← 往左";
  if (Math.abs(dy) > 2 * Math.abs(dx)) return dy < 0 ? "↑ 往上" : "↓ 往下";
  if (dx > 0 && dy < 0) return "↗ 往右上";
  if (dx < 0 && dy < 0) return "↖ 往左上";
  if (dx > 0) return "↘ 往右下";
  return "↙ 往左下";
}

// 從 (x1,y1) 走到 (x2,y2)，接著要去 (x3,y3)：在 (x2,y2) 要直走、左轉、右轉還是迴轉（對應 turn_text）
function turnText(x1, y1, x2, y2, x3, y3) {
  // 換算成角度的方式和 Python 的 math.degrees 一樣（除以 π/180），結果才會完全相同
  var angleIn = Math.atan2(y2 - y1, x2 - x1) / (Math.PI / 180);
  var angleOut = Math.atan2(y3 - y2, x3 - x2) / (Math.PI / 180);
  var turn = angleOut - angleIn;
  while (turn > 180) turn = turn - 360;
  while (turn <= -180) turn = turn + 360;
  if (Math.abs(turn) < 30) return "直走";
  if (Math.abs(turn) > 150) return "迴轉";
  return turn > 0 ? "右轉" : "左轉";
}

// 從 a 走到 b 要往上爬幾公尺，下坡當作 0（對應 climb_up）
function climbUp(graph, a, b) {
  return Math.max(climb(graph, a, b), 0);
}

// 把幾乎一樣的路線合併：前面有一條在「距離取到 1 公尺、爬升取到 0.5 公尺」後兩項都不比它差，就拿掉（對應 merge_close_routes）
function mergeCloseRoutes(routes) {
  function rounded(route) {
    return [Math.floor(route[1] / PARETO_DISTANCE_STEP + 0.5), Math.floor(route[2] / PARETO_CLIMB_STEP + 0.5)];
  }
  var kept = [];
  routes.forEach(function (route) {
    var r = rounded(route);
    var dominated = kept.some(function (other) {
      var o = rounded(other);
      return o[0] <= r[0] && o[1] <= r[1];
    });
    if (!dominated) kept.push(route);
  });
  return kept;
}

// 多目標最短路徑：列出距離和爬升的所有 Pareto 路線，回傳 [[路線, 距離, 爬升], ...]（對應 pareto_routes，說明見 core/pathfinder.py）
// 標籤是 [距離, 爬升, 編號, 地點, 上一個標籤]，heap 依 (距離, 爬升, 編號) 拿出，順序和 Python 版一模一樣
function paretoRoutes(graph, start, end, counter) {
  checkPlaces(graph, start, end);
  counter = counter || {};
  counter.labels = 0;
  counter.checked = 0;
  if (start === end) return [[[start], 0, 0]];

  var bestClimb = Object.create(null);   // 每個地點已確定標籤裡最小的爬升
  var finished = [];
  var number = 0;
  var heap = [[0, 0, number, start, null]];
  var tiny = 1e-9;
  function best(place) { return place in bestClimb ? bestClimb[place] : Infinity; }

  while (heap.length > 0) {
    var label = heapPop(heap);
    var place = label[3];
    counter.labels = counter.labels + 1;
    if (label[1] >= best(place) - tiny || label[1] >= best(end) - tiny) continue;
    bestClimb[place] = label[1];
    if (place === end) { finished.push(label); continue; }
    graph.adjacency[place].forEach(function (pair) {
      counter.checked = counter.checked + 1;
      number = number + 1;
      heapPush(heap, [label[0] + pair[1], label[1] + climbUp(graph, place, pair[0]), number, pair[0], label]);
    });
  }

  var routes = finished.map(function (label) {
    var path = [];
    for (var step = label; step !== null; step = step[4]) path.push(step[3]);
    return [path.reverse(), label[0], label[1]];
  });
  return mergeCloseRoutes(routes);
}

// 整理 Pareto 路線給畫面顯示：距離、爬升、步行時間、比最短路線多走幾公尺、少爬幾公尺（對應 pareto_summary）
function paretoSummary(graph, routes) {
  return routes.map(function (route) {
    return {
      path: route[0], distance: route[1], climb: route[2], minutes: walkMinutes(graph, route[0]),
      extraM: route[1] - routes[0][1], lessClimb: routes[0][2] - route[2]
    };
  });
}

// 在 Node.js 裡執行時，把比對測試（tests/test_web_pathfinder.py）用到的東西匯出；在瀏覽器裡沒有 module，會直接跳過
if (typeof module !== "undefined") {
  module.exports = {
    buildGraph: buildGraph, dijkstra: dijkstra, aStar: aStar, bellmanFord: bellmanFord,
    suggest: suggest, findPlace: findPlace, buildStops: buildStops, routeSummary: routeSummary, walkMinutes: walkMinutes,
    paretoRoutes: paretoRoutes, paretoSummary: paretoSummary, escapeHtml: escapeHtml,
    isChecked: isChecked, surveyedPlaces: surveyedPlaces, routeReliability: routeReliability,
    reliabilityLines: reliabilityLines, dataQuality: dataQuality
  };
}
