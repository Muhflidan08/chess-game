/* Computer opponent. Easy: random. Medium: depth-2 alpha-beta + light eval. Hard: iterative deepening alpha-beta, quiescence, full eval. */
(function (CG) {
  'use strict';
  const { pseudo, apply, attacked, inCheck, kingSq } = CG.Rules;
  const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
  const MATE = 100000, INF = 1e9, TIMEOUT = {};
  let nodes = 0, deadline = 0;

  function pst(k, i, col, endgame, full) {
    const r = i >> 3, c = i & 7, pr = col === 'w' ? 7 - r : r, cd = Math.abs(c - 3.5) + Math.abs(r - 3.5);
    switch (k) {
      case 'P': return pr * (full ? 8 : 3) + (c === 3 || c === 4 ? (full ? pr * 3 : 12) : 0);
      case 'N': return (4 - cd) * (full ? 9 : 6);
      case 'B': return (4 - cd) * (full ? 5 : 4);
      case 'R': return full && pr === 6 ? 18 : 0;
      case 'Q': return full ? (4 - cd) * 2 : 0;
      default: return !full ? 0 : endgame ? (4 - cd) * 10 : (pr === 0 ? (c < 3 || c > 5 ? 12 : 0) : -pr * 20);
    }
  }

  function evaluate(s, full) {
    const b = s.b; let npm = 0, v = 0; const bishops = { w: 0, b: 0 };
    for (const p of b) if (p && p[1] !== 'P' && p[1] !== 'K') npm += VAL[p[1]];
    const endgame = npm <= 1400;
    for (let i = 0; i < 64; i++) {
      const p = b[i]; if (!p) continue;
      const k = p[1], sg = p[0] === 'w' ? 1 : -1;
      let x = VAL[k] + pst(k, i, p[0], endgame, full);
      if (full) {
        if (k === 'B') bishops[p[0]]++;
        if (k === 'K' && !endgame) {
          const r = i >> 3, c = i & 7, fr = p[0] === 'w' ? r - 1 : r + 1;
          if (fr >= 0 && fr < 8) for (let dc = -1; dc <= 1; dc++) if (c + dc >= 0 && c + dc < 8 && b[fr * 8 + c + dc] === p[0] + 'P') x += 10; // pawn shield
        }
      }
      v += sg * x;
    }
    if (full) { if (bishops.w > 1) v += 30; if (bishops.b > 1) v -= 30; }
    return s.t === 'w' ? v : -v;
  }

  function order(ms) {
    for (const m of ms) m.sc = (m.cap ? 1000 + 10 * VAL[m.cap[1]] - VAL[m.p[1]] / 10 : 0) + (m.promo ? 800 : 0);
    ms.sort((a, b) => b.sc - a.sc);
  }
  const illegal = (n, t) => attacked(n.b, kingSq(n.b, t), n.t);

  function quiesce(s, a, b, full) {
    if ((++nodes & 1023) === 0 && Date.now() > deadline) throw TIMEOUT;
    const st = evaluate(s, full);
    if (st >= b) return b;
    if (st > a) a = st;
    const ms = pseudo(s).filter(m => m.cap || m.promo); order(ms);
    for (const m of ms) {
      const n = apply(s, m); if (illegal(n, s.t)) continue;
      const v = -quiesce(n, -b, -a, full);
      if (v >= b) return b;
      if (v > a) a = v;
    }
    return a;
  }

  function search(s, d, a, b, ply, full) {
    if ((++nodes & 1023) === 0 && Date.now() > deadline) throw TIMEOUT;
    if (s.hm >= 100) return 0;
    if (d <= 0) return quiesce(s, a, b, full);
    const ms = pseudo(s); order(ms);
    let any = false, best = -INF;
    for (const m of ms) {
      const n = apply(s, m); if (illegal(n, s.t)) continue;
      any = true;
      const v = -search(n, d - 1, -b, -a, ply + 1, full);
      if (v > best) { best = v; if (v > a) a = v; if (a >= b) break; }
    }
    if (!any) return inCheck(s) ? -MATE + ply : 0;
    return best;
  }

  function pick(game, level) {
    const lg = game.lg;
    if (level === 'easy') return lg[(Math.random() * lg.length) | 0];
    const s = game.s, full = level === 'hard';
    const maxD = full ? 8 : 2;
    deadline = Date.now() + (full ? 1200 : 500); nodes = 0;
    const ms = lg.slice(); let best = lg[0], pv = null;
    for (let d = 1; d <= maxD; d++) {
      try {
        order(ms);
        if (pv) { ms.splice(ms.indexOf(pv), 1); ms.unshift(pv); }
        let bm = null, bv = -INF, a = -INF;
        for (const m of ms) {
          const v = -search(apply(s, m), d - 1, -INF, -a, 1, full) + (full ? 0 : Math.random() * 8);
          if (v > bv) { bv = v; bm = m; if (v > a) a = v; }
        }
        best = pv = bm;
        if (bv > MATE - 100) break;
      } catch (e) { if (e !== TIMEOUT) throw e; break; }
    }
    return best;
  }

  CG.AI = { pick, evaluate };
})(window.CG = window.CG || {});
