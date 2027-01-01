# SJACS Secrets 投稿平台（pages.dev 版）

匿名投稿網站，俾 @sjacs._.secrets 用：投稿即時預覽 IG post 效果、
相片封面、6 位編號查進度／撤回、版主審批。免費，唔使伺服器。

技術：Cloudflare Pages（靜態網站）+ Pages Functions（`functions/api/`）
+ D1 資料庫（binding 名 `DB`）。相片會喺瀏覽器壓縮（最闊 1200px JPEG）
先存入 D1，免費額度夠用；將來投稿多咗可以改用 R2 存相。

## 部署步驟（跟住做就得）

### 1. 將呢個資料夾放上 GitHub
1. 去 github.com 登入，撳右上角 **+ → New repository**。
2. Repository name 填 `sjacs-secrets`，揀 **Public**（Private 都得，
   但 Public 簡單啲；密碼唔會放喺 code 入面，安全）。
3. 撳 **Create repository**，跟住頁面指示將呢個資料夾嘅檔案 upload 上去
   （最簡單：喺 repo 頁撳 **uploading an existing file**，將所有檔案
   同 `functions` 資料夾拖入去，撳 **Commit changes**）。

### 2. 建立 D1 資料庫
1. 去 dash.cloudflare.com 登入（冇帳戶就免費註冊一個）。
2. 左邊揀 **Storage & Databases → D1 SQL Database → Create**。
3. 名填 `sjacs-secrets-db`，撳 **Create**。
4. 入到資料庫頁，撳 **Console** 分頁，將 `schema.sql` 嘅內容
   成段 copy 貼入去，撳 **Execute**。見到成功就得（只需做一次）。

### 3. 建立 Pages 專案，連接 GitHub
1. 左邊揀 **Workers & Pages → Create → Pages → Connect to Git**。
2. 授權 GitHub，揀 `sjacs-secrets` repo，撳 **Begin setup**。
3. 設定唔使改：Framework preset 揀 **None**，Build command 留空，
   Build output directory 填 `/`（或者留空）。撳 **Save and Deploy**。
4. 等一兩分鐘，會得到一個網址，類似 `sjacs-secrets.pages.dev`。

### 4. 綁定資料庫 + 設定版主密碼 ⚠️ 最重要
1. 入 Pages 專案 → **Settings → Bindings → Add → D1 database**。
2. Variable name 填 `DB`（全大寫），揀啱啱建立嘅 `sjacs-secrets-db`，儲存。
3. 再去 **Settings → Variables and Secrets → Add**：
   Variable name 填 `ADMIN_PASSCODE`，Value 填你自己諗嘅版主密碼
   （唔好用生日嗰啲易估嘅，起碼 8 個字）。揀 **Encrypt** 再儲存。
   - ⚠️ 唔設定呢個密碼，版主入口喺網上會直接鎖死（安全設計），
     唔會有預設密碼俾人估。
4. 去 **Deployments** 分頁，撳最新部署右邊嘅 **… → Retry deployment**
   重新部署一次，等設定生效。

> `wrangler.toml` 入面嘅 `database_id` 係佔位符（REPLACE_ME）。
> 用上面 dashboard 綁定方法就唔使改佢；如果你用 wrangler CLI 部署，
> 先將真 ID 貼入去。

### 5. 試用 + 放上 IG
1. 開 `https://sjacs-secrets.pages.dev`，自己投一篇試下：
   揀身份、打標題、睇預覽、提交、記低編號。
2. 用編號喺「查詢進度」查，應該顯示「待審批」。
3. 撳主頁底「版主入口」，入你設定嘅密碼，通過／標記已發佈，
   再查編號睇狀態有冇更新。
4. 冇問題就將連結放去 @sjacs._.secrets 嘅 IG bio，舊 Google Form
   可以留做後備。

## 本機測試（可選）
```sh
npx wrangler pages dev . --d1 DB
```
第一次會問你建本機資料庫；之後用
`npx wrangler d1 execute DB --local --file schema.sql` 建表。
本機未設定 `ADMIN_PASSCODE` 時，版主密碼係 `local-dev-change-me`
（只限 localhost，網上唔會生效）。

## 檔案
- `index.html` / `style.css` / `app.js` — 網站（主頁、投稿+預覽、查進度、規則、版主）
- `functions/api/submit.js` — 提交投稿，俾 6 位編號
- `functions/api/status.js` — 用編號查狀態（只回狀態，唔回內容）
- `functions/api/withdraw.js` — 待審批時撤回
- `functions/api/admin/list.js` / `update.js` — 版主列表同審批（要密碼 header）
- `functions/_lib.js` — 共用驗證／密碼檢查
- `schema.sql` — D1 建表
- `wrangler.toml` — Pages 設定（D1 binding 佔位符）

## 安全筆記
- 唔收集任何個人資料：冇帳戶、冇電郵、冇 IP 記錄喺投稿入面。
- 版主密碼只存喺 Cloudflare 環境變數，唔入 GitHub。
- 投稿內容喺版主頁用 textContent 顯示，唔會俾人注入 script（XSS）。
- 相片有限制格式（JPEG/PNG/WebP）同大小（壓縮後約 675KB 上限）。


