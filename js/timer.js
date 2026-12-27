/* GymTimer: the rest between two sets as an engraved astronomical dial.
 *
 *   var t = GymTimer.mount(el, { onDone, onTick });
 *   t.start(seconds, label [, total])   total: length of the whole rest, when resuming one after a reload
 *   t.add(±seconds)                     after the end, a positive value starts a short extra rest
 *   t.stop()                            back to the quiet dial, no onDone
 *   t.running  t.left (seconds, 0 when over)  t.total  t.endAt (ms or null)  t.destroy()
 *
 *   onTick(left)             once per new whole second shown, from the start value down to 1
 *   onDone({skipped, late})  exactly once per rest. skipped: "Weiter" was tapped.
 *                            late: ms since the real end (large if the tab was asleep)
 *
 * The timer makes no sound itself. Typical wiring:
 *   onTick: function (s) { if (s <= 3) GymSound.tick(); }
 *   onDone: function (e) { if (!e.skipped && e.late < 5000) GymSound.done(); }
 *
 * The element decides the form: from 200 px height the large dial (made for 300 and more),
 * below that the slim bar (made for 72). It fills the content box of the element.
 *
 * The moon is the real near side, cut with one single swelling line that spirals out of the
 * crater Tycho. Its lit share is exactly left / total; it wanes as it does over Germany,
 * from the right. The red hand is a second hand: it always reaches XII when the rest ends.
 */
