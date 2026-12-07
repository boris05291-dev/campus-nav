// 由 tools/copy_map_data.py 從 data/elevation_sources.json 產生，不要直接改這個檔案
var ELEVATION_SOURCES = {
 "說明": "每個地點在三個地形資料來源查到的海拔（公尺）。由 tools/fetch_elevation.py 產生。沒有後綴的是周圍 3×3 點（間隔 30 公尺）用 1-2-1 權重平滑後的值；_center 是只查正中間一點的值。map_data.json 的 elevation 是三個平滑值的中位數。（有 survey 欄位的地點用實地確認的值取代中位數：J 圖書館 2026-12-07 實地確認到馬路 jR42 是平地，設成和 jR42 一樣的 140.0；jR9 路口 2026-12-07 實地確認 jR32 → jR9 坡度約 10%，設成 131.0（三個來源差最多的是 jR9，所以改它不改 jR32）；I 教學大樓一帶 2026-12-07 實地確認 jR7 → jN4 → I 和 jN4 → jR41 → jN5 → jK 都是約 10% 的坡（比較接近 SRTM），以 jR7 為起點，jN4、I、jR41、jN5、jK 照 10% 往上算；K 學生餐廳一帶 2026-12-07 實地確認 jK → jN3 約 5% 上坡、jN3 → K 約 10%，jN3、K 從 jK 照坡度往上算；F 教學大樓北邊 2026-12-07 實地確認 jR21 → jN17 是平地，jR21 設成和 jN17 一樣；10 教學農場旁 2026-12-07 實地確認 P10 → jP9 是樓梯、jP9 → jR11 約 10%，jP9 從 jR11 照 10% 往下算；C 行政大樓南邊 2026-12-07 實地確認 jR22 → jR16、jR5 → jR12 兩條坡「有坡但不算陡」，坡頂、坡底都連著短路，所以取約 13%（坡頂 jR16、jR12 降到 130.0，坡底 jR22、jN10、jR5 升高）；M 男生宿舍 2026-12-07 實地確認 jR49 → M 比地圖的 14.7% 緩一點，取約 12%；之後 tools/check_survey.py --apply 寫入的量測值也放在這裡）",
 "sources": {
  "copernicus90": "Copernicus GLO-90 DSM，90 公尺解析度，Open-Meteo Elevation API",
  "srtm30": "NASA SRTM GL1，30 公尺解析度，Open Topo Data（雙線性內插）",
  "aster30": "ASTER GDEM v3，30 公尺解析度，Open Topo Data（雙線性內插）"
 },
 "places": {
  "A": {
   "copernicus90": 155.0,
   "copernicus90_center": 155.0,
   "srtm30": 135.1,
   "srtm30_center": 135.0,
   "aster30": 141.7,
   "aster30_center": 141.0
  },
  "B": {
   "copernicus90": 150.2,
   "copernicus90_center": 155.0,
   "srtm30": 137.2,
   "srtm30_center": 136.0,
   "aster30": 141.8,
   "aster30_center": 144.0
  },
  "C": {
   "copernicus90": 130.1,
   "copernicus90_center": 132.0,
   "srtm30": 132.7,
   "srtm30_center": 134.0,
   "aster30": 127.8,
   "aster30_center": 127.0
  },
  "D": {
   "copernicus90": 126.0,
   "copernicus90_center": 124.0,
   "srtm30": 132.2,
   "srtm30_center": 133.0,
   "aster30": 131.4,
   "aster30_center": 133.0
  },
  "F": {
   "copernicus90": 124.2,
   "copernicus90_center": 120.0,
   "srtm30": 116.2,
   "srtm30_center": 115.0,
   "aster30": 121.0,
   "aster30_center": 117.0
  },
  "H": {
   "copernicus90": 135.6,
   "copernicus90_center": 139.0,
   "srtm30": 129.8,
   "srtm30_center": 129.0,
   "aster30": 136.6,
   "aster30_center": 136.0
  },
  "I": {
   "copernicus90": 139.9,
   "copernicus90_center": 139.0,
   "srtm30": 128.3,
   "srtm30_center": 127.0,
   "aster30": 139.3,
   "aster30_center": 140.0,
   "survey": 128.1
  },
  "J": {
   "copernicus90": 155.6,
   "copernicus90_center": 155.0,
   "srtm30": 136.2,
   "srtm30_center": 134.0,
   "aster30": 147.6,
   "aster30_center": 150.0,
   "survey": 140.0
  },
  "K": {
   "copernicus90": 142.5,
   "copernicus90_center": 138.0,
   "srtm30": 142.2,
   "srtm30_center": 142.0,
   "aster30": 137.1,
   "aster30_center": 134.0,
   "survey": 138.4
  },
  "L": {
   "copernicus90": 98.5,
   "copernicus90_center": 96.0,
   "srtm30": 93.6,
   "srtm30_center": 92.0,
   "aster30": 86.4,
   "aster30_center": 86.0
  },
  "M": {
   "copernicus90": 107.5,
   "copernicus90_center": 106.0,
   "srtm30": 102.4,
   "srtm30_center": 102.0,
   "aster30": 95.9,
   "aster30_center": 98.0,
   "survey": 101.5
  },
  "Nd": {
   "copernicus90": 107.5,
   "copernicus90_center": 112.0,
   "srtm30": 94.2,
   "srtm30_center": 94.0,
   "aster30": 80.8,
   "aster30_center": 78.0
  },
  "P1": {
   "copernicus90": 109.0,
   "copernicus90_center": 109.0,
   "srtm30": 112.0,
   "srtm30_center": 112.0,
   "aster30": 115.9,
   "aster30_center": 117.0
  },
  "P2": {
   "copernicus90": 107.3,
   "copernicus90_center": 104.0,
   "srtm30": 114.4,
   "srtm30_center": 114.0,
   "aster30": 110.8,
   "aster30_center": 111.0
  },
  "P3": {
   "copernicus90": 126.1,
   "copernicus90_center": 127.0,
   "srtm30": 119.0,
   "srtm30_center": 120.0,
   "aster30": 119.3,
   "aster30_center": 122.0
  },
  "P4": {
   "copernicus90": 124.4,
   "copernicus90_center": 127.0,
   "srtm30": 115.4,
   "srtm30_center": 115.0,
   "aster30": 116.4,
   "aster30_center": 118.0
  },
  "P5": {
   "copernicus90": 133.8,
   "copernicus90_center": 136.0,
   "srtm30": 120.0,
   "srtm30_center": 119.0,
   "aster30": 120.6,
   "aster30_center": 119.0
  },
  "P6": {
   "copernicus90": 129.5,
   "copernicus90_center": 130.0,
   "srtm30": 119.2,
   "srtm30_center": 119.0,
   "aster30": 129.7,
   "aster30_center": 130.0
  },
  "P7": {
   "copernicus90": 146.8,
   "copernicus90_center": 155.0,
   "srtm30": 135.8,
   "srtm30_center": 136.0,
   "aster30": 140.1,
   "aster30_center": 142.0
  },
  "P8": {
   "copernicus90": 132.1,
   "copernicus90_center": 132.0,
   "srtm30": 132.3,
   "srtm30_center": 132.0,
   "aster30": 136.1,
   "aster30_center": 137.0
  },
  "P9": {
   "copernicus90": 127.8,
   "copernicus90_center": 124.0,
   "srtm30": 128.4,
   "srtm30_center": 129.0,
   "aster30": 131.4,
   "aster30_center": 134.0
  },
  "P10": {
   "copernicus90": 121.5,
   "copernicus90_center": 124.0,
   "srtm30": 122.1,
   "srtm30_center": 122.0,
   "aster30": 123.3,
   "aster30_center": 124.0
  },
  "P11": {
   "copernicus90": 125.8,
   "copernicus90_center": 124.0,
   "srtm30": 120.4,
   "srtm30_center": 121.0,
   "aster30": 122.4,
   "aster30_center": 122.0
  },
  "P12": {
   "copernicus90": 132.8,
   "copernicus90_center": 138.0,
   "srtm30": 120.2,
   "srtm30_center": 120.0,
   "aster30": 122.5,
   "aster30_center": 122.0
  },
  "P13": {
   "copernicus90": 112.0,
   "copernicus90_center": 114.0,
   "srtm30": 107.8,
   "srtm30_center": 106.0,
   "aster30": 104.8,
   "aster30_center": 105.0
  },
  "P14": {
   "copernicus90": 118.0,
   "copernicus90_center": 115.0,
   "srtm30": 122.4,
   "srtm30_center": 123.0,
   "aster30": 120.0,
   "aster30_center": 120.0
  },
  "P15": {
   "copernicus90": 128.2,
   "copernicus90_center": 128.0,
   "srtm30": 128.8,
   "srtm30_center": 130.0,
   "aster30": 125.2,
   "aster30_center": 126.0
  },
  "P16": {
   "copernicus90": 120.2,
   "copernicus90_center": 125.0,
   "srtm30": 120.0,
   "srtm30_center": 121.0,
   "aster30": 116.6,
   "aster30_center": 118.0
  },
  "lakeM": {
   "copernicus90": 94.0,
   "copernicus90_center": 94.0,
   "srtm30": 93.0,
   "srtm30_center": 93.0,
   "aster30": 78.0,
   "aster30_center": 78.0
  },
  "lakeY": {
   "copernicus90": 118.5,
   "copernicus90_center": 118.0,
   "srtm30": 117.4,
   "srtm30_center": 117.0,
   "aster30": 118.7,
   "aster30_center": 118.0
  },
  "gateN": {
   "copernicus90": 87.8,
   "copernicus90_center": 90.0,
   "srtm30": 85.0,
   "srtm30_center": 84.0,
   "aster30": 83.4,
   "aster30_center": 83.0
  },
  "gateS": {
   "copernicus90": 99.4,
   "copernicus90_center": 98.0,
   "srtm30": 103.4,
   "srtm30_center": 102.0,
   "aster30": 114.4,
   "aster30_center": 114.0
  },
  "jR1": {
   "copernicus90": 145.6,
   "copernicus90_center": 155.0,
   "srtm30": 128.2,
   "srtm30_center": 129.0,
   "aster30": 138.9,
   "aster30_center": 141.0
  },
  "jR2": {
   "copernicus90": 149.1,
   "copernicus90_center": 155.0,
   "srtm30": 130.3,
   "srtm30_center": 130.0,
   "aster30": 140.1,
   "aster30_center": 140.0
  },
  "jR3": {
   "copernicus90": 150.2,
   "copernicus90_center": 155.0,
   "srtm30": 133.9,
   "srtm30_center": 135.0,
   "aster30": 138.8,
   "aster30_center": 141.0
  },
  "jR4": {
   "copernicus90": 129.9,
   "copernicus90_center": 127.0,
   "srtm30": 121.1,
   "srtm30_center": 121.0,
   "aster30": 119.2,
   "aster30_center": 118.0
  },
  "jR5": {
   "copernicus90": 130.8,
   "copernicus90_center": 132.0,
   "srtm30": 121.4,
   "srtm30_center": 121.0,
   "aster30": 119.3,
   "aster30_center": 118.0,
   "survey": 121.9
  },
  "jR6": {
   "copernicus90": 139.9,
   "copernicus90_center": 138.0,
   "srtm30": 135.0,
   "srtm30_center": 135.0,
   "aster30": 137.6,
   "aster30_center": 139.0
  },
  "jR7": {
   "copernicus90": 138.2,
   "copernicus90_center": 138.0,
   "srtm30": 121.9,
   "srtm30_center": 121.0,
   "aster30": 122.8,
   "aster30_center": 122.0
  },
  "jSE": {
   "copernicus90": 98.8,
   "copernicus90_center": 99.0,
   "srtm30": 103.8,
   "srtm30_center": 104.0,
   "aster30": 103.8,
   "aster30_center": 104.0
  },
  "jR9": {
   "copernicus90": 136.2,
   "copernicus90_center": 130.0,
   "srtm30": 119.6,
   "srtm30_center": 117.0,
   "aster30": 132.2,
   "aster30_center": 133.0,
   "survey": 131.0
  },
  "jR10": {
   "copernicus90": 149.9,
   "copernicus90_center": 155.0,
   "srtm30": 133.2,
   "srtm30_center": 135.0,
   "aster30": 139.9,
   "aster30_center": 139.0
  },
  "jR11": {
   "copernicus90": 124.0,
   "copernicus90_center": 124.0,
   "srtm30": 130.1,
   "srtm30_center": 131.0,
   "aster30": 130.3,
   "aster30_center": 131.0
  },
  "jR12": {
   "copernicus90": 132.0,
   "copernicus90_center": 132.0,
   "srtm30": 130.7,
   "srtm30_center": 132.0,
   "aster30": 126.2,
   "aster30_center": 125.0,
   "survey": 130.0
  },
  "jR13": {
   "copernicus90": 114.2,
   "copernicus90_center": 115.0,
   "srtm30": 121.1,
   "srtm30_center": 122.0,
   "aster30": 120.4,
   "aster30_center": 120.0
  },
  "jD": {
   "copernicus90": 116.4,
   "copernicus90_center": 115.0,
   "srtm30": 123.5,
   "srtm30_center": 125.0,
   "aster30": 120.4,
   "aster30_center": 121.0
  },
  "jR14": {
   "copernicus90": 118.0,
   "copernicus90_center": 115.0,
   "srtm30": 122.3,
   "srtm30_center": 123.0,
   "aster30": 120.0,
   "aster30_center": 120.0
  },
  "jR15": {
   "copernicus90": 126.7,
   "copernicus90_center": 132.0,
   "srtm30": 118.3,
   "srtm30_center": 119.0,
   "aster30": 119.0,
   "aster30_center": 120.0
  },
  "jR16": {
   "copernicus90": 132.0,
   "copernicus90_center": 132.0,
   "srtm30": 130.8,
   "srtm30_center": 132.0,
   "aster30": 125.7,
   "aster30_center": 125.0,
   "survey": 130.0
  },
  "jR17": {
   "copernicus90": 146.8,
   "copernicus90_center": 155.0,
   "srtm30": 134.8,
   "srtm30_center": 135.0,
   "aster30": 139.4,
   "aster30_center": 140.0
  },
  "jR18": {
   "copernicus90": 135.0,
   "copernicus90_center": 136.0,
   "srtm30": 129.2,
   "srtm30_center": 129.0,
   "aster30": 131.6,
   "aster30_center": 133.0
  },
  "jR19": {
   "copernicus90": 135.0,
   "copernicus90_center": 136.0,
   "srtm30": 129.8,
   "srtm30_center": 129.0,
   "aster30": 133.3,
   "aster30_center": 136.0
  },
  "jR20": {
   "copernicus90": 138.9,
   "copernicus90_center": 136.0,
   "srtm30": 134.4,
   "srtm30_center": 135.0,
   "aster30": 139.5,
   "aster30_center": 141.0
  },
  "jR21": {
   "copernicus90": 129.1,
   "copernicus90_center": 130.0,
   "srtm30": 117.7,
   "srtm30_center": 116.0,
   "aster30": 121.9,
   "aster30_center": 120.0,
   "survey": 123.2
  },
  "jR22": {
   "copernicus90": 130.8,
   "copernicus90_center": 132.0,
   "srtm30": 119.9,
   "srtm30_center": 120.0,
   "aster30": 119.6,
   "aster30_center": 121.0,
   "survey": 120.6
  },
  "jR23": {
   "copernicus90": 130.1,
   "copernicus90_center": 132.0,
   "srtm30": 130.9,
   "srtm30_center": 133.0,
   "aster30": 125.1,
   "aster30_center": 124.0
  },
  "jR24": {
   "copernicus90": 99.9,
   "copernicus90_center": 99.0,
   "srtm30": 107.5,
   "srtm30_center": 108.0,
   "aster30": 115.1,
   "aster30_center": 116.0
  },
  "jR25": {
   "copernicus90": 106.0,
   "copernicus90_center": 111.0,
   "srtm30": 91.8,
   "srtm30_center": 90.0,
   "aster30": 89.5,
   "aster30_center": 91.0
  },
  "j13": {
   "copernicus90": 111.8,
   "copernicus90_center": 106.0,
   "srtm30": 113.7,
   "srtm30_center": 113.0,
   "aster30": 109.1,
   "aster30_center": 107.0
  },
  "j15": {
   "copernicus90": 127.0,
   "copernicus90_center": 128.0,
   "srtm30": 125.4,
   "srtm30_center": 126.0,
   "aster30": 121.8,
   "aster30_center": 122.0
  },
  "jLoopE": {
   "copernicus90": 120.2,
   "copernicus90_center": 125.0,
   "srtm30": 120.9,
   "srtm30_center": 122.0,
   "aster30": 117.9,
   "aster30_center": 118.0
  },
  "jMid9": {
   "copernicus90": 121.1,
   "copernicus90_center": 124.0,
   "srtm30": 124.8,
   "srtm30_center": 125.0,
   "aster30": 125.0,
   "aster30_center": 127.0
  },
  "jS1": {
   "copernicus90": 122.8,
   "copernicus90_center": 123.0,
   "srtm30": 121.6,
   "srtm30_center": 120.0,
   "aster30": 117.9,
   "aster30_center": 118.0
  },
  "jR28": {
   "copernicus90": 112.8,
   "copernicus90_center": 115.0,
   "srtm30": 118.1,
   "srtm30_center": 118.0,
   "aster30": 120.7,
   "aster30_center": 122.0
  },
  "jR29": {
   "copernicus90": 128.2,
   "copernicus90_center": 127.0,
   "srtm30": 118.9,
   "srtm30_center": 118.0,
   "aster30": 118.8,
   "aster30_center": 118.0
  },
  "jR30": {
   "copernicus90": 127.0,
   "copernicus90_center": 127.0,
   "srtm30": 116.1,
   "srtm30_center": 115.0,
   "aster30": 118.2,
   "aster30_center": 119.0
  },
  "jR31": {
   "copernicus90": 133.8,
   "copernicus90_center": 136.0,
   "srtm30": 118.6,
   "srtm30_center": 118.0,
   "aster30": 119.5,
   "aster30_center": 118.0
  },
  "jR32": {
   "copernicus90": 130.0,
   "copernicus90_center": 130.0,
   "srtm30": 118.5,
   "srtm30_center": 115.0,
   "aster30": 131.0,
   "aster30_center": 132.0
  },
  "jR33": {
   "copernicus90": 139.9,
   "copernicus90_center": 138.0,
   "srtm30": 135.6,
   "srtm30_center": 136.0,
   "aster30": 137.2,
   "aster30_center": 138.0
  },
  "jR34": {
   "copernicus90": 126.0,
   "copernicus90_center": 124.0,
   "srtm30": 132.1,
   "srtm30_center": 133.0,
   "aster30": 134.5,
   "aster30_center": 137.0
  },
  "jR35": {
   "copernicus90": 127.8,
   "copernicus90_center": 138.0,
   "srtm30": 113.8,
   "srtm30_center": 112.0,
   "aster30": 110.1,
   "aster30_center": 107.0
  },
  "jR36": {
   "copernicus90": 111.8,
   "copernicus90_center": 106.0,
   "srtm30": 108.9,
   "srtm30_center": 108.0,
   "aster30": 104.8,
   "aster30_center": 104.0
  },
  "jR37": {
   "copernicus90": 92.2,
   "copernicus90_center": 94.0,
   "srtm30": 94.0,
   "srtm30_center": 94.0,
   "aster30": 85.4,
   "aster30_center": 87.0
  },
  "jR38": {
   "copernicus90": 126.0,
   "copernicus90_center": 124.0,
   "srtm30": 131.1,
   "srtm30_center": 132.0,
   "aster30": 132.9,
   "aster30_center": 135.0
  },
  "jR39": {
   "copernicus90": 126.0,
   "copernicus90_center": 128.0,
   "srtm30": 118.6,
   "srtm30_center": 121.0,
   "aster30": 122.6,
   "aster30_center": 121.0
  },
  "j14": {
   "copernicus90": 117.0,
   "copernicus90_center": 115.0,
   "srtm30": 123.3,
   "srtm30_center": 124.0,
   "aster30": 120.6,
   "aster30_center": 121.0
  },
  "jR40": {
   "copernicus90": 132.0,
   "copernicus90_center": 132.0,
   "srtm30": 127.0,
   "srtm30_center": 128.0,
   "aster30": 122.1,
   "aster30_center": 120.0
  },
  "jF": {
   "copernicus90": 124.2,
   "copernicus90_center": 120.0,
   "srtm30": 116.6,
   "srtm30_center": 117.0,
   "aster30": 120.2,
   "aster30_center": 118.0
  },
  "jR41": {
   "copernicus90": 138.8,
   "copernicus90_center": 139.0,
   "srtm30": 126.1,
   "srtm30_center": 125.0,
   "aster30": 135.0,
   "aster30_center": 135.0,
   "survey": 126.7
  },
  "jR42": {
   "copernicus90": 148.8,
   "copernicus90_center": 155.0,
   "srtm30": 129.3,
   "srtm30_center": 129.0,
   "aster30": 140.0,
   "aster30_center": 140.0
  },
  "jR44": {
   "copernicus90": 98.0,
   "copernicus90_center": 96.0,
   "srtm30": 96.1,
   "srtm30_center": 93.0,
   "aster30": 94.4,
   "aster30_center": 94.0
  },
  "jR45": {
   "copernicus90": 110.3,
   "copernicus90_center": 112.0,
   "srtm30": 106.0,
   "srtm30_center": 105.0,
   "aster30": 101.4,
   "aster30_center": 102.0
  },
  "jR46": {
   "copernicus90": 107.0,
   "copernicus90_center": 112.0,
   "srtm30": 96.6,
   "srtm30_center": 95.0,
   "aster30": 88.9,
   "aster30_center": 88.0
  },
  "jR47": {
   "copernicus90": 105.5,
   "copernicus90_center": 106.0,
   "srtm30": 101.9,
   "srtm30_center": 102.0,
   "aster30": 98.7,
   "aster30_center": 98.0
  },
  "jR48": {
   "copernicus90": 117.2,
   "copernicus90_center": 114.0,
   "srtm30": 113.8,
   "srtm30_center": 112.0,
   "aster30": 109.2,
   "aster30_center": 106.0
  },
  "jR49": {
   "copernicus90": 103.5,
   "copernicus90_center": 106.0,
   "srtm30": 97.4,
   "srtm30_center": 96.0,
   "aster30": 90.2,
   "aster30_center": 92.0
  },
  "jN1": {
   "copernicus90": 150.2,
   "copernicus90_center": 155.0,
   "srtm30": 133.8,
   "srtm30_center": 134.0,
   "aster30": 138.5,
   "aster30_center": 140.0
  },
  "B2": {
   "copernicus90": 142.2,
   "copernicus90_center": 138.0,
   "srtm30": 138.5,
   "srtm30_center": 138.0,
   "aster30": 138.2,
   "aster30_center": 137.0
  },
  "jN2": {
   "copernicus90": 136.5,
   "copernicus90_center": 138.0,
   "srtm30": 136.5,
   "srtm30_center": 136.0,
   "aster30": 136.7,
   "aster30_center": 136.0
  },
  "jK": {
   "copernicus90": 141.6,
   "copernicus90_center": 139.0,
   "srtm30": 133.1,
   "srtm30_center": 132.0,
   "aster30": 140.6,
   "aster30_center": 140.0,
   "survey": 133.7
  },
  "jN3": {
   "copernicus90": 142.5,
   "copernicus90_center": 138.0,
   "srtm30": 139.5,
   "srtm30_center": 139.0,
   "aster30": 136.2,
   "aster30_center": 133.0,
   "survey": 137.0
  },
  "jN4": {
   "copernicus90": 138.8,
   "copernicus90_center": 139.0,
   "srtm30": 126.1,
   "srtm30_center": 125.0,
   "aster30": 134.3,
   "aster30_center": 134.0,
   "survey": 126.3
  },
  "jN5": {
   "copernicus90": 141.2,
   "copernicus90_center": 139.0,
   "srtm30": 129.8,
   "srtm30_center": 129.0,
   "aster30": 141.1,
   "aster30_center": 142.0,
   "survey": 130.9
  },
  "jN6": {
   "copernicus90": 138.9,
   "copernicus90_center": 136.0,
   "srtm30": 133.8,
   "srtm30_center": 135.0,
   "aster30": 139.3,
   "aster30_center": 142.0
  },
  "jN7": {
   "copernicus90": 132.1,
   "copernicus90_center": 132.0,
   "srtm30": 133.1,
   "srtm30_center": 133.0,
   "aster30": 135.5,
   "aster30_center": 136.0
  },
  "jP9": {
   "copernicus90": 121.5,
   "copernicus90_center": 124.0,
   "srtm30": 123.7,
   "srtm30_center": 124.0,
   "aster30": 124.1,
   "aster30_center": 126.0,
   "survey": 126.6
  },
  "jN8": {
   "copernicus90": 124.0,
   "copernicus90_center": 124.0,
   "srtm30": 130.2,
   "srtm30_center": 131.0,
   "aster30": 131.9,
   "aster30_center": 134.0
  },
  "jC": {
   "copernicus90": 130.1,
   "copernicus90_center": 132.0,
   "srtm30": 130.9,
   "srtm30_center": 133.0,
   "aster30": 125.2,
   "aster30_center": 124.0
  },
  "jN9": {
   "copernicus90": 132.0,
   "copernicus90_center": 132.0,
   "srtm30": 130.8,
   "srtm30_center": 132.0,
   "aster30": 125.4,
   "aster30_center": 124.0
  },
  "jN10": {
   "copernicus90": 130.8,
   "copernicus90_center": 132.0,
   "srtm30": 120.4,
   "srtm30_center": 121.0,
   "aster30": 119.8,
   "aster30_center": 121.0,
   "survey": 120.9
  },
  "jP2": {
   "copernicus90": 113.0,
   "copernicus90_center": 109.0,
   "srtm30": 112.1,
   "srtm30_center": 111.0,
   "aster30": 115.3,
   "aster30_center": 114.0
  },
  "jP1": {
   "copernicus90": 109.8,
   "copernicus90_center": 109.0,
   "srtm30": 113.4,
   "srtm30_center": 113.0,
   "aster30": 118.8,
   "aster30_center": 119.0
  },
  "jN11": {
   "copernicus90": 109.0,
   "copernicus90_center": 109.0,
   "srtm30": 111.9,
   "srtm30_center": 111.0,
   "aster30": 116.8,
   "aster30_center": 115.0
  },
  "jN12": {
   "copernicus90": 92.2,
   "copernicus90_center": 94.0,
   "srtm30": 93.2,
   "srtm30_center": 93.0,
   "aster30": 84.9,
   "aster30_center": 86.0
  },
  "jN13": {
   "copernicus90": 136.0,
   "copernicus90_center": 136.0,
   "srtm30": 124.9,
   "srtm30_center": 125.0,
   "aster30": 125.9,
   "aster30_center": 124.0
  },
  "jN14": {
   "copernicus90": 133.0,
   "copernicus90_center": 132.0,
   "srtm30": 129.9,
   "srtm30_center": 131.0,
   "aster30": 128.4,
   "aster30_center": 128.0
  },
  "jLakeY": {
   "copernicus90": 120.0,
   "copernicus90_center": 120.0,
   "srtm30": 116.9,
   "srtm30_center": 117.0,
   "aster30": 118.1,
   "aster30_center": 118.0
  },
  "jN15": {
   "copernicus90": 96.8,
   "copernicus90_center": 99.0,
   "srtm30": 101.6,
   "srtm30_center": 102.0,
   "aster30": 97.1,
   "aster30_center": 97.0
  },
  "jN16": {
   "copernicus90": 121.0,
   "copernicus90_center": 118.0,
   "srtm30": 119.4,
   "srtm30_center": 122.0,
   "aster30": 123.9,
   "aster30_center": 125.0
  },
  "jN17": {
   "copernicus90": 129.1,
   "copernicus90_center": 130.0,
   "srtm30": 117.6,
   "srtm30_center": 116.0,
   "aster30": 123.2,
   "aster30_center": 123.0
  }
 }
};
