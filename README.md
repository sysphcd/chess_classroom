# Chess classroom / 西洋棋教室

A bilingual (English and Traditional Chinese) app that teaches chess, from how the pieces move to rook endings. It runs from one HTML file with no server, account or installation.

[中文說明](#中文說明)

| Lessons | Puzzles |
|---|---|
| ![Collecting stars with a knight, then learning forks](assets/demo/lessons.gif) | ![Solving a mate in two and a fork](assets/demo/puzzles.gif) |
| **Play** | **Rules** |
| ![Playing the beginner opponent with coach comments](assets/demo/play.gif) | ![Browsing and searching the rules](assets/demo/rules.gif) |

## Features

- **Three levels:** beginner, intermediate and advanced. The level sets the lessons, the puzzles and the strength of the computer opponent.
- **Lessons:** 32 interactive lessons (12 / 10 / 10), covering rules, tactics, openings and endings.
- **Puzzles:** 36 puzzles, 12 per level.
- **Play:** play against the computer at three strengths. Includes hints, undo, coach comments, a position editor, and FEN / PGN support.
- **Rules:** a searchable rule book and glossary, summarised from the FIDE Laws of Chess (2023).
- **Progress:** your place in each level, solved puzzles and current game are saved in the browser.

## Quick start

    git clone https://github.com/sysphcd/chess_classroom.git

Open `index.html` in a browser. Use the button on the right of the tab bar to switch language.

## Project structure

    index.html      The built app, in one file
    assets/         Styles, HTML template, piece artwork, demo GIFs, and lesson, puzzle and rule content
    scripts/        Rules engine, app code, build, tests and analysis tools
    references/     Rules summary, sources and content format
    skills/         Claude skills, each in skills/<name>/SKILL.md

## Development

The scripts need Node.js. Edit the files in `assets/` and `scripts/`, not `index.html`, then rebuild.

| Command | What it does |
|---|---|
| `npm run build` | Rebuilds `index.html` |
| `npm test` | Tests the rules engine and checks every lesson and puzzle |
| `npm run analyze -- --fen "<FEN>"` | Analyses a position |
| `npm run analyze -- --pgn game.pgn` | Finds the mistakes in a game |
| `npm install` | Installs Stockfish, needed only for the two commands below |
| `npm run mine -- 12 --append` | Adds 12 new puzzles per level |
| `node scripts/validate-content.cjs --stockfish` | Also checks the taught moves with Stockfish |

Lesson text lives in `assets/content/lessons.json` (Chinese) and `lessons.en.json` (English). Keep both in step: `npm test` fails if one is missing. See [the content format](references/content-format.md).

## Claude skills

| Skill | Use it to |
|---|---|
| `chess-coach` | Review a game or a position |
| `chess-lesson-author` | Add or edit lessons and rules |
| `chess-puzzle-builder` | Create and check puzzles |

The skills share the `scripts/`, `assets/` and `references/` folders in the project root. For Claude Code to load them automatically, copy the folders inside `skills/` to `.claude/skills/` in this project.

## Known limits

- Progress stays in one browser and does not sync between devices.
- The computer's strength has not been measured as an Elo rating.
- There is no chess clock.
- Fonts load from Google Fonts. Offline, the app uses system fonts.

## Security

The app needs no API keys or passwords. `.gitignore` excludes common credential files, but it cannot spot a secret pasted into another file, so check your changes before you commit.

## License

[MIT](LICENSE). Stockfish is an optional development tool with its own licence. It is not included in this repository or in the app.

---

## 中文說明

中英雙語的西洋棋教學 app，從棋子走法教到 Rook 殘局。只有一個 HTML 檔，不需要伺服器、帳號或安裝。

**功能**

- 三個等級：初級、中級、高級，決定課程、題目和電腦對手的強度
- 課程：32 課互動教學（12／10／10）
- 練習：36 題，每級 12 題
- 對弈：對手是三種強度的電腦 AI，有提示、悔棋、教練點評、自訂局面、FEN／PGN
- 規則：可搜尋的規則手冊與術語表，依 FIDE 2023 版規則整理
- 進度：每個等級的位置、已解題目和進行中的棋局都存在瀏覽器裡

**使用**：下載後用瀏覽器打開 `index.html`，分頁列右邊可以切換語言。

**開發**：需要 Node.js。修改 `assets/` 或 `scripts/` 的檔案（不要直接改 `index.html`），再執行 `npm run build` 和 `npm test`。中英文課文要一起改。其他指令見上方表格。

**Skills**：`chess-coach` 檢討對局、`chess-lesson-author` 新增課程、`chess-puzzle-builder` 產生題目。三個 skill 共用根目錄的檔案，要在這個專案裡使用。

**限制**：進度不會跨裝置同步、電腦強度沒有測過 Elo、沒有棋鐘。

**授權**：[MIT](LICENSE)。Stockfish 是選用的開發工具，有自己的授權，不包含在這個 repo 或 app 裡。
