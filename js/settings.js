(function (CG) {
  'use strict';
  const KEY = 'chessgame.settings.v1';
  const defaults = { sound: true, theme: 'light', anim: true, orient: 'white', time: 0 };
  const s = Object.assign({}, defaults);
  try { Object.assign(s, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* storage unavailable */ }
  const apply = () => { document.documentElement.dataset.theme = s.theme; };
  CG.Settings = {
    get: () => s,
    set(k, v) {
      s[k] = v;
      try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
      apply();
    },
    apply
  };
  apply();
})(window.CG = window.CG || {});
