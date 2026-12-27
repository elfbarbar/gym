/* The three numbers of the climb, opened: a month calendar, a bar for every week, a year of weeks with ticks. GymHistory.open('total' | 'weeks' | 'streak') */
window.GymHistory = (() => {
  const { h, icon, svg, sheet, DAY, tabs } = UI, S = GymStore, GOAL = 4;
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`, trainings = n => plural(n, 'Training', 'Trainings');
  const day0 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()), add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n), monday = d => add(d, -((d.getDay() + 6) % 7)), key = d => d.getFullYear() * 1e4 + d.getMonth() * 100 + d.getDate();
  const done = () => S.workouts().filter(w => w.end);
  const kw = mon => { const t = add(mon, 3), first = monday(new Date(t.getFullYear(), 0, 4)); return 1 + Math.round((Date.UTC(mon.getFullYear(), mon.getMonth(), mon.getDate()) - Date.UTC(first.getFullYear(), first.getMonth(), first.getDate())) / 6048e5); };
  const short = d => d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }), span = mon => { const e = add(mon, 6); return mon.getMonth() === e.getMonth() ? `${mon.getDate()}. bis ${short(e)}` : `${short(mon)} bis ${short(e)}`; };
  const byWeek = () => { const m = new Map(); for (const w of done()) { const k = key(monday(new Date(w.start))); m.set(k, [...(m.get(k) || []), w]); } return m; };
  const mark = d => svg(d === 'pull' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.500" fill="none" stroke="currentColor" stroke-width="3"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2l2.300 7.700L22 12l-7.700 2.300L12 22l-2.300-7.700L2 12l7.700-2.300z"/></svg>');
  const words = ws => ['push', 'pull'].map(d => [ws.filter(w => w.day === d).length, DAY[d]]).filter(x => x[0]).map(x => `${x[0]} × ${x[1]}`).join(', ');

  // ---------- the month
  function month(close) {
    const now = day0(new Date()), all = done(), first = all.length ? new Date(all[0].start) : now; let at = new Date(now.getFullYear(), now.getMonth(), 1), picked = null;
    const title = h('b', {}), sum = h('p', { class: 'soft hi-sum' }), grid = h('div', { class: 'hi-days' }), foot = h('div', { class: 'hi-foot' });
    const prev = h('button', { class: 'sq', 'aria-label': 'Monat davor', onclick: () => move(-1) }, icon('back')), next = h('button', { class: 'sq', 'aria-label': 'Monat danach', onclick: () => move(1) }, icon('next'));
    const move = n => { at = new Date(at.getFullYear(), at.getMonth() + n, 1); picked = null; UI.tick?.(); draw(); };
    function draw() {
      const map = new Map(); for (const w of done()) { const k = key(new Date(w.start)); map.set(k, [...(map.get(k) || []), w]); }
      title.textContent = at.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }); next.disabled = at.getFullYear() === now.getFullYear() && at.getMonth() === now.getMonth(); prev.disabled = at <= new Date(first.getFullYear() - 1, first.getMonth(), 1);
      const from = monday(at), rows = Math.ceil(((at.getDay() + 6) % 7 + new Date(at.getFullYear(), at.getMonth() + 1, 0).getDate()) / 7), here = done().filter(w => { const d = new Date(w.start); return d.getMonth() === at.getMonth() && d.getFullYear() === at.getFullYear(); });
      sum.textContent = here.length ? `${trainings(here.length)}: ${words(here)}` : 'Kein Training in diesem Monat';
      grid.replaceChildren(...['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(t => h('span', { class: 'hi-wd' }, t)), ...Array.from({ length: rows * 7 }, (_, i) => {
        const d = add(from, i), ws = map.get(key(d)) || [], out = d.getMonth() !== at.getMonth(), later = d > now; if (out) return h('span', {});
        return h('button', { class: 'hi-day' + (ws.length ? ' on ' + ws[0].day : '') + (key(d) === key(now) ? ' now' : ''), disabled: later, 'aria-pressed': String(picked === key(d)), 'aria-label': `${d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}, ${ws.length ? words(ws) : 'kein Training'}`, onclick: () => { picked = key(d); UI.tick?.(); draw(); show(d, ws); } }, h('span', {}, String(d.getDate())), ws.length ? h('i', {}, ws.slice(0, 2).map(w => mark(w.day))) : null);
      }));
      if (picked == null) foot.replaceChildren(h('p', { class: 'soft hi-key' }, mark('push'), 'Push', mark('pull'), 'Pull', h('span', {}, 'Tipp auf einen Tag')));
    }
    function show(d, ws) {
      const name = d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
      const late = side => () => { const t = key(d) === key(now) ? Date.now() : new Date(d.getFullYear(), d.getMonth(), d.getDate(), 18).getTime(), w = { id: 'n' + t.toString(36) + side, day: side, start: t, end: t, sets: [] }; S.putWorkout(w); draw(); show(d, [w]); UI.toast(`${DAY[side]} eingetragen.`, 'Rückgängig', () => { S.dropWorkout(w.id); if (grid.isConnected) { draw(); show(d, []); } else App.draw(); }); };
      foot.replaceChildren(h('b', {}, name), ...(ws.length ? ws.map(w => h('button', { class: 'hi-w', onclick: () => { close(); Screens.past(w); } }, mark(w.day), h('span', {}, h('b', {}, DAY[w.day]), h('small', { class: 'soft' }, w.sets.length ? plural(w.sets.length, 'Satz', 'Sätze') : 'Check-in ohne Sätze')), icon('next'))) : [h('p', { class: 'soft' }, 'Kein Training. Vergessen einzutragen?'), h('div', { class: 'hi-late' }, h('button', { class: 'btn line', onclick: late('push') }, 'Push'), h('button', { class: 'btn line', onclick: late('pull') }, 'Pull'))]));
    }
    draw(); return h('div', { class: 'hi' }, h('div', { class: 'hi-nav' }, prev, title, next), sum, grid, foot);
  }

  // ---------- one bar for every week
  function weeks() {
    const map = byWeek(), cur = monday(new Date()), all = done(), first = all.length ? monday(new Date(all[0].start)) : cur, list = []; for (let d = cur; list.length < 104 && (d >= first || list.length < 8); d = add(d, -7)) list.unshift(d);
    const count = d => (map.get(key(d)) || []).length, top = Math.max(5, ...list.map(count)), real = list.filter(d => d >= first), line = h('div', { class: 'hi-foot' }), avg = real.length ? real.reduce((a, d) => a + count(d), 0) / real.length : 0, best = Math.max(0, ...list.map(count));
    const bars = list.map(d => { const ws = map.get(key(d)) || [], n = ws.length, push = ws.filter(w => w.day === 'push').length; return h('button', { class: 'hi-bar' + (n >= GOAL ? ' ok' : '') + (key(d) === key(cur) ? ' cur' : ''), 'aria-label': `Woche ${kw(d)}, ${trainings(n)}`, onclick: () => { UI.tick?.(); pick(d); } }, h('span', { class: 'hi-col' }, h('b', { style: `bottom:${n / top * 100}%` }, String(n)), h('i', { style: `height:${n / top * 100}%` }, n ? h('u', { style: `height:${push / n * 100}%` }) : null)), h('small', {}, 'KW', h('br', {}), String(kw(d)))); });
    const pick = d => { const ws = map.get(key(d)) || [], n = ws.length; bars.forEach((b, i) => b.setAttribute('aria-pressed', String(list[i] === d))); line.replaceChildren(h('b', {}, `${span(d)}`), h('p', { class: 'soft' }, n ? `${trainings(n)}: ${words(ws)}. ` + (n >= GOAL ? 'Ziel geschafft.' : key(d) === key(cur) ? `Noch ${GOAL - n} bis zum Ziel.` : `${GOAL - n} unter dem Ziel.`) : 'Kein Training.')); };
    const track = h('div', { class: 'hi-track' }, h('div', { class: 'hi-in' }, h('span', { class: 'hi-goal', style: `--at:${GOAL / top}` }, h('small', {}, 'Ziel 4')), bars)); pick(cur); requestAnimationFrame(() => { track.scrollLeft = 1e6; });
    return h('div', { class: 'hi' }, h('div', { class: 'hi-facts' }, h('div', {}, h('b', {}, String(count(cur))), h('span', { class: 'soft' }, 'diese Woche')), h('div', {}, h('b', {}, avg.toLocaleString('de-DE', { maximumFractionDigits: 1 })), h('span', { class: 'soft' }, 'im Schnitt')), h('div', {}, h('b', {}, String(best)), h('span', { class: 'soft' }, 'beste Woche'))), track, line);
  }

  // ---------- the year: a tick for every week with 4 trainings
  function year() {
    const map = byWeek(), now = new Date(), cur = monday(now), all = done(), least = all.length ? add(monday(new Date(all[0].start)), 3).getFullYear() : now.getFullYear(); let y = add(cur, 3).getFullYear();
    const title = h('b', {}), rows = h('div', { class: 'hi-year' }), sum = h('p', { class: 'soft hi-sum' }), line = h('div', { class: 'hi-foot' }), max = y;
    const prev = h('button', { class: 'sq', 'aria-label': 'Jahr davor', onclick: () => { y--; draw(); } }, icon('back')), next = h('button', { class: 'sq', 'aria-label': 'Jahr danach', onclick: () => { y++; draw(); } }, icon('next'));
    const count = d => (map.get(key(d)) || []).length;
    function draw() {
      title.textContent = String(y); prev.disabled = y <= least; next.disabled = y >= max; let ok = 0; const months = Array.from({ length: 12 }, () => []); for (let d = monday(new Date(y, 0, 4)); add(d, 3).getFullYear() === y; d = add(d, 7)) months[add(d, 3).getMonth()].push(d);
      rows.replaceChildren(...months.map((list, m) => h('div', { class: 'hi-m' }, h('span', {}, new Date(y, m, 1).toLocaleDateString('de-DE', { month: 'short' }).replace('.', '')), list.map(d => { const n = count(d), full = n >= GOAL, isNow = key(d) === key(cur); if (full) ok++; const b = h('button', { class: 'hi-c' + (full ? ' hi-ok' : n ? ' hi-some' : '') + (isNow ? ' hi-now' : ''), disabled: d > cur, 'aria-label': `Woche ${kw(d)}, ${trainings(n)}${full ? ', geschafft' : ''}`, onclick: () => { UI.tick?.(); rows.querySelectorAll('[aria-pressed]').forEach(x => x.removeAttribute('aria-pressed')); b.setAttribute('aria-pressed', 'true'); tell(d); } }, full ? icon('check') : n ? String(n) : null); return b; }))));
      sum.textContent = `${plural(ok, 'Woche', 'Wochen')} mit mindestens 4 Trainings`;
    }
    const tell = d => { const n = count(d); line.replaceChildren(h('b', {}, `KW ${kw(d)}, ${span(d)}`), h('p', { class: 'soft' }, n ? `${trainings(n)}: ${words(map.get(key(d)))}` : 'Kein Training')); };
    draw(); tell(cur); return h('div', { class: 'hi' }, h('div', { class: 'hi-nav' }, prev, title, next), sum, rows, line);
  }

  const VIEW = { total: ['Kalender', month], weeks: ['Wochen', weeks], streak: ['Jahr', year] };
  function open(kind = 'total') {
    return sheet('Deine Trainings', close => { const body = h('div', { class: 'hi-body' }), set = k => body.replaceChildren(VIEW[k][1](close)), t = tabs(Object.entries(VIEW).map(([k, v]) => [k, v[0]]), kind, set, 'Ansicht'); requestAnimationFrame(() => set(kind)); return h('div', { class: 'hi-sheet' }, t.el, body); }).then(v => { if (location.hash === '#aufstieg') App.draw(); return v; });
  }
  return { open };
})();
