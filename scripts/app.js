{
'use strict';
const E = ChessEngine, $ = id => document.getElementById(id), C = JSON.parse($('content').textContent);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const LV = [['beginner', '初級', 'Beginner'], ['intermediate', '中級', 'Intermediate'], ['advanced', '高級', 'Advanced']], TABS = [['learn', '課程', 'Lessons'], ['puzzle', '練習', 'Puzzles'], ['play', '對弈', 'Play'], ['rules', '規則', 'Rules']];
const tr = (zh, en) => S.lang === 'en' ? en : zh, pick = r => tr(r[1], r[2]), lvl = () => pick(LV.find(x => x[0] === S.level));
// English lessons reuse the positions and moves of the Chinese ones; only the text differs.
const LES = { zh: C.lessons, en: C.lessons.map(l => ({ ...l, title: C.lessonsEn[l.id].title, steps: l.steps.map((s, i) => { const { t, ...k } = C.lessonsEn[l.id].steps[i]; return { ...s, t, task: s.task && { ...s.task, ...k } }; }) })) };
const PN = ['', 'Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King'], side = t => t > 0 ? tr('白方', 'White') : tr('黑方', 'Black'), sideS = t => tr(side(t).slice(0, 1), side(t)), fenOf = f => f === 'start' ? E.START : f;
const KEY = 'chess-coach-v1', calm = matchMedia('(prefers-reduced-motion:reduce)');

// ---------- saved state
const S = { lang: 'zh', level: 'beginner', tab: 'learn', at: {}, st: {}, solved: {}, pz: {}, q: '', coach: true, game: { start: E.START, moves: [], mode: 'w', end: null } };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* first visit or storage blocked */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* works without storage */ } };
let run = 0; // changes whenever the view changes, so late timers and engine answers are dropped
const later = (ms, f) => { const r = run; setTimeout(() => r === run && f(), ms); };

// ---------- engine worker (falls back to the main thread)
let worker = null, wid = 0; const wait = {};
try {
  worker = new Worker(URL.createObjectURL(new Blob([$('engine').textContent + ';onmessage=e=>postMessage({id:e.data.id,r:ChessEngine.think(e.data.fen,e.data.opt)})'], { type: 'text/javascript' })));
  worker.onmessage = e => { wait[e.data.id]?.[0](e.data.r); delete wait[e.data.id]; };
  worker.onerror = () => { worker = null; for (const k in wait) { const [r, f, o] = wait[k]; delete wait[k]; r(E.think(f, o)); } };
} catch (e) { worker = null; }
const think = (fen, opt) => new Promise(r => { if (!worker) return setTimeout(() => r(E.think(fen, opt)), 30); const id = ++wid; wait[id] = [r, fen, opt]; worker.postMessage({ id, fen, opt }); });

