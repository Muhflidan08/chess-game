(function (CG) {
  'use strict';
  let ctx = null;
  // [freq, start(s), duration(s), wave, volume]
  const FX = {
    select: [[520, 0, .05, 'sine', .08]],
    move: [[260, 0, .07, 'triangle', .2]],
    capture: [[170, 0, .1, 'square', .1], [110, .04, .1, 'triangle', .2]],
    check: [[660, 0, .1, 'sine', .15], [880, .1, .14, 'sine', .15]],
    mate: [[520, 0, .15, 'triangle', .2], [392, .15, .15, 'triangle', .2], [262, .3, .4, 'triangle', .22]],
    end: [[392, 0, .15, 'sine', .18], [330, .15, .15, 'sine', .18], [262, .3, .3, 'sine', .18]]
  };
  CG.Sound = {
    play(name) {
      if (!CG.Settings.get().sound) return;
      try {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === 'suspended') ctx.resume();
        const t0 = ctx.currentTime;
        for (const [f, st, d, w, v] of FX[name]) {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = w; o.frequency.value = f;
          g.gain.setValueAtTime(v, t0 + st);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + st + d);
          o.connect(g); g.connect(ctx.destination);
          o.start(t0 + st); o.stop(t0 + st + d + .02);
        }
      } catch (e) { /* audio unavailable */ }
    }
  };
})(window.CG = window.CG || {});
