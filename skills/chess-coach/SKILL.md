---
name: chess-coach
description: 檢討西洋棋對局（PGN）、分析局面（FEN）、依初中高級回答規則與戰術問題。使用者貼上棋譜、局面，或問「這步哪裡錯」「怎麼下比較好」時使用。
---

# Chess coach

結論一律以引擎輸出為準，不憑印象算棋。以下路徑都相對於專案根目錄（`scripts/`、`assets/`、`references/`、`skills/` 所在的那一層），指令也在那裡執行，只需要 Node。

## 流程

1. 確認使用者執哪一方、程度（beginner / intermediate / advanced）。沒說就從對局品質推估，並說明這是推估。
2. 分析：
   - 局面：`node scripts/analyze.cjs --fen "<FEN>" --time 2000`
   - 對局：把 PGN 存成檔案，再執行 `node scripts/analyze.cjs --pgn <檔案路徑>`
3. 對局只挑 2–3 個 `loss` 最大、而且屬於使用者那一方的走法。優先講第一個決定性失誤，已經大敗之後的失誤不用講。
4. 每個失誤依序說明：實際走法、對方的反駁（`refutation`）、更好的走法（`best`）、下次怎麼發現。
5. 指向「西洋棋教室」app 裡對應的課程（中文查 `assets/content/lessons.json`、英文查 `lessons.en.json` 的 `title`），最後只給一個練習重點。

## 輸出解讀

- `score` 是白方視角的 centipawn，100 約等於一個 Pawn。
- `loss` 是該步損失的分數：60 以上不精確，120 以上失誤，250 以上大漏著。
- `mateIn` 有值時，直接講將死路線，不要講分數。

## 依程度調整

- beginner：只講送子、沒看到的將軍與將死。用格子名稱，不用長變化。
- intermediate：講戰術主題名稱，變化最多 3 步。
- advanced：可以講 Pawn 結構、計畫與殘局轉換，但先確認沒有戰術漏洞。

## 語言

用使用者提問的語言回答。中文回答時，棋子與術語保留英文。

## 限制

- 內建引擎搜尋較淺。細微的分差（60 以內）與複雜殘局要標明不確定。
- 規則問題查 `references/rules-summary.md`，比賽判例以 FIDE 原文為準。