// ---------- board
const piece = v => `<svg class="pc ${v > 0 ? 'w' : 'b'}" aria-hidden="true"><use href="#p${Math.abs(v)}"/></svg>`;
class Board {
  /* o: {pos, flip, last, marks, arrows, stars, mode:'move'|'look'|'tap'|'off', sides:[1,-1], onMove, onTap, anim} */
  constructor(el) {
    this.el = document.createElement('div'); this.el.className = 'board'; this.el.setAttribute('role', 'group'); el.append(this.el); this.sel = -1; this.o = {};
    this.el.addEventListener('pointerdown', e => this.down(e)); this.el.addEventListener('click', e => this.click(e)); this.el.addEventListener('keydown', e => this.keys(e));
  }
  set(o) { this.o = o; this.sel = -1; this.draw(); if (o.anim && o.last && !calm.matches) this.slide(o.last); }
  can(s) { const v = this.o.pos.b[s]; return v && (this.o.mode === 'look' || (this.o.mode === 'move' && Math.sign(v) === this.o.pos.t && (this.o.sides || [1, -1]).includes(Math.sign(v)))); }
  dests(s) { if (s < 0) return []; const p = { ...this.o.pos, b: this.o.pos.b.slice(), k: this.o.pos.k.slice() }, t = Math.sign(p.b[s]); if (t !== p.t) { p.t = t; p.ep = -1; } return E.legal(p).filter(m => E.from(m) === s); }
  draw() {
    const { pos, flip, last = [], marks = [], arrows = [], stars = [], mode } = this.o, ds = this.dests(this.sel).map(E.to), chk = pos.k[1 + pos.t] >= 0 && E.inCheck(pos) ? pos.k[1 + pos.t] : -1;
    const had = this.el.contains(document.activeElement) ? document.activeElement.dataset.s : null; let h = '';
    for (let i = 0; i < 64; i++) {
      const s = flip ? 63 - i : i, x = s & 7, y = s >> 3, v = pos.b[s], n = E.name(s);
      const c = ['sq', (x + y) & 1 && 'd', last.includes(s) && 'last', s === this.sel && 'sel', marks.includes(n) && 'mark', s === chk && 'chk', ds.includes(s) && 'can', ds.includes(s) && v && 'cap', this.can(s) && mode === 'move' && 'own'].filter(Boolean).join(' ');
      h += `<button class="${c}" data-s="${s}" tabindex="${mode === 'off' ? -1 : (had ?? (flip ? 3 : 60)) == s ? 0 : -1}" aria-label="${n}${v ? ' ' + sideS(v) + ' ' + PN[Math.abs(v)] : ''}${ds.includes(s) ? tr(' 可走', ' can move here') : ''}">${i % 8 ? '' : `<i class="r">${8 - y}</i>`}${i < 56 ? '' : `<i class="f">${'abcdefgh'[x]}</i>`}${stars.includes(n) ? '<svg class="star" viewBox="0 0 24 24"><path fill="#f2b21b" stroke="#2a1526" stroke-width="1.300" stroke-linejoin="round" d="M12 2l3 6.600 7.200.8-5.400 4.800 1.600 7.100L12 17.600l-6.400 3.700 1.600-7.100L1.800 9.400 9 8.600z"/></svg>' : ''}${v ? piece(v) : ''}</button>`;
    }
    const xy = n => { const s = E.idx(n), a = flip ? 63 - s : s; return [(a & 7) + .5, (a >> 3) + .5]; };
    if (arrows.length) h += `<svg class="arrows" viewBox="0 0 8 8"><defs><marker id="ah" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.200" markerHeight="3.200" orient="auto"><path d="M0 0L10 5 0 10z" fill="#f2b21b"/></marker></defs>${arrows.map(a => { const [x1, y1] = xy(a.slice(0, 2)), [x2, y2] = xy(a.slice(2)); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#f2b21b" stroke-width=".160" opacity=".9" marker-end="url(#ah)"/>`; }).join('')}</svg>`;
    this.el.setAttribute('aria-label', tr('棋盤', 'Chessboard')); this.el.innerHTML = h; if (had != null) this.el.querySelector(`[data-s="${had}"]`)?.focus({ preventScroll: true });
  }
  slide([f, t]) { const q = s => this.el.querySelector(`[data-s="${s}"]`), a = q(f), b = q(t), p = b?.querySelector('.pc'); if (!p) return; b.style.zIndex = 2; p.animate([{ transform: `translate(${a.offsetLeft - b.offsetLeft}px,${a.offsetTop - b.offsetTop}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' }).onfinish = () => { b.style.zIndex = ''; }; }
  try(f, t) {
    const ms = this.dests(f).filter(m => E.to(m) === t); if (!ms.length || this.o.mode !== 'move') return false;
    if (ms.length === 1) { this.sel = -1; this.o.onMove(ms[0]); return true; }
    const d = document.createElement('div'), c = this.o.pos.t; d.className = 'promo';
    d.innerHTML = `<b>${tr('升變成', 'Promote to')}</b><div>${[5, 4, 3, 2].map(p => `<button data-p="${p}" aria-label="${PN[p]}">${piece(p * c)}</button>`).join('')}</div>`;
    d.addEventListener('click', e => { e.stopPropagation(); const p = e.target.closest('[data-p]'); this.sel = -1; if (p) this.o.onMove(ms.find(m => E.promo(m) === +p.dataset.p)); else this.draw(); });
    this.el.append(d); d.querySelector('button').focus({ preventScroll: true }); return true;
  }
  tap(s) {
    if (this.o.mode === 'tap') return this.o.onTap(s); if (this.o.mode === 'off') return;
    if (this.sel >= 0 && s !== this.sel && this.try(this.sel, s)) return;
    this.sel = s !== this.sel && this.can(s) ? s : -1; this.draw();
  }
  click(e) { if (this.skip) { this.skip = false; return; } const q = e.target.closest('.sq'); if (q) this.tap(+q.dataset.s); }
  keys(e) { const d = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 }[e.key], q = e.target.closest('.sq'); if (!d || !q) return; e.preventDefault(); const L = [...this.el.querySelectorAll('.sq')], i = L.indexOf(q), j = i + d; if (j < 0 || j > 63 || (Math.abs(d) === 1 && i >> 3 !== j >> 3)) return; q.tabIndex = -1; L[j].tabIndex = 0; L[j].focus(); }
  down(e) {
    const q = e.target.closest('.sq'); this.skip = false; if (!q || e.button || this.o.mode !== 'move' || !this.can(+q.dataset.s)) return;
    const s = +q.dataset.s, x0 = e.clientX, y0 = e.clientY, w = q.offsetWidth; let g = null;
    const move = ev => {
      if (!g) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 7) return; this.sel = s; this.draw(); g = document.createElement('div'); g.className = 'ghost'; g.style.cssText = `width:${w * 1.2}px;height:${w * 1.2}px`; g.innerHTML = piece(this.o.pos.b[s]); document.body.append(g); const p = this.el.querySelector(`[data-s="${s}"] .pc`); if (p) p.style.opacity = .25; }
      g.style.left = ev.clientX - w * .6 + 'px'; g.style.top = ev.clientY - w * .6 + 'px';
    };
    const end = ev => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); if (!g) return; g.remove(); this.skip = true; setTimeout(() => { this.skip = false; }, 60);
      const r = this.el.getBoundingClientRect(), cx = Math.floor((ev.clientX - r.left) / r.width * 8), cy = Math.floor((ev.clientY - r.top) / r.height * 8);
      this.sel = s; if (ev.type === 'pointerup' && cx >= 0 && cx < 8 && cy >= 0 && cy < 8) { const i = cy * 8 + cx, t = this.o.flip ? 63 - i : i; if (t !== s && this.try(s, t)) return; } this.sel = -1; this.draw();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
}
const board = new Board($('boardBox'));
const evalBar = document.createElement('div'); evalBar.className = 'eval'; evalBar.setAttribute('role', 'img'); evalBar.innerHTML = '<b></b>'; evalBar.hidden = true; $('boardBox').append(evalBar);

