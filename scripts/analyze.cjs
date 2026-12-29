/* Analyse a position or a game with the built-in engine.
   node scripts/analyze.cjs --fen "<FEN>" [--time 2000]
   node scripts/analyze.cjs --pgn game.pgn [--time 400]     (first game only, main line)
   Output is JSON. Scores are centipawns from White's point of view. */
const fs = require('fs'), E = require('./engine.js'), arg = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const white = (p, r) => p.t * r.score;
if (arg('fen')) {
  const f = arg('fen') === 'start' ? E.START : arg('fen'), e = E.validate(f); if (e) { console.error(e); process.exit(1); }
  const p = E.parse(f), s = E.status(p), r = E.think(f, { time: +arg('time') || 2000 });
  console.log(JSON.stringify({ fen: f, status: s, best: r.san, line: r.line, score: white(p, r), mateIn: r.mate || null, depth: r.depth }, null, 1));
} else if (arg('pgn')) {
  const text = fs.readFileSync(arg('pgn'), 'utf8').replace(/\r/g, ''), start = (text.match(/\[FEN "([^"]+)"\]/) || [])[1] || E.START;
  let body = text.replace(/^\[.*\]\s*$/gm, '').replace(/\{[^}]*\}|;.*$|\$\d+/gm, ' '); while (/\([^()]*\)/.test(body)) body = body.replace(/\([^()]*\)/g, ' ');
  body = body.split(/\s(?:1-0|0-1|1\/2-1\/2|\*)(?=\s|$)/)[0];
  const time = +arg('time') || 400, out = []; let p = E.parse(start), cur = E.think(start, { time });
  for (const tok of body.replace(/\d+\.+/g, ' ').split(/\s+/).filter(Boolean)) {
    const m = E.find(p, tok); if (m == null) { console.error(`無法解讀「${tok}」（第 ${p.n} 回合），之前的步數已分析`); break; }
    const san = E.san(p, m), a = E.after(p, m), st = E.status(a), next = E.think(E.fen(a), { time }), cap = x => Math.max(-1500, Math.min(1500, x));
    const loss = m === E.find(p, cur.uci || '') ? 0 : Math.max(0, cap(cur.score) + cap(next.score));
    out.push({ move: `${p.n}${p.t > 0 ? '.' : '...'} ${san}`, score: white(a, next), loss, verdict: loss > 250 ? 'blunder' : loss > 120 ? 'mistake' : loss > 60 ? 'inaccuracy' : 'ok', best: loss > 60 ? cur.san : undefined, refutation: loss > 120 ? next.line.slice(0, 3) : undefined, fen: loss > 60 ? E.fen(p) : undefined });
    p = a; cur = next; if (st.over) { out.push({ result: st }); break; }
  }
  console.log(JSON.stringify(out, null, 1));
} else console.log('用法：--fen "<FEN>" 或 --pgn <檔案>');
