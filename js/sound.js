/* GymSound: the sounds of iron, struck in the browser. No files, no beeps.
 *
 * Every hit is a small physical model: a contact pulse (short = hard hammer,
 * long = dull) plus a little grit drives a bank of decaying resonators tuned to
 * the inharmonic modes of a cast plate, a steel bar, an anvil or a bell.
 * Each sound is computed once into a buffer and then only replayed.
 *
 *   GymSound.unlock()   call from the first tap of the page (safe to repeat)
 *   GymSound.tap()      a fingernail on steel, very quiet
 *   GymSound.set()      a set is ticked: two plates meet
 *   GymSound.tick()     the last three seconds
 *   GymSound.done()     the rest is over: ring bell, two strokes
 *   GymSound.record()   hammer, anvil, then its overtones sing (2 s)
 *   GymSound.finish()   the bar is racked, three bells
 *   GymSound.mute(b)    GymSound.muted
 *   GymSound.buzz(ms | [ms, pause, ms])   vibration, works while muted too
 *
 * Nothing here throws. Without audio it is silent.
 */
(function () {
  'use strict';

  var ctx = null, master = null, muted = false, bank = {}, warming = false;

  /* ---------- the workshop ---------- */

  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // modes: [frequency Hz, level, decay s (to 1/e), pan -1..1]
  function strike(b, o) {
    var sr = b.sr, N = b.L.length, at = Math.round(o.at * sr);
    var pulse = Math.max(2, Math.round(o.contact / 1000 * sr));
    var gritN = Math.round((o.gritMs || 0) / 1000 * sr);
    var len = Math.max(pulse, gritN), ex = new Float64Array(len), i, k, sum = 0;
    for (i = 0; i < pulse; i++) { k = Math.sin(Math.PI * (i + 0.5) / pulse); ex[i] = k * k; sum += ex[i]; }
    for (i = 0; i < pulse; i++) ex[i] /= sum;
    var rnd = rng(o.seed || 7), g = (o.grit || 0) / Math.sqrt(gritN || 1);
    for (i = 0; i < gritN; i++) ex[i] += (rnd() * 2 - 1) * g * Math.exp(-4 * i / gritN);

    for (k = 0; k < o.modes.length; k++) {
      var m = o.modes[k], f = m[0], tau = m[2], pan = m[3] || 0;
      if (f > sr * 0.45) continue;
      var w = 2 * Math.PI * f / sr, r = Math.exp(-1 / (tau * sr));
      var a1 = 2 * r * Math.cos(w), a2 = -r * r, inp = Math.sin(w);
      var gl = o.gain * m[1] * Math.cos((pan + 1) * Math.PI / 4) * 1.414;
      var gr = o.gain * m[1] * Math.sin((pan + 1) * Math.PI / 4) * 1.414;
      var y1 = 0, y2 = 0, y, end = Math.min(N, at + len + Math.round(tau * 7 * sr));
      for (i = at; i < end; i++) {
        y = a1 * y1 + a2 * y2 + (i - at < len ? ex[i - at] * inp : 0);
        y2 = y1; y1 = y;
        b.L[i] += y * gl; b.R[i] += y * gr;
      }
    }
  }

  // The dry knock of the contact itself, a filtered noise burst.
  function knock(b, at, ms, freq, gain, seed) {
    var rnd = rng(seed), i0 = Math.round(at * b.sr), n = Math.round(ms / 1000 * b.sr);
    var c = 1 - Math.exp(-2 * Math.PI * freq / b.sr), lp = 0, lp2 = 0;
    for (var i = 0; i < n * 5 && i0 + i < b.L.length; i++) {
      lp += c * (rnd() * 2 - 1 - lp); lp2 += c * (lp - lp2);
      var v = (lp - lp2 * 0.5) * gain * Math.exp(-i / n);
      b.L[i0 + i] += v; b.R[i0 + i] += v;
    }
  }

  // Free round plate, free bar, bell: mode ratios from the textbooks.
  var PLATE = [1, 1.73, 2.33, 3.91, 4.11, 6.30, 6.71, 9.2];
  var BAR = [1, 2.756, 5.404, 8.933];
  var BELL = [0.5, 1, 1.25, 1.5, 2, 2.51, 2.66, 3.01, 4.16, 5.43];

  // Real iron is never quite round: every mode is a close pair that beats.
  function iron(f0, ratios, levels, tau, damp, split) {
    var out = [];
    ratios.forEach(function (q, i) {
      var t = tau / (1 + damp * (q / ratios[0] - 1)), a = levels[i] === undefined ? 0.1 : levels[i];
      out.push([f0 * q * (1 - split), a * 0.6, t, -0.35], [f0 * q * (1 + split), a * 0.5, t * 0.92, 0.35]);
    });
    return out;
  }

  // Overtones that sing: slow onset, slight vibrato, two throats per ear.
  function choir(b, o) {
    var sr = b.sr, B = 64, i0 = Math.round(o.at * sr), n = Math.min(b.L.length - i0, Math.round(o.dur * sr));
    var rnd = rng(o.seed);
    o.voices.forEach(function (v) {
      for (var c = 0; c < 4; c++) {
        var out = c < 2 ? b.L : b.R;
        var f = v[0] * Math.pow(2, (rnd() - 0.5) * 11 / 1200), vib = 4.7 + rnd() * 1.1, vp = rnd() * 6.283;
        var ph = rnd() * 6.283, s = Math.sin(ph), k = Math.cos(ph), e0 = 0;
        for (var i = 0; i < n; i += B) {
          var t = (i + B) / sr, x = Math.max(0, t - v[2]);
          var env = v[1] * 0.25 * (1 - Math.exp(-x / v[3])) * (1 - Math.exp(-x / v[3]));
          var tail = Math.max(0, (o.dur - t) / o.fade);
          if (tail < 1) env *= tail * tail * (3 - 2 * tail);
          var w = 2 * Math.PI * f / sr * (1 + 0.0032 * Math.min(1, x * 2) * Math.sin(2 * Math.PI * vib * t + vp));
          var cw = Math.cos(w), sw = Math.sin(w), de = (env - e0) / B;
          for (var j = 0; j < B && i + j < n; j++) {
            var ns = s * cw + k * sw; k = k * cw - s * sw; s = ns;
            e0 += de; out[i0 + i + j] += s * e0;
          }
          e0 = env;
        }
      }
    });
  }

  // A bare concrete hall, small.
  function room(b, mix, rt) {
    [[b.L, 0], [b.R, 0.0011]].forEach(function (side) {
      var x = side[0], n = x.length, wet = new Float32Array(n);
      [0.0297, 0.0371, 0.0411, 0.0437].forEach(function (d) {
        var D = Math.round((d + side[1]) * b.sr), buf = new Float32Array(D), p = 0, lp = 0;
        var g = Math.pow(0.001, d / rt);
        for (var i = 0; i < n; i++) {
          var y = buf[p]; lp += 0.45 * (y - lp); buf[p] = x[i] + lp * g; wet[i] += y * 0.25;
          if (++p === D) p = 0;
        }
      });
      [0.005, 0.0017].forEach(function (d) {
        var D = Math.round((d + side[1] * 0.3) * b.sr), buf = new Float32Array(D), p = 0;
        for (var i = 0; i < n; i++) {
          var z = buf[p], y = z - 0.7 * wet[i]; buf[p] = wet[i] + 0.7 * y; wet[i] = y;
          if (++p === D) p = 0;
        }
      });
      for (var i = 0; i < n; i++) x[i] += wet[i] * mix;
    });
  }

  function master_(b, peak, drive) {
    var n = b.L.length, i, m = 1e-9, fade = Math.min(n, Math.round(0.03 * b.sr));
    for (i = 0; i < n; i++) m = Math.max(m, Math.abs(b.L[i]), Math.abs(b.R[i]));
    var norm = Math.tanh(drive);
    for (i = 0; i < n; i++) {
      var e = (i > n - fade ? (n - i) / fade : 1) * peak / norm;
      b.L[i] = Math.tanh(b.L[i] / m * drive) * e;
      b.R[i] = Math.tanh(b.R[i] / m * drive) * e;
    }
    return b;
  }

  /* ---------- the pieces ---------- */

  var PIECES = {
    tap: [0.09, function (b) {
      strike(b, { at: 0.001, contact: 0.35, gain: 1, modes: [[1720, 1, 0.009], [2960, 0.6, 0.006], [5210, 0.3, 0.003]] });
      return master_(b, 0.13, 0.6);
    }],
    set: [0.85, function (b) {
      var a = iron(392, PLATE, [0.5, 0.8, 1.1, 1.05, 0.85, 0.5, 0.36, 0.2], 0.17, 0.13, 0.004);
      var c = iron(467, PLATE, [0.45, 0.8, 1.1, 1, 0.8, 0.45, 0.3, 0.16], 0.21, 0.16, 0.0055);
      strike(b, { at: 0.002, contact: 0.6, gritMs: 6, grit: 0.35, gain: 1, seed: 3, modes: a });
      strike(b, { at: 0.002, contact: 5, gain: 1.5, modes: [[118, 1, 0.045], [186, 0.7, 0.04]] });
      knock(b, 0.001, 5, 2600, 1.1, 5);
      strike(b, { at: 0.056, contact: 0.7, gritMs: 5, grit: 0.3, gain: 0.55, seed: 9, modes: c });
      knock(b, 0.055, 3, 3200, 0.5, 11);
      strike(b, { at: 0.097, contact: 0.7, gain: 0.2, modes: a });
      strike(b, { at: 0.127, contact: 0.7, gain: 0.09, modes: c });
      room(b, 0.16, 0.35);
      return master_(b, 0.62, 1.5);
    }],
    tick: [0.32, function (b) {
      strike(b, { at: 0.001, contact: 0.3, gritMs: 2, grit: 0.2, gain: 1, modes: iron(1480, BAR, [1, 0.55, 0.25, 0.1], 0.052, 0.25, 0.003) });
      knock(b, 0, 1.6, 5200, 0.6, 21);
      return master_(b, 0.42, 1);
    }],
    done: [1.7, function (b) {
      // A ring bell. Most of its force sits between 1 and 5 kHz, where phone
      // speakers are strong and a gym is quiet; soft contact keeps it round.
      [[0.002, 0.82], [0.25, 1]].forEach(function (s, i) {
        strike(b, {
          at: s[0], contact: 0.2, gritMs: 2, grit: 0.1, gain: s[1], seed: 31 + i,
          modes: iron(1174.7, [0.5, 1, 2, 2.42, 3.01, 4.17, 5.43], [0.2, 0.8, 1.45, 0.9, 1.05, 0.4, 0.16], 0.5, 0.1, 0.0016)
        });
        knock(b, s[0], 2, 4200, 0.5, 41 + i);
      });
      room(b, 0.14, 0.5);
      return master_(b, 0.95, 1.7);
    }],
    record: [2.3, function (b) {
      var anvil = [1, 1.52, 2.09, 2.76, 3.57, 4.35, 5.4, 7.1], lv = [1, 0.8, 0.9, 0.6, 0.5, 0.35, 0.25, 0.15];
      strike(b, { at: 0.002, contact: 0.3, gritMs: 2, grit: 0.12, gain: 0.34, seed: 51, modes: iron(1174.7, anvil, lv, 0.3, 0.2, 0.002) });
      knock(b, 0.001, 2, 4800, 0.25, 52);
      strike(b, { at: 0.19, contact: 0.42, gritMs: 5, grit: 0.2, gain: 1, seed: 53, modes: iron(881, anvil, lv, 0.62, 0.22, 0.0018) });
      strike(b, { at: 0.19, contact: 4, gain: 1.6, modes: [[146.8, 1, 0.16], [98, 0.8, 0.07]] });
      knock(b, 0.189, 6, 3000, 1.1, 54);
      // Overtones 4 to 16 of a low D, climbing out of the strike.
      choir(b, {
        at: 0.2, dur: 2.05, fade: 0.85, seed: 61, voices: [
          [293.7, 0.30, 0, 0.06], [587.3, 0.55, 0.02, 0.07], [734.2, 0.42, 0.12, 0.08], [881, 0.5, 0.22, 0.08],
          [1174.7, 0.42, 0.33, 0.09], [1468.3, 0.26, 0.44, 0.09], [1762, 0.24, 0.55, 0.1], [2349.3, 0.15, 0.66, 0.11]]
      });
      room(b, 0.3, 1.1);
      return master_(b, 0.92, 1.6);
    }],
    finish: [3.6, function (b) {
      var a = iron(330, PLATE, [0.8, 0.9, 1, 0.5, 0.4, 0.2, 0.15], 0.2, 0.2, 0.005);
      strike(b, { at: 0.002, contact: 1, gritMs: 6, grit: 0.3, gain: 0.55, seed: 71, modes: a });
      strike(b, { at: 0.075, contact: 1, gritMs: 5, grit: 0.3, gain: 0.42, seed: 72, modes: a });
      strike(b, { at: 0.002, contact: 5, gain: 0.9, modes: [[110, 1, 0.06]] });
      knock(b, 0.001, 6, 2200, 0.6, 73);
      var lv = [0.5, 0.9, 0.42, 0.4, 1, 0.3, 0.3, 0.45, 0.22, 0.1];
      [[0.34, 293.7, 0.8], [0.68, 440, 0.8], [1.02, 587.3, 1]].forEach(function (s, i) {
        strike(b, { at: s[0], contact: 0.55, gritMs: 2, grit: 0.05, gain: s[2], seed: 81 + i, modes: iron(s[1], BELL, lv, 1.25, 0.42, 0.0011) });
      });
      room(b, 0.28, 1.4);
      return master_(b, 0.85, 1.4);
    }]
  };

  function render(name, sr) {
    var p = PIECES[name], n = Math.ceil(p[0] * sr);
    return p[1]({ sr: sr, L: new Float32Array(n), R: new Float32Array(n) });
  }

  function buffer(name) {
    if (bank[name]) return bank[name];
    var r = render(name, ctx.sampleRate), buf = ctx.createBuffer(2, r.L.length, r.sr);
    buf.getChannelData(0).set(r.L); buf.getChannelData(1).set(r.R);
    return (bank[name] = buf);
  }

  /* ---------- the player ---------- */

  function open() {
    if (ctx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    // Before the first touch the browser would refuse and complain.
    var ua = navigator.userActivation;
    if (ua && !ua.hasBeenActive) return false;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain();
    var lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.12; lim.knee.value = 3;
    master.connect(lim); lim.connect(ctx.destination);
    return true;
  }

  function warm() {
    if (warming) return;
    warming = true;
    var todo = ['set', 'tap', 'tick', 'done', 'record', 'finish'];
    (function next() {
      var name = todo.shift();
      if (!name) return;
      try { buffer(name); } catch (e) { return; }
      setTimeout(next, 60);
    })();
  }

  function fire(name, rate) {
    var src = ctx.createBufferSource();
    src.buffer = buffer(name);
    src.playbackRate.value = rate || 1;
    src.connect(master);
    src.start();
  }

  function play(name, spread) {
    try {
      if (muted || !open()) return;
      var rate = 1 + (Math.random() - 0.5) * (spread || 0);
      if (ctx.state === 'running') return fire(name, rate);
      var asked = Date.now(), p = ctx.resume();
      // Late sounds are worse than none: drop it if waking up took too long.
      if (p && p.then) p.then(function () { if (!muted && Date.now() - asked < 500) fire(name, rate); }).catch(function () {});
    } catch (e) { /* silent */ }
  }

  function unlock() {
    try {
      if (!open()) return;
      if (ctx.state !== 'running') { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); }
      var s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      s.connect(ctx.destination); s.start();
      setTimeout(warm, 30);
    } catch (e) { /* silent */ }
  }

  document.addEventListener('visibilitychange', function () {
    try { if (!document.hidden && ctx && ctx.state !== 'running') { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } } catch (e) { /* silent */ }
  });

  window.GymSound = {
    unlock: unlock,
    tap: function () { play('tap', 0.05); },
    set: function () { play('set', 0.07); },
    tick: function () { play('tick'); },
    done: function () { play('done'); },
    record: function () { play('record'); },
    finish: function () { play('finish'); },
    mute: function (on) { muted = on === undefined ? true : !!on; },
    get muted() { return muted; },
    buzz: function (pattern) {
      try {
        var ua = navigator.userActivation;
        if (typeof navigator.vibrate !== 'function' || (ua && !ua.hasBeenActive)) return false;
        return !!navigator.vibrate(pattern === undefined ? 12 : pattern);
      } catch (e) { return false; }
    },
    _render: render // for the test page
  };
})();