// ---------- shared UI bits
const btn = (a, label, o = {}) => `<button class="btn ${o.pri ? 'pri' : ''}" data-a="${a}" ${o.off ? 'disabled' : ''} ${o.on != null ? `aria-pressed="${o.on}"` : ''}>${label}</button>`;
const note = m => m ? `<div class="msg ${m[1] || ''}">${esc(m[0])}</div>` : '';
let msg = null; const say = (t, c) => { msg = t ? [t, c] : null; };

// ---------- guided line solver, used by lessons and puzzles
let T = null; // current task: {pos, i, line, miss, done, last, ...}
function newTask(fen, line, said, onDone) { const pos = E.parse(fenOf(fen)); T = { pos, me: pos.t, i: 0, line, said, miss: 0, done: false, last: null, hint: [], onDone }; }
function lineMove(m) {
  const want = [].concat(T.line[T.i]), s = E.san(T.pos, m), win = want.includes(s) || (T.i === T.line.length - 1 && s.endsWith('#'));
  if (!win) { T.miss++; say(tr(`${s} 不是這題要的走法。`, `${s} is not the move here. `) + (T.miss > 1 && T.tip ? tr('提示：', 'Hint: ') + T.tip : tr('再試一次。', 'Try again.')), 'bad'); return render(); }
  T.hint = []; step(m); const c = T.said && T.said[(T.i - 1) / 2]; say(c ? tr(`${s}：${c}`, `${s}: ${c}`) : tr(`${s}，正確。`, `${s} is correct.`), 'good');
  if (T.i >= T.line.length) { T.done = true; T.onDone(); return render(true); }
  T.busy = true; render(true); later(650, () => { T.busy = false; step(E.find(T.pos, [].concat(T.line[T.i])[0])); render(true); });
}
const step = m => { T.pos = E.after(T.pos, m); T.last = [E.from(m), E.to(m)]; T.i++; };
const lineBoard = anim => board.set({ pos: T.pos, flip: T.me < 0, last: T.last || [], arrows: T.hint.length ? T.hint : T.i ? [] : T.arrows || [], marks: T.i ? [] : T.marks || [], mode: T.done || T.busy ? 'off' : 'move', sides: [T.me], onMove: lineMove, anim });

