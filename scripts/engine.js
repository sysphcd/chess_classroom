/* Chess rules engine + small alpha-beta AI. No dependencies.
   Runs in the browser (global ChessEngine), in a Web Worker, and in Node (module.exports).
   Squares: 0=a8 ... 7=h8 ... 63=h1. Pieces: P1 N2 B3 R4 Q5 K6, white positive, black negative.
   Moves are ints: from | to<<6 | promo<<12 | flag<<15  (flag 1=en passant, 2=castle, 3=double push). */
(function (root) {
  'use strict';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const CH = '.PNBRQK', VAL = [0, 100, 320, 330, 500, 900, 0], MATE = 100000;
  const name = s => 'abcdefgh'[s & 7] + (8 - (s >> 3));
  const idx = n => 'abcdefgh'.indexOf(n[0]) + (8 - +n[1]) * 8;
  const from = m => m & 63, to = m => (m >> 6) & 63, promo = m => (m >> 12) & 7, flag = m => (m >> 15) & 3;
  const mk = (f, t, p, fl) => f | t << 6 | p << 12 | fl << 15;

  // ---- precomputed tables
  const KN = [], KG = [], RAY = [], PST = [[], [], [], [], [], [], [], []];
  const DIR = [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (let s = 0; s < 64; s++) {
    const x = s & 7, y = s >> 3, ok = (a, b) => a >= 0 && a < 8 && b >= 0 && b < 8;
    KN[s] = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]].filter(d => ok(x + d[0], y + d[1])).map(d => s + d[0] + d[1] * 8);
    KG[s] = DIR.filter(d => ok(x + d[0], y + d[1])).map(d => s + d[0] + d[1] * 8);
    RAY[s] = DIR.map(d => { const r = []; let a = x + d[0], b = y + d[1]; while (ok(a, b)) { r.push(a + b * 8); a += d[0]; b += d[1]; } return r; });
    const d = Math.abs(2 * x - 7) + Math.abs(2 * y - 7), rk = 7 - y;
    PST[1][s] = [0, 0, 4, 12, 24, 45, 85, 0][rk] + ((x === 3 || x === 4) ? (rk === 1 ? -18 : rk === 3 ? 16 : rk === 2 ? 4 : 0) : 0);
    PST[2][s] = 30 - 5 * d - (rk === 0 ? 8 : 0);
    PST[3][s] = 16 - 2 * d - (rk === 0 ? 8 : 0);
    PST[4][s] = (rk === 6 ? 18 : 0) + ((x === 3 || x === 4) ? 5 : 0);
    PST[5][s] = 6 - d;
    PST[6][s] = rk === 0 ? (x === 6 || x === 2 || x === 1 ? 28 : x === 7 || x === 0 ? 18 : x === 4 ? 0 : -8) : -25 * rk;
    PST[7][s] = 24 - 4 * d; // king, endgame
  }
  const CM = new Array(64).fill(15); CM[60] = 12; CM[63] = 14; CM[56] = 13; CM[4] = 3; CM[7] = 11; CM[0] = 7;

  // ---- FEN
  function parse(fen) {
    const p = fen.trim().split(/\s+/), b = new Array(64).fill(0), rows = p[0].split('/');
    if (rows.length !== 8) throw Error('FEN 需要 8 個 rank');
    rows.forEach((r, y) => {
      let x = 0;
      for (const c of r) {
        if (/[1-8]/.test(c)) { x += +c; continue; }
        const k = CH.indexOf(c.toUpperCase());
        if (k < 1 || x > 7) throw Error('FEN 棋盤欄位無效：' + r);
        b[y * 8 + x++] = c === c.toUpperCase() ? k : -k;
      }
      if (x !== 8) throw Error('FEN 這一列不是 8 格：' + r);
    });
    if (p[1] && !/^[wb]$/.test(p[1])) throw Error('FEN 輪走方必須是 w 或 b');
    let c = 0; const cs = p[2] || '-';
    if (cs.includes('K') && b[60] === 6 && b[63] === 4) c |= 1;
    if (cs.includes('Q') && b[60] === 6 && b[56] === 4) c |= 2;
    if (cs.includes('k') && b[4] === -6 && b[7] === -4) c |= 4;
    if (cs.includes('q') && b[4] === -6 && b[0] === -4) c |= 8;
    const t = p[1] === 'b' ? -1 : 1;
    let ep = /^[a-h][36]$/.test(p[3] || '') ? idx(p[3]) : -1;
    if (ep >= 0 && (b[ep] || b[ep + 8 * t] !== -t || (ep >> 3) !== (t > 0 ? 2 : 5))) ep = -1;
    return { b, t, c, ep, h: +p[4] || 0, n: +p[5] || 1, k: [b.indexOf(-6), 0, b.indexOf(6)] };
  }
  function board(pos) {
    let o = '';
    for (let y = 0; y < 8; y++) {
      let e = 0;
      for (let x = 0; x < 8; x++) {
        const v = pos.b[y * 8 + x];
        if (!v) { e++; continue; }
        if (e) { o += e; e = 0; }
        o += v > 0 ? CH[v] : CH[-v].toLowerCase();
      }
      if (e) o += e; if (y < 7) o += '/';
    }
    return o;
  }
  const rights = c => ((c & 1 ? 'K' : '') + (c & 2 ? 'Q' : '') + (c & 4 ? 'k' : '') + (c & 8 ? 'q' : '')) || '-';
  const fen = p => `${board(p)} ${p.t > 0 ? 'w' : 'b'} ${rights(p.c)} ${p.ep < 0 ? '-' : name(p.ep)} ${p.h} ${p.n}`;
  // Repetition key: en passant only counts when the capture is really legal (FIDE 9.2.3).
  const key = p => `${board(p)} ${p.t} ${p.c} ${p.ep >= 0 && legal(p).some(m => flag(m) === 1) ? p.ep : '-'}`;
  function validate(f) {
    let p; try { p = parse(f); } catch (e) { return e.message; }
    const cnt = v => p.b.filter(x => x === v).length;
    if (cnt(6) !== 1 || cnt(-6) !== 1) return '雙方必須各有一個 King';
    if (p.b.some((v, s) => Math.abs(v) === 1 && (s < 8 || s > 55))) return 'Pawn 不能在第 1 或第 8 列';
    if (attacked(p.b, p.k[1 - p.t], p.t)) return '不輪走的一方正被將軍，局面不合法';
    return '';
  }

  // ---- move generation
  function attacked(b, s, by) {
    if (s < 0) return false;
    const x = s & 7, y = s >> 3, py = y + by; // white pawns attack upward (toward index 0)
    if (py >= 0 && py < 8) { if (x > 0 && b[py * 8 + x - 1] === by) return true; if (x < 7 && b[py * 8 + x + 1] === by) return true; }
    for (const q of KN[s]) if (b[q] === 2 * by) return true;
    for (const q of KG[s]) if (b[q] === 6 * by) return true;
    for (let d = 0; d < 8; d++) for (const q of RAY[s][d]) {
      const v = b[q] * by; if (!v) continue;
      if (v === 5 || v === (d < 4 ? 4 : 3)) return true; break;
    }
    return false;
  }
  const inCheck = p => attacked(p.b, p.k[1 + p.t], -p.t);
  function pseudo(p, capsOnly) {
    const { b, t } = p, out = [];
    const pawn = (f, q, fl) => { if (q < 8 || q > 55) { out.push(mk(f, q, 5, 0)); if (!capsOnly) out.push(mk(f, q, 4, 0), mk(f, q, 3, 0), mk(f, q, 2, 0)); } else out.push(mk(f, q, 0, fl)); };
    for (let s = 0; s < 64; s++) {
      const v = b[s] * t; if (v <= 0) continue;
      if (v === 1) {
        const q = s - 8 * t, x = s & 7;
        if (q < 0 || q > 63) continue;
        if (!b[q] && (!capsOnly || q < 8 || q > 55)) { pawn(s, q, 0); if (!capsOnly && (s >> 3) === (t > 0 ? 6 : 1) && !b[q - 8 * t]) out.push(mk(s, q - 8 * t, 0, 3)); }
        if (x > 0) { if (b[q - 1] * t < 0) pawn(s, q - 1, 0); else if (q - 1 === p.ep) pawn(s, q - 1, 1); }
        if (x < 7) { if (b[q + 1] * t < 0) pawn(s, q + 1, 0); else if (q + 1 === p.ep) pawn(s, q + 1, 1); }
      } else if (v === 2 || v === 6) {
        for (const q of (v === 2 ? KN : KG)[s]) { const w = b[q] * t; if (w < 0 || (!w && !capsOnly)) out.push(mk(s, q, 0, 0)); }
        if (v === 6 && !capsOnly && s === (t > 0 ? 60 : 4)) {
          const r = t > 0 ? p.c & 3 : p.c >> 2;
          if (r && !attacked(b, s, -t)) {
            if (r & 1 && !b[s + 1] && !b[s + 2] && !attacked(b, s + 1, -t)) out.push(mk(s, s + 2, 0, 2));
            if (r & 2 && !b[s - 1] && !b[s - 2] && !b[s - 3] && !attacked(b, s - 1, -t)) out.push(mk(s, s - 2, 0, 2));
          }
        }
      } else for (let d = v === 3 ? 4 : 0; d < (v === 4 ? 4 : 8); d++) for (const q of RAY[s][d]) {
        const w = b[q] * t; if (w > 0) break;
        if (w < 0 || !capsOnly) out.push(mk(s, q, 0, 0)); if (w) break;
      }
    }
    return out;
  }
  function make(p, m) {
    const { b, t } = p, f = m & 63, q = (m >> 6) & 63, pr = (m >> 12) & 7, fl = m >> 15, v = b[f];
    const u = [m, b[q], p.c, p.ep, p.h];
    p.h = (v === t || b[q]) ? 0 : p.h + 1;
    b[q] = pr ? pr * t : v; b[f] = 0;
    if (v === 6 * t) p.k[1 + t] = q;
    if (fl === 1) b[q + 8 * t] = 0;
    else if (fl === 2) { if (q > f) { b[q - 1] = b[q + 1]; b[q + 1] = 0; } else { b[q + 1] = b[q - 2]; b[q - 2] = 0; } }
    p.ep = fl === 3 ? q + 8 * t : -1; p.c &= CM[f] & CM[q];
    if (t < 0) p.n++; p.t = -t; return u;
  }
  function unmake(p, u) {
    const m = u[0], f = m & 63, q = (m >> 6) & 63, fl = m >> 15, t = p.t = -p.t, b = p.b;
    if (t < 0) p.n--;
    b[f] = (m >> 12) & 7 ? t : b[q]; b[q] = u[1]; p.c = u[2]; p.ep = u[3]; p.h = u[4];
    if (b[f] === 6 * t) p.k[1 + t] = f;
    if (fl === 1) b[q + 8 * t] = -t;
    else if (fl === 2) { if (q > f) { b[q + 1] = b[q - 1]; b[q - 1] = 0; } else { b[q - 2] = b[q + 1]; b[q + 1] = 0; } }
  }
  const safe = p => !attacked(p.b, p.k[1 - p.t], p.t); // the side that just moved is not in check
  function legal(p) { return pseudo(p).filter(m => { const u = make(p, m), ok = safe(p); unmake(p, u); return ok; }); }
  const after = (p, m) => { const q = { ...p, b: p.b.slice(), k: p.k.slice() }; make(q, m); return q; };
  function perft(p, d) { if (!d) return 1; let n = 0; for (const m of pseudo(p)) { const u = make(p, m); if (safe(p)) n += perft(p, d - 1); unmake(p, u); } return n; }

  // ---- notation
  const uci = m => name(from(m)) + name(to(m)) + (promo(m) ? CH[promo(m)].toLowerCase() : '');
  function san(p, m) {
    const f = from(m), q = to(m), v = Math.abs(p.b[f]); let s;
    if (flag(m) === 2) s = q > f ? 'O-O' : 'O-O-O';
    else {
      const cap = p.b[q] || flag(m) === 1;
      if (v === 1) s = (cap ? name(f)[0] + 'x' : '') + name(q) + (promo(m) ? '=' + CH[promo(m)] : '');
      else {
        const o = legal(p).filter(z => to(z) === q && from(z) !== f && p.b[from(z)] === p.b[f]).map(from);
        const dis = !o.length ? '' : !o.some(z => (z & 7) === (f & 7)) ? name(f)[0] : !o.some(z => z >> 3 === f >> 3) ? name(f)[1] : name(f);
        s = CH[v] + dis + (cap ? 'x' : '') + name(q);
      }
    }
    const a = after(p, m); return s + (inCheck(a) ? (legal(a).length ? '+' : '#') : '');
  }
  function find(p, text) { // accepts SAN or UCI
    const c = s => s.replace(/[+#!?]/g, '').replace(/0/g, 'O'), L = legal(p);
    return L.find(m => uci(m) === text) ?? L.find(m => c(san(p, m)) === c(text));
  }

  // ---- game state
  function insufficient(p) {
    const w = []; let ok = true;
    p.b.forEach((v, s) => { const a = Math.abs(v); if (!a || a === 6) return; if (a === 1 || a > 3) ok = false; w.push([a, (s + (s >> 3)) & 1]); });
    return ok && (w.length < 2 || w.every(z => z[0] === 3 && z[1] === w[0][1]));
  }
  /** keys = repetition keys of every position so far, current one included */
  function status(p, keys) {
    const moves = legal(p).length, check = inCheck(p), rep = keys ? keys.filter(k => k === keys[keys.length - 1]).length : 1;
    if (!moves) return check ? { over: true, type: 'checkmate', winner: -p.t, check } : { over: true, type: 'stalemate', winner: 0 };
    if (insufficient(p)) return { over: true, type: 'insufficient', winner: 0 };
    if (rep >= 5) return { over: true, type: 'fivefold', winner: 0 };
    if (p.h >= 150) return { over: true, type: '75move', winner: 0 };
    return { over: false, check, claim: rep >= 3 ? 'threefold' : p.h >= 100 ? '50move' : '' };
  }

  // ---- evaluation and search
  function evaluate(p) {
    let s = 0, np = 0, wk = 0, bk = 0, wb = 0, bb = 0, wm = 0, bm = 0; const b = p.b;
    for (let i = 0; i < 64; i++) {
      const v = b[i]; if (!v) continue;
      if (v > 0) { if (v === 6) wk = i; else { s += VAL[v] + PST[v][i]; wm += VAL[v]; if (v > 1) np += VAL[v]; if (v === 3) wb++; } }
      else { if (v === -6) bk = i; else { s -= VAL[-v] + PST[-v][i ^ 56]; bm += VAL[-v]; if (v < -1) np += VAL[-v]; if (v === -3) bb++; } }
    }
    const e = Math.max(0, Math.min(1, (3400 - np) / 2400));
    s += (PST[6][wk] - PST[6][bk ^ 56]) * (1 - e) + (PST[7][wk] - PST[7][bk]) * e;
    if (wb > 1) s += 30; if (bb > 1) s -= 30;
    if ((!bm && wm >= 500) || (!wm && bm >= 500)) { // mop-up: drive the bare king to the edge
      const L = bm ? wk : bk, dist = Math.abs((wk & 7) - (bk & 7)) + Math.abs((wk >> 3) - (bk >> 3)), cd = Math.abs(2 * (L & 7) - 7) + Math.abs(2 * (L >> 3) - 7);
      s += (bm ? -1 : 1) * (cd * 12 + (14 - dist) * 8);
    }
    return s * p.t;
  }
  const STOP = {};
  function analyze(f, opt) {
    const o = Object.assign({ time: 800, depth: 20, noise: 0, avoid: null }, opt), p = parse(f), end = Date.now() + o.time;
    let nodes = 0; const kill = [], hist = new Int32Array(4096);
    const order = (L, ply, first) => {
      const sc = L.map(m => { if (m === first) return 1e9; const c = p.b[(m >> 6) & 63]; return c ? 1e6 + VAL[Math.abs(c)] * 10 - VAL[Math.abs(p.b[m & 63])] : (m >> 12) & 7 ? 9e5 : kill[ply] === m ? 8e5 : hist[m & 4095]; });
      return L.map((m, i) => i).sort((a, b) => sc[b] - sc[a]).map(i => L[i]);
    };
    const tick = () => { if (!(++nodes & 1023) && Date.now() > end) throw STOP; };
    function q(a, B, ply) {
      tick(); const e = evaluate(p); if (e >= B || ply > 40) return e; if (e > a) a = e;
      for (const m of order(pseudo(p, true), 99)) {
        const u = make(p, m); if (!safe(p)) { unmake(p, u); continue; }
        let v; try { v = -q(-B, -a, ply + 1); } finally { unmake(p, u); }
        if (v >= B) return v; if (v > a) a = v;
      }
      return a;
    }
    function ab(d, a, B, ply, pv) {
      tick(); pv.length = 0; if (p.h >= 100) return 0;
      const chk = inCheck(p); if (chk && ply < 24) d++; if (d <= 0) return q(a, B, ply);
      let n = 0;
      for (const m of order(pseudo(p), ply)) {
        const quiet = !p.b[(m >> 6) & 63], u = make(p, m); if (!safe(p)) { unmake(p, u); continue; } n++;
        const line = []; let v; try { v = -ab(d - 1, -B, -a, ply + 1, line); } finally { unmake(p, u); }
        if (v > a) { a = v; pv.length = 0; pv.push(m, ...line); }
        if (a >= B) { if (quiet) { kill[ply] = m; hist[m & 4095] += d * d; } return a; }
      }
      return n ? a : chk ? ply - MATE : 0;
    }
    let root = legal(p); if (!root.length) return { best: null, score: inCheck(p) ? -MATE : 0, line: [], depth: 0 };
    let res = { best: root[0], score: 0, line: [root[0]], depth: 0 };
    try {
      for (let d = 1; d <= o.depth; d++) {
        let a = -Infinity, best = null; root = order(root, 0, res.best);
        for (const m of root) {
          const u = make(p, m), line = []; let v;
          try { v = (o.avoid && o.avoid.includes(key(p))) ? 0 : -ab(d - 1, -Infinity, o.noise ? Infinity : -a, 1, line); } finally { unmake(p, u); }
          if (o.noise && Math.abs(v) < MATE / 2) v += (Math.random() - .5) * 2 * o.noise;
          if (v > a) { a = v; best = { best: m, score: v, line: [m, ...line], depth: d }; if (!o.noise && d > 1) res = best; }
        }
        res = best; if (Math.abs(res.score) > MATE - 100) break;
      }
    } catch (e) { if (e !== STOP) throw e; }
    return res;
  }
  /** One-call helper for the worker and CLI: returns readable data, score from the mover's side. */
  function think(f, opt) {
    const r = analyze(f, opt); let p = parse(f); const line = [];
    for (const m of r.line) { line.push(san(p, m)); p = after(p, m); }
    return { uci: r.best == null ? null : uci(r.best), san: line[0], line, score: Math.round(r.score), depth: r.depth, mate: Math.abs(r.score) > MATE - 100 ? Math.ceil((MATE - Math.abs(r.score)) / 2) : 0 };
  }
  const LEVELS = { beginner: { depth: 1, noise: 130, time: 500 }, intermediate: { depth: 2, noise: 35, time: 1200 }, advanced: { depth: 20, noise: 0, time: 1500 } };
  const api = { START, CH, VAL, MATE, LEVELS, name, idx, from, to, promo, flag, parse, fen, key, validate, attacked, inCheck, legal, after, perft, uci, san, find, insufficient, status, evaluate, analyze, think };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ChessEngine = api;
})(typeof self !== 'undefined' ? self : this);
