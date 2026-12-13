// 由 tools/copy_map_data.py 從 data/map_data.json 產生，不要直接改這個檔案
var MAP_DATA = {
  "說明": "x、y 和 path 都是像素座標（地點當初對照 1560x839 的校園地圖描出來），程式用它們畫道路和判斷方向。path 是沿著道路的折線。2026-11-23 道路依照 OpenStreetMap 重建：每個地點接到最近的真實道路，OpenStreetMap 沒畫的校內步道保留原本的；distance_m 用經緯度沿著折線計算。elevation 是海拔（公尺），2026-11-30 改成三個地形資料來源交叉比對：Copernicus 90 公尺、SRTM 30 公尺、ASTER 30 公尺，每個來源都在地點周圍 3×3 點（間隔 30 公尺）用 1-2-1 權重平滑，再取三個來源的中位數（由 tools/fetch_elevation.py 產生，各來源的值在 data/elevation_sources.json）。三個來源平均相差約 9 公尺，都只是估計值，實際走一遍覺得不對可以直接改。type=junction 是路口，下拉選單可以不顯示。floors 是各樓層的單位（照行政地圖抄的，可不填）。道路可以加 \"stairs\": true 表示這段是樓梯（2026-11-24 依實地確認標記），找最省力路線和算步行時間會用樓梯的規則，地圖上畫成虛線。 道路可以加 \"checked\": \"YYYY-MM-DD\"，表示這段路在那一天實地走過、確認過坡度或樓梯（包括確認地圖數字本來就對的路）；沒有這個欄位就是還沒實地確認，坡度只來自衛星資料。",
  "nodes": [
    {
      "id": "A",
      "name": "A 教授研究室",
      "type": "building",
      "x": 585,
      "y": 175,
      "lat": 22.903408,
      "lng": 120.466324,
      "elevation": 141.7
    },
    {
      "id": "B",
      "name": "B1 女生宿舍、圖文部、7-11實大門市",
      "type": "building",
      "x": 645,
      "y": 172,
      "lat": 22.903852,
      "lng": 120.466364,
      "elevation": 141.8
    },
    {
      "id": "C",
      "name": "C 行政＆教學大樓（視覺特效、電腦動畫、應日、應中、應英）",
      "type": "building",
      "x": 808,
      "y": 277,
      "lat": 22.90473,
      "lng": 120.467279,
      "elevation": 130.1,
      "floors": {
        "1F": ["營繕", "僑生資源", "穿堂", "衛保"],
        "2F": ["生輔", "軍訓", "學務長", "總務長", "總務事務", "出納", "商資", "教具", "註冊", "課務", "入學服務中心", "教發", "文創"],
        "3F": ["應中", "應日", "人資", "會計", "秘書室", "研發", "國際會議廳", "語中"],
        "4F": ["應英", "動畫"]
      }
    },
    {
      "id": "D",
      "name": "D 教學大樓、共同課程委員會、通識中心（服飾設計與經營、時尚設計）",
      "type": "building",
      "x": 853,
      "y": 255,
      "lat": 22.905122,
      "lng": 120.467168,
      "elevation": 131.4,
      "floors": {
        "2F（同 C 棟 3F）": ["博雅", "服經"],
        "3F（同 C 棟 4F）": ["時尚"]
      }
    },
    {
      "id": "F",
      "name": "F 教學大樓、R咖啡（金融管理、休閒產業管理、觀光管理）",
      "type": "building",
      "x": 617,
      "y": 335,
      "lat": 22.903171,
      "lng": 120.467498,
      "elevation": 121.0,
      "floors": {
        "2F": ["金融"],
        "4F": ["休產"],
        "5F": ["觀光"]
      }
    },
    {
      "id": "H",
      "name": "H 女生宿舍、教授研究室",
      "type": "building",
      "x": 816,
      "y": 148,
      "lat": 22.905167,
      "lng": 120.466367,
      "elevation": 135.6
    },
    {
      "id": "I",
      "name": "I 教學大樓＆教授研究室（國貿、國企、會稅、行銷、東南亞智慧商務）",
      "type": "building",
      "x": 863,
      "y": 100,
      "lat": 22.905649,
      "lng": 120.466072,
      "elevation": 128.1,
      "floors": {
        "3F": ["國貿", "會計"],
        "4F": ["國企", "行銷"]
      }
    },
    {
      "id": "J",
      "name": "J 圖書館、教學大樓（資訊管理、資訊科技與通訊、數位多媒體遊戲設計）",
      "type": "building",
      "x": 528,
      "y": 150,
      "lat": 22.903067,
      "lng": 120.466088,
      "elevation": 140.0,
      "floors": {
        "1F": ["圖書館"],
        "2F": ["資通", "資設"],
        "3F": ["資管"],
        "4F": ["電算"]
      }
    },
    {
      "id": "K",
      "name": "K 學生餐廳、課外活動指導組、諮商輔導中心、職涯發展暨校友服務組",
      "type": "building",
      "x": 712,
      "y": 118,
      "lat": 22.904498,
      "lng": 120.466047,
      "elevation": 138.4,
      "floors": {
        "1F": ["學餐"],
        "2F": ["學餐"],
        "3F": ["諮商", "職涯", "學生會", "課指"]
      }
    },
    {
      "id": "L",
      "name": "L 無人機足球",
      "type": "building",
      "x": 1137,
      "y": 300,
      "lat": 22.907055,
      "lng": 120.467777,
      "elevation": 93.6
    },
    {
      "id": "M",
      "name": "M 男生宿舍",
      "type": "building",
      "x": 1135,
      "y": 215,
      "lat": 22.90729,
      "lng": 120.467169,
      "elevation": 101.5
    },
    {
      "id": "Nd",
      "name": "N 男生宿舍",
      "type": "building",
      "x": 1238,
      "y": 240,
      "lat": 22.907966,
      "lng": 120.467452,
      "elevation": 94.2
    },
    {
      "id": "P1",
      "name": "1 操場",
      "type": "facility",
      "x": 990,
      "y": 470,
      "lat": 22.905487,
      "lng": 120.468841,
      "elevation": 112.0
    },
    {
      "id": "P2",
      "name": "2 球場",
      "type": "facility",
      "x": 1008,
      "y": 387,
      "lat": 22.905861,
      "lng": 120.468267,
      "elevation": 110.8
    },
    {
      "id": "P3",
      "name": "3 警衛室",
      "type": "facility",
      "x": 775,
      "y": 390,
      "lat": 22.904158,
      "lng": 120.468052,
      "elevation": 119.3
    },
    {
      "id": "P4",
      "name": "4 射箭場",
      "type": "facility",
      "x": 705,
      "y": 425,
      "lat": 22.903546,
      "lng": 120.46823,
      "elevation": 116.4
    },
    {
      "id": "P5",
      "name": "5 西班牙廣場、停車場",
      "type": "facility",
      "x": 682,
      "y": 315,
      "lat": 22.903702,
      "lng": 120.467422,
      "elevation": 120.6
    },
    {
      "id": "P6",
      "name": "6 體育館、體育室、健身房",
      "type": "facility",
      "x": 528,
      "y": 300,
      "lat": 22.902626,
      "lng": 120.467158,
      "elevation": 129.5,
      "floors": {
        "B1": ["體育室"],
        "1F": ["體育館"]
      }
    },
    {
      "id": "P7",
      "name": "7 演講廳",
      "type": "facility",
      "x": 671,
      "y": 193,
      "lat": 22.90398,
      "lng": 120.46654,
      "elevation": 140.1
    },
    {
      "id": "P8",
      "name": "8 球場",
      "type": "facility",
      "x": 797,
      "y": 195,
      "lat": 22.90489,
      "lng": 120.466683,
      "elevation": 132.3
    },
    {
      "id": "P9",
      "name": "9 網球場",
      "type": "facility",
      "x": 878,
      "y": 220,
      "lat": 22.905406,
      "lng": 120.466943,
      "elevation": 128.4
    },
    {
      "id": "P10",
      "name": "10 教學農場",
      "type": "facility",
      "x": 917,
      "y": 222,
      "lat": 22.905684,
      "lng": 120.466997,
      "elevation": 122.1
    },
    {
      "id": "P11",
      "name": "11 控窯場",
      "type": "facility",
      "x": 918,
      "y": 188,
      "lat": 22.905791,
      "lng": 120.466756,
      "elevation": 122.4
    },
    {
      "id": "P12",
      "name": "12 烤肉場",
      "type": "facility",
      "x": 920,
      "y": 158,
      "lat": 22.905894,
      "lng": 120.466544,
      "elevation": 122.5
    },
    {
      "id": "P13",
      "name": "13 學生停車場",
      "type": "facility",
      "x": 1030,
      "y": 200,
      "lat": 22.906571,
      "lng": 120.466955,
      "elevation": 107.8
    },
    {
      "id": "P14",
      "name": "14 學生停車場",
      "type": "facility",
      "x": 883,
      "y": 614,
      "lat": 22.904286,
      "lng": 120.469759,
      "elevation": 120.0
    },
    {
      "id": "P15",
      "name": "15 學生停車場",
      "type": "facility",
      "x": 716,
      "y": 648,
      "lat": 22.902971,
      "lng": 120.469832,
      "elevation": 128.2
    },
    {
      "id": "P16",
      "name": "16 教職員停車場",
      "type": "facility",
      "x": 968,
      "y": 307,
      "lat": 22.905806,
      "lng": 120.467655,
      "elevation": 120.0
    },
    {
      "id": "lakeM",
      "name": "靜月湖",
      "type": "facility",
      "x": 1266,
      "y": 352,
      "lat": 22.90784,
      "lng": 120.468279,
      "elevation": 93.0
    },
    {
      "id": "lakeY",
      "name": "影清湖",
      "type": "facility",
      "x": 529,
      "y": 395,
      "lat": 22.902354,
      "lng": 120.467837,
      "elevation": 118.5
    },
    {
      "id": "gateN",
      "name": "北側出入口（往台3線）",
      "type": "gate",
      "x": 1460,
      "y": 205,
      "lat": 22.909681,
      "lng": 120.467426,
      "elevation": 85.0
    },
    {
      "id": "gateS",
      "name": "主要出入口（往台3線）",
      "type": "gate",
      "x": 1342,
      "y": 585,
      "lat": 22.907712,
      "lng": 120.470018,
      "elevation": 103.4
    },
    {
      "id": "jR1",
      "name": "路口",
      "type": "junction",
      "x": 485,
      "y": 198,
      "lat": 22.902615,
      "lng": 120.466385,
      "elevation": 138.9
    },
    {
      "id": "jR2",
      "name": "路口",
      "type": "junction",
      "x": 547,
      "y": 192,
      "lat": 22.903079,
      "lng": 120.466407,
      "elevation": 140.1
    },
    {
      "id": "jR3",
      "name": "路口",
      "type": "junction",
      "x": 644,
      "y": 207,
      "lat": 22.903743,
      "lng": 120.466609,
      "elevation": 138.8
    },
    {
      "id": "jR4",
      "name": "路口",
      "type": "junction",
      "x": 758,
      "y": 354,
      "lat": 22.904143,
      "lng": 120.467774,
      "elevation": 121.1
    },
    {
      "id": "jR5",
      "name": "路口",
      "type": "junction",
      "x": 767,
      "y": 354,
      "lat": 22.904204,
      "lng": 120.467788,
      "elevation": 121.9
    },
    {
      "id": "jR6",
      "name": "路口",
      "type": "junction",
      "x": 727,
      "y": 193,
      "lat": 22.904387,
      "lng": 120.466593,
      "elevation": 137.6
    },
    {
      "id": "jR7",
      "name": "路口",
      "type": "junction",
      "x": 930,
      "y": 129,
      "lat": 22.90605,
      "lng": 120.466345,
      "elevation": 122.8
    },
    {
      "id": "jSE",
      "name": "路口",
      "type": "junction",
      "x": 1272,
      "y": 530,
      "lat": 22.907362,
      "lng": 120.469555,
      "elevation": 103.8
    },
    {
      "id": "jR9",
      "name": "路口",
      "type": "junction",
      "x": 544,
      "y": 260,
      "lat": 22.902857,
      "lng": 120.466891,
      "elevation": 131.0
    },
    {
      "id": "jR10",
      "name": "路口",
      "type": "junction",
      "x": 584,
      "y": 186,
      "lat": 22.903366,
      "lng": 120.466405,
      "elevation": 139.9
    },
    {
      "id": "jR11",
      "name": "路口",
      "type": "junction",
      "x": 878,
      "y": 249,
      "lat": 22.905324,
      "lng": 120.467151,
      "elevation": 130.1
    },
    {
      "id": "jR12",
      "name": "路口",
      "type": "junction",
      "x": 775,
      "y": 284,
      "lat": 22.904468,
      "lng": 120.467297,
      "elevation": 130.0
    },
    {
      "id": "jR13",
      "name": "路口",
      "type": "junction",
      "x": 901,
      "y": 531,
      "lat": 22.90466,
      "lng": 120.469185,
      "elevation": 120.4
    },
    {
      "id": "jD",
      "name": "路口（往操場南邊的路）",
      "type": "junction",
      "x": 868,
      "y": 535,
      "lat": 22.904409,
      "lng": 120.46918,
      "elevation": 120.4
    },
    {
      "id": "jR14",
      "name": "路口",
      "type": "junction",
      "x": 879,
      "y": 614,
      "lat": 22.904253,
      "lng": 120.469755,
      "elevation": 120.0
    },
    {
      "id": "jR15",
      "name": "路口",
      "type": "junction",
      "x": 799,
      "y": 409,
      "lat": 22.904275,
      "lng": 120.468212,
      "elevation": 119.0
    },
    {
      "id": "jR16",
      "name": "路口",
      "type": "junction",
      "x": 794,
      "y": 289,
      "lat": 22.904591,
      "lng": 120.46735,
      "elevation": 130.0
    },
    {
      "id": "jR17",
      "name": "路口",
      "type": "junction",
      "x": 698,
      "y": 204,
      "lat": 22.904143,
      "lng": 120.466648,
      "elevation": 139.4
    },
    {
      "id": "jR18",
      "name": "路口",
      "type": "junction",
      "x": 699,
      "y": 258,
      "lat": 22.903993,
      "lng": 120.467031,
      "elevation": 131.6
    },
    {
      "id": "jR19",
      "name": "路口",
      "type": "junction",
      "x": 691,
      "y": 250,
      "lat": 22.90396,
      "lng": 120.466968,
      "elevation": 133.3
    },
    {
      "id": "jR20",
      "name": "路口",
      "type": "junction",
      "x": 691,
      "y": 207,
      "lat": 22.904085,
      "lng": 120.466662,
      "elevation": 138.9
    },
    {
      "id": "jR21",
      "name": "路口",
      "type": "junction",
      "x": 627,
      "y": 308,
      "lat": 22.903322,
      "lng": 120.467318,
      "elevation": 123.2
    },
    {
      "id": "jR22",
      "name": "路口",
      "type": "junction",
      "x": 795,
      "y": 379,
      "lat": 22.904339,
      "lng": 120.467993,
      "elevation": 120.6
    },
    {
      "id": "jR23",
      "name": "路口",
      "type": "junction",
      "x": 815,
      "y": 294,
      "lat": 22.904728,
      "lng": 120.467409,
      "elevation": 130.1
    },
    {
      "id": "jR24",
      "name": "路口",
      "type": "junction",
      "x": 1270,
      "y": 565,
      "lat": 22.90724,
      "lng": 120.469804,
      "elevation": 107.5
    },
    {
      "id": "jR25",
      "name": "路口",
      "type": "junction",
      "x": 1313,
      "y": 232,
      "lat": 22.908534,
      "lng": 120.46747,
      "elevation": 91.8
    },
    {
      "id": "j13",
      "name": "路口",
      "type": "junction",
      "x": 1036,
      "y": 167,
      "lat": 22.906711,
      "lng": 120.466726,
      "elevation": 111.8
    },
    {
      "id": "j15",
      "name": "路口",
      "type": "junction",
      "x": 755,
      "y": 650,
      "lat": 22.903249,
      "lng": 120.469886,
      "elevation": 125.4
    },
    {
      "id": "jLoopE",
      "name": "路口",
      "type": "junction",
      "x": 955,
      "y": 290,
      "lat": 22.905761,
      "lng": 120.467521,
      "elevation": 120.2
    },
    {
      "id": "jMid9",
      "name": "路口",
      "type": "junction",
      "x": 915,
      "y": 254,
      "lat": 22.905576,
      "lng": 120.467223,
      "elevation": 124.8
    },
    {
      "id": "jS1",
      "name": "路口",
      "type": "junction",
      "x": 768,
      "y": 563,
      "lat": 22.903599,
      "lng": 120.469278,
      "elevation": 121.6
    },
    {
      "id": "jR28",
      "name": "路口",
      "type": "junction",
      "x": 933,
      "y": 534,
      "lat": 22.904884,
      "lng": 120.469243,
      "elevation": 118.1
    },
    {
      "id": "jR29",
      "name": "路口",
      "type": "junction",
      "x": 741,
      "y": 362,
      "lat": 22.903994,
      "lng": 120.46782,
      "elevation": 118.9
    },
    {
      "id": "jR30",
      "name": "路口",
      "type": "junction",
      "x": 701,
      "y": 368,
      "lat": 22.903686,
      "lng": 120.467818,
      "elevation": 118.2
    },
    {
      "id": "jR31",
      "name": "路口",
      "type": "junction",
      "x": 680,
      "y": 323,
      "lat": 22.903661,
      "lng": 120.467478,
      "elevation": 119.5
    },
    {
      "id": "jR32",
      "name": "路口",
      "type": "junction",
      "x": 554,
      "y": 269,
      "lat": 22.902907,
      "lng": 120.466964,
      "elevation": 130.0
    },
    {
      "id": "jR33",
      "name": "路口",
      "type": "junction",
      "x": 727,
      "y": 185,
      "lat": 22.90441,
      "lng": 120.466543,
      "elevation": 137.2
    },
    {
      "id": "jR34",
      "name": "路口",
      "type": "junction",
      "x": 841,
      "y": 228,
      "lat": 22.905111,
      "lng": 120.466965,
      "elevation": 132.1
    },
    {
      "id": "jR35",
      "name": "路口",
      "type": "junction",
      "x": 1000,
      "y": 160,
      "lat": 22.90647,
      "lng": 120.46664,
      "elevation": 113.8
    },
    {
      "id": "jR36",
      "name": "路口",
      "type": "junction",
      "x": 1046,
      "y": 195,
      "lat": 22.9067,
      "lng": 120.466934,
      "elevation": 108.9
    },
    {
      "id": "jR37",
      "name": "路口",
      "type": "junction",
      "x": 1324,
      "y": 413,
      "lat": 22.908082,
      "lng": 120.468772,
      "elevation": 92.2
    },
    {
      "id": "jR38",
      "name": "路口",
      "type": "junction",
      "x": 860,
      "y": 234,
      "lat": 22.90523,
      "lng": 120.467026,
      "elevation": 131.1
    },
    {
      "id": "jR39",
      "name": "路口",
      "type": "junction",
      "x": 500,
      "y": 349,
      "lat": 22.902278,
      "lng": 120.467477,
      "elevation": 122.6
    },
    {
      "id": "j14",
      "name": "路口",
      "type": "junction",
      "x": 873,
      "y": 582,
      "lat": 22.904307,
      "lng": 120.469521,
      "elevation": 120.6
    },
    {
      "id": "jR40",
      "name": "路口",
      "type": "junction",
      "x": 824,
      "y": 322,
      "lat": 22.904716,
      "lng": 120.467619,
      "elevation": 127.0
    },
    {
      "id": "jF",
      "name": "路口",
      "type": "junction",
      "x": 615,
      "y": 358,
      "lat": 22.903086,
      "lng": 120.46766,
      "elevation": 120.2
    },
    {
      "id": "jR41",
      "name": "路口",
      "type": "junction",
      "x": 880,
      "y": 115,
      "lat": 22.905729,
      "lng": 120.466194,
      "elevation": 126.7
    },
    {
      "id": "jR42",
      "name": "路口",
      "type": "junction",
      "x": 532,
      "y": 193,
      "lat": 22.902966,
      "lng": 120.4664,
      "elevation": 140.0
    },
    {
      "id": "jR44",
      "name": "路口",
      "type": "junction",
      "x": 1095,
      "y": 312,
      "lat": 22.906713,
      "lng": 120.46782,
      "elevation": 96.1
    },
    {
      "id": "jR45",
      "name": "路口",
      "type": "junction",
      "x": 1145,
      "y": 167,
      "lat": 22.907504,
      "lng": 120.466839,
      "elevation": 106.0
    },
    {
      "id": "jR46",
      "name": "路口",
      "type": "junction",
      "x": 1255,
      "y": 204,
      "lat": 22.908199,
      "lng": 120.467213,
      "elevation": 96.6
    },
    {
      "id": "jR47",
      "name": "路口",
      "type": "junction",
      "x": 1068,
      "y": 257,
      "lat": 22.906707,
      "lng": 120.467393,
      "elevation": 101.9
    },
    {
      "id": "jR48",
      "name": "路口",
      "type": "junction",
      "x": 1018,
      "y": 164,
      "lat": 22.906589,
      "lng": 120.466686,
      "elevation": 113.8
    },
    {
      "id": "jR49",
      "name": "路口",
      "type": "junction",
      "x": 1136,
      "y": 257,
      "lat": 22.907173,
      "lng": 120.467473,
      "elevation": 97.4
    },
    {
      "id": "jN1",
      "name": "路口",
      "type": "junction",
      "x": 634,
      "y": 203,
      "lat": 22.903681,
      "lng": 120.466574,
      "elevation": 138.5
    },
    {
      "id": "B2",
      "name": "B2 男女生宿舍",
      "type": "building",
      "x": 697,
      "y": 160,
      "lat": 22.904266,
      "lng": 120.466331,
      "elevation": 138.5
    },
    {
      "id": "jN2",
      "name": "路口",
      "type": "junction",
      "x": 728,
      "y": 161,
      "lat": 22.904488,
      "lng": 120.46637,
      "elevation": 136.5
    },
    {
      "id": "jK",
      "name": "路口",
      "type": "junction",
      "x": 790,
      "y": 95,
      "lat": 22.905133,
      "lng": 120.465962,
      "elevation": 133.7
    },
    {
      "id": "jN3",
      "name": "路口",
      "type": "junction",
      "x": 730,
      "y": 119,
      "lat": 22.904626,
      "lng": 120.466072,
      "elevation": 137.0
    },
    {
      "id": "jN4",
      "name": "路口",
      "type": "junction",
      "x": 885,
      "y": 115,
      "lat": 22.905765,
      "lng": 120.466201,
      "elevation": 126.3
    },
    {
      "id": "jN5",
      "name": "路口",
      "type": "junction",
      "x": 826,
      "y": 103,
      "lat": 22.905371,
      "lng": 120.466056,
      "elevation": 130.9
    },
    {
      "id": "jN6",
      "name": "路口",
      "type": "junction",
      "x": 674,
      "y": 212,
      "lat": 22.903946,
      "lng": 120.466679,
      "elevation": 138.9
    },
    {
      "id": "jN7",
      "name": "路口",
      "type": "junction",
      "x": 792,
      "y": 213,
      "lat": 22.904801,
      "lng": 120.466806,
      "elevation": 133.1
    },
    {
      "id": "jP9",
      "name": "路口",
      "type": "junction",
      "x": 917,
      "y": 240,
      "lat": 22.905631,
      "lng": 120.467126,
      "elevation": 126.6
    },
    {
      "id": "jN8",
      "name": "路口",
      "type": "junction",
      "x": 871,
      "y": 238,
      "lat": 22.905302,
      "lng": 120.467065,
      "elevation": 130.2
    },
    {
      "id": "jC",
      "name": "路口",
      "type": "junction",
      "x": 817,
      "y": 295,
      "lat": 22.904742,
      "lng": 120.467416,
      "elevation": 130.1
    },
    {
      "id": "jN9",
      "name": "路口",
      "type": "junction",
      "x": 805,
      "y": 292,
      "lat": 22.904664,
      "lng": 120.467383,
      "elevation": 130.8
    },
    {
      "id": "jN10",
      "name": "路口",
      "type": "junction",
      "x": 784,
      "y": 373,
      "lat": 22.904273,
      "lng": 120.467939,
      "elevation": 120.9
    },
    {
      "id": "jP2",
      "name": "路口",
      "type": "junction",
      "x": 968,
      "y": 430,
      "lat": 22.905444,
      "lng": 120.468533,
      "elevation": 113.0
    },
    {
      "id": "jP1",
      "name": "路口",
      "type": "junction",
      "x": 952,
      "y": 490,
      "lat": 22.905151,
      "lng": 120.468945,
      "elevation": 113.4
    },
    {
      "id": "jN11",
      "name": "路口",
      "type": "junction",
      "x": 960,
      "y": 462,
      "lat": 22.905292,
      "lng": 120.468753,
      "elevation": 111.9
    },
    {
      "id": "jN12",
      "name": "路口",
      "type": "junction",
      "x": 1331,
      "y": 404,
      "lat": 22.90816,
      "lng": 120.468716,
      "elevation": 92.2
    },
    {
      "id": "jN13",
      "name": "路口",
      "type": "junction",
      "x": 661,
      "y": 274,
      "lat": 22.903669,
      "lng": 120.467108,
      "elevation": 125.9
    },
    {
      "id": "jN14",
      "name": "路口",
      "type": "junction",
      "x": 741,
      "y": 273,
      "lat": 22.904254,
      "lng": 120.467182,
      "elevation": 129.9
    },
    {
      "id": "jLakeY",
      "name": "路口",
      "type": "junction",
      "x": 617,
      "y": 397,
      "lat": 22.902988,
      "lng": 120.467941,
      "elevation": 118.1
    },
    {
      "id": "jN15",
      "name": "路口",
      "type": "junction",
      "x": 1116,
      "y": 424,
      "lat": 22.906538,
      "lng": 120.468641,
      "elevation": 97.1
    },
    {
      "id": "jN16",
      "name": "路口",
      "type": "junction",
      "x": 521,
      "y": 353,
      "lat": 22.902419,
      "lng": 120.46753,
      "elevation": 121.0
    },
    {
      "id": "jN17",
      "name": "路口",
      "type": "junction",
      "x": 616,
      "y": 303,
      "lat": 22.903257,
      "lng": 120.467269,
      "elevation": 123.2
    }
  ],
  "edges": [
    {
      "from": "jD",
      "to": "jR15",
      "distance_m": 101,
      "path": [
        [868, 535],
        [864, 527],
        [803, 420],
        [799, 409]
      ]
    },
    {
      "from": "jR15",
      "to": "jR22",
      "distance_m": 24,
      "checked": "2026-12-12",
      "path": [
        [799, 409],
        [796, 398],
        [795, 379]
      ]
    },
    {
      "from": "jR5",
      "to": "jR12",
      "distance_m": 62,
      "checked": "2026-12-07",
      "path": [
        [767, 354],
        [766, 290],
        [769, 286],
        [775, 284]
      ]
    },
    {
      "from": "jR12",
      "to": "jR16",
      "distance_m": 15,
      "checked": "2026-12-12",
      "path": [
        [775, 284],
        [794, 289]
      ]
    },
    {
      "from": "jR23",
      "to": "jR40",
      "distance_m": 23,
      "checked": "2026-12-12",
      "path": [
        [815, 294],
        [821, 301],
        [824, 310],
        [824, 322]
      ]
    },
    {
      "from": "jR4",
      "to": "jR31",
      "distance_m": 62,
      "checked": "2026-12-12",
      "path": [
        [758, 354],
        [695, 328],
        [680, 323]
      ]
    },
    {
      "from": "jR9",
      "to": "jR1",
      "distance_m": 60,
      "checked": "2026-12-12",
      "path": [
        [544, 260],
        [523, 243],
        [487, 204],
        [485, 198]
      ]
    },
    {
      "from": "jR5",
      "to": "jR4",
      "distance_m": 8,
      "checked": "2026-12-12",
      "path": [
        [767, 354],
        [758, 354]
      ]
    },
    {
      "from": "jR4",
      "to": "jR29",
      "distance_m": 18,
      "checked": "2026-12-12",
      "path": [
        [758, 354],
        [755, 360],
        [746, 361],
        [741, 362]
      ]
    },
    {
      "from": "jR24",
      "to": "jSE",
      "distance_m": 29,
      "checked": "2026-12-12",
      "path": [
        [1270, 565],
        [1272, 530]
      ]
    },
    {
      "from": "jR1",
      "to": "jR42",
      "distance_m": 40,
      "checked": "2026-12-12",
      "path": [
        [485, 198],
        [490, 196],
        [509, 195],
        [532, 193]
      ]
    },
    {
      "from": "jR2",
      "to": "jR10",
      "distance_m": 33,
      "checked": "2026-12-12",
      "path": [
        [547, 192],
        [561, 186],
        [573, 185],
        [584, 186]
      ]
    },
    {
      "from": "jR20",
      "to": "jR17",
      "distance_m": 7,
      "checked": "2026-12-12",
      "path": [
        [691, 207],
        [693, 207],
        [698, 204]
      ]
    },
    {
      "from": "jR17",
      "to": "jR6",
      "distance_m": 28,
      "checked": "2026-12-12",
      "path": [
        [698, 204],
        [700, 203],
        [713, 197],
        [727, 193]
      ]
    },
    {
      "from": "gateS",
      "to": "jR24",
      "distance_m": 57,
      "checked": "2026-12-12",
      "path": [
        [1342, 585],
        [1270, 565]
      ]
    },
    {
      "from": "jR2",
      "to": "jR9",
      "distance_m": 58,
      "checked": "2026-12-07",
      "path": [
        [547, 192],
        [542, 202],
        [539, 211],
        [537, 220],
        [537, 230],
        [538, 241],
        [539, 252],
        [544, 260]
      ]
    },
    {
      "from": "jR13",
      "to": "jD",
      "distance_m": 29,
      "checked": "2026-12-12",
      "path": [
        [901, 531],
        [886, 533],
        [878, 533],
        [868, 535]
      ]
    },
    {
      "from": "jR22",
      "to": "jR16",
      "distance_m": 72,
      "checked": "2026-12-07",
      "path": [
        [795, 379],
        [794, 289]
      ]
    },
    {
      "from": "jR18",
      "to": "jR17",
      "distance_m": 44,
      "checked": "2026-12-07",
      "stairs": true,
      "path": [
        [699, 258],
        [697, 254],
        [696, 249],
        [696, 237],
        [698, 204]
      ]
    },
    {
      "from": "jR18",
      "to": "jR19",
      "distance_m": 8,
      "checked": "2026-11-24",
      "stairs": true,
      "path": [
        [699, 258],
        [691, 250]
      ]
    },
    {
      "from": "jR19",
      "to": "jR20",
      "distance_m": 35,
      "checked": "2026-12-07",
      "stairs": true,
      "path": [
        [691, 250],
        [689, 242],
        [691, 207]
      ]
    },
    {
      "from": "jSE",
      "to": "jR37",
      "distance_m": 115,
      "path": [
        [1272, 530],
        [1283, 511],
        [1311, 428],
        [1324, 413]
      ]
    },
    {
      "from": "jR25",
      "to": "jR46",
      "distance_m": 47,
      "checked": "2026-12-12",
      "path": [
        [1313, 232],
        [1255, 204]
      ]
    },
    {
      "from": "j13",
      "to": "jR48",
      "distance_m": 14,
      "checked": "2026-12-07",
      "path": [
        [1036, 167],
        [1018, 164]
      ]
    },
    {
      "from": "jR48",
      "to": "jR35",
      "distance_m": 15,
      "checked": "2026-12-12",
      "path": [
        [1018, 164],
        [1003, 161],
        [1000, 160]
      ]
    },
    {
      "from": "jR25",
      "to": "gateN",
      "distance_m": 133,
      "path": [
        [1313, 232],
        [1383, 201],
        [1425, 193],
        [1460, 205]
      ]
    },
    {
      "from": "jC",
      "to": "jR23",
      "distance_m": 2,
      "checked": "2026-12-12",
      "path": [
        [817, 295],
        [815, 294]
      ]
    },
    {
      "from": "jR42",
      "to": "jR2",
      "distance_m": 13,
      "checked": "2026-12-12",
      "path": [
        [532, 193],
        [547, 192]
      ]
    },
    {
      "from": "jR44",
      "to": "jR47",
      "distance_m": 44,
      "checked": "2026-12-12",
      "path": [
        [1095, 312],
        [1094, 310],
        [1088, 298],
        [1074, 272],
        [1068, 257]
      ]
    },
    {
      "from": "jR47",
      "to": "jR36",
      "distance_m": 47,
      "checked": "2026-12-07",
      "path": [
        [1068, 257],
        [1060, 239],
        [1046, 195]
      ]
    },
    {
      "from": "jR45",
      "to": "j13",
      "distance_m": 90,
      "checked": "2026-12-12",
      "path": [
        [1145, 167],
        [1119, 162],
        [1085, 160],
        [1036, 167]
      ]
    },
    {
      "from": "jR46",
      "to": "jR45",
      "distance_m": 87,
      "checked": "2026-12-12",
      "path": [
        [1255, 204],
        [1235, 194],
        [1189, 177],
        [1145, 167]
      ]
    },
    {
      "from": "jR29",
      "to": "jR30",
      "distance_m": 35,
      "checked": "2026-12-12",
      "path": [
        [741, 362],
        [734, 364],
        [711, 367],
        [701, 368]
      ]
    },
    {
      "from": "jR30",
      "to": "jF",
      "distance_m": 69,
      "checked": "2026-12-12",
      "path": [
        [701, 368],
        [698, 368],
        [685, 367],
        [659, 362],
        [641, 360],
        [624, 359],
        [615, 358]
      ]
    },
    {
      "from": "jR31",
      "to": "jR21",
      "distance_m": 42,
      "checked": "2026-12-12",
      "path": [
        [680, 323],
        [627, 308]
      ]
    },
    {
      "from": "jR32",
      "to": "jR9",
      "distance_m": 10,
      "checked": "2026-12-07",
      "path": [
        [554, 269],
        [544, 260]
      ]
    },
    {
      "from": "jR33",
      "to": "jR6",
      "distance_m": 7,
      "checked": "2026-12-12",
      "path": [
        [727, 185],
        [727, 193]
      ]
    },
    {
      "from": "jR34",
      "to": "jR38",
      "distance_m": 15,
      "checked": "2026-12-12",
      "path": [
        [841, 228],
        [860, 234]
      ]
    },
    {
      "from": "jR11",
      "to": "jC",
      "distance_m": 95,
      "path": [
        [878, 249],
        [880, 304],
        [877, 307],
        [872, 308],
        [817, 295]
      ]
    },
    {
      "from": "jR36",
      "to": "j13",
      "distance_m": 22,
      "checked": "2026-12-12",
      "path": [
        [1046, 195],
        [1036, 167]
      ]
    },
    {
      "from": "jR14",
      "to": "j14",
      "distance_m": 25,
      "checked": "2026-12-12",
      "path": [
        [879, 614],
        [874, 589],
        [873, 582]
      ]
    },
    {
      "from": "jR40",
      "to": "jR22",
      "distance_m": 67,
      "checked": "2026-12-12",
      "path": [
        [824, 322],
        [826, 366],
        [822, 372],
        [816, 376],
        [807, 379],
        [795, 379]
      ]
    },
    {
      "from": "jMid9",
      "to": "jLoopE",
      "distance_m": 43,
      "checked": "2026-12-12",
      "path": [
        [915, 254],
        [945, 265],
        [955, 290]
      ]
    },
    {
      "from": "jR40",
      "to": "jLoopE",
      "distance_m": 133,
      "path": [
        [824, 322],
        [912, 340],
        [940, 330],
        [955, 290]
      ]
    },
    {
      "from": "jS1",
      "to": "j15",
      "distance_m": 74,
      "checked": "2026-12-12",
      "path": [
        [768, 563],
        [762, 605],
        [755, 650]
      ]
    },
    {
      "from": "jS1",
      "to": "j14",
      "distance_m": 83,
      "path": [
        [768, 563],
        [830, 570],
        [873, 582]
      ]
    },
    {
      "from": "jP9",
      "to": "jMid9",
      "distance_m": 12,
      "checked": "2026-12-12",
      "path": [
        [917, 240],
        [915, 254]
      ]
    },
    {
      "from": "P12",
      "to": "P11",
      "distance_m": 25,
      "checked": "2026-11-24",
      "stairs": true,
      "path": [
        [920, 158],
        [918, 170],
        [918, 188]
      ]
    },
    {
      "from": "P11",
      "to": "P10",
      "distance_m": 28,
      "checked": "2026-11-24",
      "stairs": true,
      "path": [
        [918, 188],
        [917, 222]
      ]
    },
    {
      "from": "P10",
      "to": "jP9",
      "distance_m": 15,
      "checked": "2026-12-07",
      "stairs": true,
      "path": [
        [917, 222],
        [917, 240]
      ]
    },
    {
      "from": "P16",
      "to": "jLoopE",
      "distance_m": 15,
      "checked": "2026-12-12",
      "path": [
        [968, 307],
        [955, 290]
      ]
    },
    {
      "from": "L",
      "to": "jR49",
      "distance_m": 34,
      "checked": "2026-12-12",
      "path": [
        [1137, 300],
        [1136, 257]
      ]
    },
    {
      "from": "jR49",
      "to": "M",
      "distance_m": 34,
      "checked": "2026-12-07",
      "path": [
        [1136, 257],
        [1135, 215]
      ]
    },
    {
      "from": "P15",
      "to": "j15",
      "distance_m": 32,
      "checked": "2026-12-12",
      "path": [
        [716, 648],
        [755, 650]
      ]
    },
    {
      "from": "jD",
      "to": "j14",
      "distance_m": 44,
      "checked": "2026-12-12",
      "path": [
        [868, 535],
        [881, 557],
        [874, 559],
        [871, 563],
        [870, 567],
        [873, 582]
      ]
    },
    {
      "from": "jR7",
      "to": "jR35",
      "distance_m": 57,
      "checked": "2026-12-07",
      "path": [
        [930, 129],
        [948, 139],
        [963, 147],
        [978, 156],
        [989, 157],
        [1000, 160]
      ]
    },
    {
      "from": "jR28",
      "to": "jR24",
      "distance_m": 282,
      "path": [
        [933, 534],
        [965, 548],
        [988, 557],
        [1022, 565],
        [1054, 569],
        [1089, 572],
        [1105, 555],
        [1120, 548],
        [1135, 542],
        [1155, 539],
        [1171, 538],
        [1222, 552],
        [1270, 565]
      ]
    },
    {
      "from": "jR13",
      "to": "jR28",
      "distance_m": 26,
      "checked": "2026-12-12",
      "path": [
        [901, 531],
        [913, 530],
        [927, 532],
        [933, 534]
      ]
    },
    {
      "from": "jR15",
      "to": "jR13",
      "distance_m": 123,
      "path": [
        [799, 409],
        [810, 421],
        [863, 515],
        [873, 523],
        [883, 530],
        [892, 535],
        [900, 538],
        [901, 531]
      ]
    },
    {
      "from": "jR39",
      "to": "jR1",
      "distance_m": 175,
      "path": [
        [500, 349],
        [489, 345],
        [470, 332],
        [463, 330],
        [470, 323],
        [484, 304],
        [483, 286],
        [479, 265],
        [471, 241],
        [460, 217],
        [449, 202],
        [453, 196],
        [461, 193],
        [470, 193],
        [485, 198]
      ]
    },
    {
      "from": "A",
      "to": "jR10",
      "distance_m": 10,
      "checked": "2026-12-07",
      "stairs": true,
      "path": [
        [585, 175],
        [584, 186]
      ]
    },
    {
      "from": "D",
      "to": "jR38",
      "distance_m": 20,
      "checked": "2026-12-12",
      "path": [
        [853, 255],
        [860, 234]
      ]
    },
    {
      "from": "F",
      "to": "jF",
      "distance_m": 19,
      "checked": "2026-11-24",
      "stairs": true,
      "path": [
        [617, 335],
        [615, 358]
      ]
    },
    {
      "from": "J",
      "to": "jR42",
      "distance_m": 34,
      "checked": "2026-12-07",
      "path": [
        [528, 150],
        [532, 193]
      ]
    },
    {
      "from": "L",
      "to": "jR44",
      "distance_m": 39,
      "checked": "2026-12-12",
      "path": [
        [1137, 300],
        [1095, 312]
      ]
    },
    {
      "from": "Nd",
      "to": "jR46",
      "distance_m": 36,
      "checked": "2026-12-12",
      "path": [
        [1238, 240],
        [1255, 204]
      ]
    },
    {
      "from": "jP1",
      "to": "jR28",
      "distance_m": 43,
      "checked": "2026-12-12",
      "path": [
        [952, 490],
        [933, 534]
      ]
    },
    {
      "from": "P4",
      "to": "jR30",
      "distance_m": 45,
      "checked": "2026-12-12",
      "path": [
        [705, 425],
        [701, 368]
      ]
    },
    {
      "from": "P5",
      "to": "jR31",
      "distance_m": 8,
      "checked": "2026-12-07",
      "stairs": true,
      "path": [
        [682, 315],
        [680, 323]
      ]
    },
    {
      "from": "P6",
      "to": "jR32",
      "distance_m": 37,
      "checked": "2026-12-12",
      "path": [
        [528, 300],
        [554, 269]
      ]
    },
    {
      "from": "jP9",
      "to": "jR11",
      "distance_m": 35,
      "checked": "2026-12-07",
      "path": [
        [917, 240],
        [878, 249]
      ]
    },
    {
      "from": "jR7",
      "to": "P12",
      "distance_m": 27,
      "checked": "2026-12-12",
      "path": [
        [930, 129],
        [922, 145],
        [920, 158]
      ]
    },
    {
      "from": "P13",
      "to": "jR48",
      "distance_m": 36,
      "checked": "2026-12-07",
      "path": [
        [1030, 200],
        [1022, 199],
        [1017, 190],
        [1018, 164]
      ]
    },
    {
      "from": "P14",
      "to": "jR14",
      "distance_m": 4,
      "checked": "2026-12-12",
      "path": [
        [883, 614],
        [879, 614]
      ]
    },
    {
      "from": "jR10",
      "to": "jN1",
      "distance_m": 39,
      "checked": "2026-12-12",
      "path": [
        [584, 186],
        [634, 203]
      ]
    },
    {
      "from": "jN1",
      "to": "jR3",
      "distance_m": 8,
      "checked": "2026-12-12",
      "path": [
        [634, 203],
        [644, 207]
      ]
    },
    {
      "from": "B",
      "to": "jN1",
      "distance_m": 29,
      "checked": "2026-12-12",
      "path": [
        [645, 172],
        [634, 203]
      ]
    },
    {
      "from": "jN2",
      "to": "jR33",
      "distance_m": 19,
      "checked": "2026-12-12",
      "path": [
        [728, 161],
        [727, 185]
      ]
    },
    {
      "from": "B2",
      "to": "jN2",
      "distance_m": 25,
      "checked": "2026-12-12",
      "path": [
        [697, 160],
        [728, 161]
      ]
    },
    {
      "from": "jK",
      "to": "jN3",
      "distance_m": 67,
      "checked": "2026-12-07",
      "path": [
        [790, 95],
        [784, 94],
        [755, 90],
        [746, 89],
        [739, 92],
        [734, 97],
        [731, 106],
        [730, 119]
      ]
    },
    {
      "from": "jN3",
      "to": "jN2",
      "distance_m": 34,
      "checked": "2026-12-07",
      "path": [
        [730, 119],
        [729, 138],
        [728, 161]
      ]
    },
    {
      "from": "K",
      "to": "jN3",
      "distance_m": 14,
      "checked": "2026-12-07",
      "path": [
        [712, 118],
        [730, 119]
      ]
    },
    {
      "from": "jR7",
      "to": "jN4",
      "distance_m": 35,
      "checked": "2026-12-07",
      "path": [
        [930, 129],
        [902, 119],
        [885, 115]
      ]
    },
    {
      "from": "jN4",
      "to": "jR41",
      "distance_m": 4,
      "checked": "2026-12-07",
      "path": [
        [885, 115],
        [883, 115],
        [880, 115]
      ]
    },
    {
      "from": "I",
      "to": "jN4",
      "distance_m": 18,
      "checked": "2026-12-07",
      "path": [
        [863, 100],
        [885, 115]
      ]
    },
    {
      "from": "jR41",
      "to": "jN5",
      "distance_m": 42,
      "checked": "2026-12-07",
      "path": [
        [880, 115],
        [826, 103]
      ]
    },
    {
      "from": "jN5",
      "to": "jK",
      "distance_m": 28,
      "checked": "2026-12-07",
      "path": [
        [826, 103],
        [790, 95]
      ]
    },
    {
      "from": "jR3",
      "to": "jN6",
      "distance_m": 24,
      "checked": "2026-12-12",
      "path": [
        [644, 207],
        [665, 213],
        [674, 212]
      ]
    },
    {
      "from": "jN6",
      "to": "jR20",
      "distance_m": 16,
      "checked": "2026-12-12",
      "path": [
        [674, 212],
        [680, 211],
        [691, 207]
      ]
    },
    {
      "from": "P7",
      "to": "jN6",
      "distance_m": 15,
      "checked": "2026-12-12",
      "path": [
        [671, 193],
        [674, 212]
      ]
    },
    {
      "from": "jR6",
      "to": "jN7",
      "distance_m": 51,
      "checked": "2026-12-12",
      "path": [
        [727, 193],
        [792, 213]
      ]
    },
    {
      "from": "jN7",
      "to": "jR34",
      "distance_m": 38,
      "checked": "2026-12-12",
      "path": [
        [792, 213],
        [841, 228]
      ]
    },
    {
      "from": "P8",
      "to": "jN7",
      "distance_m": 16,
      "checked": "2026-12-12",
      "path": [
        [797, 195],
        [792, 213]
      ]
    },
    {
      "from": "jR38",
      "to": "jN8",
      "distance_m": 9,
      "checked": "2026-12-12",
      "path": [
        [860, 234],
        [871, 238]
      ]
    },
    {
      "from": "jN8",
      "to": "jR11",
      "distance_m": 10,
      "checked": "2026-12-12",
      "path": [
        [871, 238],
        [876, 242],
        [878, 249]
      ]
    },
    {
      "from": "P9",
      "to": "jN8",
      "distance_m": 17,
      "checked": "2026-12-12",
      "path": [
        [878, 220],
        [871, 238]
      ]
    },
    {
      "from": "jR16",
      "to": "jN9",
      "distance_m": 9,
      "checked": "2026-12-12",
      "path": [
        [794, 289],
        [805, 292]
      ]
    },
    {
      "from": "jN9",
      "to": "jR23",
      "distance_m": 8,
      "checked": "2026-12-12",
      "path": [
        [805, 292],
        [815, 294]
      ]
    },
    {
      "from": "C",
      "to": "jN9",
      "distance_m": 13,
      "checked": "2026-12-12",
      "path": [
        [808, 277],
        [805, 292]
      ]
    },
    {
      "from": "jR22",
      "to": "jN10",
      "distance_m": 9,
      "checked": "2026-12-12",
      "path": [
        [795, 379],
        [784, 373]
      ]
    },
    {
      "from": "jN10",
      "to": "jR5",
      "distance_m": 18,
      "checked": "2026-12-12",
      "path": [
        [784, 373],
        [782, 372],
        [773, 362],
        [767, 354]
      ]
    },
    {
      "from": "P3",
      "to": "jN10",
      "distance_m": 17,
      "checked": "2026-12-12",
      "path": [
        [775, 390],
        [784, 373]
      ]
    },
    {
      "from": "P2",
      "to": "jP2",
      "distance_m": 54,
      "checked": "2026-12-12",
      "path": [
        [1008, 387],
        [968, 430]
      ]
    },
    {
      "from": "jP1",
      "to": "jN11",
      "distance_m": 25,
      "checked": "2026-12-12",
      "path": [
        [952, 490],
        [960, 462]
      ]
    },
    {
      "from": "jN11",
      "to": "jP2",
      "distance_m": 28,
      "checked": "2026-12-12",
      "path": [
        [960, 462],
        [968, 430]
      ]
    },
    {
      "from": "P1",
      "to": "jN11",
      "distance_m": 23,
      "checked": "2026-12-12",
      "path": [
        [990, 470],
        [960, 462]
      ]
    },
    {
      "from": "jR37",
      "to": "jN12",
      "distance_m": 10,
      "checked": "2026-12-12",
      "path": [
        [1324, 413],
        [1331, 404]
      ]
    },
    {
      "from": "jN12",
      "to": "jR25",
      "distance_m": 158,
      "path": [
        [1331, 404],
        [1364, 381],
        [1373, 365],
        [1371, 341],
        [1313, 232]
      ]
    },
    {
      "from": "lakeM",
      "to": "jN12",
      "distance_m": 57,
      "checked": "2026-12-12",
      "path": [
        [1266, 352],
        [1331, 404]
      ]
    },
    {
      "from": "jR19",
      "to": "jN13",
      "distance_m": 38,
      "checked": "2026-12-07",
      "stairs": true,
      "path": [
        [691, 250],
        [687, 258],
        [684, 269],
        [678, 273],
        [668, 274],
        [661, 274]
      ]
    },
    {
      "from": "jN13",
      "to": "jR21",
      "distance_m": 47,
      "checked": "2026-12-12",
      "path": [
        [661, 274],
        [659, 274],
        [653, 277],
        [649, 279],
        [647, 284],
        [647, 291],
        [643, 298],
        [637, 304],
        [627, 308]
      ]
    },
    {
      "from": "P5",
      "to": "jN13",
      "distance_m": 33,
      "checked": "2026-11-24",
      "stairs": true,
      "path": [
        [682, 315],
        [667, 295],
        [661, 274]
      ]
    },
    {
      "from": "jR12",
      "to": "jN14",
      "distance_m": 27,
      "checked": "2026-12-12",
      "path": [
        [775, 284],
        [759, 279],
        [741, 273]
      ]
    },
    {
      "from": "jN14",
      "to": "jR18",
      "distance_m": 33,
      "checked": "2026-12-12",
      "path": [
        [741, 273],
        [708, 262],
        [699, 258]
      ]
    },
    {
      "from": "P5",
      "to": "jN14",
      "distance_m": 66,
      "checked": "2026-11-24",
      "stairs": true,
      "path": [
        [682, 315],
        [690, 307],
        [714, 292],
        [741, 273]
      ]
    },
    {
      "from": "jF",
      "to": "jLakeY",
      "distance_m": 31,
      "checked": "2026-12-12",
      "path": [
        [615, 358],
        [617, 397]
      ]
    },
    {
      "from": "jR39",
      "to": "P6",
      "distance_m": 53,
      "checked": "2026-11-24",
      "stairs": true,
      "path": [
        [500, 349],
        [523, 330],
        [528, 300]
      ]
    },
    {
      "from": "jLakeY",
      "to": "lakeY",
      "distance_m": 71,
      "checked": "2026-12-12",
      "path": [
        [617, 397],
        [529, 395]
      ]
    },
    {
      "from": "jSE",
      "to": "jN15",
      "distance_m": 137,
      "path": [
        [1272, 530],
        [1219, 511],
        [1208, 493],
        [1194, 482],
        [1176, 471],
        [1128, 441],
        [1119, 431],
        [1116, 424]
      ]
    },
    {
      "from": "jN15",
      "to": "jR44",
      "distance_m": 87,
      "checked": "2026-12-12",
      "path": [
        [1116, 424],
        [1113, 417],
        [1109, 407],
        [1102, 338],
        [1095, 312]
      ]
    },
    {
      "from": "P1",
      "to": "jN15",
      "distance_m": 119,
      "path": [
        [990, 470],
        [1071, 448],
        [1116, 424]
      ]
    },
    {
      "from": "jF",
      "to": "jN16",
      "distance_m": 76,
      "checked": "2026-12-12",
      "path": [
        [615, 358],
        [594, 356],
        [568, 355],
        [527, 354],
        [521, 353]
      ]
    },
    {
      "from": "jN16",
      "to": "jR39",
      "distance_m": 17,
      "checked": "2026-12-12",
      "path": [
        [521, 353],
        [509, 352],
        [500, 349]
      ]
    },
    {
      "from": "jN16",
      "to": "lakeY",
      "distance_m": 33,
      "checked": "2026-12-12",
      "path": [
        [521, 353],
        [522, 370],
        [529, 395]
      ]
    },
    {
      "from": "jR21",
      "to": "jN17",
      "distance_m": 9,
      "checked": "2026-12-07",
      "path": [
        [627, 308],
        [616, 303]
      ]
    },
    {
      "from": "jN17",
      "to": "jR32",
      "distance_m": 52,
      "checked": "2026-12-12",
      "path": [
        [616, 303],
        [612, 301],
        [590, 294],
        [575, 288],
        [566, 282],
        [557, 272],
        [554, 269]
      ]
    },
    {
      "from": "F",
      "to": "jN17",
      "distance_m": 25,
      "checked": "2026-12-12",
      "path": [
        [617, 335],
        [616, 303]
      ]
    },
    {
      "from": "jN3",
      "to": "H",
      "distance_m": 67,
      "checked": "2026-12-07",
      "path": [
        [730, 119],
        [744, 123],
        [797, 142],
        [816, 148]
      ]
    },
    {
      "from": "P8",
      "to": "H",
      "distance_m": 45,
      "checked": "2026-12-12",
      "path": [
        [797, 195],
        [816, 148]
      ]
    },
    {
      "from": "jR49",
      "to": "jR47",
      "distance_m": 54,
      "checked": "2026-12-12",
      "path": [
        [1136, 257],
        [1068, 257]
      ]
    }
  ]
};
