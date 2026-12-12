/* Board view: renders a state onto a CSS grid, handles click + drag input, move animation. */
(function (CG) {
  'use strict';
  const GLYPH = { P: '♟', N: '♞', B: '♝', R: '♜', Q: '♛', K: '♚' };
  CG.GLYPH = GLYPH;
  CG.Board = class {
    constructor(el, handlers) {
      this.el = el; this.h = handlers; this.cells = [];
      for (let i = 0; i < 64; i++) {
        const d = document.createElement('div');
        d.dataset.sq = i; el.appendChild(d); this.cells.push(d);
      }
      el.addEventListener('pointerdown', e => this.down(e));
    }
    render(o) {
      const s = o.state, flip = o.flip;
      this.cells.forEach((d, i) => {
        const p = s.b[i], r = i >> 3, c = i & 7;
        d.style.order = flip ? 63 - i : i;
        d.className = 'sq ' + (((r + c) & 1) ? 'dark' : 'light') + (o.sel === i ? ' sel' : '') +
          (o.last && (o.last.from === i || o.last.to === i) ? ' last' : '') + (o.check === i ? ' check' : '') +
          (o.targets.has(i) ? (p ? ' cap-t' : ' tgt') : '');
        d.dataset.f = r === (flip ? 0 : 7) ? 'abcdefgh'[c] : '';
        d.dataset.r = c === (flip ? 7 : 0) ? 8 - r : '';
        d.innerHTML = p ? `<span class="pc ${p[0]}">${GLYPH[p[1]]}\uFE0E</span>` : '';
      });
      if (o.anim && o.last) {
        const e = this.cells[o.last.to].firstChild, f = flip ? -1 : 1;
        if (e) {
          e.style.transform = `translate(${((o.last.from & 7) - (o.last.to & 7)) * f * 100}%,${((o.last.from >> 3) - (o.last.to >> 3)) * f * 100}%)`;
          e.style.zIndex = 5; e.getBoundingClientRect();
          e.style.transition = 'transform .22s ease'; e.style.transform = '';
        }
      }
    }
    down(e) {
      const d = e.target.closest('.sq'); if (!d) return;
      const sq = +d.dataset.sq;
      this.h.click(sq);
      const pc = d.querySelector('.pc');
      if (!pc || !this.h.canDrag(sq)) return;
      const g = pc.cloneNode(true), w = d.offsetWidth;
      g.classList.add('ghost'); g.style.cssText = `width:${w}px;height:${w}px;font-size:${w * 0.8}px`;
      document.body.appendChild(g); pc.style.opacity = 0.3;
      const mv = ev => { g.style.left = ev.clientX - w / 2 + 'px'; g.style.top = ev.clientY - w / 2 + 'px'; };
      const up = ev => {
        removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
        g.remove(); pc.style.opacity = '';
        const t = document.elementFromPoint(ev.clientX, ev.clientY), c = t && t.closest('.sq');
        if (c && +c.dataset.sq !== sq) this.h.drop(sq, +c.dataset.sq);
      };
      mv(e); addEventListener('pointermove', mv); addEventListener('pointerup', up);
    }
  };
})(window.CG = window.CG || {});