// ---------- lessons
const lessons = () => LES[S.lang === 'en' ? 'en' : 'zh'].filter(l => l.level === S.level), got = l => (S.st[l.id] || []).length, full = l => got(l) >= l.steps.length;
function where() { const L = lessons(), a = S.at[S.level]; const l = (a && L.find(x => x.id === a[0])) || L.find(x => !full(x)) || L[0]; return [l, Math.min(a && a[0] === l.id ? a[1] : 0, l.steps.length - 1)]; }
function mark() { const [l, i] = where(), a = S.st[l.id] = S.st[l.id] || []; if (!a.includes(i)) a.push(i); save(); }
const stepDone = (l, i) => (S.st[l.id] || []).includes(i);
function openStep(id, i) { run++; S.at[S.level] = [id, i]; save(); say(); T = null; render(); }
function initStep(s) {
  const k = s.task || {}; newTask(s.fen, k.line, k.say, mark); Object.assign(T, { tip: k.hint, arrows: s.arrows, marks: s.marks, kind: k.k || 'info', n: 0, left: k.sq ? k.sq.slice() : [], pick: -1 });
  if (T.kind === 'info') mark();
}
function starMove(m) {
  step(m); T.pos.t = T.me; T.n++; T.left = T.left.filter(q => E.idx(q) !== E.to(m)); const max = where()[0].steps[where()[1]].task.max;
  if (!T.left.length) { T.done = true; say(tr(`完成，用了 ${T.n} 步。`, `Done in ${T.n} moves.`), 'good'); mark(); }
  else if (T.n >= max) { say(tr(`${max} 步用完了，還剩 ${T.left.length} 顆星。重來一次。`, `That was ${max} moves. Stars left: ${T.left.length}. Start again.`), 'bad'); T.done = true; T.fail = true; }
  render(true);
}
async function playMove(m) { // practise against the engine from a set position
  const k = where()[0].steps[where()[1]].task, r = run; if (T.i % 2 === 0) T.n++; T.keys = T.keys || [E.key(T.pos)]; const pr = E.promo(m); step(m); T.keys.push(E.key(T.pos)); T.busy = true;
  const end = (t, ok) => { T.busy = false; T.done = true; T.fail = !ok; say(t, ok ? 'good' : 'bad'); if (ok) mark(); render(true); };
  let st = E.status(T.pos, T.keys);
  if (st.type === 'checkmate') return end(tr(`將死！用了 ${T.n} 步。`, `Checkmate in ${T.n} moves!`), true);
  if (k.goal === 'promote' && pr >= 4 && !E.legal(T.pos).some(x => E.to(x) === E.to(m)) && !st.over) return end(tr(`升變成功，用了 ${T.n} 步。`, `Promoted in ${T.n} moves.`), true);
  if (st.over) return end(tr('變成和棋了（逼和、重複局面或子力不足）。重來一次。', 'That is a draw (stalemate, repetition or not enough material). Start again.'), false);
  render(true); const a = await think(E.fen(T.pos), { time: 350, avoid: null }); if (r !== run) return;
  step(E.find(T.pos, a.uci)); T.keys.push(E.key(T.pos)); T.busy = false; st = E.status(T.pos, T.keys);
  if (st.over) return end(tr('變成和棋了，子力被吃掉或局面重複。重來一次。', 'That is a draw: your piece was captured or the position repeated. Start again.'), false);
  if (k.goal === 'promote' && !T.pos.b.includes(T.me)) return end(tr('Pawn 被吃掉了。重來一次。', 'The pawn was captured. Start again.'), false);
  if (T.n === k.max) say(tr(`已經 ${k.max} 步了，可以繼續，或重來找更快的方法。`, `${k.max} moves so far. Keep going, or restart and look for a faster way.`)); render(true);
}
function viewLearn(anim) {
  const [l, i] = where(), s = l.steps[i]; if (!T) initStep(s); const k = s.task, fin = stepDone(l, i), lastS = i === l.steps.length - 1, L = lessons(), nx = L[L.indexOf(l) + 1];
  $('head').innerHTML = `<div class="meta">${tr(`第 ${L.indexOf(l) + 1} 課，步驟 ${i + 1}／${l.steps.length}`, `Lesson ${L.indexOf(l) + 1}, step ${i + 1} of ${l.steps.length}`)}</div><h2>${esc(l.title)}</h2><p>${esc(s.t)}</p>`;
  let a = '';
  if (k && k.k === 'quiz') a += `<div class="opts">${k.opts.map((o, j) => btn('opt:' + j, esc(o), { off: T.done, on: T.pick === j ? true : null })).join('')}</div>`;
  if (k && k.k === 'tap' && !T.done) a += `<div class="msg">${tr('點出', 'Tap')} ${T.left[0]}</div>`; if (k && (k.k === 'stars' || k.k === 'play')) a += `<div class="meta">${tr('已走步數：', 'Moves: ')}${T.n}${k.k === 'stars' ? tr(`，上限 ${k.max}`, ` of ${k.max}`) : ''}</div>`;
  a += note(msg) + `<div class="row" style="margin-top:10px">${btn('prev', tr('上一步', 'Back'), { off: !i })}${k && k.k !== 'quiz' && k.k !== 'tap' ? btn('again', tr('重來', 'Restart')) : ''}${k && k.hint && !T.done ? btn('tip', tr('提示', 'Hint')) : ''}${lastS ? (nx ? btn('nextL', fin ? tr('下一課', 'Next lesson') : tr('跳到下一課', 'Skip lesson'), { pri: fin }) : fin ? btn('tab:puzzle', tr('去練習', 'Go to puzzles'), { pri: 1 }) : '') : btn('next', fin ? tr('下一步', 'Next') : tr('跳過', 'Skip'), { pri: fin })}</div>`;
  $('act').innerHTML = a;
  const d = L.filter(full).length; $('list').innerHTML = `<h3>${tr(`${lvl()}課程，完成 ${d}／${L.length}`, `${lvl()} lessons, ${d} of ${L.length} done`)}</h3><ol class="lessons">${L.map(x => `<li class="${full(x) ? 'ok' : ''}"><button data-a="lesson:${x.id}" aria-current="${x === l}"><span class="tick"></span>${esc(x.title)}<small>${full(x) ? tr('完成', 'Done') : `${got(x)}/${x.steps.length}`}</small></button></li>`).join('')}</ol>`;
  const base = { pos: T.pos, flip: T.me < 0, last: T.last || [], marks: s.marks, arrows: s.arrows, anim };
  if (T.kind === 'line') lineBoard(anim);
  else if (T.kind === 'stars') board.set({ ...base, stars: T.left, mode: T.done ? 'off' : 'move', onMove: starMove });
  else if (T.kind === 'play') board.set({ ...base, mode: T.done || T.busy ? 'off' : 'move', sides: [T.me], onMove: playMove });
  else if (T.kind === 'tap') board.set({ ...base, marks: k.sq.filter(q => !T.left.includes(q)), mode: T.done ? 'off' : 'tap', onTap: q => { if (E.name(q) === T.left[0]) { T.left.shift(); say(tr(`${E.name(q)}，正確。`, `${E.name(q)} is correct.`), 'good'); if (!T.left.length) { T.done = true; mark(); } } else say(tr(`那是 ${E.name(q)}，要找的是 ${T.left[0]}。`, `That is ${E.name(q)}. Look for ${T.left[0]}.`), 'bad'); render(); } });
  else board.set({ ...base, mode: 'look' });
}

