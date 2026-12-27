/* The plan: push and pull, put aside, change the order. */
(() => {
  const { h, icon, svg, DAY, weight, lib, muscles, pic, toast, tabs, tick, local } = UI, S = GymStore, L = GymLogic, { edit, done, empty, aside, parse } = Screens;
  const still = matchMedia('(prefers-reduced-motion: reduce)'), SPRING = 'cubic-bezier(.2,1.25,.4,1)';
  const LINES = '<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg>';
  const move = (n, frames, o) => { if (!still.matches) n.animate(frames, { duration: 380, easing: SPRING, ...o }); };

  function plan() {
    if (!S.exercises().length) return { el: h('div', {}, empty()) };
    let day = local.get('day', 'push'), change = false, held = null, late = false; if (!DAY[day]) day = 'push';
    const num = { push: h('sup', {}), pull: h('sup', {}) }, seg = tabs(['push', 'pull'].map(d => [d, h('span', {}, DAY[d], num[d])]), day, turn, 'Trainingstag');
    const tool = h('button', { class: 'pl-tool', onclick: mode }), bar = h('div', { class: 'pl-bar' }, seg.el, tool), hint = h('p', { class: 'pl-hint' }, 'Zieh an den drei Strichen. Minus legt eine Übung beiseite.');
    const list = h('ul', { class: 'pl-list' }), rest = h('section', { class: 'pl-rest' }), say = h('p', { class: 'pl-sr', 'aria-live': 'polite' });
    const el = h('div', { class: 'pl' }, h('h1', { class: 'pl-sr' }, 'Dein Plan'), bar, hint, list, h('button', { class: 'btn line pl-add', onclick: () => edit(null, day) }, icon('plus'), 'Übung hinzufügen'), rest, say);
    const items = () => [...list.children].filter(li => li.dataset.id);

    // ---------- the big card, and the slim row
    function card(e, ws) {
      const l = L.lastSets(e, ws), g = L.gain(e), pct = g && g.pct ? Math.round(g.pct) : 0, sp = h('span', { class: 'pl-spark', 'aria-hidden': 'true' }); if (e.kg != null) sp.append(...parse(GymChart.spark(e)));
      return h('li', { 'data-id': e.id }, h('a', { class: 'pl-card rise', href: '#uebung-' + e.id }, h('span', { class: 'pl-pic' }, pic(e.motion)),
        h('div', { class: 'pl-name' }, h('h2', {}, e.name), h('p', {}, muscles(lib(e)?.muscles.primary)), l ? h('p', {}, `Zuletzt ${l.sets.map(s => s.reps).join(', ')} Wdh.`) : null),
        h('div', { class: 'pl-foot' }, e.kg == null ? h('p', { class: 'pl-nokg' }, 'Noch kein Gewicht') : h('div', { class: 'pl-kg' }, weight(e)), h('div', { class: 'pl-way' }, sp, pct ? h('p', {}, h('b', {}, `${pct > 0 ? '+' : '−'}${L.fmt(Math.abs(pct))} %`), ' seit Beginn') : null))));
    }
    function row(e) {
      const grip = change && !e.off ? h('button', { class: 'pl-grip', 'aria-label': `${e.name} verschieben, mit Pfeiltasten oder ziehen` }, svg(LINES)) : null, text = [pic(e.motion, '_s'), h('div', {}, h('h3', {}, e.name), h('p', {}, e.kg == null ? 'Noch kein Gewicht' : weight(e)))];
      const swap = h('button', { class: 'pl-swap', 'aria-label': e.name + (e.off ? ' in den Plan holen' : ' beiseitelegen'), onclick: () => lay(e) }, h('i', {}, icon(e.off ? 'plus' : 'minus')));
      const li = h('li', { 'data-id': e.id, class: e.off ? 'off' : '' }, h('div', { class: 'pl-row' }, grip, change ? h('div', { class: 'pl-what' }, text) : h('a', { class: 'pl-what', href: '#uebung-' + e.id }, text), swap));
      if (grip) { drag(li, grip); li.addEventListener('contextmenu', ev => ev.preventDefault()); } return li;
    }
    function lay(e) {
      const was = S.exercise(e.id); if (held || !was) return; tick(); flip(() => { aside(e, !e.off); fill(); });
      toast(e.off ? `${e.name} ist wieder im Plan.` : `${e.name} liegt beiseite.`, 'Rückgängig', () => flip(() => { S.putExercise(was); fill(); }));
    }

    // ---------- whatever changes its place glides there: measure, change, start from the old place
    function flip(act) {
      const all = () => [...el.querySelectorAll('li[data-id]')], old = new Map(all().map(li => [li.dataset.id, li.getBoundingClientRect()])); act();
      all().forEach(li => { const a = old.get(li.dataset.id), b = li.getBoundingClientRect(), d = a ? a.top - b.top : 0; if (!a) move(li, [{ opacity: 0 }, { opacity: 1 }]); else if (Math.abs(d) > .5) move(li, [{ transform: `translateY(${d}px)` }, { transform: 'none' }]); });
    }

    // ---------- the order: hold the three lines and pull. What is on the screen when the finger lifts is saved
    const store = () => { const on = items(); on.forEach((li, i) => { const e = S.exercise(li.dataset.id); if (e && e.order !== i + 1) S.putExercise({ ...e, order: i + 1 }); }); S.exercises(day, true).filter(e => e.off).forEach((e, i) => { const n = on.length + 1 + i; if (e.order !== n) S.putExercise({ ...e, order: n }); }); };
    const tell = li => { const all = items(); say.textContent = `${S.exercise(li.dataset.id)?.name}, Stelle ${all.indexOf(li) + 1} von ${all.length}`; };
    function drag(li, grip) {
      grip.addEventListener('pointerdown', ev => {
        if (ev.button || held) return; ev.preventDefault(); grip.focus({ preventScroll: true });
        const all = items(), from = all.indexOf(li), top = scrollY, box = all.map(k => { const r = k.getBoundingClientRect(); return { top: r.top + top, end: r.bottom + top, mid: (r.top + r.bottom) / 2 + top }; });
        const me = box[from], first = box[0], last = box.at(-1), gap = all.length > 1 ? box[1].top - first.end : 0, size = me.end - me.top + gap, start = ev.clientY + top; let y = ev.clientY, to = from, raf = 0, t0 = 0;
        const step = t => {
          const dt = Math.min(40, t - (t0 || t)); t0 = t; const hi = bar.getBoundingClientRect().bottom + 56, lo = innerHeight - 150;      // near an edge the page follows, the nearer the faster
          const pull = y < hi && first.top - scrollY < hi - 50 ? -Math.min(1, (hi - y) / 90) : y > lo && last.end - scrollY > lo ? Math.min(1, (y - lo) / 90) : 0; if (pull) scrollBy({ top: pull * dt * .9, behavior: 'instant' });
          const d = Math.max(first.top - me.top - 14, Math.min(last.end - me.end + 14, y + scrollY - start)); li.style.transform = `translateY(${d}px)`;
          let n = from; while (n < all.length - 1 && me.end + d > box[n + 1].mid) n++; if (n === from) while (n > 0 && me.top + d < box[n - 1].mid) n--;
          if (n !== to) { to = n; tick(); GymSound.tap(); all.forEach((k, i) => { if (k !== li) k.style.transform = i > from && i <= to ? `translateY(${-size}px)` : i < from && i >= to ? `translateY(${size}px)` : ''; }); }
          raf = requestAnimationFrame(step);
        };
        const go = e => { if (e.pointerId === ev.pointerId) y = e.clientY; };
        const end = (keep, quiet) => {
          if (held !== end) return; held = null; cancelAnimationFrame(raf); ['pointermove', 'pointerup', 'pointercancel'].forEach(k => removeEventListener(k, k === 'pointermove' ? go : up));
          const put = () => { list.classList.remove('moving'); li.classList.remove('lift'); all.forEach(k => { k.style.transform = ''; }); if (keep && to !== from) to > from ? all[to].after(li) : all[to].before(li); };
          if (quiet) { put(); return; } flip(put); li.classList.add('drop'); setTimeout(() => li.classList.remove('drop'), 400); tick();
          if (keep && to !== from) { store(); tell(li); } grip.focus({ preventScroll: true }); if (late) { late = false; fill(); }
        };
        const up = e => { if (e.pointerId === ev.pointerId) end(e.type === 'pointerup'); };
        held = end; list.classList.add('moving'); li.classList.add('lift'); tick(); addEventListener('pointermove', go); addEventListener('pointerup', up); addEventListener('pointercancel', up); raf = requestAnimationFrame(step);
      });
      grip.addEventListener('keydown', ev => {
        const d = ev.key === 'ArrowUp' ? -1 : ev.key === 'ArrowDown' ? 1 : 0; if (!d || held) return; ev.preventDefault(); const k = d < 0 ? li.previousElementSibling : li.nextElementSibling; if (!k) return;
        flip(() => d < 0 ? k.before(li) : k.after(li)); grip.focus({ preventScroll: true }); li.scrollIntoView({ block: 'nearest' }); tick(); store(); tell(li);
      });
    }

    // ---------- switches
    function turn(d) { held?.(false, true); const side = d === 'pull' ? 1 : -1; day = d; local.set('day', d); fill(); scrollTo(0, 0); [list, rest].forEach(n => move(n, [{ opacity: 0, transform: `translateX(${side * 44}px)` }, { opacity: 1, transform: 'none' }], { easing: 'cubic-bezier(.2,.9,.2,1)' })); }
    function mode() {          // the exercise at the top of the screen stays there
      held?.(false, true); const line = bar.getBoundingClientRect().bottom, at = scrollY > 40 && [...el.querySelectorAll('li[data-id]')].find(li => li.getBoundingClientRect().bottom > line + 30)?.dataset.id; change = !change; tick(); fill();
      if (at) { const li = [...el.querySelectorAll('li[data-id]')].find(k => k.dataset.id === at); scrollTo(0, Math.max(0, li.getBoundingClientRect().top + scrollY - bar.offsetHeight - 8)); }
      let n = 0; items().forEach(li => { const r = li.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) move(li, [{ opacity: 0, transform: `translateY(${change ? 26 : -18}px) scale(.96)` }, { opacity: 1, transform: 'none' }], { delay: 28 * n++, fill: 'backwards' }); });
    }
    function fill() {
      const all = S.exercises(day, true), off = all.filter(e => e.off), on = all.filter(e => !e.off), ws = done(); for (const d in num) num[d].textContent = S.exercises(d).length;
      el.classList.toggle('sort', change); hint.hidden = !change || on.length < 1; tool.textContent = change ? 'Fertig' : 'Bearbeiten'; tool.classList.toggle('on', change);
      list.replaceChildren(...(on.length ? on.map(e => change ? row(e) : card(e, ws)) : [h('li', { class: 'pl-none' }, off.length ? 'Gerade liegen alle Übungen beiseite.' : `Noch keine Übung für ${DAY[day]}.`)]));
      rest.replaceChildren(...(off.length ? [h('div', { class: 'pl-head' }, h('h2', {}, 'Beiseite'), h('span', {}, `${off.length} ${off.length === 1 ? 'Übung' : 'Übungen'}`)), h('ul', { class: 'pl-list' }, off.map(row))] : []));
      list.querySelectorAll('.rise').forEach(c => { if (el.isConnected) c.classList.add('up'); });      // only the first look at the screen rises
    }
    fill(); return { el, update: () => { if (held) late = true; else fill(); }, leave: () => held?.(false, true) };
  }
  Screens.plan = plan;
})();
