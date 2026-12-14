/* PODRAZ – zvuky vyrobené přímo v prohlížeči (žádné soubory). */
var PodrazAudio = (function () {
  'use strict';
  var ctx = null, on = true, noiseBuf = null;

  function unlock() {
    if (!ctx) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
  }

  function tone(f1, f2, dur, type, vol, delay) {
    if (!ctx || !on) return;
    var t = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f1, t);
    if (f2 && f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol || 0.1, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, delay) {
    if (!ctx || !on) return;
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    var t = ctx.currentTime + (delay || 0);
    var s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = noiseBuf;
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(g); g.connect(ctx.destination);
    s.start(t); s.stop(t + dur + 0.02);
  }

  var sfx = {
    jump: function () { tone(280, 560, 0.09, 'square', 0.06); },
    death: function () { noise(0.25, 0.25); tone(420, 55, 0.4, 'sawtooth', 0.09); },
    door: function () { tone(500, 900, 0.07, 'square', 0.07); tone(900, 1300, 0.07, 'square', 0.06, 0.07); },
    trap: function () { tone(160, 70, 0.25, 'square', 0.1); },
    rumble: function () { noise(0.6, 0.18); tone(70, 40, 0.6, 'triangle', 0.2); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, f, 0.12, 'square', 0.07, i * 0.08); }); },
    bounce: function () { tone(200, 120, 0.06, 'triangle', 0.06); },
    // „boing“ u koule
    boing: function () { tone(140, 620, 0.09, 'sine', 0.14); tone(620, 180, 0.22, 'sine', 0.1, 0.09); },
    // pšouk u propadlé podlahy
    fart: function () {
      if (!ctx || !on) return;
      var t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), lf = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.45);
      lf.frequency.value = 28; lg.gain.value = 22; lf.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g); g.connect(ctx.destination); o.start(t); lf.start(t); o.stop(t + 0.52); lf.stop(t + 0.52);
      noise(0.3, 0.05);
    },
    // cupitání dveří
    patter: function () { tone(1400, 1100, 0.03, 'square', 0.035); },
    // fanfára falešné oslavy
    fanfare: function () { [392, 523, 659, 784, 659, 784].forEach(function (f, i) { tone(f, f, i === 5 ? 0.3 : 0.1, 'square', 0.06, i * 0.09); }); },
    flag: function () { tone(660, 990, 0.08, 'triangle', 0.08); tone(990, 1320, 0.1, 'triangle', 0.07, 0.07); },
    reveal: function () { tone(900, 1300, 0.08, 'square', 0.05); },
    popup: function () { tone(880, 880, 0.08, 'sine', 0.1); tone(1320, 1320, 0.1, 'sine', 0.1, 0.1); },
    click: function () { tone(600, 600, 0.04, 'square', 0.05); }
  };

  return {
    unlock: unlock,
    play: function (name) { if (on && sfx[name]) { try { sfx[name](); } catch (e) {} } },
    setOn: function (v) { on = !!v; },
    isOn: function () { return on; }
  };
})();
