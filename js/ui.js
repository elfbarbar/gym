/* Small tools for all screens: elements, icons, sheets, notes, and the one 3D stage. */
window.UI = (() => {
  const L = window.GymLogic, NS = 'http://www.w3.org/2000/svg';
  // h('p', { class: 'soft', onclick: f }, 'text', node): text always goes in as text
  function h(tag, a, ...kids) {
    const n = document.createElement(tag);
    for (const k in a || {}) { const v = a[k]; if (v == null || v === false) continue; if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'class') n.className = v; else if (k === 'html') n.innerHTML = v; else if (k in n && typeof v !== 'string' && k !== 'style') n[k] = v; else n.setAttribute(k, v === true ? '' : v); }
    n.append(...kids.flat(9).filter(x => x != null && x !== false)); return n;
  }
  const PATH = {
    back: 'M15 4l-8 8 8 8', close: 'M5 5l14 14M19 5L5 19', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', more: 'M5 12h.01M12 12h.01M19 12h.01', check: 'M4.5 12.5l5 5 10-11', next: 'M9 4l8 8-8 8', up: 'M12 19V5M5.5 11.5L12 5l6.500 6.500', down: 'M12 5v14M5.500 12.500L12 19l6.500-6.500', trash: 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13', turn: 'M4 12a8 8 0 1 0 2.600-5.900M4 4v4.500h4.500'
  };
  const icon = name => { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'icon'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', PATH[name]); if (name === 'more') s.style.strokeWidth = 3.4; s.append(p); return s; };
  const svg = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };     // only for drawings written here
  const STAR = '<path d="M12 1.500l2.200 8.300 8.300 2.200-8.300 2.200L12 22.500l-2.200-8.300L1.500 12l8.300-2.200z"/>';
  const star = () => svg(`<svg viewBox="0 0 24 24" aria-hidden="true">${STAR}</svg>`);
  const DAY = { push: 'Push', pull: 'Pull' };

  // the weight as set type: 2 × 35 kg
  const weight = (ex, kg = ex.kg) => kg == null ? [h('span', { class: 'soft' }, '–')] : [ex.pair && h('span', { class: 'times soft' }, '2 ×'), L.fmt(kg), h('span', { class: 'unit' }, 'kg')];
  const when = ms => { const d = new Date(ms), n = new Date(), day = x => Math.round(new Date(x.getFullYear(), x.getMonth(), x.getDate(), 12) / 864e5), k = day(n) - day(d); return k === 0 ? 'heute' : k === 1 ? 'gestern' : k < 7 ? 'am ' + d.toLocaleDateString('de-DE', { weekday: 'long' }) : 'am ' + d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', ...(d.getFullYear() !== n.getFullYear() && { year: 'numeric' }) }); };
  const lib = ex => window.GymLib?.[ex.motion] || window.GymLib?.[ex.id] || null;
  const NAMES = { brust: 'Brust', schulter_v: 'vordere Schulter', schulter_s: 'seitliche Schulter', schulter_h: 'hintere Schulter', trizeps: 'Trizeps', bizeps: 'Bizeps', unterarm: 'Unterarme', lat: 'Latissimus', trapez: 'Trapez', rueckenstrecker: 'Rückenstrecker', bauch: 'Bauch', schraege: 'schräger Bauch', gluteus: 'Gesäß', quadrizeps: 'Oberschenkel vorn', beinbeuger: 'Oberschenkel hinten', waden: 'Waden' };
  const muscles = (ids = []) => { const s = ids.map(i => NAMES[i] || i).join(', '); return s.charAt(0).toUpperCase() + s.slice(1); };
  const pic = (motion, size = '') => h('img', { class: 'pic', src: `thumbs/${motion || 'statue'}${size}.webp?v=5`, alt: '', loading: 'lazy', decoding: 'async', onerror: e => { e.target.style.visibility = 'hidden'; } });

  // a sheet from below. body(close) returns its content
  function sheet(title, body) {
    return new Promise(done => {
      let answer; const d = h('dialog', { 'aria-label': title }), close = v => { answer = v; d.close(); };
      d.append(h('div', { class: 'top' }, h('h2', {}, title), h('button', { class: 'sq', 'aria-label': 'Schließen', onclick: () => close() }, icon('close'))), ...[body(close, d)].flat(9).filter(Boolean));
      d.addEventListener('click', e => { if (e.target === d) close(); }); d.addEventListener('close', () => { d.remove(); done(answer); }); document.body.append(d); d.showModal();
    });
  }
  const ask = (title, text, yes, danger) => sheet(title, close => h('div', { class: 'stack' }, h('p', { style: 'margin-bottom:10px' }, text), h('button', { class: 'btn' + (danger ? ' danger' : ''), onclick: () => close(true) }, yes), h('button', { class: 'btn line', onclick: () => close(false) }, 'Abbrechen')));

  let toastT = 0;
  function toast(text, label, act) { const t = document.getElementById('toast'); clearTimeout(toastT); t.replaceChildren(h('span', {}, text), ...(label ? [h('button', { onclick: () => { t.classList.remove('on'); act(); } }, label)] : [])); t.classList.add('on'); toastT = setTimeout(() => t.classList.remove('on'), label ? 7000 : 3200); }

  // press and hold repeats
  function hold(btn, act) { let t = 0, n = 0; const stop = () => { clearTimeout(t); n = 0; }; const run = () => { act(); n++; t = setTimeout(run, n === 1 ? 420 : n < 8 ? 130 : 60); }; btn.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); btn.focus({ preventScroll: true }); stop(); run(); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => btn.addEventListener(k, stop)); btn.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } }); btn.addEventListener('contextmenu', e => e.preventDefault()); return btn; }

  // the one 3D stage of the app, moved from screen to screen
  let stage = null, ticket = 0;
  const can = !!window.GymStage?.ok;
  function show(host, motion, o = {}) {
    const my = ++ticket, id = motion || 'statue', poster = h('img', { class: 'poster', src: `thumbs/${id}.webp?v=5`, alt: '', onerror: e => e.target.remove() }); host.classList.add('stage', 'wait'); host.prepend(poster);
    if (!can) { host.classList.remove('wait'); return null; }
    try { stage ??= GymStage.create(); } catch (e) { console.warn(e); return null; }
    stage.word(o.word || ''); stage.pause(); stage.onPhase = o.onPhase || null; stage.onTime = o.onTime || null; stage.onTap = o.onTap || null; stage.spin = o.spin || 0; stage.labels = o.labels !== false; stage.speed = 1; stage.tempo = o.tempo || [2.5, .6, 1.4, .6]; stage.attach(host); stage.canvas.setAttribute('aria-label', o.label || 'Athlet in 3D, mit dem Finger drehbar');
    const paint = () => o.heat ? stage.heat(o.heat) : stage.red(...(o.red || [[], []]));
    stage.load(id, o).catch(() => stage.load('statue')).then(ok => { if (!ok || my !== ticket) return; paint(); for (const m of ['GymGrow', 'GymFX']) if (o.plain !== true) try { window[m]?.apply?.(stage, o); } catch (e) { console.error(e); } o.ready?.(stage); if (o.play !== false) stage.play(); stage.draw(); requestAnimationFrame(() => { host.classList.remove('wait'); poster.classList.add('off'); }); }).catch(e => { console.warn('stage', e); host.classList.remove('wait'); });
    return stage;
  }
  const leave = () => { ticket++; if (stage) { stage.pause(); stage.onPhase = stage.onTime = stage.onTap = null; stage.attach(null); } };
  // a row of choices with a thumb that glides: tabs([['a', 'Name'], …], 'a', v => …) → { el, set(v) }
  function tabs(list, now, pick, label = 'Ansicht') {
    const thumb = h('i', { 'aria-hidden': 'true' }), btn = list.map(([v, t]) => h('button', { type: 'button', role: 'tab', onclick: () => { if (v === now) return; tick(); set(v); pick(v); } }, t)), el = h('div', { class: 'seg', role: 'tablist', 'aria-label': label, style: `--n:${list.length}` }, thumb, btn);
    const set = v => { now = v; const i = list.findIndex(x => x[0] === v); el.style.setProperty('--i', i); btn.forEach((b, k) => b.setAttribute('aria-selected', String(k === i))); }; set(now); return { el, set, get value() { return now; } };
  }
  // a ruler to push with the thumb. ruler({ value, step, unit, onInput(v), onDone(v) }) → { el, set(v) }. The red needle stands still, the scale moves
  function ruler({ value = 0, step = 2.5, max = 400, label = 'Wert', onInput, onDone }) {
    const G = 14; let base = 0, n = 0, quiet = 0, last = null, t = 0; const strip = h('div', { class: 'strip-in' }), box = h('div', { class: 'ruler-in', tabindex: 0, role: 'slider', 'aria-label': label }, strip), el = h('div', { class: 'ruler' }, box, h('i', { class: 'needle', 'aria-hidden': 'true' }));
    const at = i => Math.round((base + i * step) * 100) / 100, near = () => Math.max(0, Math.min(n, Math.round(box.scrollLeft / G)));
    function build(v) { base = Math.round((v - Math.floor(v / step + 1e-6) * step) * 100) / 100; n = Math.ceil(max / step); strip.style.width = `calc(100% + ${n * G}px)`; strip.replaceChildren(...Array.from({ length: Math.floor(n / 5) + 1 }, (_, k) => h('span', { style: `left:calc(50% + ${k * 5 * G}px)` }, window.GymLogic.fmt(at(k * 5))))); }
    function set(v, smooth) { v = v ?? 0; const i = (v - base) / step; if (n === 0 || Math.abs(i - Math.round(i)) > .01 || i < 0) build(v); last = v; quiet = performance.now() + (smooth ? 500 : 120); box.setAttribute('aria-valuenow', v); const go = () => box.scrollTo({ left: Math.round((v - base) / step) * G, behavior: smooth ? 'smooth' : 'instant' }); if (box.isConnected) go(); else requestAnimationFrame(go); }
    box.addEventListener('scroll', () => { if (performance.now() < quiet) return; const v = at(near()); if (v !== last) { last = v; tick(); box.setAttribute('aria-valuenow', v); onInput?.(v); } clearTimeout(t); t = setTimeout(() => onDone?.(last), 160); }, { passive: true });
    box.addEventListener('keydown', e => { const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0; if (d) { e.preventDefault(); const v = Math.max(0, Math.round((last + d * step) * 100) / 100); set(v); onInput?.(v); onDone?.(v); } });
    set(value); return { el, set };
  }
  // a number that counts up when it comes into view
  function count(to, { from = 0, ms = 900, fmt = v => window.GymLogic.fmt(Math.round(v)) } = {}) { const el = h('span', { class: 'count' }, fmt(to)); if (still.matches || !('IntersectionObserver' in window)) return el; const io = new IntersectionObserver(e => { if (!e[0].isIntersecting) return; io.disconnect(); const t0 = performance.now(), run = t => { const p = Math.min(1, (t - t0) / ms), q = 1 - (1 - p) ** 4; el.textContent = fmt(p === 1 ? to : from + (to - from) * q); if (p < 1) requestAnimationFrame(run); }; requestAnimationFrame(run); }); io.observe(el); return el; }
  const still = matchMedia('(prefers-reduced-motion: reduce)'), tick = () => { try { navigator.vibrate?.(6); } catch { /* no motor */ } };
  // parts with class rise come up one after the other as they scroll into view
  const riser = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('up'); riser.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' }) : null;
  const rise = root => root.querySelectorAll('.rise').forEach(e => { if (riser && !still.matches) riser.observe(e); else e.classList.add('up'); });
  const id = name => (name || 'x').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'uebung';
  const local = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('gym.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('gym.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
  return { h, icon, svg, star, STAR, DAY, weight, when, lib, muscles, NAMES, pic, sheet, ask, toast, hold, show, leave, get stage() { return stage; }, id, local, can, tabs, ruler, count, tick, rise };
})();