// ---------- puzzles
const puzzles = () => C.puzzles.filter(p => p.level === S.level);
const GOAL = { m1: ['一步將死', 'mate in one'], m2: ['兩步將死', 'mate in two'], m3: ['三步將死', 'mate in three'], hang: ['一步賺子', 'win a piece in one'], fork: ['找出雙重攻擊', 'find the fork'], deep: ['找出最佳走法', 'find the best move'] };
function why(p) {
  const s = E.parse(p.fen), nm = q => PN[Math.abs(s.b[E.idx(q)])], at = q => tr(`${q} 的 ${nm(q)}`, `the ${nm(q).toLowerCase()} on ${q}`), ln = p.line.join(' ');
  if (p.theme === 'm1') return tr('每次先檢查所有將軍，就不會漏掉一步殺。', 'Look at every check first and you will not miss a mate in one.');
  if (p.theme[0] === 'm') return tr(`完整變化：${ln}。每一步都不給對方喘息的機會。`, `Full line: ${ln}. No move gives the opponent time to recover.`);
  if (p.theme === 'hang') return tr(`${at(p.target)} 沒有保護，可以直接吃。`, `Nothing defends ${at(p.target)}, so you can simply take it.`);
  if (p.theme === 'fork') return tr(`${p.line[0]} 同時攻擊 ${p.targets.map(at).join('、')}，對方顧不了全部。`, `${p.line[0]} attacks ${p.targets.map(at).join(' and ')} at once, and the opponent cannot save everything.`);
  return tr(`完整變化：${ln}。第一步不是吃子，先找威脅再收割。`, `Full line: ${ln}. The first move is not a capture: create the threat first, then collect.`);
}
function viewPuzzle(anim) {
  const L = puzzles(), f = L.findIndex(p => !S.solved[p.id]), n = Math.min(S.pz[S.level] ?? Math.max(0, f), L.length - 1), p = L[n];
  if (!T) { newTask(p.fen, p.line, null, () => { if (!T.peek) S.solved[p.id] = 1; save(); say(why(p), 'good'); }); const f0 = E.from(E.find(T.pos, p.line[0])), n0 = PN[Math.abs(T.pos.b[f0])]; T.tip = tr(`先看 ${E.name(f0)} 的 ${n0}。`, `look at the ${n0.toLowerCase()} on ${E.name(f0)}.`); }
  $('head').innerHTML = `<div class="meta">${tr(`第 ${n + 1}／${L.length} 題`, `Puzzle ${n + 1} of ${L.length}`)}</div><h2>${tr(`${side(T.me)}走，${GOAL[p.theme][0]}`, `${side(T.me)} to move, ${GOAL[p.theme][1]}`)}</h2>`;
  $('act').innerHTML = note(msg) + `<div class="row" style="margin-top:10px">${T.done ? btn('again', tr('再解一次', 'Solve again')) : btn('tip', tr('提示', 'Hint')) + btn('peek', tr('看解答', 'Show solution'))}${btn('pz:' + (n + 1) % L.length, T.done ? tr('下一題', 'Next puzzle') : tr('換一題', 'Another one'), { pri: T.done })}</div>`;
  $('list').innerHTML = `<h3>${tr('已解', 'Solved')} ${L.filter(x => S.solved[x.id]).length}/${L.length}</h3><div class="nums">${L.map((x, i) => `<button data-a="pz:${i}" class="${S.solved[x.id] ? 'ok' : ''}" aria-current="${i === n}" aria-label="${tr(`第 ${i + 1} 題`, `Puzzle ${i + 1}`)}${S.solved[x.id] ? tr('，已解', ', solved') : ''}">${i + 1}</button>`).join('')}</div>`;
  lineBoard(anim);
}

