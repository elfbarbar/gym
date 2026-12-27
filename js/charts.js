// GymChart: the charts of the gym app, drawn as plates of an old star atlas.
// White line engraving on black with one red accent. Tone is made by lines that swell and thin.
// Every chart is inline SVG, drawn for the exact width of its box and drawn again when that changes.
(function () {
  "use strict";

  const DAY = 86400000, TAU = Math.PI * 2;
  const MONTHS = ["Jan.", "Feb.", "März", "April", "Mai", "Juni", "Juli", "Aug.", "Sept.", "Okt.", "Nov.", "Dez."];
  const MONTHS_LONG = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  const SERIF = "Archivo, 'Arial Black', sans-serif", SANS = '"Instrument Sans", system-ui, sans-serif';
  const INK = "var(--ink,#f6f4ef)", SOFT = "var(--soft,#aaa7a0)", RED = "var(--red,#ff3b30)", LINE = "var(--line,#2c2c30)";
  const GROUND = "var(--chart-bg,var(--bg,#000))", PANEL = "var(--panel,#0d0d0f)";

  // ---------------------------------------------------------------- small tools
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const isNum = v => typeof v === "number" && isFinite(v);
  const r1 = v => Math.round(v * 10) / 10;
  const r2 = v => Math.round(v * 100) / 100;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const list = v => Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v) : [];
  let serial = 0;

  function num(v, digits) {
    const [whole, rest] = Math.abs(v).toFixed(digits == null ? 2 : digits).split(".");
    const tail = digits == null ? (rest || "").replace(/0+$/, "") : rest;
    return (v < 0 ? "−" : "") + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (tail ? "," + tail : "");
  }
  const kilos = (kg, pair) => (pair ? "2 × " : "") + num(kg) + " kg";
  const tonnes = kg => num(kg / 1000, kg > 0 && kg < 950 ? 2 : 1) + " t";
  const count = (n, one, many) => num(n) + " " + (n === 1 ? one : many);

  // Even, repeatable grain: the same plate looks the same each time it is printed
  function grain(i, j) {
    let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y) {
    const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
    return lerp(lerp(grain(a, b), grain(a + 1, b), s), lerp(grain(a, b + 1), grain(a + 1, b + 1), s), t) * 2 - 1;
  }

  // ---------------------------------------------------------------- days and dates
  const dayStart = ms => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const weekday = d => (d.getDay() + 6) % 7;
  const monday = ms => { const d = dayStart(ms); return addDays(d, -weekday(d)); };
  const daysBetween = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY);
  const dm = d => d.getDate() + "." + (d.getMonth() + 1) + ".";
  // The first of a month at midnight or noon sharp stands for "some day in that month"
  function onlyMonth(ms) {
    const d = new Date(ms);
    const sharp = (day, h, m, s) => day === 1 && (h === 0 || h === 12) && !m && !s;
    return sharp(d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()) || sharp(d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds());
  }
  const monthOf = ms => { const d = new Date(ms); return onlyMonth(ms) && d.getDate() !== 1 ? new Date(ms + 14 * 3600000) : d; };
  function monthLabel(ms, now) { const d = monthOf(ms); return MONTHS[d.getMonth()] + (now - ms > 320 * DAY ? " " + String(d.getFullYear()).slice(2) : ""); }
  function longDate(ms) { const d = monthOf(ms); return (onlyMonth(ms) ? "" : d.getDate() + ". ") + MONTHS_LONG[d.getMonth()] + " " + d.getFullYear(); }

  // ---------------------------------------------------------------- type
  // Widths are measured on a hidden SVG text, so that figures count as wide as they are drawn
  let gauge = null;
  const known = new Map();
  function wide(words, size, weight, family) {
    const key = size + "|" + weight + "|" + family + "|" + words;
    if (known.has(key)) return known.get(key);
    let w = 0;
    try {
      if (!gauge || !gauge.isConnected) {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("class", "gc-gauge"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("width", "1"); svg.setAttribute("height", "1");
        gauge = document.createElementNS("http://www.w3.org/2000/svg", "text");
        svg.appendChild(gauge); document.body.appendChild(svg);
      }
      gauge.setAttribute("style", `font:${weight} ${size}px ${family};font-variant-numeric:${family === SERIF ? "normal" : "tabular-nums"};white-space:pre`);
      gauge.textContent = words;
      w = gauge.getComputedTextLength();
    } catch (e) { w = 0; }
    if (!w && words) return words.length * size * 0.56;
    known.set(key, w);
    return w;
  }
  const text = (x, y, s, o) => `<text x="${r1(x)}" y="${r1(y)}" font-family='${o.serif ? SERIF : SANS}' font-size="${o.size || 13}" font-weight="${o.weight || 500}" fill="${o.fill || SOFT}"${o.serif ? ' class="gc-serif"' : ""}${o.anchor ? ` text-anchor="${o.anchor}"` : ""}${o.more || ""}>${esc(s)}</text>`;
  function wrapText(s, size, weight, room) {
    const out = [""];
    for (const word of s.split(" ")) {
      const next = out[out.length - 1] ? out[out.length - 1] + " " + word : word;
      if (out[out.length - 1] && wide(next, size, weight, SANS) > room) out.push(word); else out[out.length - 1] = next;
    }
    return out;
  }

  // The large numeral of the plates: a white figure with a ruled shadow
  function numeral(o) {
    const { x, y, size, pair, id } = o, val = num(o.kg), pre = Math.round(size * 0.46), unit = Math.max(15, Math.round(size * 0.36));
    const a = pair ? wide("2 ×", pre, 700, SERIF) + size * 0.14 : 0, b = wide(val, size, 700, SERIF), c = wide("kg", unit, 600, SANS), gap = size * 0.16;
    const w = a + b + gap + c, x0 = o.end ? x - w : x, off = size * 0.055;
    const big = more => `<text x="${r1(x0 + a)}" y="${r1(y)}" font-family='${SERIF}' class="gc-serif" font-size="${size}" font-weight="700" ${more}>${val}</text>`;
    return {
      w, x0, box: [x0 - 6, y - size * 0.82, x0 + w + 6, y + size * 0.16],
      svg: `<defs><pattern id="${id}" width="8" height="2.5" patternUnits="userSpaceOnUse"><rect width="8" height="1.05" fill="${INK}"/></pattern></defs>` +
        `<g transform="translate(${r1(off)} ${r1(off)})">${big(`fill="url(#${id})"`)}</g>` +
        big(`fill="${INK}" stroke="${GROUND}" stroke-width="${r1(size * 0.055)}" stroke-linejoin="round" paint-order="stroke"`) +
        (pair ? text(x0, y - size * 0.06, "2 ×", { serif: 1, size: pre, weight: 700, fill: INK }) : "") +
        text(x0 + a + b + gap, y, "kg", { size: unit, weight: 600, fill: SOFT })
    };
  }

  // ---------------------------------------------------------------- the burin
  // Lines [[x, y, width], …] cut as one path of slim closed shapes, so each can swell and thin
  function engrave(cuts) {
    let d = "";
    for (const cut of cuts) {
      let run = [];
      const print = () => {
        if (run.length > 1) {
          const up = [], down = [];
          run.forEach((p, i) => {
            const a = run[Math.max(0, i - 1)], b = run[Math.min(run.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, h = Math.max(0.05, p[2] / 2);
            up.push(r2(p[0] - dy / l * h) + " " + r2(p[1] + dx / l * h)); down.push(r2(p[0] + dy / l * h) + " " + r2(p[1] - dx / l * h));
          });
          d += "M" + up.join("L") + "L" + down.reverse().join("L") + "Z";
        }
        run = [];
      };
      for (const p of cut) { if (p[2] > 0.04) run.push(p); else print(); }
      print();
    }
    return d;
  }
  const star = (x, y, r, fill, more) => {
    let d = "";
    for (let q = 0; q < 8; q++) { const a = q * TAU / 8 - Math.PI / 2, l = q % 2 ? r * 0.24 : r; d += (q ? "L" : "M") + r1(x + Math.cos(a) * l) + " " + r1(y + Math.sin(a) * l); }
    return `<path d="${d}Z" fill="${fill || INK}"${more || ""}/>`;
  };
  const ringStar = (x, y, r) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="none" stroke="${INK}" stroke-width="1.5"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * 0.34)}" fill="${INK}"/>`;
  const poly = (pts, close) => pts.map((p, i) => (i ? "L" : "M") + r1(p[0]) + " " + r1(p[1])).join("") + (close ? "Z" : "");

  // A column or bar of ruled lines: the heavier the weight, the closer they lie. Light falls from the left
  function ruled(x, top, w, base, tone, seed) {
    const pitch = lerp(6.6, 1.95, clamp(tone, 0, 1)), cuts = [], swell = Math.min(1.25, pitch * 0.46);
    for (let y = base - pitch * 0.7, k = 0; y > top + 0.8; y -= pitch, k++) {
      const cut = [], bite = 0.05 + 0.1 * grain(k, seed);
      for (let i = 0; i <= 5; i++) { const t = i / 5; cut.push([x + w * lerp(bite, 1, t), y, lerp(0.35, swell, t * t * (3 - 2 * t))]); }
      cuts.push(cut);
    }
    return `<path d="${engrave(cuts)}" fill="${INK}"/>`;
  }

  // A small sign with a double rim, like the title boxes of the atlas
  function plaque(cx, top, W, big, small, aside) {
    const lead = wide(big, 19, 700, SERIF), w = Math.ceil(Math.max(lead + (aside ? 10 + wide(aside, 14, 600, SANS) : 0), wide(small, 13, 500, SANS))) + 28, h = 54, x = clamp(cx - w / 2, 1, Math.max(1, W - w - 1));
    return `<g><rect x="${r1(x)}" y="${r1(top)}" width="${w}" height="${h}" rx="10" fill="${PANEL}" stroke="${INK}" stroke-width="1.2"/>` +
      `<rect x="${r1(x + 3)}" y="${r1(top + 3)}" width="${w - 6}" height="${h - 6}" rx="7.5" fill="none" stroke="${INK}" stroke-width=".6" opacity=".45"/>` +
      text(x + 14, top + 24.5, big, { serif: 1, size: 19, weight: 700, fill: INK }) + (aside ? text(x + 24 + lead, top + 24.5, aside, { size: 14, weight: 600 }) : "") + text(x + 14, top + 42, small, { size: 13 }) + "</g>";
  }
  const hits = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

  // ---------------------------------------------------------------- the frame every chart stands in
  function css() {
    if (document.getElementById("gym-chart-css")) return;
    const s = document.createElement("style");
    s.id = "gym-chart-css";
    s.textContent = `
.gc{position:relative;width:100%;min-width:0;color:${INK};font-family:${SANS};-webkit-tap-highlight-color:transparent}
.gc svg{display:block;font-variant-numeric:tabular-nums;user-select:none;-webkit-user-select:none}
.gc svg .gc-serif{font-variant-numeric:normal}
.gc-gauge{position:absolute;left:0;top:0;visibility:hidden;pointer-events:none}
.gc-touch{touch-action:pan-y;cursor:pointer;outline:none}
.gc-touch:focus-visible,.gc-scroll:focus-visible{outline:2px solid ${INK};outline-offset:3px;border-radius:8px}
.gc-dim{transition:opacity .16s}
.gc-row{display:flex}
.gc-scroll{flex:1 1 auto;min-width:0;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scrollbar-width:none;outline:none;cursor:pointer}
.gc-scroll::-webkit-scrollbar{display:none}
.gc-key{display:flex;flex-wrap:wrap;gap:6px 18px;align-items:center;margin-top:12px;font-size:14px;line-height:20px;color:${SOFT}}
.gc-key span{display:inline-flex;align-items:center;gap:7px}
.gc-say{margin-top:10px;font-size:15px;line-height:22px;min-height:22px;color:${INK};font-weight:500;font-variant-numeric:tabular-nums}
.gc-say b{font-family:${SERIF};font-weight:700;font-size:17px}
@media (prefers-reduced-motion:no-preference){
.gc-in{animation:gc-in .55s cubic-bezier(.2,.7,.2,1) var(--d,0s) both}
.gc-up{animation:gc-up .6s cubic-bezier(.2,.8,.2,1) var(--d,0s) both}
.gc-grow{transform-box:fill-box;transform-origin:50% 100%;animation:gc-grow .6s cubic-bezier(.2,.8,.2,1) var(--d,0s) both}
.gc-flag{transform-box:fill-box;transform-origin:0 50%;animation:gc-flag .5s cubic-bezier(.3,1.5,.5,1) var(--d,0s) both}
}
@keyframes gc-in{from{opacity:0}to{opacity:1}}
@keyframes gc-up{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes gc-grow{from{opacity:0;transform:scaleY(.2)}to{opacity:1;transform:none}}
@keyframes gc-flag{from{transform:scaleX(0)}to{transform:scaleX(1)}}`;
    document.head.appendChild(s);
  }

  // Sets up the box, draws, draws again when its width or the fonts change, and tidies up after itself
  function frame(el, draw, tidy) {
    css();
    const box = document.createElement("div");
    box.className = "gc";
    el.textContent = "";
    el.appendChild(box);
    let width = 0, gone = false, tick = 0;
    function print(fresh) {
      if (gone) return;
      const w = Math.floor(box.clientWidth);
      if (w < 40) return;
      const first = !width;
      width = w;
      draw(box, w, first || fresh === true);
    }
    const chartResizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(function redrawChartOnResize() {
      if (gone || Math.floor(box.clientWidth) === width) return;
      cancelAnimationFrame(tick);
      tick = requestAnimationFrame(() => print(false));
    }) : null;
    print(true);
    if (chartResizeObserver) chartResizeObserver.observe(box);
    try {
      const fonts = document.fonts, waiting = ["700 48px Archivo", '500 13px "Instrument Sans"'].filter(f => !fonts.check(f));
      if (waiting.length) Promise.all(waiting.map(f => fonts.load(f))).then(got => { known.clear(); if (got.some(g => g.length) && width) print(false); }, () => {});
    } catch (e) { /* no font loading here: the fallback faces stay */ }
    return {
      box, print,
      destroy() {
        if (gone) return;
        gone = true;
        cancelAnimationFrame(tick);
        if (chartResizeObserver) chartResizeObserver.disconnect();
        if (tidy) tidy();
        box.remove();
      }
    };
  }

  // Finger, mouse and arrow keys on a drawing: pick(x, y) gives an index or -1, show(index) draws it
  function scrub(node, pick, show, size, start) {
    let at = -1, rest = 0;
    const go = i => { if (i !== at) { at = i; show(i); } };
    const place = e => { const b = node.getBoundingClientRect(); go(pick(e.clientX - b.left, e.clientY - b.top)); };
    const wait = () => { clearTimeout(rest); rest = setTimeout(() => go(-1), 4000); };
    node.addEventListener("pointerdown", e => { clearTimeout(rest); at = -2; place(e); });
    node.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || e.buttons || e.pressure > 0) { clearTimeout(rest); place(e); } });
    node.addEventListener("pointerup", e => { if (e.pointerType !== "mouse") wait(); });
    node.addEventListener("pointercancel", () => go(-1));
    node.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") go(-1); });
    node.addEventListener("keydown", e => {
      const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
      if (step) { e.preventDefault(); clearTimeout(rest); go(clamp(at < 0 ? start : at + step, 0, size - 1)); }
      else if (e.key === "Escape") go(-1);
    });
    node.addEventListener("blur", () => go(-1));
    return () => clearTimeout(rest);
  }

  // ---------------------------------------------------------------- the mountain
  function stepsOf(ex) {
    const out = [];
    for (const h of list(ex && ex.history)) if (h && isNum(h.kg)) {
      const last = out[out.length - 1];
      if (last && last.kg === h.kg) { if (last.at == null && isNum(h.at)) last.at = h.at; } else out.push({ kg: h.kg, at: isNum(h.at) ? h.at : null });
    }
    if (ex && isNum(ex.kg)) {
      const last = out[out.length - 1], since = isNum(ex.since) ? ex.since : null;
      if (last && last.kg === ex.kg) { last.at = since == null ? last.at : since; last.now = true; } else out.push({ kg: ex.kg, at: since, now: true });
    }
    return out;
  }

  // Each weight is a ledge: a corner, a terrace that dips a little, then the face up to the next one
  function massif(steps, o) {
    const n = steps.length, all = steps.map(s => s.kg), lo = Math.min(...all), hi = Math.max(...all);
    const gain = hi > lo ? clamp((hi - lo) / Math.max(1, Math.abs(hi)) / 0.22, 0.5, 1) : 0, foot = lerp(o.top, o.foot, gain);
    const Y = kg => hi > lo ? lerp(foot, o.top, (kg - lo) / (hi - lo)) : o.top;
    const sp = n > 1 ? Math.min(o.sx / (n - 0.42), (o.sx - o.first) / (n - 1)) : o.sx * 0.6;
    const ledges = steps.map((s, i) => ({ x: o.sx - sp * (n - 1 - i), y: Y(s.kg), i }));
    const pts = [], a = ledges[0], z = ledges[n - 1], rough = o.rough, tall = o.base - o.top, mark = [];
    const jag = (p, q, k, amp, seed) => {
      for (let i = 1; i <= k; i++) { const t = i / (k + 1), dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, s = amp * noise(seed * 3.7 + i * 1.9, seed + 0.5); pts.push([lerp(p[0], q[0], t) - dy / l * s, lerp(p[1], q[1], t) + dx / l * s]); }
    };
    // From the foot at the left edge up to the first ledge
    const foothold = [-6, Math.min(o.base - 2, a.y + Math.min(tall * 0.34, Math.max(6, a.x * 0.8)))];
    pts.push(foothold); jag(foothold, [a.x, a.y], a.x > 60 ? 3 : a.x > 26 ? 1 : 0, 5 * rough, 2);
    ledges.forEach((p, i) => {
      mark.push(pts.length); pts.push([p.x, p.y]);
      const q = ledges[i + 1];
      if (!q) return;
      const up = q.y <= p.y, end = [p.x + sp * (up ? 0.54 : 0.4), p.y + (up ? clamp(sp * 0.09, 0.4, 7) * (rough ? 1 : 0.6) : 0.4)];
      if (sp > 44) jag([p.x, p.y], end, sp > 110 ? 5 : 2, (sp > 110 ? 5.5 : 3) * rough, i + 11);
      p.edge = end; pts.push(end);
      jag(end, [q.x, q.y], sp > 90 ? 4 : sp > 34 ? 2 : sp > 18 ? 1 : 0, clamp(sp * 0.09, 1.2, 6) * rough, i + 31);
    });
    // Behind the last ledge the mountain simply ends
    const r = o.W - z.x, room = o.base - z.y;
    pts.push([z.x + r * 0.24, z.y + room * 0.2], [z.x + r * 0.41, z.y + room * 0.245], [z.x + r * 0.68, z.y + room * 0.5], [z.x + r * 0.83, z.y + room * 0.54], [o.W + 6, z.y + room * 0.72]);
    const at = x => { for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [e, f] = pts[i - 1], [g, h] = pts[i], k = (h - f) / ((g - e) || 1e-3); return [f + (x - e) * k, k]; } return [pts[pts.length - 1][1], 1]; };
    return { pts, ledges, mark, sp, at, foot, n };
  }
  // The flanks: long dense cuts below what falls to the right, short light ones below what rises
  function flanks(m, o) {
    const cuts = [];
    for (let x = -3; x < o.W + 3; x += o.step) {
      const [y, k] = m.at(x), fall = k >= 0, s = fall ? 1 : -1, steep = Math.abs(k), lean = Math.min(0.34, 0.66 / Math.max(0.01, steep));
      const len = Math.min((fall ? o.long : o.short) * (0.6 + 0.62 * Math.abs(noise(x * 0.17, 1.5))), Math.max(3, (o.base || 1e4) - y - 5)), cut = [];
      for (let i = 0; i <= o.parts; i++) { const t = i / o.parts; cut.push([x + s * t * len * lean, y + t * len, (fall ? o.heavy : o.heavy * 0.66) * (1 - t * 0.94) * (i < 1 || noise(x * 0.2, i * 0.62 + 7) > -0.32 ? 1 : 0)]); }
      cuts.push([x, cut]);
    }
    return cuts;
  }
  const flagSvg = (x, y, s, cls, d) => `<path d="M${r1(x)} ${r1(y + 1)}V${r1(y - s)}" stroke="${INK}" stroke-width="${s > 14 ? 1.6 : 1}" stroke-linecap="round"/><path class="${cls || ""}" style="--d:${d || 0}s" d="M${r1(x + 0.5)} ${r1(y - s)}L${r1(x + s * 0.72)} ${r1(y - s * 0.74)}L${r1(x + 0.5)} ${r1(y - s * 0.48)}Z" fill="${RED}"/>`;

  // Fine circles around a point, a few meridians and stars: the sky of the atlas
  function sky(W, H, cx, cy, first, gap, seed, keep, at) {
    let rings = "", rays = "", dots = "";
    const far = Math.hypot(Math.max(cx, W - cx), H);
    for (let r = first, k = 0; r < far; r += gap + k * 1.5, k++) rings += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}"/>`;
    for (let k = 0; k < 24; k++) { const a = k * TAU / 24 + 0.06; rays += `M${r1(cx + Math.cos(a) * first)} ${r1(cy + Math.sin(a) * first)}L${r1(cx + Math.cos(a) * far)} ${r1(cy + Math.sin(a) * far)}`; }
    const n = clamp(Math.round(W / 17), 16, 60);
    for (let k = 0; k < n; k++) {
      const x = 6 + grain(k, seed) * (W - 12), y = 5 + grain(k, seed + 1) * H * 0.72, r = grain(k, seed + 2);
      if (keep && keep.some(b => x > b[0] - 7 && x < b[2] + 7 && y > b[1] - 7 && y < b[3] + 7)) continue;
      if (at && [-7, 0, 7].some(d => y > at(x + d)[0] - 9)) continue;
      dots += r > 0.72 ? star(x, y, 3 + r * 2.4, INK, ' opacity=".9"') : `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(0.5 + r)}" fill="${INK}" opacity="${r1(0.4 + r * 0.5)}"/>`;
    }
    return `<g fill="none" stroke="${INK}" stroke-width=".7" opacity=".2">${rings}<path d="${rays}" opacity=".75"/></g>${dots}`;
  }

  function campScene(W, step, ex, id, fresh) {
    const words = wrapText(step ? "Jede Steigerung wird eine Stufe im Berg." : "Mit deinem ersten Gewicht beginnt der Aufstieg.", 14, 500, W - 4);
    const H = clamp(Math.round(W * 0.7), 230, 330) + words.length * 19, ground = H - 52 - words.length * 19, go = c => fresh ? ` class="${c}"` : "";
    const peak = [[W * 0.3, ground - 4], [W * 0.42, ground - H * 0.2], [W * 0.47, ground - H * 0.18], [W * 0.58, ground - H * 0.38], [W * 0.63, ground - H * 0.35], [W * 0.76, ground - H * 0.56], [W * 0.83, ground - H * 0.42], [W * 0.88, ground - H * 0.44], [W + 4, ground - H * 0.16]];
    // The camp stands on a low shoulder in the foreground
    const land = x => ground - 5 * Math.sin(x / W * 5.2 + 0.4) + 2.4 * noise(x * 0.05, 3), cuts = [];
    let line = ""; for (let x = -4; x <= W + 4; x += 6) line += (line ? "L" : "M") + r1(x) + " " + r1(land(x));
    for (let x = -4; x < W + 6; x += 1.9) { const y = land(x), len = 7 + 15 * Math.abs(noise(x * 0.11, 9)), cut = []; for (let i = 0; i <= 4; i++) { const t = i / 4; cut.push([x + t * len * 0.5, y + t * len, 0.75 * (1 - t) * (noise(x * 0.2, i + 4) > -0.3 ? 1 : 0)]); } cuts.push(cut); }
    const tx = Math.max(52, W * 0.17), ty = land(tx) + 1, s = 27, tent = [];
    for (let k = 0; k < 13; k++) { const t = k / 12, x0 = tx + 1 + t * s * 1.12, top = ty - s * 1.18 * (1 - t); if (t < 1) tent.push([[x0, top + 1.5, 0.7], [x0 + 1.6, (top + ty) / 2, 1.2], [x0 + 2.4, ty, 0.5]]); }
    const camp = `<path d="${poly([[tx - s, ty], [tx, ty - s * 1.18], [tx + s * 1.12, ty]], true)}" fill="${GROUND}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><path d="${engrave(tent)}" fill="${INK}"/>` +
      `<path d="M${r1(tx)} ${r1(ty - s * 1.18)}L${r1(tx - 7)} ${r1(ty)}M${r1(tx)} ${r1(ty - s * 1.18)}V${r1(ty)}M${r1(tx)} ${r1(ty - s * 1.18)}l-3 -5M${r1(tx)} ${r1(ty - s * 1.18)}l3.4 -5M${r1(tx - s)} ${r1(ty)}l-8 3M${r1(tx + s * 1.12)} ${r1(ty)}l8 3" fill="none" stroke="${INK}" stroke-width="1.1" stroke-linecap="round"/>`;
    const n = step ? numeral({ kg: step.kg, pair: ex.pair, x: 2, y: 54, size: W < 340 ? 46 : 54, id: id + "n" }) : null;
    const when = step && step.at != null ? "Basislager seit " + (onlyMonth(step.at) ? monthLabel(step.at, step.at) : dm(new Date(step.at))) : "Basislager";
    const hole = n ? n.box : [0, 0, 0, 0], skyPath = `M-9 -9H${W + 9}V${H + 9}H-9Z` + (n ? `M${r1(hole[0])} ${r1(hole[1])}V${r1(hole[3])}H${r1(hole[2])}V${r1(hole[1])}Z` : "");
    return { H, svg: `<defs><clipPath id="${id}s"><path clip-rule="evenodd" d="${skyPath}"/></clipPath><clipPath id="${id}g"><path d="M-9 -9H${W + 9}V${r1(ground - 8)}H-9Z"/></clipPath></defs>` +
      `<g clip-path="url(#${id}g)"><g clip-path="url(#${id}s)">${sky(W, ground - 20, peak[5][0], peak[5][1], 40, 27, 5, n ? [hole] : null, x => { const i = peak.findIndex(p => x <= p[0]); return [i > 0 ? lerp(peak[i - 1][1], peak[i][1], (x - peak[i - 1][0]) / (peak[i][0] - peak[i - 1][0])) : ground]; })}</g></g>` +
      `<g${go("gc-in")} style="--d:.2s"><path d="${poly(peak)}V${r1(ground)}H${r1(peak[0][0])}Z" fill="${GROUND}"/><path d="${poly(peak)}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-dasharray="1.2 4.6" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/></g>` +
      `<path d="${line}V${H}H-4Z" fill="${GROUND}"/><path d="${engrave(cuts)}" fill="${INK}"/><path d="${line}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>` +
      `<g${go("gc-up")}>${camp}</g>${step ? flagSvg(tx + s * 1.12 + 22, land(tx + s * 1.12 + 22), 30, fresh ? "gc-flag" : "", 0.35) + `<g${go("gc-up")} style="--d:.15s">${n.svg}</g>` : ""}` +
      `<rect x="-2" y="${H - 42 - (words.length - 1) * 18}" width="${W + 4}" height="60" fill="${GROUND}"/>` +
      text(2, H - 24 - (words.length - 1) * 18, when, { serif: 1, size: 18, weight: 700, fill: INK }) + words.map((w, i) => text(2, H - 4 - (words.length - 1 - i) * 18, w, { size: 14 })).join("") };
  }

  function climb(el, ex, opts) {
    let work = list(opts && opts.workouts), steps = stepsOf(ex), stop = null, newest = -1;
    const id = "gc" + ++serial;

    // Trainings done with this weight while it was the valid one
    function trained(i) {
      const s = steps[i], from = s.at, to = i < steps.length - 1 ? steps[i + 1].at : null, same = steps.filter(o => o.kg === s.kg).length;
      if (same > 1 && (from == null || (i < steps.length - 1 && to == null))) return 0;
      const a = from == null || onlyMonth(from) ? -Infinity : +dayStart(from), b = same > 1 && to != null ? to : Infinity;
      return work.filter(w => w && w.start >= a && w.start < b && list(w.sets).some(q => q.ex === ex.id && q.kg === s.kg)).length;
    }
    function draw(box, W, fresh) {
      if (stop) stop();
      stop = null;
      const now = opts && isNum(opts.now) ? opts.now : Date.now(), n = steps.length, name = ex && ex.name ? ex.name : "Übung";
      if (n < 2) {
        const one = steps[0], c = campScene(W, one || null, ex || {}, id, fresh);
        const label = name + ": " + (one ? "erstes Gewicht " + kilos(one.kg, ex.pair) : "noch kein Gewicht");
        box.innerHTML = `<svg width="${W}" height="${c.H}" viewBox="0 0 ${W} ${c.H}" role="img" aria-label="${esc(label)}">${c.svg}</svg>`;
        return;
      }
      const H = clamp(Math.round(W * 0.84), 284, 380), size = W < 340 ? 46 : W > 600 ? 64 : 56, base = H - (steps.some(s => s.at != null) ? 26 : 9), live = !!steps[n - 1].now;
      const top = live ? Math.round(size * 0.82) + 16 : 40, m = massif(steps, { W, top, foot: base - (base - top) * 0.36, base, sx: W * (W > 600 ? 0.8 : 0.765), first: 40, rough: 1 }), z = m.ledges[n - 1];
      const cls = c => fresh ? ` class="${c}"` : "", late = i => newest >= 0 ? (i >= newest ? 0.1 : -9) : Math.min(0.045, 0.7 / n) * i;

      // The numeral hangs beside the flag, above all rock below it
      let numb = null, lead = "";
      if (live) {
        numb = numeral({ kg: steps[n - 1].kg, pair: ex.pair, x: z.x - 11, y: 0, size, end: true, id: id + "n" });
        const peak = steps.every(s => s.kg <= steps[n - 1].kg), end = peak ? Math.max(z.x - 11, numb.w + 3) : W - 2;
        const low = Math.min(peak ? z.y : z.y - 34, ...[numb.w].flatMap(w => { const out = []; for (let x = end - w - 4; x < (peak ? z.x : end); x += 3) out.push(m.at(x)[0]); return out; }));
        numb = numeral({ kg: steps[n - 1].kg, pair: ex.pair, x: end, y: Math.max(size * 0.78, low - 11), size, end: true, id: id + "n" });
        if (!peak && z.y - 34 > numb.box[3]) lead = `<path d="M${r1(z.x)} ${r1(z.y - 31)}V${r1(numb.box[3])}" stroke="${INK}" stroke-width="1" stroke-dasharray=".9 4.2" stroke-linecap="round"/>`;
      }

      // Former weights at their ledges, as many as fit without touching
      const taken = numb ? [numb.box] : [], tags = [], order = [0], last = live ? n - 2 : n - 1;
      if (last > 0) order.push(last);
      for (let gap = last; gap > 1; gap /= 2) for (let q = gap / 2; q < last; q += gap / 2) { const i = Math.round(q); if (!order.includes(i)) order.push(i); }
      for (const i of order) {
        const p = m.ledges[i], s = num(steps[i].kg), w = wide(s, 15, 600, SERIF), rises = !m.ledges[i + 1] || m.ledges[i + 1].y <= p.y;
        let x = rises ? (p.edge ? Math.min(p.edge[0] - 1, p.x + w * 0.6 + 4) : p.x + w / 2) - w : p.x;
        x = clamp(x, 3, W - w - 3);
        const y = Math.min(p.y, ...m.pts.filter(q => q[0] >= x - 1 && q[0] <= x + w + 1).map(q => q[1])) - 9, b = [x - 5, y - 13, x + w + 5, y + 4];
        if (taken.some(t => hits(t, b))) continue;
        taken.push(b);
        tags.push(`<g${cls("gc-in")} style="--d:${r2(Math.max(0, late(i) + 0.15))}s">${text(x, y, s, { serif: 1, size: 15, weight: 600 })}<path d="M${r1(x - 3)} ${r1(y - 3.6)}L${r1(x + w + 3)} ${r1(y - 6.6)}" stroke="${SOFT}" stroke-width="1.2" stroke-linecap="round"/></g>`);
      }

      // Dates on the graduated line at the foot, only those that are known
      const words = steps.map(s => s.at == null ? "" : now - s.at > 45 * DAY || onlyMonth(s.at) ? monthLabel(s.at, now) : dm(new Date(s.at)));
      words.forEach((w, i) => { if (w && !onlyMonth(steps[i].at) && now - steps[i].at < 320 * DAY && words.some((v, j) => j !== i && v === w)) words[i] = "~" + i; });
      words.forEach((w, i) => { if (w[0] === "~") words[i] = dm(new Date(steps[i].at)); });
      const spots = [], dates = [], dated = steps.map((s, i) => i).filter(i => words[i]);
      for (const i of [n - 1, 0, ...order].filter((v, k, a) => a.indexOf(v) === k && dated.includes(v))) {
        if (dated.some(j => j < i && words[j] === words[i])) continue;
        const w = wide(words[i], 13, 600, SANS), x = clamp(m.ledges[i].x - w / 2, 1, W - w - 1), b = [x - 4, 0, x + w + 4, 1];
        if (spots.some(t => hits(t, b))) continue;
        spots.push(b); dates.push(i);
        spots[spots.length - 1].text = text(x, H - 4, words[i], { size: 13, weight: i === n - 1 && live ? 600 : 500, fill: i === n - 1 && live ? INK : SOFT });
      }
      let scale = ""; for (let x = 2; x < W; x += 6) scale += `M${x} ${base}v2.6`;
      const ticks = m.ledges.map(p => `M${r1(p.x)} ${base - 5}v7.6`).join(""), plumb = dates.map(i => `M${r1(m.ledges[i].x)} ${r1(m.ledges[i].y + 7)}V${base - 8}`).join("");

      // Rock, cut into one piece per ledge so that the mountain can build itself from the left
      const long = clamp(m.sp * 1.15, 26, 78) * (H / 310), all = flanks(m, { W, base, step: 1.7, long, short: long * 0.5, parts: 9, heavy: 1.12 }), pieces = [];
      for (let i = 0; i <= n; i++) {
        const from = i ? m.ledges[i - 1].x : -9, to = i < n ? m.ledges[i].x : W + 9;
        const a = i ? m.mark[i - 1] : 0, b = i < n ? m.mark[i] : m.pts.length - 1;
        pieces.push(`<g${cls("gc-up")} style="--d:${r2(Math.max(0, late(i)))}s"><path d="${engrave(all.filter(c => c[0] >= from && c[0] < to).map(c => c[1]))}" fill="${INK}"/><path d="${poly(m.pts.slice(a, b + 1))}" fill="none" stroke="${INK}" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/></g>`);
      }
      const holes = taken.map(b => `M${r1(b[0])} ${r1(b[1])}V${r1(b[3])}H${r1(b[2])}V${r1(b[1])}Z`).join("");
      const gain = steps[n - 1].kg - steps[0].kg, told = `${name}: ${kilos(steps[n - 1].kg, ex.pair)}${live ? " aktuell" : ""}, ${n} Stufen seit ${kilos(steps[0].kg, ex.pair)}${gain > 0 ? ", " + num(gain) + " kg mehr" : ""}`;
      box.innerHTML = `<svg class="gc-touch" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" tabindex="0" role="slider" aria-orientation="horizontal" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${n}" aria-label="${esc(told)}" aria-valuetext="${esc(kilos(steps[n - 1].kg, ex.pair))}">` +
        `<defs><clipPath id="${id}s"><path clip-rule="evenodd" d="${poly(m.pts)}V-20H-6Z${holes}"/></clipPath></defs>` +
        `<g clip-path="url(#${id}s)">${sky(W, H * 0.8, z.x, z.y - 10, 40, 27, 21, taken, m.at)}</g>` +
        `<path d="${scale}" stroke="${INK}" stroke-width=".8" opacity=".32"/><path d="M0 ${base}H${W}" stroke="${INK}" stroke-width=".9" opacity=".55"/><path d="${ticks}" stroke="${INK}" stroke-width="1.2" opacity="${n > 24 ? 0.6 : 0.9}"/>` +
        `<path d="${plumb}" stroke="${INK}" stroke-width=".9" stroke-dasharray=".9 4.2" stroke-linecap="round" opacity=".55"/>` +
        pieces.join("") + spots.map(s => s.text).join("") + tags.join("") +
        (live ? `<g class="gc-dim" data-numb><g${cls("gc-up")} style="--d:.3s">${numb.svg}</g></g>` + lead + flagSvg(z.x, z.y, 27, fresh ? "gc-flag" : "", newest >= 0 ? 0.45 : 0.75) : text(3, 18, "Zurzeit kein Gewicht eingetragen", { size: 14 })) + `<g data-tip></g></svg>`;
      newest = -1;

      const node = box.firstChild, tip = node.querySelector("[data-tip]"), dim = node.querySelector("[data-numb]");
      stop = scrub(node, x => { let best = 0; m.ledges.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(m.ledges[best].x - x)) best = i; }); return best; }, i => {
        if (dim) dim.style.opacity = i < 0 ? 1 : 0.14;
        if (i < 0) { tip.innerHTML = ""; return; }
        const s = steps[i], p = m.ledges[i], t = trained(i), up = i ? s.kg - steps[i - 1].kg : 0;
        const big = kilos(s.kg, ex.pair), aside = up ? (up > 0 ? "+" : "") + num(up) + " kg" : "", small = (s.at == null ? "Datum unbekannt" : (s.now ? "seit " : "ab ") + longDate(s.at)) + (t ? ", " + count(t, "Training", "Trainings") : "");
        let marks = ""; for (let k = 0; k < 20; k++) { const a = k * TAU / 20; marks += `M${r1(p.x + Math.cos(a) * 10)} ${r1(p.y + Math.sin(a) * 10)}L${r1(p.x + Math.cos(a) * 12.5)} ${r1(p.y + Math.sin(a) * 12.5)}`; }
        tip.innerHTML = `<path d="M${r1(p.x)} ${r1(p.y + 13)}V${base}" stroke="${INK}" stroke-width="1"/><circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="9" fill="none" stroke="${INK}" stroke-width="1.4"/><path d="${marks}" stroke="${INK}" stroke-width=".9"/><circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="3" fill="${s.now ? RED : INK}"/>` + plaque(p.x, p.y - 76 < 1 ? Math.min(p.y + 20, base - 62) : p.y - 76, W, big, small, aside);
        node.setAttribute("aria-valuenow", i + 1);
        node.setAttribute("aria-valuetext", [big, aside, small].filter(Boolean).join(", "));
      }, n, n - 1);
    }
    const f = frame(el, draw, () => { if (stop) stop(); });
    return {
      update(next, more) {
        const before = steps;
        ex = next; steps = stepsOf(ex);
        if (more) { opts = Object.assign({}, opts, more); if (more.workouts) work = list(more.workouts); }
        const grew = steps.length > before.length;
        newest = grew && steps.length > 2 ? steps.length - 1 : -1;
        f.print(grew);
      },
      destroy: f.destroy
    };
  }

  // The same mountain, thumbnail size, as a string for list rows
  function spark(ex) {
    const W = 84, H = 28, steps = stepsOf(ex), n = steps.length;
    const open = `<svg xmlns="http://www.w3.org/2000/svg" width="84" height="28" viewBox="0 0 84 28" aria-hidden="true" focusable="false" style="display:block">`;
    if (!n) return open + `<path d="M1 25L16 19L22 21L38 12L44 15L58 7L68 16L73 15L83 22" fill="none" stroke="${SOFT}" stroke-width="1.2" stroke-dasharray=".1 3.4" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/></svg>`;
    const live = steps[n - 1].now, m = massif(steps, { W, top: n > 1 ? 9 : 15, foot: 22.5, base: 27.5, sx: n > 1 ? 63 : 40, first: 8, rough: 0 }), z = m.ledges[n - 1];
    const cuts = flanks(m, { W, step: 1.9, long: 11, short: 5.5, parts: 4, heavy: 0.95 }).map(c => c[1]);
    return open + `<path d="${engrave(cuts)}" fill="${INK}" opacity=".8"/><path d="${poly(m.pts)}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/>${live ? flagSvg(z.x, z.y, 8.4) : ""}</svg>`;
  }

  // ---------------------------------------------------------------- the year as a sky
  function year(el, workouts, opts) {
    const WEEKS = 26, GOAL = 4;
    let work = list(workouts), place = null, picked = -1;
    function draw(box, W, fresh) {
      const now = opts && isNum(opts.now) ? opts.now : Date.now(), today = dayStart(now), first = addDays(monday(now), -7 * (WEEKS - 1));
      const old = box.querySelector(".gc-scroll");
      if (old && place !== null) place = old.scrollLeft + old.clientWidth >= old.scrollWidth - 3 ? null : old.scrollLeft;
      const LEFT = 30, view = W - LEFT, p = view >= WEEKS * 24 + 4 ? Math.min(34, (view - 4) / WEEKS) : (view - 4) / (Math.floor((view - 4) / 24 - 0.45) + 0.45), wide26 = Math.round(p * WEEKS), sheet = wide26 + 4, top = 45, H = Math.round(top + p * 6 + p / 2 + 3), at = (c, r) => [c * p + p / 2, top + r * p];
      const days = Array.from({ length: WEEKS * 7 }, (_, i) => ({ date: addDays(first, i), push: 0, pull: 0, sets: 0, min: 0, n: 0 })), tdy = daysBetween(first, today);
      for (const w of work) {
        if (!w || !isNum(w.start)) continue;
        const d = days[daysBetween(first, dayStart(w.start))];
        if (!d || w.start > now + DAY) continue;
        d.n++; if (w.day === "pull") d.pull++; else d.push++;
        d.sets += list(w.sets).length;
        if (isNum(w.end) && w.end > w.start && w.end - w.start < 6 * 3600000) d.min += Math.round((w.end - w.start) / 60000);
      }
      const total = days.reduce((s, d) => s + d.n, 0);
      let rim = "", names = "", dots = "", marks = "", links = "", dashes = "", from = 0, band = 0, lastName = -99;
      // Month names and the ladder border of a map, one rung per month
      const turn = (c, m) => { if (band % 2) rim += `<rect x="${r1(from * p)}" y="21" width="${r1((c - from) * p)}" height="4" fill="${INK}" opacity=".75"/>`; band++; from = c; };
      for (let c = 0; c < WEEKS; c++) {
        const d = Array.from({ length: 7 }, (_, r) => days[c * 7 + r].date).find(x => x.getDate() === 1) || (c ? null : days[0].date);
        if (!d) continue;
        const next = c ? 9 : Array.from({ length: 3 }, (_, k) => days[(k + 1) * 7 + 6].date).some(x => x.getMonth() !== d.getMonth()) ? 0 : 9;
        if (c) turn(c);
        if (next && c * p > lastName + 10 && c * p + wide(MONTHS[d.getMonth()], 13, 500, SANS) < wide26) { names += text(c * p + 3, 13, MONTHS[d.getMonth()], { size: 13 }); lastName = c * p + wide(MONTHS[d.getMonth()], 13, 500, SANS); }
      }
      turn(WEEKS);
      days.forEach((d, i) => {
        const c = Math.floor(i / 7), r = i % 7, [x, y] = at(c, r);
        if (!d.n) { if (i <= tdy) dots += `M${r1(x)} ${r1(y)}h.01`; return; }
        marks += `<g${fresh ? ' class="gc-in"' : ""} style="--d:${r2(Math.max(0, (c - WEEKS + 15) * 0.035))}s">` + (d.push && d.pull ? ringStar(x, y, 8.6).split("/>")[0] + "/>" + star(x, y, 6.6) : d.pull ? ringStar(x, y, 6) : star(x, y, 9.2)) + "</g>";
      });
      // The trainings of a week joined to a constellation: a full line once the four are done
      for (let c = 0; c < WEEKS; c++) {
        const seen = days.slice(c * 7, c * 7 + 7).map((d, r) => d.n ? r : -1).filter(r => r >= 0), sum = days.slice(c * 7, c * 7 + 7).reduce((s, d) => s + d.n, 0);
        seen.slice(1).forEach((r, k) => { const [x, y0] = at(c, seen[k]), y1 = at(c, r)[1], s = `M${r1(x)} ${r1(y0 + 10)}V${r1(y1 - 10)}`; if (sum >= GOAL) links += s; else dashes += s; });
      }
      const [tx, ty] = at(Math.floor(tdy / 7), tdy % 7);
      let arcs = ""; for (let k = 0; k < 7; k++) arcs += `<circle cx="${r1(wide26 * 0.62)}" cy="${H + 330}" r="${330 + k * 34}"/>`;
      const rows = WEEKDAYS.map((d, r) => text(0, top + r * p + 4.5, d, { size: 13, fill: r === tdy % 7 ? INK : SOFT, weight: r === tdy % 7 ? 600 : 500 })).join("");
      const idle = total ? `<b>${num(total)}</b> ${total === 1 ? "Training" : "Trainings"} in 26 Wochen` : "Dein Himmel ist noch leer. Jedes Training setzt einen Stern.";
      box.innerHTML = `<div class="gc-row"><svg width="${LEFT}" height="${H}" viewBox="0 0 ${LEFT} ${H}" aria-hidden="true" style="flex:none">${rows}</svg>` +
        `<div class="gc-scroll" tabindex="0" role="group" aria-label="${esc(count(total, "Training", "Trainings") + " in den letzten 26 Wochen, seitlich verschiebbar")}"><svg width="${sheet}" height="${H}" viewBox="0 0 ${sheet} ${H}" aria-hidden="true">` +
        `<g fill="none" stroke="${INK}" stroke-width=".7" opacity=".17">${arcs}</g>${names}<rect x=".5" y="20.5" width="${wide26 - 1}" height="5" fill="none" stroke="${INK}" stroke-width=".8" opacity=".6"/>${rim}` +
        `<path d="${dots}" stroke="${INK}" stroke-width="2" stroke-linecap="round" opacity=".38"/><path d="${links}" stroke="${INK}" stroke-width="1.2" opacity=".85"/><path d="${dashes}" stroke="${INK}" stroke-width="1" stroke-dasharray="1 3" stroke-linecap="round" opacity=".7"/>` +
        `${marks}<g data-pick></g><circle cx="${r1(tx)}" cy="${r1(ty)}" r="11.2" fill="none" stroke="${RED}" stroke-width="1.8"/></svg></div></div>` +
        `<div class="gc-say" aria-live="polite">${idle}</div>` +
        `<div class="gc-key"><span><svg width="20" height="20" aria-hidden="true">${star(10, 10, 9.2)}</svg>Push</span><span><svg width="16" height="20" aria-hidden="true">${ringStar(8, 10, 6)}</svg>Pull</span><span><svg width="8" height="20" aria-hidden="true"><path d="M4 2V18" stroke="${INK}" stroke-width="1.2"/></svg>Woche mit 4 Trainings</span></div>`;
      const scroll = box.querySelector(".gc-scroll"), pick = box.querySelector("[data-pick]"), say = box.querySelector(".gc-say");
      scroll.scrollLeft = place === null ? scroll.scrollWidth : place;
      scroll.addEventListener("scroll", () => { place = scroll.scrollLeft + scroll.clientWidth >= scroll.scrollWidth - 3 ? null : scroll.scrollLeft; }, { passive: true });
      const show = i => {
        const d = days[i];
        picked = d && d.n ? i : -1;
        if (picked < 0) { pick.innerHTML = ""; say.innerHTML = idle; return; }
        const [x, y] = at(Math.floor(i / 7), i % 7);
        pick.innerHTML = `<circle cx="${r1(x)}" cy="${r1(y)}" r="11.2" fill="none" stroke="${INK}" stroke-width="1.2" stroke-dasharray="1.6 2.2"/>`;
        say.textContent = `${WEEKDAYS[i % 7]}., ${dm(d.date)}: ${[d.push ? "Push" : "", d.pull ? "Pull" : ""].filter(Boolean).join(" und ")}` + (d.sets ? ", " + count(d.sets, "Satz", "Sätze") : "") + (d.min ? ", " + count(d.min, "Minute", "Minuten") : "");
      };
      scroll.addEventListener("click", e => {
        const b = scroll.firstChild.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
        let best = -1, far = 26;
        days.forEach((d, i) => { if (d.n) { const q = at(Math.floor(i / 7), i % 7), l = Math.hypot(q[0] - x, q[1] - y); if (l < far) { far = l; best = i; } } });
        show(best === picked ? -1 : best);
      });
      if (picked >= 0) show(picked);
    }
    const f = frame(el, draw);
    return { update(next) { work = list(next); f.print(false); }, destroy: f.destroy };
  }

  // ---------------------------------------------------------------- moved weight per week
  function volume(el, workouts, exercises, opts) {
    const WEEKS = 10;
    let work = list(workouts), stop = null;
    let pairs = new Set(list(exercises).filter(e => e && e.pair).map(e => e.id));
    function draw(box, W, fresh) {
      if (stop) stop();
      stop = null;
      const now = opts && isNum(opts.now) ? opts.now : Date.now(), first = addDays(monday(now), -7 * (WEEKS - 1));
      const weeks = Array.from({ length: WEEKS }, (_, i) => ({ from: addDays(first, i * 7), to: addDays(first, i * 7 + 6), kg: 0, n: 0 }));
      for (const w of work) {
        if (!w || !isNum(w.start)) continue;
        const k = Math.floor(daysBetween(first, dayStart(w.start)) / 7), q = weeks[k];
        if (!q) continue;
        q.n++;
        for (const s of list(w.sets)) if (s && isNum(s.kg) && isNum(s.reps)) q.kg += s.kg * s.reps * (pairs.has(s.ex) ? 2 : 1);
      }
      const max = Math.max(...weeks.map(q => q.kg)), best = max > 0 ? weeks.findIndex(q => q.kg === max) : -1, NOW = WEEKS - 1;
      const H = max ? clamp(Math.round(W * 0.62), 210, 300) : 168, base = H - 27, top = 34, p = W / WEEKS, cw = Math.round(clamp(p * 0.7, 18, 60)), X = i => p * i + (p - cw) / 2, Y = kg => base - (base - top) * (max ? kg / max : 0);
      let cols = "", foot = "", tags = "";
      weeks.forEach((q, i) => {
        const x = X(i), y = Math.min(base - 3, Y(q.kg)), go = fresh ? ` class="gc-grow"` : "";
        if (!q.kg) { cols += `<path d="M${r1(x)} ${base - 0.5}h${cw}" stroke="${i === NOW ? RED : INK}" stroke-width="${i === NOW ? 1.8 : 1.2}" opacity="${i === NOW ? 1 : 0.6}"/>`; return; }
        cols += `<g${go} style="--d:${r2(i * 0.04)}s">${ruled(x, y, cw, base, q.kg / max, i + 3)}` + (i === NOW ? `<rect x="${r1(x - 1.5)}" y="${r1(y - 1)}" width="${cw + 3}" height="${r1(base - y + 1)}" fill="none" stroke="${RED}" stroke-width="1.8"/>` : `<path d="M${r1(x - 2)} ${r1(y)}h${cw + 4}" stroke="${INK}" stroke-width="2"/><path d="M${r1(x + cw)} ${r1(y)}V${base}" stroke="${INK}" stroke-width=".9"/><path d="M${r1(x)} ${r1(y)}V${base}" stroke="${INK}" stroke-width=".5" opacity=".6"/>`) + "</g>";
      });
      // The best week in large type, the running week with its name at the foot
      if (best >= 0) {
        const s = tonnes(max), w = wide(s, 20, 700, SERIF), x = clamp(X(best) + cw / 2 - w / 2, 1, W - w - 1);
        tags += text(x, top - 10, s, { serif: 1, size: 20, weight: 700, fill: INK });
      }
      const spots = [];
      for (let i = NOW; i >= 0; i--) {
        const s = i === NOW ? "Diese Woche" + (best !== NOW && weeks[i].kg ? " " + tonnes(weeks[i].kg) : "") : dm(weeks[i].from), w = wide(s, 13, 600, SANS), x = clamp(X(i) + cw / 2 - w / 2, 1, W - w - 1), b = [x - 5, 0, x + w + 5, 1];
        if (spots.some(q => hits(q, b))) continue;
        spots.push(b); foot += text(x, H - 6, s, { size: 13, weight: i === NOW ? 600 : 500, fill: i === NOW ? INK : SOFT });
      }
      const blank = max ? "" : wrapText("Noch nichts bewegt. Mit dem ersten Training wächst hier die erste Säule.", 15, 500, Math.min(W - 40, 300)).map((s, i) => text(W / 2, base - 86 + i * 21, s, { size: 15, anchor: "middle" })).join("") + star(W / 2, base - 122, 9);
      const told = max ? `Bewegtes Gewicht je Woche, beste Woche ab ${dm(weeks[best].from)} mit ${tonnes(max)}, diese Woche ${tonnes(weeks[NOW].kg)}` : "Bewegtes Gewicht je Woche: noch keine Daten";
      box.innerHTML = `<svg${max ? ' class="gc-touch" tabindex="0" role="slider" aria-orientation="horizontal" aria-valuemin="1" aria-valuemax="10" aria-valuenow="10"' : ' role="img"'} width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-label="${esc(told)}"${max ? ` aria-valuetext="${esc("Diese Woche " + tonnes(weeks[NOW].kg))}"` : ""}>` +
        `<path d="M0 ${base + 0.5}H${W}" stroke="${INK}" stroke-width=".8" opacity=".35"/>${cols}${foot}<g class="gc-dim" data-tags>${tags}</g>${blank}<g data-tip></g></svg>`;
      if (!max) return;
      const node = box.firstChild, tip = node.querySelector("[data-tip]"), dim = node.querySelector("[data-tags]");
      stop = scrub(node, x => clamp(Math.floor(x / p), 0, NOW), i => {
        dim.style.opacity = i < 0 ? 1 : 0.14;
        if (i < 0) { tip.innerHTML = ""; return; }
        const q = weeks[i], big = q.kg ? num(Math.round(q.kg)) + " kg" : "Pause", small = `${dm(q.from)} bis ${dm(q.to)}` + (q.n ? ", " + count(q.n, "Training", "Trainings") : "");
        tip.innerHTML = `<path d="M${r1(X(i) - 4)} ${base + 3.5}h${cw + 8}" stroke="${INK}" stroke-width="2.4"/>` + plaque(X(i) + cw / 2, Math.max(1, Math.min(Y(q.kg) - 62, base - 70)), W, big, small);
        node.setAttribute("aria-valuenow", i + 1);
        node.setAttribute("aria-valuetext", big + ", " + small);
      }, WEEKS, NOW);
    }
    const f = frame(el, draw, () => { if (stop) stop(); });
    return {
      update(next, more) { work = list(next); if (more) pairs = new Set(list(more).filter(e => e && e.pair).map(e => e.id)); f.print(false); },
      destroy: f.destroy
    };
  }

  // ---------------------------------------------------------------- the last trainings, set by set
  function sets(el, ex, workouts) {
    let work = list(workouts), stop = null;
    function draw(box, W, fresh) {
      if (stop) stop();
      stop = null;
      const id = ex && ex.id, name = ex && ex.name ? ex.name : "Übung", pair = !!(ex && ex.pair);
      const all = work.filter(w => w && isNum(w.start)).map(w => ({ start: w.start, sets: list(w.sets).filter(s => s && s.ex === id && isNum(s.reps) && s.reps > 0) })).filter(w => w.sets.length).sort((a, b) => a.start - b.start);
      if (!all.length) {
        const words = wrapText("Noch keine Sätze. Nach dem ersten Training steht hier jeder einzelne.", 15, 500, W - 4), H = 74 + words.length * 21;
        let ghosts = ""; [34, 34, 27, 22].forEach((h, i) => { ghosts += `<rect x="${58 + i * 34}" y="${46 - h}" width="26" height="${h}" rx="1" fill="none" stroke="${INK}" stroke-width="1.2" stroke-dasharray="1.2 3.6" stroke-linecap="round" opacity=".7"/>`; });
        box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(name + ": noch keine Sätze")}">${star(20, 30, 10)}${ghosts}<path d="M0 46.5H${W}" stroke="${INK}" stroke-width=".8" opacity=".35"/>${words.map((s, i) => text(2, 74 + i * 21, s, { size: 15 })).join("")}</svg>`;
        return;
      }
      // A red flag marks the last training that brought a higher weight than all before it
      let high = -Infinity, flag = -1;
      all.forEach((w, i) => { w.top = Math.max(-Infinity, ...w.sets.filter(s => isNum(s.kg)).map(s => s.kg)); w.low = Math.min(Infinity, ...w.sets.filter(s => isNum(s.kg)).map(s => s.kg)); if (w.top > high) { if (i && high > -Infinity) flag = i; high = w.top; } });
      const from = Math.max(0, all.length - 6), rows = all.slice(from).reverse(), flagRow = flag >= from ? all.length - 1 - flag : -1;
      const kgs = rows.flatMap(w => w.sets.map(s => s.kg)).filter(isNum), lo = Math.min(...kgs), hi = Math.max(...kgs), most = Math.max(...rows.map(w => w.sets.length)), reps = Math.max(...rows.flatMap(w => w.sets.map(s => s.reps)));
      const range = w => w.top === -Infinity ? "" : kilos(w.top, pair), under = w => w.low < w.top ? "ab " + num(w.low) + " kg" : "";
      const LEFT = 58, R = Math.min(W, 640), right = Math.max(...rows.map((w, i) => Math.max(wide(range(w), 15, 600, SANS), wide(under(w), 13, 500, SANS)))) + 26, room = R - LEFT - right, step = Math.min(38, room / most), bw = Math.max(5, step - (step > 20 ? 8 : 3)), tall = 34, RH = 66, H = rows.length * RH;
      const old = Date.now(), spots = [];
      let out = "";
      rows.forEach((w, r) => {
        const y = r * RH, base = y + 45, d = new Date(w.start);
        out += `<g${fresh ? ' class="gc-in"' : ""} style="--d:${r2(r * 0.06)}s">` + (r ? `<path d="M0 ${y + 0.5}H${R}" stroke="${LINE}"/>` : "") +
          text(0, y + 32, dm(d), { size: 15, weight: 600, fill: r ? SOFT : INK }) + text(0, y + 50, old - w.start > 320 * DAY ? String(d.getFullYear()) : WEEKDAYS[weekday(d)] + ".", { size: 13 });
        w.sets.forEach((s, i) => {
          const x = LEFT + i * step, h = Math.max(4, s.reps / reps * tall), tone = !isNum(s.kg) ? 0 : hi > lo ? lerp(0.12, 1, (s.kg - lo) / (hi - lo)) : 0.72;
          out += ruled(x, base - h, bw, base, tone, r * 9 + i) + `<path d="M${r1(x)} ${r1(base - h)}h${r1(bw)}V${base}" fill="none" stroke="${INK}" stroke-width="1.2"/><path d="M${r1(x)} ${r1(base - h)}V${base}" stroke="${INK}" stroke-width=".5" opacity=".6"/>`;
          if (step >= 19) out += text(x + bw / 2, base + 15, num(s.reps), { size: 13, anchor: "middle", fill: r ? SOFT : INK });
          spots.push({ r, i, x: x + bw / 2, y: base - h, s });
        });
        out += `<path d="M${LEFT - 4} ${base + 0.5}H${r1(LEFT + w.sets.length * step)}" stroke="${INK}" stroke-width=".8" opacity=".45"/>` + text(R, y + (under(w) ? 32 : 40), range(w), { size: 15, weight: 600, fill: r ? SOFT : INK, anchor: "end" }) + (under(w) ? text(R, y + 50, under(w), { anchor: "end" }) : "") + (r === flagRow ? flagSvg(R - wide(range(w), 15, 600, SANS) - 16, y + (under(w) ? 33 : 41), 15) : "") + "</g>";
      });
      const told = name + ", letzte Trainings. " + rows.map(w => `${dm(new Date(w.start))}: ${w.sets.map(s => num(s.reps) + (isNum(s.kg) ? " mal " + kilos(s.kg, pair) : " Wiederholungen")).join(", ")}`).join(". ");
      box.innerHTML = `<svg class="gc-touch" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" tabindex="0" role="img" aria-label="${esc(told)}">${out}<g data-tip></g></svg>`;
      const node = box.firstChild, tip = node.querySelector("[data-tip]");
      stop = scrub(node, (x, y) => {
        const r = clamp(Math.floor(y / RH), 0, rows.length - 1); let best = -1, far = 30;
        spots.forEach((q, i) => { if (q.r === r && Math.abs(q.x - x) < far) { far = Math.abs(q.x - x); best = i; } });
        return best;
      }, i => {
        if (i < 0) { tip.innerHTML = ""; return; }
        const q = spots[i], big = num(q.s.reps) + (isNum(q.s.kg) ? (pair ? " Wdh. mit " : " × ") + kilos(q.s.kg, pair) : " Wdh."), small = `Satz ${q.i + 1} von ${rows[q.r].sets.length}, ${dm(new Date(rows[q.r].start))}`;
        const y = q.y - 62 < 1 ? q.r * RH + 64 : q.y - 62;
        tip.innerHTML = `<rect x="${r1(q.x - bw / 2 - 3)}" y="${r1(q.y - 3)}" width="${r1(bw + 6)}" height="${r1(q.r * RH + 48 - q.y)}" fill="none" stroke="${INK}" stroke-width="1.6"/>` + plaque(q.x, Math.min(y, Math.max(1, H - 55)), W, big, small);
      }, spots.length, 0);
    }
    const f = frame(el, draw, () => { if (stop) stop(); });
    return { update(nextEx, nextWork) { ex = nextEx || ex; if (nextWork) work = list(nextWork); f.print(false); }, destroy: f.destroy };
  }

  window.GymChart = { climb, spark, year, volume, sets };
})();
