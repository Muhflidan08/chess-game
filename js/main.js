/* App controller: game flow, clocks, AI turns, input handling, button wiring. */
(function (CG) {
  'use strict';
  const { Game, Rules, UI, Settings: St, Sound: Snd } = CG;
  const G = new Game();
  const A = { mode: 'pvp', level: 'medium', sel: null, view: null, clock: { w: Infinity, b: Infinity }, last: 0, busy: false, ended: null, gen: 0, timer: null };
  let board;

  const flipped = () => {
    const o = St.get().orient;
    return o === 'black' || (o === 'auto' && A.mode === 'pvp' && G.s.t === 'b' && A.view === null);
  };
  const live = () => A.view === null && !A.ended && !A.busy && (A.mode === 'pvp' || G.s.t === 'w');

  function panels() {
    UI.panels({
      flip: flipped(), turn: G.s.t, over: !!A.ended, clock: A.clock,
      names: A.mode === 'pve' ? { w: 'You', b: 'Computer (' + A.level + ')' } : { w: 'White', b: 'Black' }
    });
  }

  function render(anim) {
    const n = A.view === null ? G.hist.length : A.view, s = G.stateAt(n), h = G.hist[n - 1];
    const targets = new Set(live() && A.sel !== null ? G.lg.filter(m => m.from === A.sel).map(m => m.to) : []);
    const check = Rules.inCheck(s);
    board.render({
      state: s, sel: live() ? A.sel : null, targets, last: h && h.m, check: check ? s.b.indexOf(s.t + 'K') : -1,
      flip: flipped(), anim: anim && St.get().anim
    });
    panels(); UI.moves(G.hist, A.view);
    UI.status(A.ended ? (A.ended.type === 'timeout' ? 'Time is up' : 'Game over')
      : A.view !== null ? 'Reviewing move ' + A.view
      : A.busy ? 'Computer is thinking…'
      : (check ? 'Check! ' : '') + (s.t === 'w' ? 'White' : 'Black') + ' to move');
  }

  function finish(res) {
    A.ended = res; A.busy = false; A.sel = null;
    if (res.type !== 'checkmate') Snd.play('end');
    render();
    const g = A.gen;
    setTimeout(() => { if (g === A.gen && A.ended) UI.result(res, A.mode); }, 700);
  }

  function commit(m) {
    G.play(m); A.sel = null; A.view = null; A.busy = false;
    const ov = G.over, ck = Rules.inCheck(G.s);
    Snd.play(ov && ov.type === 'checkmate' ? 'mate' : ck ? 'check' : m.cap ? 'capture' : 'move');
    render(true);
    if (ov) return finish(ov);
    if (A.mode === 'pve' && G.s.t === 'b') think();
  }

  function think() {
    A.busy = true; const g = A.gen; render();
    setTimeout(() => {
      if (g !== A.gen || A.ended) return;
      commit(CG.AI.pick(G, A.level));
    }, 300);
  }

  function tryMove(mvs) {
    if (mvs.length > 1) UI.promo(G.s.t, k => commit(mvs.find(m => m.promo === k)));
    else commit(mvs[0]);
  }

  const handlers = {
    canDrag: sq => live() && G.s.b[sq] && G.s.b[sq][0] === G.s.t,
    click(sq) {
      if (!live()) return;
      if (A.sel !== null) {
        const mvs = G.lg.filter(m => m.from === A.sel && m.to === sq);
        if (mvs.length) return tryMove(mvs);
      }
      const p = G.s.b[sq];
      if (p && p[0] === G.s.t) { if (A.sel !== sq) Snd.play('select'); A.sel = sq; } else A.sel = null;
      render();
    },
    drop(from, to) {
      if (!live()) return;
      const mvs = G.lg.filter(m => m.from === from && m.to === to);
      if (mvs.length) tryMove(mvs); else render();
    }
  };

  function tick() {
    const now = performance.now(), dt = now - A.last; A.last = now;
    if (A.ended || !isFinite(A.clock[G.s.t])) return;
    const c = G.s.t; A.clock[c] -= dt;
    if (A.clock[c] <= 0) { A.clock[c] = 0; finish({ type: 'timeout', winner: Rules.opp(c) }); } else panels();
  }

  function newGame() {
    A.gen++; G.reset(); A.sel = null; A.view = null; A.busy = false; A.ended = null;
    const t = St.get().time ? St.get().time * 60000 : Infinity;
    A.clock = { w: t, b: t }; A.last = performance.now();
    UI.close('mResult');
    clearInterval(A.timer); A.timer = setInterval(tick, 200);
    render();
  }

  function goMenu() { A.gen++; clearInterval(A.timer); A.busy = false; UI.close('mResult'); UI.menuLevel(false); UI.show('menu'); }
  function start(mode, level) { A.mode = mode; if (level) A.level = level; UI.show('game'); newGame(); }

  function undo() {
    if (A.busy || !G.hist.length || (A.ended && A.ended.type === 'timeout')) return;
    G.undo();
    if (A.mode === 'pve' && G.s.t === 'b') G.undo();
    A.ended = null; A.sel = null; A.view = null; UI.close('mResult'); render();
  }

  const acts = {
    pve: () => UI.menuLevel(true), back: () => UI.menuLevel(false), pvp: () => start('pvp'),
    settings: () => UI.open('mSettings'),
    close: t => UI.close(t),
    menu: () => (G.hist.length && !A.ended ? UI.confirm('Leave this game and return to the menu?', goMenu) : goMenu()),
    restart: () => (G.hist.length && !A.ended ? UI.confirm('Restart? The current game will be lost.', newGame) : newGame()),
    undo, again: () => start(A.mode), home: goMenu,
    flip() { St.set('orient', flipped() ? 'white' : 'black'); render(); },
    prev() { A.view = Math.max(0, (A.view === null ? G.hist.length : A.view) - 1); render(); },
    next() { if (A.view === null) return; A.view = A.view + 1 >= G.hist.length ? null : A.view + 1; render(); }
  };

  document.addEventListener('click', e => {
    if (e.target.classList.contains('modal') && !e.target.classList.contains('sticky')) return UI.close(e.target.id);
    const lv = e.target.closest('[data-level]');
    if (lv) return start('pve', lv.dataset.level);
    const mv = e.target.closest('.mv');
    if (mv) { const p = +mv.dataset.ply; A.view = p === G.hist.length ? null : p; return render(); }
    const b = e.target.closest('[data-act]');
    if (b && acts[b.dataset.act]) acts[b.dataset.act](b.dataset.target);
  });
  document.addEventListener('settingschange', () => { if (document.getElementById('game').classList.contains('active')) render(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') ['mSettings', 'mPromo', 'mConfirm'].forEach(id => UI.close(id)); });

  document.addEventListener('DOMContentLoaded', () => {
    board = new CG.Board(document.getElementById('board'), handlers);
    UI.init();
  });
})(window.CG);