// ---------- playground
let G = null, ed = null, view = null, tip = [], score = 0, thinking = false, flip = null, copied = '';
function replay() { // rebuild positions from the saved move list
  let p = E.parse(S.game.start); G = { pos: [p], san: [], keys: [E.key(p)], mv: [] };
  for (const u of S.game.moves) { const m = E.find(p, u); if (m == null) break; G.san.push(E.san(p, m)); G.mv.push(m); p = E.after(p, m); G.pos.push(p); G.keys.push(E.key(p)); }
  S.game.moves.length = G.mv.length;
}
const cur = () => G.pos[G.pos.length - 1], gst = () => S.game.end ? { over: true, type: S.game.end.type, winner: S.game.end.winner } : E.status(cur(), G.keys), human = () => S.game.mode === 'two' ? [1, -1] : [S.game.mode === 'b' ? -1 : 1];
const OVER = { checkmate: ['將死', 'by checkmate'], stalemate: ['逼和', 'Draw by stalemate'], insufficient: ['子力不足，和棋', 'Draw: not enough material'], fivefold: ['同一局面五次，和棋', 'Draw: same position five times'], '75move': ['75 回合沒有進展，和棋', 'Draw: 75 moves without progress'], resign: ['認輸', 'by resignation'], draw: ['提和成立，和棋', 'Draw by claim'] };
function push(u) { S.game.moves.push(u); replay(); tip = []; view = null; save(); }
async function aiTurn() {
  if (S.game.mode === 'two' || gst().over || human().includes(cur().t)) return; const r = run; thinking = true; render();
  const a = await think(E.fen(cur()), { ...E.LEVELS[S.level], avoid: G.keys.slice(0, -1) }); if (r !== run) return; thinking = false; push(a.uci); render(true);
}
async function userMove(m) {
  const before = cur(), r = ++run, u = E.uci(m), s = E.san(before, m); push(u); say(); thinking = false; render(true); const after = cur();
  if (S.coach) {
    const over = E.status(after).over; thinking = true; render(); const [a, b] = await Promise.all([think(E.fen(before), { time: 350 }), over ? { score: E.inCheck(after) ? -E.MATE : 0, line: [] } : think(E.fen(after), { time: 350 })]); if (r !== run) return; thinking = false;
    const cap = x => Math.max(-1500, Math.min(1500, x)), loss = a.uci === u ? 0 : cap(a.score) + cap(b.score); score = -b.score * before.t;
    if (over) say(E.inCheck(after) ? tr(`${s}，漂亮的收尾。`, `${s}: a fine finish.`) : tr(`${s} 之後變成和棋。`, `${s} leads to a draw.`), 'good');
    else if (loss < 50) say(tr(`${s}：好棋。`, `${s}: good move. `) + (b.mate && b.score < 0 ? tr(`${b.mate} 步內可以將死。`, `You can force mate within ${b.mate}.`) : ''), 'good');
    else if (loss < 120) say(tr(`${s}：可以。${a.san} 稍微更好。`, `${s}: fine. ${a.san} is slightly better.`));
    else say(tr(`${s}：${loss < 280 ? '不夠精確' : '失誤'}。`, `${s}: ${loss < 280 ? 'inaccurate' : 'a mistake'}. `) + (b.line[0] ? tr(`對方可以走 ${b.line[0]}。`, `Your opponent can play ${b.line[0]}. `) : '') + tr(`比較好的是 ${a.san}。`, `${a.san} was better.`), 'bad'); render();
  }
  aiTurn();
}
const pgn = () => { const st = gst(), res = !st.over ? '*' : st.winner > 0 ? '1-0' : st.winner < 0 ? '0-1' : '1/2-1/2', p0 = G.pos[0]; let o = p0.t < 0 && G.san.length ? `${p0.n}... ` : ''; G.san.forEach((s, i) => { o += (G.pos[i].t > 0 ? `${G.pos[i].n}. ` : '') + s + ' '; }); return (S.game.start === E.START ? '' : `[SetUp "1"]\n[FEN "${S.game.start}"]\n`) + `[Result "${res}"]\n\n${o}${res}`; };
function newGame(start, mode) { run++; S.game = { start, moves: [], mode, end: null }; ed = null; flip = null; view = null; tip = []; score = 0; thinking = false; say(); replay(); save(); render(); aiTurn(); }
function viewPlay(anim) {
  if (ed) return viewEdit(); if (!G) { replay(); later(50, aiTurn); }
  const st = gst(), n = view ?? G.mv.length, p = G.pos[n], live = n === G.mv.length, fl = flip ?? S.game.mode === 'b', lv = lvl();
  $('head').innerHTML = `<div class="meta">${S.game.mode === 'two' ? tr('雙人同機', 'Two players') : tr(`你執${S.game.mode === 'b' ? '黑' : '白'}，對手：${lv}`, `You play ${S.game.mode === 'b' ? 'Black' : 'White'}. Opponent: ${lv}`)}</div><h2>${st.over ? (st.winner ? tr(`${side(st.winner)}勝，${OVER[st.type][0]}`, `${side(st.winner)} wins ${OVER[st.type][1]}`) : tr(...OVER[st.type])) : !live ? tr(`回看第 ${n} 手`, `Viewing half-move ${n}`) : thinking ? tr('思考中', 'Thinking') : tr(`輪到${side(cur().t)}${st.check ? '，被將軍' : ''}`, `${side(cur().t)} to move${st.check ? ', in check' : ''}`)}</h2>${note(msg)}`;
  $('act').innerHTML = `<div class="row">${btn('undo', tr('悔棋', 'Undo'), { off: !G.mv.length })}${btn('hint', tr('提示', 'Hint'), { off: st.over || thinking })}${btn('flip', tr('翻轉', 'Flip'))}${btn('back', '◀', { off: !n }).replace('>◀', ' aria-label="' + tr('上一手', 'Previous move') + '">◀')}${btn('fwd', '▶', { off: live }).replace('>▶', ' aria-label="' + tr('下一手', 'Next move') + '">▶')}${st.claim ? btn('draw', tr('提和', 'Claim draw'), { pri: 1 }) : ''}${st.over || !G.mv.length ? '' : btn('resign', tr('認輸', 'Resign'))}</div>`;
  let mv = ''; if (G.san.length) { if (G.pos[0].t < 0) mv += `<span>${G.pos[0].n}.</span><span>…</span>`; G.san.forEach((s, i) => { mv += (G.pos[i].t > 0 ? `<span>${G.pos[i].n}.</span>` : '') + `<button data-a="see:${i + 1}" aria-current="${n === i + 1}">${s}</button>`; }); }
  const keep = $('fen')?.value;
  $('list').innerHTML = `${mv ? `<h3>${tr('棋譜', 'Moves')}</h3><div class="moves">${mv}</div>` : ''}<h3>${tr('新的一盤', 'New game')}</h3><div class="row">${btn('new:w', tr('執白', 'Play White'), { pri: 1 })}${btn('new:b', tr('執黑', 'Play Black'))}${btn('new:two', tr('雙人', 'Two players'))}${btn('edit', tr('自訂局面', 'Set up position'))}</div><label class="chk"><input type="checkbox" id="coach" ${S.coach ? 'checked' : ''}>${tr('教練點評與局勢條', 'Coach comments and evaluation bar')}</label><h3>${tr('匯入與匯出', 'Import and export')}</h3><div class="row">${btn('copy:fen', copied === 'fen' ? tr('已複製', 'Copied') : tr('複製 FEN', 'Copy FEN'))}${btn('copy:pgn', copied === 'pgn' ? tr('已複製', 'Copied') : tr('複製 PGN', 'Copy PGN'))}</div><div class="field"><input id="fen" placeholder="${tr('貼上 FEN', 'Paste a FEN')}" aria-label="${tr('貼上 FEN', 'Paste a FEN')}">${btn('load', tr('載入', 'Load'))}</div><div id="fenErr"></div>`;
  if (keep) $('fen').value = keep; const mb = $('list').querySelector('.moves'); if (mb) { const c = mb.querySelector('[aria-current=true]'); mb.scrollTop = c ? c.offsetTop - mb.offsetTop - 90 : 0; }
  evalBar.hidden = !S.coach; const w = 50 + 50 * Math.tanh(score / 500); evalBar.firstChild.style.width = w + '%'; evalBar.setAttribute('aria-label', tr(`局勢條，白方 ${Math.round(w)}%`, `Evaluation bar, White ${Math.round(w)}%`));
  board.set({ pos: p, flip: fl, last: n ? [E.from(G.mv[n - 1]), E.to(G.mv[n - 1])] : [], arrows: live ? tip : [], mode: live && !st.over && human().includes(p.t) ? 'move' : 'off', sides: human(), onMove: userMove, anim });
}
function viewEdit() {
  $('head').innerHTML = `<h2>${tr('自訂局面', 'Set up position')}</h2><p>${tr('選一個棋子，再點棋盤放上去。同一格再點一次會移除。', 'Pick a piece, then tap the board to place it. Tap the same square again to remove it.')}</p>${note(msg)}`;
  $('act').innerHTML = `<div class="pal">${[1, 2, 3, 4, 5, 6, 0, -1, -2, -3, -4, -5, -6].map(v => `<button data-a="pal:${v}" aria-pressed="${ed.v === v}" aria-label="${v ? sideS(v) + ' ' + PN[Math.abs(v)] : tr('清除', 'Erase')}">${v ? piece(v) : tr('清除', 'Erase')}</button>`).join('')}</div><div class="row">${btn('eturn', tr(`${side(ed.pos.t)}先走`, `${side(ed.pos.t)} moves first`))}${btn('eclear', tr('清空', 'Clear board'))}${btn('estart', tr('起始擺法', 'Starting position'))}</div><div class="row" style="margin-top:8px">${btn('ego:w', tr('執白開始', 'Start as White'), { pri: 1 })}${btn('ego:b', tr('執黑開始', 'Start as Black'))}${btn('ego:two', tr('雙人', 'Two players'))}${btn('ecancel', tr('取消', 'Cancel'))}</div>`;
  $('list').innerHTML = ''; evalBar.hidden = true;
  board.set({ pos: ed.pos, mode: 'tap', onTap: s => { const b = ed.pos.b; b[s] = b[s] === ed.v ? 0 : ed.v; ed.pos.k = [b.indexOf(-6), 0, b.indexOf(6)]; say(); render(); } });
}

