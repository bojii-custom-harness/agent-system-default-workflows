# Agent System Default Workflows

此公開來源 repo 維護 Agent System 核准的 11 個 Default Workflow、三個產品自管 System Skills、不可變版本 tags、Release assets 與累加式 catalog，以及預先封裝的第三方 Runtime Skills。Workflow 與產品 bundle 以精確 SemVer 發布；本 repo 不負責 Agent System runtime Plugin／guard，也不在 runtime 解析 latest。

## 來源與範圍

- 首批內容取自 Agent System 已提交 baseline `7f5c7a56bce02501547e2933bbefd7f4a745f0b9`。
- 11 個 Workflow 的 ID、UUID、graph、資源與內容維持來源原貌，只把核准的內容版本標記改為 `2.0.0`。
- 三個產品 System Skills 為 `plugin-discovery`、`workflow-assembly`、`resource-authoring`；Skill 內容版本與 bundle 版本均為 `2.0.0`。
- 初版所有產品從 `2.0.0` 起始；後續各 Workflow 與 System Skills bundle 依自身 SemVer 獨立演進，不要求彼此版本相同。
- `system-skills/manifest.json` 保留已支援的舊版安裝內容 hash，並精確新增 `1.0.8`／`1.0.9` upgrade mappings。
- `runtime-skills.json` 封裝 `find-skills`、`skill-creator` 的完整原始檔、輔助檔案與授權，記錄 upstream repository／commit 及每個檔案的 SHA-256。Agent System 建置直接下載 JSON 並離線展開，不再執行 `npx skills add`。執行 `node scripts/sync-runtime-skills.mjs` 明確更新封裝，再以 `node --test test/runtime-skills.test.mjs` 驗證。此資產與三個產品 System Skills bundle 分開，不改變其權限契約。

## 需求

- Node.js 24 或更新版本
- Git

無第三方 npm dependencies。安裝 CLI 時可使用 `npm install`；固定安裝使用 `npm ci`。

## 檢查

```powershell
npm ci
npm run check
npm run validate
npm test
```

`npm test` 使用 Node 內建 test runner，涵蓋來源基線、Workflow／manifest validators、SemVer、Windows PowerShell 子程序、本機 bare Git tag 往返、發布冪等性、衝突拒絕及 catalog 併發／重試。

## CLI

```powershell
node .\bin\default-workflows.mjs catalog latest --output .\catalog.json
node .\bin\default-workflows.mjs download workflow-generator 2.0.0 --channel stable --catalog .\catalog.json --output .\workflow-generator.json
node .\bin\default-workflows.mjs list
node .\bin\default-workflows.mjs history workflow-generator
node .\bin\default-workflows.mjs history system-skills
node .\bin\default-workflows.mjs validate
node .\bin\default-workflows.mjs publish workflow-generator 2.0.0 --remote origin
node .\bin\default-workflows.mjs publish system-skills 2.0.0 --remote origin
```

`catalog latest` 從本 CLI 固定的公開來源取得並回傳完整 catalog，包含 stable 與 dev prerelease；原有的 `catalog`（不帶 selector）語法維持相容。`latest` 只表示抓取最新完整 catalog，不會選取 Workflow／System Skills 產品版本，也不會改變 `download` 的精確 SemVer 契約。部署環境的可見範圍由 Agent System backend 依 Compose release-channel 設定篩選。`download` 必須帶入產品 release 的 `--channel stable|dev`，再依 catalog 中完全相符的 ID、channel 與版本下載，並驗證 release metadata、大小、SHA-256 與內容身分後寫入 `--output`。可用 `--metadata-output` 額外保存已驗證 metadata；省略 `--catalog` 時，`download` 會先取得完整遠端 catalog。兩個命令都不安裝或切換 Agent System 版本。

`list` 顯示目前 source 版本、catalog 可取得版本與本機 Git tags；`history` 只列指定產品的明確 tag／catalog 版本。CLI 不推送 branch。`publish` 僅建立並推送一個精確 tag，絕不 force-update；已存在且指向相同 source commit／bytes 的 tag 可冪等重試，來源或內容不同則拒絕。

Workflow tag 格式為 `<workflow-id>-<SemVer>`，bundle tag 格式為 `system-skills-<SemVer>`。正式 SemVer 是 `stable`，含 prerelease 的 SemVer 是 `dev`。CLI 推送 tag 後，GitHub Actions 會讀取所有已推送的有效 tags，驗證並補完不可變 Release assets，再以有界 compare-and-swap 重試更新完整 `catalog.json`；同一 tag 與 catalog channel 必須符合 SemVer prerelease 標記。可在 Actions 對既有 tag 執行 `Publish Releases` workflow_dispatch 重試；流程會重新讀取既有 tag、Release 與 assets，不覆寫衝突內容。

## 發布契約

- 每個 Workflow Release 的主要 asset 為 `workflow-<id>-<version>.json`。
- System Skills bundle asset 為 `system-skills-<version>.json`，包含 manifest 及三份完整 UTF-8 `SKILL.md`。
- 每個 Release 另附 `release-metadata.json`，記錄 tag、source commit、channel、主要 asset URL、byte size 與 SHA-256。
- Catalog 僅保存精確 tag、kind／ID、SemVer/channel、source commit 與每個 Release asset 的公開 URL、大小、SHA-256；沒有 repo-wide latest。
- 相同 tag 的重跑會匿名讀回現有 asset 並比較完整 bytes／metadata；缺項可補齊，已存在但不符者 fail-closed。
- Catalog 更新採 Contents API SHA compare-and-swap，遇到並行更新會重新讀取 catalog／Release inventory 並有界重試，保留其他 entries。

## 來源檔案

- `workflows/`：12 個完整 Default Workflow JSON 與其受驗證 inventory manifest。`workflow-agent-bot-config` 是新增的 Agent Bot 配置草稿 Workflow，獨立版本從 `1.0.0` 開始，歷史 11 個來源 baseline 保持不變。
- `system-skills/`：三份產品 Skill 與 bundle manifest；不含第三方 runtime Skill 檔。
- `schemas/`：Workflow、System Skills manifest／bundle、source／baseline／inventory、Release metadata 與 catalog JSON Schema。
- `src/`：SemVer、source／schema validators、CLI、bundle／Release、GitHub API 與 catalog 同步實作。
- `.github/workflows/`：Node 24 CI 與 tag／Release／catalog pipeline。

## 安全界線

GitHub Actions 僅要求 `contents: write`，目標固定為本 repo；不接受 fork 上的發布。Release tags 不可覆寫，GitHub Releases 及 assets 不會刪除或替換。失敗時保留既有內容並回報錯誤，不會 fallback 至 latest 或其他 repo。
