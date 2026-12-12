/* Chess rules engine: move generation, legality, SAN, game state, end conditions. */
(function (CG) {
  'use strict';
  const DIRS = { N: [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]], B: [[-1,-1],[-1,1],[1,-1],[1,1]], R: [[-1,0],[1,0],[0,-1],[0,1]] };
  DIRS.Q = DIRS.B.concat(DIRS.R); DIRS.K = DIRS.Q;
  const MASK = { 0: 8, 4: 12, 7: 4, 56: 2, 60: 3, 63: 1 }; // castling rights lost when these squares are touched
  const FILES = 'abcdefgh';
  const sqName = i => FILES[i & 7] + (8 - (i >> 3));
  const inb = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const opp = t => (t === 'w' ? 'b' : 'w');

  // State: b[64] (index 0 = a8), t turn, c castling bits (1 wK, 2 wQ, 4 bK, 8 bQ), ep square, hm halfmove clock, fm move number
  function initial() {
    const b = Array(64).fill(null); let i = 0;
    for (const ch of 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR') {
      if (ch === '/') continue;
      if (ch >= '1' && ch <= '8') { i += +ch; continue; }
      b[i++] = (ch === ch.toLowerCase() ? 'b' : 'w') + ch.toUpperCase();
    }
    return { b, t: 'w', c: 15, ep: -1, hm: 0, fm: 1 };
  }

  function attacked(b, sq, by) {
    const r = sq >> 3, c = sq & 7, pr = by === 'w' ? r + 1 : r - 1;
    if (pr >= 0 && pr < 8) for (const dc of [-1, 1]) if (c + dc >= 0 && c + dc < 8 && b[pr * 8 + c + dc] === by + 'P') return true;
    for (const k of ['N', 'K']) for (const [dr, dc] of DIRS[k]) if (inb(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === by + k) return true;
    for (const t of ['B', 'R']) for (const [dr, dc] of DIRS[t]) {
      let rr = r + dr, cc = c + dc;
      while (inb(rr, cc)) {
        const p = b[rr * 8 + cc];
        if (p) { if (p[0] === by && (p[1] === t || p[1] === 'Q')) return true; break; }
        rr += dr; cc += dc;
      }
    }
    return false;
  }

  function pseudo(s) {
    const b = s.b, t = s.t, o = opp(t), out = [];
    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (!p || p[0] !== t) continue;
      const r = i >> 3, c = i & 7, k = p[1];
      if (k === 'P') {
        const d = t === 'w' ? -1 : 1, start = t === 'w' ? 6 : 1, last = t === 'w' ? 0 : 7, f = i + d * 8;
        const add = (to, cap) => {
          if ((to >> 3) === last) for (const pr of 'QRBN') out.push({ from: i, to, p, cap, promo: pr });
          else out.push({ from: i, to, p, cap });
        };
        if (!b[f]) { add(f, null); if (r === start && !b[f + d * 8]) out.push({ from: i, to: f + d * 8, p, cap: null, fl: 'dbl' }); }
        for (const dc of [-1, 1]) {
          if (c + dc < 0 || c + dc > 7) continue;
          const to = f + dc;
          if (b[to] && b[to][0] === o) add(to, b[to]);
          else if (to === s.ep) out.push({ from: i, to, p, cap: o + 'P', fl: 'ep' });
        }
      } else if (k === 'N' || k === 'K') {
        for (const [dr, dc] of DIRS[k]) {
          if (!inb(r + dr, c + dc)) continue;
          const to = (r + dr) * 8 + c + dc, q = b[to];
          if (!q || q[0] === o) out.push({ from: i, to, p, cap: q });
        }
        if (k === 'K' && i === (t === 'w' ? 60 : 4) && !attacked(b, i, o)) {
          const base = t === 'w' ? 56 : 0, sh = t === 'w' ? 0 : 2;
          if ((s.c & (1 << sh)) && !b[base + 5] && !b[base + 6] && b[base + 7] === t + 'R' && !attacked(b, base + 5, o))
            out.push({ from: i, to: base + 6, p, cap: null, fl: 'castle' });
          if ((s.c & (2 << sh)) && !b[base + 1] && !b[base + 2] && !b[base + 3] && b[base] === t + 'R' && !attacked(b, base + 3, o))
            out.push({ from: i, to: base + 2, p, cap: null, fl: 'castle' });
        }
      } else {
        for (const [dr, dc] of DIRS[k]) {
          let rr = r + dr, cc = c + dc;
          while (inb(rr, cc)) {
            const to = rr * 8 + cc, q = b[to];
            if (!q) out.push({ from: i, to, p, cap: null });
            else { if (q[0] === o) out.push({ from: i, to, p, cap: q }); break; }
            rr += dr; cc += dc;
          }
        }
      }
    }
    return out;
  }

  function apply(s, m) {
    const b = s.b.slice(), t = s.t;
    b[m.from] = null;
    b[m.to] = m.promo ? t + m.promo : m.p;
    if (m.fl === 'ep') b[(m.from >> 3) * 8 + (m.to & 7)] = null;
    if (m.fl === 'castle') {
      const base = t === 'w' ? 56 : 0;
      if ((m.to & 7) === 6) { b[base + 5] = b[base + 7]; b[base + 7] = null; }
      else { b[base + 3] = b[base]; b[base] = null; }
    }
    return {
      b, t: opp(t),
      c: s.c & ~(MASK[m.from] || 0) & ~(MASK[m.to] || 0),
      ep: m.fl === 'dbl' ? (m.from + m.to) >> 1 : -1,
      hm: m.p[1] === 'P' || m.cap ? 0 : s.hm + 1,
      fm: s.fm + (t === 'b' ? 1 : 0)
    };
  }

  const kingSq = (b, t) => b.indexOf(t + 'K');
  const inCheck = (s, t) => attacked(s.b, kingSq(s.b, t || s.t), opp(t || s.t));
  function legal(s) {
    const out = [];
    for (const m of pseudo(s)) { const n = apply(s, m); if (!attacked(n.b, kingSq(n.b, s.t), n.t)) out.push(m); }
    return out;
  }

  function insufficient(b) {
    const m = [];
    b.forEach((p, i) => { if (p && p[1] !== 'K') m.push([p[1], ((i >> 3) + (i & 7)) & 1]); });
    if (!m.length) return true;
    if (m.length === 1) return m[0][0] === 'N' || m[0][0] === 'B';
    return m.every(x => x[0] === 'B' && x[1] === m[0][1]);
  }

  function key(s) {
    const ep = s.ep >= 0 && pseudo(s).some(m => m.fl === 'ep') ? s.ep : -1;
    return s.b.map(p => p ? p[0] + p[1] : '-').join('') + s.t + s.c + ep;
  }

  function san(s, m, lg) {
    let str;
    if (m.fl === 'castle') str = (m.to & 7) === 6 ? 'O-O' : 'O-O-O';
    else {
      const k = m.p[1], x = m.cap ? 'x' : '', to = sqName(m.to);
      if (k === 'P') str = (x ? FILES[m.from & 7] + 'x' : '') + to + (m.promo ? '=' + m.promo : '');
      else {
        let d = '';
        const o = lg.filter(y => y !== m && y.p === m.p && y.to === m.to);
        if (o.length) {
          if (!o.some(y => (y.from & 7) === (m.from & 7))) d = FILES[m.from & 7];
          else if (!o.some(y => (y.from >> 3) === (m.from >> 3))) d = 8 - (m.from >> 3);
          else d = sqName(m.from);
        }
        str = k + d + x + to;
      }
    }
    const n = apply(s, m);
    if (inCheck(n)) str += legal(n).length ? '+' : '#';
    return str;
  }

  class Game {
    constructor() { this.reset(); }
    reset() { this.s = initial(); this.hist = []; this.keys = [key(this.s)]; this.lg = legal(this.s); this.over = null; }
    play(m) {
      const text = san(this.s, m, this.lg);
      this.hist.push({ before: this.s, m, san: text });
      this.s = apply(this.s, m);
      this.keys.push(key(this.s));
      this.lg = legal(this.s);
      this.over = this.result();
      return text;
    }
    undo() {
      const h = this.hist.pop();
      if (!h) return false;
      this.s = h.before; this.keys.pop(); this.lg = legal(this.s); this.over = null;
      return true;
    }
    stateAt(n) { return n >= this.hist.length ? this.s : this.hist[n].before; }
    result() {
      const s = this.s;
      if (!this.lg.length) return inCheck(s) ? { type: 'checkmate', winner: opp(s.t) } : { type: 'stalemate' };
      if (insufficient(s.b)) return { type: 'insufficient' };
      const k = this.keys[this.keys.length - 1];
      if (this.keys.filter(x => x === k).length >= 3) return { type: 'threefold' };
      if (s.hm >= 100) return { type: 'fifty' };
      return null;
    }
  }

  CG.Rules = { initial, pseudo, apply, legal, attacked, inCheck, kingSq, sqName, opp };
  CG.Game = Game;
})(window.CG = window.CG || {});