// ---------- rules
function viewRules() {
  const q = S.q.trim().toLowerCase(), all = r => r.t + r.g + r.b.join(), L = C.rules.map((r, i) => ({ ...r, ...tr(null, C.rulesEn[i]), find: (all(r) + all(C.rulesEn[i])).toLowerCase() })).filter(r => !q || r.find.includes(q)); let g = '';
  $('ruleList').innerHTML = L.map((r, i) => `${r.g !== g ? `<h2>${esc(g = r.g)}</h2>` : ''}<article><h3>${esc(r.t)}</h3><div class="body">${r.b.length > 1 ? `<ul>${r.b.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p>${esc(r.b[0])}</p>`}</div>${r.fen ? `<div data-fen="${esc(r.fen)}"></div>` : ''}</article>`).join('') || `<p>${tr('找不到符合的規則，換個關鍵字試試。', 'No rules match. Try another word.')}</p>`;
  $('ruleList').querySelectorAll('[data-fen]').forEach(d => new Board(d).set({ pos: E.parse(fenOf(d.dataset.fen)), mode: 'off' }));
}

// ---------- actions
const go = () => { run++; T = null; say(); thinking = false; };
const ERR = [[/8 個 rank/, 'The FEN needs 8 ranks.'], [/棋盤欄位/, 'The FEN has an invalid piece field.'], [/不是 8 格/, 'A rank in the FEN does not add up to 8 squares.'], [/輪走方必須/, 'The FEN side to move must be w or b.'], [/各有一個/, 'Each side needs exactly one king.'], [/Pawn 不能/, 'Pawns cannot stand on the first or last rank.'], [/正被將軍/, 'The side that is not to move is in check, so the position is illegal.']];
const err = m => tr(m, (ERR.find(x => x[0].test(m)) || [0, 'Invalid position.'])[1]);
const A = {
  lang() { go(); S.lang = tr('en', 'zh'); save(); render(); if (S.tab === 'play' && G && !ed) aiTurn(); },
  level(v) { go(); S.level = v; save(); render(); if (S.tab === 'play' && G && !ed) aiTurn(); },
  tab(v) { go(); S.tab = v; save(); render(); if (v === 'play' && G && !ed) aiTurn(); scrollTo(0, 0); },
  lesson(id) { const l = lessons().find(x => x.id === id), i = l.steps.findIndex((s, j) => !stepDone(l, j)); openStep(id, Math.max(0, i)); $('stage').scrollIntoView({ block: 'start' }); },
  prev() { const [l, i] = where(); openStep(l.id, i - 1); }, next() { const [l, i] = where(); openStep(l.id, i + 1); },
  nextL() { const L = lessons(), l = L[L.indexOf(where()[0]) + 1]; openStep(l.id, 0); $('stage').scrollIntoView({ block: 'start' }); },
  again() { go(); render(); },
  tip() { say(tr('提示：', 'Hint: ') + T.tip, ''); if (S.tab === 'puzzle' && T.i) { const m = E.find(T.pos, [].concat(T.line[T.i])[0]); T.hint = [E.name(E.from(m)) + E.name(E.to(m))]; say(tr('照箭頭走。', 'Follow the arrow.')); } render(); },
  peek() { T.peek = true; const play = () => { if (T.i >= T.line.length) { T.done = true; T.busy = false; T.onDone(); return render(true); } T.busy = true; step(E.find(T.pos, [].concat(T.line[T.i])[0])); render(true); later(800, play); }; if (!T.busy) play(); },
  opt(j) { const k = where()[0].steps[where()[1]].task; T.pick = +j; if (+j === k.a) { T.done = true; mark(); say(tr('正確。', 'Correct. ') + k.why, 'good'); } else say(tr('不對，再想一下。', 'Not quite. Think again.'), 'bad'); render(); },
  pz(n) { go(); S.pz[S.level] = +n; save(); render(); },
  new(m) { newGame(E.START, m); },
  undo() { run++; thinking = false; S.game.end = null; const h = human(); do S.game.moves.pop(); while (S.game.moves.length && (replay(), !h.includes(cur().t))); replay(); tip = []; view = null; say(); save(); render(); aiTurn(); },
  async hint() { const r = run; thinking = true; render(); const a = await think(E.fen(cur()), { time: 1000 }); if (r !== run) return; thinking = false; tip = [a.uci.slice(0, 4)]; view = null; say(tr(`可以考慮 ${a.san}。後續可能是 ${a.line.slice(0, 4).join(' ')}。`, `Consider ${a.san}. Play might continue ${a.line.slice(0, 4).join(' ')}.`)); render(); },
  flip() { flip = !(flip ?? S.game.mode === 'b'); render(); },
  back() { view = (view ?? G.mv.length) - 1; render(); }, fwd() { view = view + 1; if (view >= G.mv.length) view = null; render(); }, see(n) { view = +n === G.mv.length ? null : +n; render(); },
  resign() { run++; thinking = false; const t = S.game.mode === 'two' ? cur().t : human()[0]; S.game.end = { type: 'resign', winner: -t }; save(); render(); },
  draw() { run++; thinking = false; S.game.end = { type: 'draw', winner: 0 }; save(); render(); },
  async copy(k) { const t = k === 'fen' ? E.fen(G.pos[view ?? G.mv.length]) : pgn(); try { await navigator.clipboard.writeText(t); copied = k; } catch (e) { $('fen').value = t.replace(/\n+/g, ' '); $('fen').select(); return; } render(); setTimeout(() => { copied = ''; if (S.tab === 'play' && !ed) render(); }, 1500); },
  load() { const f = $('fen').value.trim(), e = f ? E.validate(f) : ' '; if (e) { $('fenErr').innerHTML = note([f ? err(e) : tr('請先貼上 FEN', 'Paste a FEN first.'), 'bad']); return; } $('fen').value = ''; newGame(E.fen(E.parse(f)), S.game.mode); $('stage').scrollIntoView({ block: 'start' }); },
  edit() { go(); const p = cur(); ed = { pos: { ...p, b: p.b.slice(), k: p.k.slice(), ep: -1 }, v: 1 }; render(); $('stage').scrollIntoView({ block: 'start' }); },
  pal(v) { ed.v = +v; render(); }, eturn() { ed.pos.t *= -1; render(); }, eclear() { ed.pos.b.fill(0); ed.pos.k = [-1, 0, -1]; say(); render(); }, estart() { ed.pos = E.parse(E.START); say(); render(); }, ecancel() { ed = null; go(); render(); aiTurn(); },
  ego(m) { const f = E.fen({ ...ed.pos, c: 15, h: 0, n: 1 }), e = E.validate(f); if (e) { say(err(e), 'bad'); return render(); } const g = E.fen(E.parse(f)); if (E.status(E.parse(g)).over) { say(tr('這個局面已經結束了，請調整棋子。', 'The game is already over in this position. Change the pieces.'), 'bad'); return render(); } newGame(g, m); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [k, v] = b.dataset.a.split(':'), a = b.dataset.a; A[k](v); if (document.activeElement === document.body) document.querySelector(`[data-a="${a}"]:not(:disabled)`)?.focus({ preventScroll: true }); });
$('list').addEventListener('change', e => { if (e.target.id === 'coach') { S.coach = e.target.checked; if (!S.coach) say(); save(); render(); } });
$('q').value = S.q; $('q').addEventListener('input', e => { S.q = e.target.value; save(); viewRules(); });

function render(anim) {
  document.documentElement.lang = tr('zh-Hant', 'en'); $('name').textContent = tr('西洋棋教室', 'Chess classroom'); $('lang').textContent = tr('English', '中文'); $('lang').lang = tr('en', 'zh-Hant');
  $('levels').setAttribute('aria-label', tr('等級', 'Level')); $('tabs').setAttribute('aria-label', tr('功能', 'Sections')); $('q').placeholder = tr('搜尋規則或術語，例如 castling', 'Search rules or terms, such as castling'); $('q').setAttribute('aria-label', tr('搜尋規則或術語', 'Search rules or terms'));
  $('levels').innerHTML = LV.map(x => `<button data-a="level:${x[0]}" aria-pressed="${S.level === x[0]}">${pick(x)}</button>`).join('');
  $('tabs').innerHTML = TABS.map(x => `<button data-a="tab:${x[0]}" ${S.tab === x[0] ? 'aria-current="page"' : ''}>${pick(x)}</button>`).join('');
  const r = S.tab === 'rules'; $('stage').hidden = r; $('rules').hidden = !r; $('levels').style.visibility = r ? 'hidden' : ''; if (S.tab !== 'play') evalBar.hidden = true;
  ({ learn: viewLearn, puzzle: viewPuzzle, play: viewPlay, rules: viewRules })[S.tab](anim);
}
const start = d => { if (d && d.level) { Object.assign(S, d); $('q').value = S.q; } render(); };
window.claude?.hot?.snapshot?.(() => S);
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
}