(function () {
  'use strict';

  var INK = '#f6f4ef', SOFT = '#aaa7a0', LINE = '#2c2c30', RED = '#ff3b30', BG = '#000';
  var TAU = Math.PI * 2, SERIF = 'Archivo, "Arial Black", sans-serif';
  var ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  var LARGE_FROM = 200;

  var CSS = [
    ':where(.gymtimer-host){min-height:72px}',
    '.gymtimer{position:absolute;inset:0;overflow:hidden;color:#f6f4ef;font-family:"Instrument Sans",system-ui,sans-serif;',
    '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}',
    '.gymtimer canvas{position:absolute;left:0;top:0;display:block;pointer-events:none}',
    '.gymtimer .gt-label{position:absolute;left:var(--gt-g);right:var(--gt-g);bottom:68px;margin:0;text-align:center;',
    'font-size:15px;line-height:20px;font-weight:500;color:#aaa7a0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.gymtimer .gt-btns{position:absolute;left:var(--gt-g);right:var(--gt-g);bottom:0;max-width:480px;margin:0 auto;display:flex;gap:8px}',
    '.gymtimer button{-webkit-appearance:none;appearance:none;box-sizing:border-box;height:56px;min-width:48px;flex:1 1 0;margin:0;padding:0 8px;',
    'border:1px solid #55555b;border-radius:14px;background:#000;color:#f6f4ef;font:600 17px/1 "Instrument Sans",system-ui,sans-serif;',
    'font-variant-numeric:tabular-nums;white-space:nowrap;cursor:pointer;touch-action:manipulation;transition:transform .12s}',
    '.gymtimer button.gt-go{flex:1.5 1 0;background:#f6f4ef;border-color:#f6f4ef;color:#000;font-weight:700}',
    '.gymtimer button:active{transform:scale(.95)}',
    '.gymtimer button:focus-visible{outline:2px solid #f6f4ef;outline-offset:2px}',
    '.gymtimer [hidden]{display:none!important}',
    '.gymtimer[data-form=bar] .gt-label{display:none}',
    '.gymtimer[data-form=bar] .gt-btns{left:auto;right:var(--gt-g);bottom:auto;top:calc(50% + 3px);transform:translateY(-50%);gap:6px;margin:0}',
    '.gymtimer[data-form=bar] button{flex:none;height:48px;width:52px;padding:0;font-size:16px;border-radius:12px}',
    '.gymtimer[data-form=bar] button.gt-go{width:78px}',
    '.gymtimer[data-form=bar] .gt-u{display:none}',
    '.gymtimer .gt-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}',
    '@media (prefers-reduced-motion:reduce){.gymtimer button{transition:none}}'
  ].join('');

  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function sheet(w, h, dpr) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * dpr)); c.height = Math.max(1, Math.ceil(h * dpr));
    var g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { c: c, g: g, w: w, h: h, dpr: dpr };
  }

  /* ---------- the moon ---------- */

  // Selenographic latitude, longitude (east = right), angular radius, darkness.
  var SEAS = [
    [33, -16, .31, 1], [28, 17.5, .19, .95], [8.5, 31, .21, 1], [1, 38, .13, .9], [17, 59, .13, 1], [-8, 51, .18, .85], [-15, 35, .1, .85],
    [-21, -17, .19, .85], [-24, -39, .12, 1], [22, -55, .26, .95], [6, -50, .24, .95], [40, -50, .16, .8], [-10, -23, .12, .85], [-8, -38, .15, .8],
    [13, 4, .08, .8], [1, 1, .06, .7], [56, -20, .07, .7], [57, -5, .07, .75], [56, 10, .07, .75], [55, 24, .06, .7], [44, -30, .1, .8], [51, -9, .035, 1.2], [18, 27, .08, .9]
  ];
  // Latitude, longitude, radius, brightness of the rim.
  var CRATERS = [
    [-43, -11, .045, 1], [10, -20, .05, .9], [8, -38, .03, .8], [24, -47, .028, 1], [51, -9, .05, .3], [-58, -14, .1, .3], [-9, 61, .06, .5], [-11, 26, .05, .5],
    [-9, -2, .075, .3], [-13, -3, .055, .3], [-18, -2, .05, .3], [-25, 60, .07, .4], [-50, 0, .07, .2], [-41, 14, .06, .2], [-32, 6, .06, .2], [-28, 0, .05, .2],
    [-17, 24, .05, .3], [-30, -14, .035, .4], [-18, -40, .055, .3], [-52, -39, .08, .2], [47, 17, .045, .4], [32, 40, .05, .3], [46, 44, .06, .3], [54, 57, .06, .3], [-36, 40, .07, .2],
    [-45, 36, .06, .2], [-60, 25, .07, .2], [-67, -5, .07, .2], [-20, -62, .06, .3], [-5, -68, .08, .2], [62, -30, .06, .2], [68, 10, .06, .2], [15, -11, .03, .5], [26, 0, .03, .6]
  ];

  function onSphere(lat, lon) {
    lat *= Math.PI / 180; lon *= Math.PI / 180;
    return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
  }

  function Moon(R, pitch, dpr) {
    var size = 2 * R + 4, view = sheet(size, size, dpr), base = sheet(size, size, dpr);
    var tycho = onSphere(-43, -11), cx = tycho[0] * R, cy = -tycho[1] * R;
    var seas = SEAS.map(function (s) { return { p: onSphere(s[0], s[1]), r: s[2], d: s[3] }; });
    var craters = CRATERS.map(function (c) { return { p: onSphere(c[0], c[1]), r: c[2], b: c[3] }; });
    var rnd = rng(1609), i;
    for (i = 0; i < 150 && R > 60; i++) {
      var la = Math.asin(rnd() * 1.9 - 0.98) * 180 / Math.PI, lo = Math.asin(rnd() * 1.96 - 0.98) * 180 / Math.PI;
      craters.push({ p: onSphere(la, lo), r: 0.022 + rnd() * rnd() * 0.034, b: 0.2 });
    }
    // Uneven bright rays around Tycho.
    var raysAt = []; for (i = 0; i < 15; i++) raysAt.push([rnd() * TAU, 0.02 + rnd() * 0.05, 0.7 + rnd() * 0.9]);

    var X = [], Y = [], UX = [], UY = [], NX = [], NZ = [], SX = [], SZ = [], AL = [], CUT = [];
    var reach = R + Math.sqrt(cx * cx + cy * cy), th = 0, step = R > 60 ? 1.5 : 1.3, inside = false;
    for (;;) {
      var r = pitch * (th / TAU + 0.3);
      if (r > reach) break;
      var ux = Math.cos(th), uy = Math.sin(th), x = cx + ux * r, y = cy + uy * r;
      th += step / Math.max(r, step);
      if (x * x + y * y > (R - 0.6) * (R - 0.6)) { inside = false; continue; }
      var px = x / R, py = -y / R, pz = Math.sqrt(Math.max(0, 1 - px * px - py * py));
      var dark = 0, k, q, dx, dy, dz, d;
      var wob = 0.02 * Math.sin(px * 19 + py * 7) + 0.018 * Math.sin(py * 23 - px * 11) + 0.012 * Math.sin(px * 41 + py * 37);
      for (k = 0; k < seas.length; k++) {
        q = seas[k]; dx = px - q.p[0]; dy = py - q.p[1]; dz = pz - q.p[2];
        d = Math.sqrt(dx * dx + dy * dy + dz * dz) + wob;
        dark = Math.max(dark, q.d * (1 - smooth(q.r * 0.72, q.r * 1.12, d)));
      }
      var al = 0.93 + 0.05 * Math.sin(px * 13 + 2) * Math.sin(py * 17) - 0.6 * dark, nx = px, nz = pz, ny = py;
      for (k = 0; k < craters.length; k++) {
        q = craters[k]; dx = px - q.p[0]; dy = py - q.p[1]; dz = pz - q.p[2];
        d = Math.sqrt(dx * dx + dy * dy + dz * dz) / q.r;
        if (d > 2.2 || d < 1e-4) continue;
        var tilt = (d < 1 ? -d : Math.exp(-(d - 1) * 4)) * 0.36 / (d * q.r);
        nx += dx * tilt; ny += dy * tilt; nz += dz * tilt;
        al += q.b * (d < 1 ? 0.12 : 0.22 * (1 - smooth(1, 2.2, d))) - (d > 0.75 && d < 1 ? 0.12 : 0);
      }
      var away = r / R, aim = Math.atan2(uy, ux);
      for (k = 0; k < raysAt.length; k++) {
        var da = Math.abs(((aim - raysAt[k][0] + Math.PI * 3) % TAU) - Math.PI);
        if (away < raysAt[k][2]) al += 0.24 * (1 - smooth(raysAt[k][1] * 0.3, raysAt[k][1], da)) * (1 - away / raysAt[k][2]) * smooth(0.05, 0.12, away);
      }
      var nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
      CUT.push(inside ? 0 : 1); inside = true;
      X.push(x + size / 2); Y.push(y + size / 2); UX.push(ux); UY.push(uy); NX.push(nx / nl); NZ.push(nz / nl); SX.push(px); SZ.push(pz); AL.push(clamp(al, 0.2, 1.06));
    }
    var n = X.length, H = new Float32Array(n), B = new Float32Array(n);

    // The unlit moon: the same line, a hair in dark grey.
    base.g.strokeStyle = LINE; base.g.lineWidth = R > 60 ? 0.7 : 0.6; base.g.beginPath();
    for (i = 0; i < n; i++) base.g[CUT[i] ? 'moveTo' : 'lineTo'](X[i], Y[i]);
    base.g.stroke();
    base.g.strokeStyle = '#5a5a5e'; base.g.lineWidth = 0.9;
    base.g.beginPath(); base.g.arc(size / 2, size / 2, R, 0, TAU); base.g.stroke();

    this.R = R; this.dpr = dpr; this.size = size; this.canvas = view.c; this.k = -1;

    this.draw = function (k) {
      k = clamp(k, 0, 1);
      if (this.k >= 0 && Math.abs(k - this.k) * 2 * R < 0.14 && !((k === 0 || k === 1) && k !== this.k)) return;
      this.k = k;
      var g = view.g, sx, sz, i, j, a, w, m;
      g.clearRect(0, 0, size, size);
      g.drawImage(base.c, 0, 0, size, size);
      if (k <= 0) return;
      // Lit share k of the disc: sun at the phase angle with cos = 2k - 1, waning, so it stands to the left.
      sz = 2 * k - 1; sx = -Math.sqrt(Math.max(0, 1 - sz * sz));
      for (i = 0; i < n; i++) {
        // Relief decides the tone, the sphere decides day and night: no crater goes black at noon.
        a = SX[i] * sx + SZ[i] * sz;
        if (a <= 0) { B[i] = 0; continue; }
        m = Math.max(NX[i] * sx + NZ[i] * sz, a * 0.16);
        B[i] = pitch * 0.43 * AL[i] * (1 - Math.exp(-m * 5));
      }
      // A burin cannot jump: the swelling follows its neighbours.
      for (i = 0; i < n; i++) {
        a = i > 0 && !CUT[i] ? B[i - 1] : B[i]; m = i < n - 1 && !CUT[i + 1] ? B[i + 1] : B[i];
        w = B[i] ? (a + 2 * B[i] + m) / 4 : 0; H[i] = w < 0.05 ? 0 : w;
      }
      g.fillStyle = INK; g.beginPath();
      for (i = 0; i < n;) {
        if (!H[i]) { i++; continue; }
        a = i;
        g.moveTo(X[i] + UX[i] * H[i], Y[i] + UY[i] * H[i]);
        for (i++; i < n && H[i] && !CUT[i]; i++) g.lineTo(X[i] + UX[i] * H[i], Y[i] + UY[i] * H[i]);
        for (j = i - 1; j >= a; j--) g.lineTo(X[j] - UX[j] * H[j], Y[j] - UY[j] * H[j]);
        g.closePath();
      }
      g.fill();
      // The lit limb, thickest at its middle.
      var c = size / 2, o = R > 60 ? 1.7 : 1.1;
      g.beginPath(); g.arc(c, c, R, Math.PI / 2, Math.PI * 1.5);
      g.ellipse(c + o * 0.5, c, R - o * 0.5, R, 0, Math.PI * 1.5, Math.PI / 2, true); g.fill();
      if (k > 0.985) { g.strokeStyle = INK; g.lineWidth = 1; g.globalAlpha = (k - 0.985) / 0.015; g.beginPath(); g.arc(c, c, R - 0.2, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    };
  }

  /* ---------- engraved parts ---------- */

  function star4(g, x, y, r) {
    var a = r * 0.13;
    g.beginPath(); g.moveTo(x, y - r);
    g.quadraticCurveTo(x + a, y - a, x + r, y); g.quadraticCurveTo(x + a, y + a, x, y + r);
    g.quadraticCurveTo(x - a, y + a, x - r, y); g.quadraticCurveTo(x - a, y - a, x, y - r);
    g.fill();
  }
  function circle(g, x, y, r, w, col) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }

  // A tick: wide outside, a hair inside. p = position in seconds clockwise from XII.
  function wedge(g, p, r0, r1, w0, w1) {
    var a = p * TAU / 60, s = Math.sin(a), c = -Math.cos(a);
    g.moveTo(s * r0 - c * w0, c * r0 + s * w0); g.lineTo(s * r0 + c * w0, c * r0 - s * w0);
    g.lineTo(s * r1 + c * w1, c * r1 - s * w1); g.lineTo(s * r1 - c * w1, c * r1 + s * w1); g.closePath();
  }

  // Everything on the ring that does not change. u = 1 at an outer radius of 180.
  function Ring(R0, u, dpr) {
    var s = sheet(2 * R0 + 4, 2 * R0 + 4, dpr), g = s.g, i, a;
    g.translate(R0 + 2, R0 + 2);
    circle(g, 0, 0, 174 * u, 0.7, INK); circle(g, 0, 0, 169 * u, 0.7, INK);
    g.strokeStyle = INK; g.lineWidth = 5 * u;
    for (i = 0; i < 60; i += 2) { a = -Math.PI / 2 + i * TAU / 60; g.beginPath(); g.arc(0, 0, 171.5 * u, a, a + TAU / 60); g.stroke(); }
    circle(g, 0, 0, 126.5 * u, 0.9, INK); circle(g, 0, 0, 119.5 * u, 0.6, SOFT);
    // A band of fine hatching gives the inner edge its tone.
    g.strokeStyle = SOFT; g.lineWidth = 0.6; g.beginPath();
    var n = Math.round(TAU * 120 * u / 3.1 / 60) * 60;
    for (i = 0; i < n; i++) { a = i * TAU / n; g.moveTo(Math.cos(a) * 120 * u, Math.sin(a) * 120 * u); g.lineTo(Math.cos(a + 0.022) * 126 * u, Math.sin(a + 0.022) * 126 * u); }
    g.stroke();
    var fs = Math.max(13, 16.5 * u), few = 16.5 * u < 12.4;
    if (u > 0.5) {
      g.fillStyle = INK; g.font = '700 ' + fs + 'px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      for (i = 0; i < 12; i++) {
        if (few && i % 3) continue;
        g.save(); g.rotate(i * TAU / 12);
        if (few) g.fillText(ROMAN[i], 0, -138 * u + fs * 0.35);
        else { g.translate(0, -139 * u + fs * 0.35); g.fillText(ROMAN[i], 0, 0); }
        g.restore();
      }
    }
    this.canvas = s.c; this.size = 2 * R0 + 4;
  }

  function Sky(W, H, cx, cy, R0, dpr) {
    var s = sheet(W, H, dpr), g = s.g, rnd = rng(1801), i, x, y, d;
        circle(g, cx, cy, R0 * 1.17, 0.7, LINE);
    g.setLineDash([1.2, 5]); circle(g, cx, cy, R0 * 1.21, 1.2, '#4a4a4f'); g.setLineDash([]);
    circle(g, cx - R0 * 0.5, cy + R0 * 0.2, R0 * 1.62, 0.7, LINE); circle(g, cx + R0 * 0.62, cy - R0 * 0.1, R0 * 1.75, 0.7, LINE);
    var n = Math.min(70, Math.round(W * H / 3600));
    for (i = 0; i < n; i++) {
      x = rnd() * W; y = rnd() * (cy + R0); d = Math.hypot(x - cx, y - cy); var z = rnd();
      if (d < R0 + 9 || x < 6 || x > W - 6 || y < 6) continue;
      g.fillStyle = z > 0.6 ? INK : SOFT;
      if (z > 0.7) star4(g, x, y, 3 + (z - 0.7) * 15); else { g.beginPath(); g.arc(x, y, 0.6 + z * 0.6, 0, TAU); g.fill(); }
    }
    var fade = g.createLinearGradient(0, cy + R0 * 0.72, 0, cy + R0 + 4);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, '#000');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, cy + R0 * 0.72, W, H);
    this.canvas = s.c;
  }

  // Digits in fixed cells, with a black halo that parts the engraving around them.
  function numeral(g, text, x, y, px, halo, align) {
    g.font = '700 ' + px + 'px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    var word = /[^\d:]/.test(text), cell = 0, w = [], total = 0, i, chars = word ? [text] : text.split('');
    if (!word) for (i = 0; i < 10; i++) cell = Math.max(cell, g.measureText(String(i)).width);
    for (i = 0; i < chars.length; i++) { w[i] = word || chars[i] === ':' ? g.measureText(chars[i]).width : cell; total += w[i]; }
    var x0 = align === 'left' ? x : x - total / 2, p;
    var m = g.measureText('0'), base = y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    if (halo) {
      g.strokeStyle = BG; g.lineJoin = 'round'; g.lineWidth = halo;
      for (i = 0, p = x0; i < chars.length; p += w[i++]) g.strokeText(chars[i], p + w[i] / 2, base);
    }
    g.fillStyle = INK;
    for (i = 0, p = x0; i < chars.length; p += w[i++]) g.fillText(chars[i], p + w[i] / 2, base);
    return total;
  }

  var RAYS = (function () {
    var r = rng(1919), out = [];
    for (var i = 0; i < 120; i++) out.push({ a: (i + (r() - 0.5) * 0.5) * 0.5, l: i % 10 === 0 ? 1 : i % 5 === 0 ? 0.74 : i % 2 ? 0.24 + r() * 0.2 : 0.4 + r() * 0.24 });
    return out;
  })();

  function clock(s) { return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function spoken(s) {
    var m = Math.floor(s / 60), r = s % 60, a = [];
    if (m) a.push(m + (m === 1 ? ' Minute' : ' Minuten'));
    if (r || !m) a.push(r + (r === 1 ? ' Sekunde' : ' Sekunden'));
    return a.join(' ');
  }

  /* ---------- the instrument ---------- */

  function mount(el, opts) {
    opts = opts || {};
    if (!document.getElementById('gymtimer-css')) {
      var st = document.createElement('style'); st.id = 'gymtimer-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    var hostCS = getComputedStyle(el), oldPos = el.style.position, moved = hostCS.position === 'static';
    if (moved) el.style.position = 'relative';
    el.classList.add('gymtimer-host');

    function make(tag, cls, parent, text) {
      var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text;
      parent.appendChild(e); return e;
    }
    var root = make('div', 'gymtimer', el);
    root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Pausenuhr');
    root.style.setProperty('--gt-g', '0px');
    var canvas = make('canvas', '', root); canvas.setAttribute('aria-hidden', 'true');
    var g = canvas.getContext('2d');
    var labelEl = make('p', 'gt-label', root), btns = make('div', 'gt-btns', root);
    function button(text, unit, name, cls, fn) {
      var b = make('button', cls, btns, text); b.type = 'button'; b.setAttribute('aria-label', name);
      if (unit) make('span', 'gt-u', b, unit);
      b.addEventListener('click', fn); return b;
    }
    var bMinus = button('\u221215', ' s', '15 Sekunden weniger', '', function () { add(-15); });
    button('+30', ' s', '30 Sekunden mehr', '', function () { add(30); });
    var bGo = button('Weiter', '', 'Weiter, Pause beenden', 'gt-go', function () { finish(true, 0); });
    var readout = make('span', 'gt-sr', root); readout.setAttribute('role', 'timer'); readout.setAttribute('aria-live', 'off');
    var live = make('span', 'gt-sr', root); live.setAttribute('aria-live', 'polite');

    var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    var state = 'idle', endAt = 0, total = 0, shownSec = -1, secAt = 0, doneAt = 0;
    var handOff = 0, moonOff = 0, offAt = 0;       // eased jumps after −15 / +30
    var W = 0, H = 0, form = '', dpr = 1, geo = null, moon = null, ring = null, sky = null, sizedAt = 0;
    var raf = 0, nap = 0, endTimer = 0, settle = 0, dead = false;

    function leftNow() { return state === 'run' ? Math.max(0, (endAt - Date.now()) / 1000) : 0; }

    /* time */

    function setState(s) {
      state = s; root.dataset.state = s;
      btns.hidden = s === 'idle';
      bMinus.hidden = bGo.hidden = s === 'done';
    }
    function arm() {
      clearTimeout(endTimer);
      endTimer = setTimeout(step, Math.max(0, endAt - Date.now()) + 15);
    }
    function start(seconds, label, whole) {
      if (dead) return;
      seconds = Math.max(0, Number(seconds) || 0);
      total = Math.max(1, seconds, Number(whole) || 0); endAt = Date.now() + seconds * 1000;
      if (label !== undefined) labelEl.textContent = label == null ? '' : String(label);
      if (!labelEl.textContent) labelEl.textContent = 'Pause';
      shownSec = -1; handOff = moonOff = 0; live.textContent = '';
      setState('run'); arm(); step();
    }
    function add(seconds) {
      seconds = Number(seconds) || 0;
      if (dead || !seconds) return;
      if (state !== 'run') { if (seconds > 0) start(seconds); return; }
      var now = Date.now(), l0 = leftNow(), k0 = l0 / total, e = ease(now);
      endAt += seconds * 1000; total = Math.max(1, total + seconds);
      if (endAt <= now) { finish(false, 0); return; }
      total = Math.max(total, (endAt - now) / 1000);
      handOff = handOff * e + l0 - leftNow(); moonOff = moonOff * e + k0 - leftNow() / total; offAt = now;
      arm(); step();
    }
    function ease(now) { var t = (now - offAt) / 520; return t >= 1 || t < 0 || mq.matches ? 0 : Math.pow(1 - t, 3); }
    function stop() {
      if (dead) return;
      setState('idle'); clearTimeout(endTimer); shownSec = -1; readout.textContent = ''; live.textContent = ''; labelEl.textContent = '';
      step();
    }
    function finish(skipped, late) {
      if (dead || state !== 'run') return;
      clearTimeout(endTimer);
      doneAt = Date.now(); shownSec = 0;
      var focused = document.activeElement;
      setState('done');
      if (focused === bGo || focused === bMinus) btns.children[1].focus({ preventScroll: true });
      readout.textContent = ''; live.textContent = 'Pause vorbei';
      wake();
      if (typeof opts.onDone === 'function') opts.onDone({ skipped: !!skipped, late: late || 0 });
    }
    // One look at the clock. Everything else follows from it.
    function step() {
      if (dead) return;
      if (state === 'run') {
        var now = Date.now(), ms = endAt - now;
        if (ms <= 0) { finish(false, -ms); return; }
        var sec = Math.ceil(ms / 1000);
        if (sec !== shownSec) {
          shownSec = sec; secAt = now;
          readout.textContent = spoken(sec);
          if (sec === 30 || sec === 10) live.textContent = 'Noch ' + sec + ' Sekunden';
          wake();
          if (typeof opts.onTick === 'function') opts.onTick(sec);
          return;
        }
      }
      wake();
    }
    // Next look: every frame while somebody can see it, otherwise a few times a second.
    function wake() {
      if (raf || dead) return;
      clearTimeout(nap);
      var seen = !document.hidden && W > 0 && H > 0;
      if (seen) raf = requestAnimationFrame(frame);
      else if (state === 'run') nap = setTimeout(step, 200);
    }
    function frame() {
      raf = 0;
      if (dead) return;
      draw();
      if (state === 'run') {
        if (mq.matches && !document.hidden) { clearTimeout(nap); nap = setTimeout(step, clamp((endAt - Date.now()) % 1000 + 8, 16, 1000)); if (Date.now() >= endAt) step(); } else step();
      } else if (state === 'done' && !mq.matches && Date.now() - doneAt < 1700) wake();
    }

    /* size */

    function measure() {
      if (dead) return;
      var cs = getComputedStyle(el), box = el.getBoundingClientRect(), pad = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft];
      root.style.inset = pad.join(' ');
      var w = root.clientWidth, h = root.clientHeight, d = clamp(window.devicePixelRatio || 1, 1, 3);
      if (w === W && h === H && d === dpr) return;
      W = w; H = h; dpr = d; sizedAt = Date.now();
      if (!W || !H) { wake(); return; }
      form = H >= LARGE_FROM ? 'large' : 'bar'; root.dataset.form = form;
      // Edge to edge without padding: keep the page gutter for the buttons.
      var bleed = box.left + parseFloat(pad[3]) < 10 || window.innerWidth - box.right + parseFloat(pad[1]) < 10;
      var gut = bleed ? (form === 'bar' ? 12 : 16) : 0;
      root.style.setProperty('--gt-g', gut + 'px');
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      layout(gut); draw(); wake();
    }
    function layout(gut) {
      var old = moon, R, pitch;
      if (form === 'large') {
        var room = H - 100, R0 = Math.floor(Math.min(W - 4, room - 4) / 2);
        geo = { R0: R0, cx: W / 2, cy: 2 + R0 + Math.max(0, (room - 4 - 2 * R0) / 2), u: R0 / 180 };
        R = Math.round(109.5 * geo.u * 2) / 2; pitch = clamp(R / 34, 2.3, 4);
      } else {
        geo = { x: gut + 26, cy: H / 2 + 3, gut: gut };
        R = 21; pitch = 2.15;
      }
      geo.R = R;
      // While the element is being dragged through many sizes, stretch the old plates and cut new ones at rest.
      clearTimeout(settle);
      var close = old && old.dpr === dpr && old.form === form && old.R / R < 1.7 && old.R / R > 0.6;
      if (close && old.R !== R && Date.now() - (geo.cut = moon.cutAt) < 160) { settle = setTimeout(function () { plates(R, pitch); draw(); }, 140); moon.cutAt = Date.now(); return; }
      plates(R, pitch);
    }
    function plates(R, pitch) {
      if (dead) return;
      if (!moon || moon.R !== R || moon.dpr !== dpr) { moon = new Moon(R, pitch, dpr); moon.form = form; }
      moon.cutAt = Date.now();
      if (form === 'large') { ring = new Ring(geo.R0, geo.u, dpr); sky = new Sky(W, H, geo.cx, geo.cy, geo.R0, dpr); }
    }

    /* picture */

    function draw() {
      if (!W || !H || !moon) return;
      var now = Date.now(), left = leftNow(), e = ease(now), v = { now: now, e: e };
      v.left = Math.max(0, left + handOff * e);
      v.k = state === 'idle' ? 1 : state === 'done' ? 0 : clamp(left / total + moonOff * e, 0, 1);
      if (mq.matches && state === 'run') v.left = Math.ceil(left);
      v.t = state === 'done' ? (mq.matches ? 1e5 : now - doneAt) : -1;
      v.p = state === 'run' ? (60 - v.left % 60) % 60 : 0;
      v.last = state === 'run' && left <= 60 && v.left <= 60;
      v.hot = state === 'run' && left <= 10;
      v.beat = mq.matches ? 1 : clamp((now - secAt) / 320, 0, 1);
      moon.draw(v.k);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      if (form === 'large') drawLarge(v); else drawBar(v);
    }

    // The ring closes one notch per second, with a short overshoot like a ratchet.
    function grip(v) {
      if (state === 'done') return v.t < 0 ? 0 : 1 - smooth(0, 260, v.t);
      if (!v.hot) return 0;
      var n = 11 - shownSec, b = v.beat, spring = 1 - Math.pow(1 - b, 3) * Math.cos(b * 7);
      return clamp((n - 1 + spring) / 10, 0, 1.06);
    }

    function drawLarge(v) {
      var u = geo.u, R0 = geo.R0, R = geo.R, i, a, tight = grip(v), z = 1 - 0.075 * tight, flash = v.t >= 0 ? 1 - smooth(60, 520, v.t) : 0;
      if (sky) g.drawImage(sky.canvas, 0, 0, W, H);
      g.save(); g.translate(geo.cx, geo.cy);
      g.fillStyle = BG; g.beginPath(); g.arc(0, 0, R0, 0, TAU); g.fill();
      circle(g, 0, 0, R0 - 1, 1.6, INK); circle(g, 0, 0, R0 - 1 - 3 * u, 0.6, SOFT);
      if (tight > 0.02 && v.hot) circle(g, 0, 0, (178 - 5 * tight) * u * (1 + z) / 2, 0.6 + tight, RED);

      g.save(); g.scale(z, z);
      if (ring) g.drawImage(ring.canvas, -R0 - 2, -R0 - 2, 2 * R0 + 4, 2 * R0 + 4);
      // Ticks: white ahead of the hand, a hair behind it in the last minute, red in the last ten.
      var pale = new Path2D(), white = new Path2D(), red = new Path2D();
      for (i = 0; i < 60; i++) {
        var five = i % 5 === 0, len = five ? 14 : 8, w = five ? 1.5 : 0.75, behind = v.p - i, to = white;
        if (state === 'run') {
          if (behind < 0 && !v.last) behind += 60;
          if (behind >= 0) {
            var near = Math.exp(-behind / 2.2);
            if (v.last && i > 0) { to = pale; w *= 0.55 + near * 0.8; }
            len += near * 5;
            if (v.last && i >= 50 && v.left <= 10) { to = red; var hit = Math.exp(-behind * 5); w = (five ? 1.7 : 1.35) + hit * 1.4; len = 14 + hit * 7; }
          }
        }
        if (flash > 0) { w += flash * 1.3; len += flash * 6; }
        wedge(to, i, 165.5 * u, (165.5 - len) * u, w * Math.max(u, 0.7), 0.25);
      }
      g.fillStyle = '#6b6a66'; g.fill(pale); g.fillStyle = INK; g.fill(white); g.fillStyle = RED; g.fill(red);
      g.restore();
      if (v.t >= 0) rays(v.t, R, R0, u);

      var ms = moon.size * R / moon.R;
      g.drawImage(moon.canvas, -ms / 2, -ms / 2, ms, ms);
      if (state === 'run') hand(v, R, R0, u, z);
      if (state !== 'idle') {
        var text = state === 'done' ? 'Los' : shownSec <= 10 ? String(shownSec) : clock(shownSec);
        var size = text.length > 4 ? 0.68 : text.length === 4 ? 0.84 : state === 'done' ? 0.86 : 1.36;
        if (v.hot) size *= 1 + 0.07 * Math.pow(1 - v.beat, 3);
        numeral(g, text, 0, 0, R * size, R * 0.1);
      }
      g.restore();
    }

    function hand(v, R, R0, u, z) {
      g.save(); g.rotate(v.p * TAU / 60);
      var tip = -(R0 - 7 * u) * (z < 1 ? (1 + z) / 2 : 1), foot = -(R + 2 * u), eye = -123 * u * z;
      g.strokeStyle = BG; g.lineWidth = 3; g.fillStyle = RED; g.lineJoin = 'round';
      g.beginPath(); // the needle, with the open eye of an astrolabe's rule
      g.moveTo(0, tip); g.lineTo(1.7 * u, eye - 6 * u); g.arc(0, eye, 6 * u, -1.28, Math.PI + 1.28); g.lineTo(-1.7 * u, eye - 6 * u); g.closePath();
      g.moveTo(-1.4 * u, eye + 5 * u); g.lineTo(1.4 * u, eye + 5 * u); g.lineTo(2.6 * u, foot); g.lineTo(-2.6 * u, foot); g.closePath();
      g.stroke(); g.fill();
      g.fillStyle = BG; g.beginPath(); g.arc(0, eye, 3.3 * u, 0, TAU); g.fill();
      g.fillStyle = RED; g.beginPath(); g.moveTo(-3 * u, -foot); g.lineTo(3 * u, -foot); g.lineTo(0, -foot + 9 * u); g.closePath(); g.fill();
      g.restore();
    }

    // The new moon stands before the sun: a crown of rays shoots out and a short corona stays.
    function rays(t, R, R0, u) {
      var far = Math.hypot(Math.max(geo.cx, W - geo.cx), Math.max(geo.cy, H - geo.cy)), out = 1 - Math.pow(1 - clamp(t / 420, 0, 1), 3), i, r;
      var fade = 1 - smooth(380, 1250, t), stay = new Path2D(), shot = new Path2D();
      for (i = 0; i < RAYS.length; i++) {
        r = RAYS[i];
        wedge(stay, r.a, R + 1, R + (4 + 13 * r.l) * u * out + 1, 1.5 * u, 0.15);
        if (fade > 0) wedge(shot, r.a, R + 1, R + (far - R) * r.l * out + 1, (0.9 + 1.9 * r.l) * u, 0.15);
      }
      g.fillStyle = INK; g.fill(stay);
      if (fade > 0) { g.globalAlpha = fade; g.fill(shot); g.globalAlpha = 1; }
    }

    function drawBar(v) {
      var i, w = W - 2 * geo.gut, x0 = geo.gut, x, R = geo.R, flash = v.t >= 0 ? 1 - smooth(120, 900, v.t) : 0;
      // The dial unrolled: sixty seconds along the upper edge.
      g.fillStyle = INK; g.fillRect(0, 0, W, 1);
      for (i = 0; i <= 60; i++) {
        var five = i % 5 === 0, len = five ? 7 : 4, tw = five ? 1.4 : 0.8, behind = v.p - i, col = INK;
        if (state === 'run' && v.last && behind >= 0 && i > 0) {
          col = '#6b6a66';
          if (i >= 50 && v.left <= 10) { col = RED; var hit = Math.exp(-behind * 4); len = 8 + hit * 3; tw = 1.8 + hit * 1.4; }
        }
        len += flash * 5; tw += flash;
        x = x0 + clamp(w * i / 60, tw / 2, w - tw / 2);
        g.fillStyle = col; g.beginPath(); g.moveTo(x - tw / 2, 0); g.lineTo(x + tw / 2, 0); g.lineTo(x + 0.2, len); g.lineTo(x - 0.2, len); g.fill();
      }
      if (state === 'run') {
        x = x0 + w * v.p / 60;
        g.fillStyle = RED; g.strokeStyle = BG; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 3.6, 0); g.lineTo(x + 3.6, 0); g.lineTo(x, 12); g.closePath(); g.stroke(); g.fill();
      }
      g.save(); g.translate(geo.x, geo.cy);
      if (v.t >= 0) {
        var out = 1 - Math.pow(1 - clamp(v.t / 420, 0, 1), 3), fade = 1 - smooth(300, 1000, v.t), p = new Path2D(), q = new Path2D();
        for (i = 0; i < RAYS.length; i += 2) {
          wedge(p, RAYS[i].a, R + 0.5, R + 1 + (1 + 4 * RAYS[i].l) * out, 0.9, 0.15);
          if (fade > 0) wedge(q, RAYS[i].a, R + 0.5, R + 1 + 120 * RAYS[i].l * out, 1.6, 0.2);
        }
        g.fillStyle = INK; g.fill(p); g.globalAlpha = fade; g.fill(q); g.globalAlpha = 1;
      }
      var ms = moon.size * R / moon.R; g.drawImage(moon.canvas, -ms / 2, -ms / 2, ms, ms);
      g.restore();
      if (state !== 'idle') {
        var text = state === 'done' ? 'Los' : clock(shownSec);
        numeral(g, text, geo.x + R + 11, geo.cy, text.length > 4 ? 27 : 33, v.t >= 0 ? 6 : 0, 'left');
      }
    }

    /* life */

    var ro = window.ResizeObserver ? new ResizeObserver(measure) : null;
    if (ro) ro.observe(el); else window.addEventListener('resize', measure);
    function onSeen() { if (!document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } step(); } else if (state === 'run') { if (raf) { cancelAnimationFrame(raf); raf = 0; } wake(); } }
    document.addEventListener('visibilitychange', onSeen);
    window.addEventListener('pageshow', onSeen);
    setState('idle'); measure();
    if (document.fonts && document.fonts.load) {
      document.fonts.load('700 40px Archivo', '0123456789XVI').then(function () {
        if (!dead && geo && form === 'large') { ring = new Ring(geo.R0, geo.u, dpr); }
        draw();
      }).catch(function () {});
    }

    return {
      start: start, add: add, stop: stop,
      get running() { return state === 'run'; },
      get left() { return leftNow(); },
      get total() { return total; },
      get endAt() { return state === 'run' ? endAt : null; },
      destroy: function () {
        if (dead) return;
        dead = true; state = 'idle';
        cancelAnimationFrame(raf); clearTimeout(nap); clearTimeout(endTimer); clearTimeout(settle);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', measure);
        document.removeEventListener('visibilitychange', onSeen); window.removeEventListener('pageshow', onSeen);
        root.remove(); el.classList.remove('gymtimer-host'); if (moved) el.style.position = oldPos;
      }
    };
  }

  window.GymTimer = { mount: mount };
})();
