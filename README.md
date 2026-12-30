# 山屋有位 ｜ 臺灣山屋床位查詢與模擬訂房

網站系統設計與製作期末專案。所有送單、取消都在本站，無付款、無官方送件或核准信。請用虛構資料。資料缺漏、歷史餘額不代表可入住。

## 在電腦上執行

安裝 Node.js 22 或 24 後解壓縮。在含 package.json 的資料夾開啟終端機，依序輸入以下指令。

    npm ci
    npm test
    npm run dev

瀏覽 http://localhost:4173/ 。按 Ctrl+C 停止。改完程式請重新執行 npm run dev。不要直接雙擊 HTML。

## 上傳 GitHub 與 Render

1. 用 GitHub Desktop 登入，File → New repository，名稱 taiwan-hut-finder-final。把本專案解壓後的全部內容複製到該資料夾根目錄，保留 .gitignore。確認沒有上傳 data、.env 或 node_modules。按 Commit to main，再 Publish repository。若設為私人，需另給老師檢視權。
2. Render 建立 Web Service，連結剛才的 GitHub 倉庫。選 Node，根目錄留空，Build Command 填 npm ci && npm run build，Start Command 填 npm start，健康檢查 /healthz。選擇免費方案，若畫面要求付費請先停止。亦可使用內附 render.yaml 建立 Blueprint，二擇一。
3. 預設單程序 NeDB 寫入 data/hut.db。主機暫存磁碟可能因重建而清空。需長期保存時在 Render 環境變數設定 MONGODB_URI 指向自有 MongoDB，連線字串不可放入程式庫。兩套後端不自動移轉資料。
4. 用無痕視窗確認專案、網站和 Figma 三個連結均可供老師檢視。繳交企劃、AI 紀錄、GitHub 專案頁與實際主機網址。僅貼 ZIP 不能取代網址。

## 示範與檔案索引

- 首頁 public/index.html、home.css、home.js。捲動看 GSAP ScrollTrigger 雙層視差，再輸入七卡，按愛心，重新整理後選我的收藏。偏好減少動態效果時會停用視差。
- Vue 讀取 GET /api/explore。首次查詢由 worker/discover.js 初始化住宿清單，按愛心以 PUT 更新收藏。server.mjs 用 Express 串接 NeDB 或 MongoDB。瀏覽器以 30 天隨機 Cookie 區別訪客，無跨裝置帳號。清 Cookie 會失去原資料的存取權，並不自動刪除伺服器記錄。
- Leaflet 總覽可選點，進入 public/map.html 的自製地形圖。public/camera.js 負責鏡頭，main.js 管理縣市與山屋，reservations.js 管理選日與訂單，applicant.js 管理常用資料。以大理石營地避難小屋和南插天山避難小屋比較不同使用規則。
- worker/index.js 讀取官方公開月曆，public/snapshot.json 保留 2026-12-29 的 2027 年 1 月歷史紀錄。若即時讀取失敗且沒有對應月份，畫面可能沒有可送單日期。public/stays.js 與 parkFees.js 列出費率和來源，未列費用不推定免費。worker/orders.js 重新檢查日期、費用與床位。示範訂單不占用官方床位。
- test.mjs 驗證月曆、費率、申請人、訂單及取消。integration.mjs 使用獨立暫存資料庫重新啟動 Express，檢驗收藏持久化與不同訪客隔離。
- 若以另建的私人預覽站檢視，該環境使用 Worker 與 D1 轉接，和本專案共用前端及業務邏輯，資料互不相通。

## 參考與改作

延續山屋有位第八版的地圖與訂房流程，本版改用 AI 生成的晨霧山屋主視覺，另製響應式首頁、視差、住宿查詢與資料庫收藏。主視覺為示意，地圖不可用於實地導航。

- https://hike.taiwan.gov.tw/ 各管理處床位月曆與申請須知
- https://recreation.forest.gov.tw/ 林業保育署住宿資訊
- https://github.com/g0v/twgeojson 行政界
- https://github.com/tilezen/joerd/blob/master/docs/attribution.md Mapzen Terrain Tiles / Skadi
- https://www.openstreetmap.org/copyright © OpenStreetMap contributors，道路、水系及山峰
- https://vuejs.org/ 、https://expressjs.com/ 、https://leafletjs.com/ 、https://gsap.com/docs/v3/Plugins/ScrollTrigger/

## 課堂驗收

開啟 http://localhost:4173/verify.html ，依序切換手機、平板、桌面，測試七卡山莊收藏再還原，點測試視差觀察兩個位移數值。點入地形圖，在地圖上分次往下滾可從山屋回縣市、全臺、入口首頁。返回不會登出。
