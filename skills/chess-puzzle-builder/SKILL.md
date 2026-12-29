---
name: chess-puzzle-builder
description: 為西洋棋教室 app 產生、檢查或擴充練習題。使用者要更多題目、特定主題或難度的題目時使用。
---

# Chess puzzle builder

題目由弱引擎自我對弈產生，再由 Stockfish 確認只有一個明顯最佳解。完成後把 `index.html` 交給使用者。

以下路徑都相對於專案根目錄（`scripts/`、`assets/`、`references/`、`skills/` 所在的那一層），指令也在那裡執行。

## 流程

1. 第一次使用先執行 `npm install`（安裝 Stockfish，僅開發用）。
2. 擴充：`node scripts/mine-puzzles.cjs 12 --append`。數字是每級新增題數，請用偶數。不加 `--append` 會整份覆蓋，使用者的解題紀錄也會對不上。
3. 驗證：`node scripts/validate-content.cjs --stockfish`
4. 建置：`node scripts/build.cjs`

## 主題

| theme | 等級 | 條件 |
|---|---|---|
| m1 | beginner | 唯一的一步殺 |
| hang | beginner | 白吃沒保護的棋子 |
| m2 | intermediate | 兩步殺，每步唯一 |
| fork | intermediate | 同時攻擊兩個以上目標，最後得子 |
| m3 | advanced | 三步殺 |
| deep | advanced | 第一步不吃子，之後得子 |

## 手動出題

在 `assets/content/puzzles.json` 加一筆：`id`、`level`、`theme`、`fen`、`line`（SAN，最後一步必須是解題者走的）。`hang` 另需 `target`，`fork` 另需 `targets`。一樣要跑第 3 步。

如果使用者指定的主題產不出來，直接說明，不要用不合格的題目充數。
