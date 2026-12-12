/* DOM helpers: screens, modals, player panels, move list, result dialog. */
(function (CG) {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const fmt = ms => {
    if (!isFinite(ms)) return '∞';
    const t = Math.ceil(ms / 1000);
    return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  };
  const W = { w: 'White', b: 'Black' };
  CG.UI = {
    init() {
      const St = CG.Settings;
      $$('[data-set]').forEach(el => {
        const k = el.dataset.set, v = St.get()[k];
        if (el.type === 'checkbox') el.checked = v; else el.value = v;
        el.onchange = () => {
          St.set(k, el.type === 'checkbox' ? el.checked : k === 'time' ? +el.value : el.value);
          if (k === 'sound' && el.checked) CG.Sound.play('select');
          document.dispatchEvent(new Event('settingschange'));
        };
      });
    },
    show(id) { $$('.screen').forEach(s => s.classList.toggle('active', s.id === id)); },
    open(id) { $('#' + id).classList.remove('hidden'); },
    close(id) { $('#' + id).classList.add('hidden'); },
    menuLevel(on) { $('#menuMain').classList.toggle('hidden', on); $('#menuLevel').classList.toggle('hidden', !on); },
    confirm(msg, yes) {
      $('#cMsg').textContent = msg;
      $('#cYes').onclick = () => { this.close('mConfirm'); yes(); };
      this.open('mConfirm');
    },
    promo(color, pick) {
      const m = $('#mPromo');
      m.querySelector('.opts').innerHTML = ['Q', 'R', 'B', 'N'].map(k => `<button class="btn pbtn" data-p="${k}"><span class="pc ${color}">${CG.GLYPH[k]}\uFE0E</span></button>`).join('');
      m.onclick = e => { const b = e.target.closest('[data-p]'); if (b) { this.close('mPromo'); pick(b.dataset.p); } };
      this.open('mPromo');
    },
    panels(o) {
      const top = o.flip ? 'w' : 'b', bot = o.flip ? 'b' : 'w';
      [['#pTop', top], ['#pBot', bot]].forEach(([id, c]) => {
        const el = $(id);
        el.classList.toggle('active', !o.over && o.turn === c);
        el.querySelector('.name').textContent = o.names[c];
        el.querySelector('.dot').className = 'dot ' + c;
        el.querySelector('.clock').textContent = fmt(o.clock[c]);
        el.querySelector('.clock').classList.toggle('low', o.clock[c] < 30000);
      });
    },
    status(t) { $('#status').textContent = t; },
    moves(h, view) {
      const el = $('#moves'); let html = '';
      const cur = view === null ? h.length - 1 : view - 1;
      const cell = j => h[j] ? `<button class="mv${j === cur ? ' cur' : ''}" data-ply="${j + 1}">${h[j].san}</button>` : '<span></span>';
      for (let i = 0; i < h.length; i += 2) html += `<div class="mrow"><span class="no">${i / 2 + 1}.</span>${cell(i)}${cell(i + 1)}</div>`;
      el.innerHTML = html || '<p class="empty">No moves yet. White to start.</p>';
      if (view === null) el.scrollTop = el.scrollHeight;
    },
    result(r, mode) {
      const M = {
        checkmate: ['Checkmate', W[r.winner] + ' Wins'], timeout: ['Time Out', W[r.winner] + ' Wins'],
        stalemate: ['Stalemate', 'Draw'], insufficient: ['Draw', 'Insufficient material'],
        threefold: ['Draw', 'Threefold repetition'], fifty: ['Draw', 'Fifty-move rule']
      }[r.type];
      let sub = M[1];
      if (mode === 'pve' && r.winner) sub += r.winner === 'w' ? ' — you won' : ' — computer won';
      $('#rTitle').textContent = M[0]; $('#rSub').textContent = sub;
      $('#rIcon').textContent = r.winner ? (r.winner === 'w' ? '♔︎' : '♚︎') : '½';
      this.open('mResult');
    }
  };
})(window.CG = window.CG || {});
