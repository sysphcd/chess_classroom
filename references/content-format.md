# 內容格式

## lessons.json

    {"id":"b1","level":"beginner","title":"...","steps":[Step, ...]}

Step：

| 欄位 | 說明 |
|---|---|
| t | 課文（純文字） |
| fen | FEN，或 `"start"` |
| marks | 標示的格子，如 `["e4"]` |
| arrows | 箭頭，如 `["f1b5"]` |
| task | 可省略；省略時可自由點棋子看走法 |

task 依 `k` 分五種：

| k | 欄位 |
|---|---|
| line | `line`：SAN 陣列，奇數項使用者走、偶數項自動回應；元素可為陣列代表多個正解。`hint`、`say`（每個使用者走法一句，可為空字串） |
| stars | `sq`：要吃的星星，`max`：最少步數（驗證腳本會算） |
| tap | `sq`：依序點的格子 |
| quiz | `opts`、`a`（正解索引，從 0 起）、`why` |
| play | 對引擎實戰，`goal`：`mate` 或 `promote`，`max`：建議步數 |

輪走方就是使用者，棋盤會自動轉向。

## 英文版

`lessons.en.json` 以課程 `id` 為 key，只放文字：`title` 與 `steps`（`t`、`hint`、`say`、`opts`、`why`）。局面、走法與答案索引一律取自 `lessons.json`，`opts` 順序必須相同。
`rules.en.json` 與 `rules.json` 同順序、同條目數。驗證腳本會檢查兩種語言是否對齊。

介面文字在 `scripts/app.js`，用 `tr(中文, 英文)` 成對撰寫。

## puzzles.json

每題一筆：`id`、`level`、`theme`（m1、m2、m3、hang、fork、deep）、`fen`、`line`（SAN，最後一步必須是解題者走的）。`hang` 另需 `target`，`fork` 另需 `targets`，值為格子名稱。

## rules.json

`t` 標題、`g` 分組（同組要相鄰）、`b` 條列陣列、`fen` 可省略。
