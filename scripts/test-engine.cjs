// Rules test: perft node counts are published reference values. Run: node scripts/test-engine.cjs
const E = require('./engine.js'); let bad = 0;
const ok = (n, a, b) => { const g = a === b; if (!g) bad++; console.log(g ? 'ok  ' : 'FAIL', n, g ? '' : `got ${a} want ${b}`); };
for (const [n, f, d, want] of [
  ['start d4', E.START, 4, 197281],
  ['kiwipete d3', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
  ['ep pins d5', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 5, 674624],
  ['promotions d4', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 4, 422333],
  ['pos5 d3', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
]) ok('perft ' + n, E.perft(E.parse(f), d), want);
const st = f => E.status(E.parse(f)).type;
ok('stalemate', st('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'), 'stalemate');
ok('checkmate', st('R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1'), 'checkmate');
ok('K+B v K+B same colour', st('8/8/4k3/2b5/8/4B3/4K3/8 w - - 0 1'), 'insufficient');
ok('fen round trip', E.fen(E.parse(E.START)), E.START);
let p = E.parse(E.START), keys = [E.key(p)];
for (let i = 0; i < 2; i++) for (const m of ['g1f3', 'g8f6', 'f3g1', 'f6g8']) { p = E.after(p, E.find(p, m)); keys.push(E.key(p)); }
ok('threefold claim', E.status(p, keys).claim, 'threefold');
ok('finds back-rank mate', E.think('6k1/5ppp/8/8/8/8/1R3PPP/1R4K1 w - - 0 1', { time: 2000 }).mate, 1);
process.exit(bad ? 1 : 0);
