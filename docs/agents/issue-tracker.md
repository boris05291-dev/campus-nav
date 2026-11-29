# Issue tracker：GitHub

這個專案的 issue 和規格都放在 GitHub Issues（boris05291-dev/campus-nav）。所有操作都用 `gh` 指令。issue 的標題和內容一律用繁體中文寫。

## 常用指令

- **建立 issue**：`gh issue create --title "..." --body "..."`。內容有很多行時用 heredoc。
- **讀 issue**：`gh issue view <編號> --json number,title,body,labels,comments`
- **列出 issue**：`gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'`，再視需要加 `--label`、`--state` 篩選。
- **設成某個 issue 的子 issue**：`gh issue create --parent <父編號> ...`，或建立後用 `gh issue edit <父編號> --add-sub-issue <子編號>`（gh 2.94 以上）。不能用子 issue 時，在子 issue 內容最上面寫 `Part of #<父編號>`。
- **留言**：`gh issue comment <編號> --body "..."`
- **加上／拿掉標籤**：`gh issue edit <編號> --add-label "..."` / `--remove-label "..."`
- **關閉**：`gh issue close <編號> --comment "..."`

repo 由 `git remote -v` 判斷；在專案資料夾裡執行 `gh` 會自動抓到。

## Pull request 當作需求來源

**PRs as a request surface: no.**（改成 `yes` 的話，`/triage` 也會把外部的 PR 當成需求來分類。這是個人專題，維持 no。）

## 當 skill 說「publish to the issue tracker（發到 issue tracker）」

建立一個 GitHub issue。

## 當 skill 說「fetch the relevant ticket（讀相關的 ticket）」

照上面「讀 issue」的指令讀。

## Wayfinding（給 `/wayfinder` 用）

**map（總地圖）** 是一個 issue，底下的**子 issue** 就是一張張 ticket。

- **Map**：一個加上 `wayfinder:map` 標籤的 issue，內容寫 Notes／Decisions-so-far／Fog。`gh issue create --label wayfinder:map`
- **子 ticket**：用 GitHub 子 issue 連到 map（見上面「設成子 issue」）。不能用子 issue 時，在 map 內容加任務清單，子 issue 最上面寫 `Part of #<map編號>`。標籤：`wayfinder:<種類>`（`research`／`prototype`／`grilling`／`task`）。被認領後指派給負責的人。
- **擋住（Blocking）**：用 GitHub 內建的 issue 相依關係。加上的指令：`gh api --method POST repos/<owner>/<repo>/issues/<子編號>/dependencies/blocked_by -F issue_id=<擋住它的issue的資料庫id>`。資料庫 id 用 `gh api repos/<owner>/<repo>/issues/<n> --jq .id` 查（不是 `#編號`，也不是 `node_id`）。不能用時，在子 issue 最上面寫 `Blocked by: #<n>, #<n>`。擋住它的 issue 全部關閉，才算可以開始。
- **找下一張可以做的**：列出 map 底下還開著的子 issue，去掉被擋住的（`issue_dependencies_summary.blocked_by > 0`，或 `Blocked by` 那行還有開著的 issue）和已經有人認領的；照 map 裡的順序，第一張就是。
- **認領**：`gh issue edit <n> --add-assignee @me`，這是開工後第一個動作。
- **完成**：`gh issue comment <n> --body "<答案>"`，再 `gh issue close <n>`，最後在 map 的 Decisions-so-far 補一行重點和連結。
