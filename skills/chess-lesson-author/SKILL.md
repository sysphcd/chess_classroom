---
name: chess-lesson-author
description: 新增或修改西洋棋教室 app 的課程與規則手冊內容。使用者要加新課、改課文、補開局或殘局主題時使用。
---

# Chess lesson author

課程是資料，不需要改 app 程式碼。完成後把 `index.html` 交給使用者。

以下路徑都相對於專案根目錄（`scripts/`、`assets/`、`references/`、`skills/` 所在的那一層），指令也在那裡執行。

## 流程

1. 讀 `references/content-format.md`，再看 `assets/content/lessons.json` 同等級的一課當範例。
2. 寫課程：一課一個概念，2–4 個步驟，至少一個要動手的 task。課文 4 句以內，因為手機上文字在棋盤上方。
3. 兩種語言一起寫：中文放 `lessons.json`，英文放 `lessons.en.json`（英式拼字）。改規則則是 `rules.json` 與 `rules.en.json`。
4. 中文用語：繁體中文，棋子與術語保留英文（King、fork、pin）。
5. 驗證：`node scripts/validate-content.cjs`。有 `npm install` 過就加 `--stockfish`，確認教的走法真的好。
6. 建置：`node scripts/build.cjs`，打開 `index.html` 把新課走一遍。

## 規則

- 不要手算局面。每個 FEN 都要通過驗證，`WARN` 代表示範走法比最佳走法差，必須改掉，或在課文說明原因。
- 目前唯一可接受的 `WARN` 是 `b6#2`：刻意先教「擋」，下一步才教更好的「吃」。
- 已發布課程的 `id` 不要改，也不要重排步驟，否則使用者的進度會對不上。新課用新的 `id`。
- 同一步有多個好走法時，`line` 用陣列列出，例如 `["g6","Qe7"]`。
- 不要抄書本或網站的課文與註解。
