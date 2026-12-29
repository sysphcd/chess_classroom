// Thin UCI wrapper around the npm "stockfish" package (dev only, never shipped in the app).
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
function locate() {
  const roots = [process.env.STOCKFISH_DIR, path.join(__dirname, '..', 'node_modules', 'stockfish', 'bin')].filter(Boolean);
  for (const r of roots) if (fs.existsSync(r)) { const f = fs.readdirSync(r).find(x => /lite-single\.js$/.test(x)); if (f) return path.join(r, f); }
  throw Error('找不到 Stockfish：請先在專案根目錄執行 npm install');
}
module.exports = function open() {
  const p = spawn(process.execPath, [locate()]); let buf = '', want = null, lines = [];
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); lines.push(l); if (want && l.startsWith(want[0])) { const w = want; want = null; w[1](lines); } } });
  const ask = (cmds, until) => new Promise(r => { lines = []; want = [until, r]; p.stdin.write(cmds.join('\n') + '\n'); });
  return {
    ready: () => ask(['uci', 'isready'], 'readyok'),
    /** -> [{cp, mate, pv:[uci]}] best first, from the side to move */
    async go(fen, depth = 12, multipv = 2) {
      const L = await ask([`setoption name MultiPV value ${multipv}`, `position fen ${fen}`, `go depth ${depth}`], 'bestmove'), out = {};
      for (const l of L) { const m = l.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/); if (m) out[m[1]] = { mate: m[2] === 'mate' ? +m[3] : 0, cp: m[2] === 'mate' ? Math.sign(+m[3]) * (100000 - Math.abs(m[3])) : +m[3], pv: m[4].split(' ') }; }
      return Object.keys(out).sort((a, b) => a - b).map(k => out[k]);
    },
    close: () => p.kill(),
  };
};
