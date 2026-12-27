/* Progress, in three parts: how far (numbers, gains, calendar), the star map, the medals. The settings wait behind the gear. */
(() => {
  const { h, svg, icon, sheet, toast, tabs, count, rise } = UI, S = GymStore, L = GymLogic, { stateText, tons, done, go, now, empty, save, load } = Screens;
  let part = 'fort';          // stays while the app is open, so that the way back from an exercise ends where it began

  // ---------- drawings: silver, engraved, all in a box of 100
  const INK = '#f6f4ef', P = (r, a) => `${(50 + Math.sin(a) * r).toFixed(1)} ${(50 - Math.cos(a) * r).toFixed(1)}`;
  const spark = (x, y, r) => { const k = r * .24; return `<path fill="${INK}" d="M${x} ${y - r}L${x + k} ${y - k}L${x + r} ${y}L${x + k} ${y + k}L${x} ${y + r}L${x - k} ${y + k}L${x - r} ${y}L${x - k} ${y - k}z"/>`; };
  const line = (d, w = 2.6) => `<path fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
  const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
  const word = (big, small) => `<text x="50" y="${small ? 53 : 58}" text-anchor="middle" class="asc-t" font-size="${big.length > 4 ? 17 : big.length > 2 ? 23 : 30}" fill="${INK}">${big}</text>${small ? `<text x="50" y="68" text-anchor="middle" class="asc-t" font-size="13" fill="#b9b7b1">${small}</text>` : ''}`;
  const path = pts => line('M' + pts.map(p => p.join(' ')).join('L'), 1.4) + pts.map(p => dot(p[0], p[1], 3)).join('');
  const rays = (r, R, n, from = 0, to = 6.2832) => line(Array.from({ length: n }, (_, i) => { const a = from + (to - from) * i / (to - from > 6 ? n : n - 1); return `M${P(r, a)}L${P(R, a)}`; }).join(''));
  const GLYPH = {
    erstes_licht: spark(50, 50, 24), viergestirn: spark(50, 36, 12) + spark(36, 50, 12) + spark(64, 50, 12) + spark(50, 64, 12), doppelstern: spark(41, 56, 17) + spark(63, 40, 12),
    kleiner_wagen: path([[28, 36], [38, 40], [47, 47], [54, 59], [70, 62], [72, 48], [56, 45], [47, 47]]), umlaufbahn: dot(50, 50, 13) + line('M29 60C20 72 47 63 62 50C77 37 82 27 68 36'), vollmond: `<circle cx="50" cy="50" r="21" fill="${INK}"/><g fill="#a5a39e"><circle cx="43" cy="43" r="5"/><circle cx="58" cy="50" r="3.500"/><circle cx="47" cy="60" r="4"/></g>`,
    grosser_wagen: word('50'), stabile_bahn: word('12', 'Wochen'), milchstrasse: word('100'), andromeda: word('200'), sternkarte: path([[31, 60], [40, 36], [54, 48], [70, 34], [64, 66], [54, 48]]), durchmusterung: line('M34 51l11 11 21-25', 6),
    schubphase: word('+10', 'kg'), raketenstufen: line('M35 43l15-13 15 13M35 56l15-13 15 13M35 69l15-13 15 13', 5), dreistellig: line('M28 50h44', 3.500) + line('M37 36v28M63 36v28', 7) + line('M29 42v16M71 42v16', 5), zehntonner: word('10', 'Tonnen'), schwerlast: word('100', 'Tonnen'), raumstation: word('420', 'Tonnen'), kilotonne: word('1.000', 'Tonnen'), tausend_sterne: word('1.000', 'Sätze'),
    morgenstern: `<path d="M35 60a15 15 0 0 1 30 0z" fill="${INK}"/>` + line('M26 60h48M33 68h34') + rays(24, 30, 5, -1.2, 1.2).replace(/ d="/, ' transform="translate(0 7)" d="'), spaetschicht: `<path d="M58 28a23 23 0 1 0 14 32a19 19 0 0 1-14-32z" fill="${INK}"/>` + spark(67, 40, 7), sonnentag: dot(50, 50, 12) + rays(18, 25, 12), siebengestirn: spark(50, 50, 9) + [0, 1, 2, 3, 4, 5].map(i => { const [x, y] = P(19, i * 1.0472).split(' ').map(Number); return spark(x, y, 7); }).join(''),
    halley: dot(38, 61, 8) + line('M46 55L72 30M42 49L60 32M51 61L72 43', 3), neujahrsrakete: `<path fill="${INK}" d="M50 25c10 9 12 20 8 34H42c-4-14-2-25 8-34zM40 49l-7 13 8-1zM60 49l7 13-8-1z"/><circle cx="50" cy="43" r="4" fill="#15161a"/>` + line('M46 65v6M50 65v10M54 65v6'), sonnenumrundung: word('365', 'Tage')
  };
  // the edge tells the kind: waves for training days, six sides for weight, points for the special moments
  const KIND = { schubphase: 6, raketenstufen: 6, dreistellig: 6, zehntonner: 6, schwerlast: 6, raumstation: 6, kilotonne: 6, morgenstern: 16, spaetschicht: 16, sonnentag: 16, siebengestirn: 16, halley: 16, neujahrsrakete: 16, sonnenumrundung: 16 };
  const edge = (id, R) => { const n = KIND[id] || 28, amp = n === 6 ? 2.6 : n === 16 ? 2.4 : 1.1; return 'M' + Array.from({ length: 168 }, (_, i) => { const a = i / 168 * 6.2832; return P(R + amp * Math.cos(n * a), a); }).join('L') + 'z'; };
  const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="asc-a" x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".28" stop-color="#b4b5bb"/><stop offset=".48" stop-color="#5b5d64"/><stop offset=".62" stop-color="#f3f3f5"/><stop offset="1" stop-color="#6b6d74"/></linearGradient>
    <linearGradient id="asc-b" x1=".9" y1="1" x2=".1" y2="0"><stop offset="0" stop-color="#e9e9ec"/><stop offset=".5" stop-color="#74767d"/><stop offset="1" stop-color="#26282d"/></linearGradient>
    <radialGradient id="asc-c" cx=".4" cy=".25" r=".9"><stop offset="0" stop-color="#3a3c44"/><stop offset=".55" stop-color="#15161a"/><stop offset="1" stop-color="#050506"/></radialGradient>
    <linearGradient id="asc-r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a81710"/><stop offset=".45" stop-color="#ff3b30"/><stop offset="1" stop-color="#b01a12"/></linearGradient></defs></svg>`;
  const won = b => svg(`<svg viewBox="4 -14 92 110" aria-hidden="true"><path d="M33-14h34v26L50 22 33 12z" fill="url(#asc-r)"/><path d="M45-14h10v32l-5 3-5-3z" fill="${INK}" opacity=".9"/><path d="${edge(b.id, 42)}" fill="url(#asc-a)"/><circle cx="50" cy="50" r="36.500" fill="url(#asc-b)"/><circle cx="50" cy="50" r="33.500" fill="url(#asc-c)"/><circle cx="50" cy="50" r="31" fill="none" stroke="#ffffff30" stroke-width=".7" stroke-dasharray=".7 2.200"/>${GLYPH[b.id] || spark(50, 50, 24)}<path d="M20 41a31.500 31.500 0 0 1 60 0C66 33 34 33 20 41z" fill="#fff" opacity=".09"/></svg>`);
  const wait = (b, hot) => { const c = 2 * Math.PI * 44; return svg(`<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="url(#asc-c)" stroke="#303238" stroke-width="5"/>${b.share > 0 ? `<circle cx="50" cy="50" r="44" fill="none" stroke="${hot ? '#ff3b30' : '#d6d4cf'}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(c * Math.min(b.share, 1)).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)"/>` : ''}<g opacity=".6">${GLYPH[b.id] || spark(50, 50, 24)}</g></svg>`); };
  const medal = r => { let s = ''; for (let i = 0; i < 60; i++) { const a = i / 60 * 6.2832, big = i % 5 ? 0 : 1.6; s += `<path d="M${P(43 - big, a)}L${P(48, a)}" stroke="#3b3d44" stroke-width="1.700" stroke-linecap="round"/>`; if (i / 60 < r.share) s += `<path class="lit" style="--d:${(.25 + i * .018).toFixed(2)}s" d="M${P(43 - big, a)}L${P(48, a)}" stroke="#ff3b30" stroke-width="2.200" stroke-linecap="round"/>`; }
    return svg(`<svg viewBox="0 0 100 100" aria-hidden="true">${s}<path d="${edge('', 36.500)}" fill="url(#asc-a)"/><circle cx="50" cy="50" r="31.500" fill="url(#asc-b)"/><circle cx="50" cy="50" r="28.500" fill="url(#asc-c)"/><circle cx="50" cy="50" r="26" fill="none" stroke="#ffffff30" stroke-width=".6" stroke-dasharray=".6 2"/><text x="50" y="${r.level > 9 ? 59.500 : 61}" text-anchor="middle" class="asc-t" font-size="${r.level > 9 ? 27 : 32}" fill="${INK}">${+r.level}</text><path d="M23.500 42a27.500 27.500 0 0 1 53 0C64 35 36 35 23.500 42z" fill="#fff" opacity=".1"/></svg>`); };
  const gear = () => svg(`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.200"/><path d="M10.300 3h3.400l.5 2.500 1.700 1 2.400-.9 1.700 2.900-1.900 1.700v2l1.900 1.700-1.700 2.900-2.400-.9-1.700 1-.5 2.600h-3.400l-.5-2.600-1.700-1-2.400.9L4 13.900l1.900-1.700v-2L4 8.500l1.700-2.900 2.400.9 1.700-1z"/></svg>`);

  const TIME = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="none" stroke="#3b3d44" stroke-width="3"/><path d="M24 5a19 19 0 1 1-16.500 9.500" fill="none" stroke="#ff3b30" stroke-width="3" stroke-linecap="round"/><path d="M6 6v9h9" fill="none" stroke="#ff3b30" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 14v11l7 5" fill="none" stroke="#f6f4ef" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const SHARE = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="9" y="12" width="26" height="32" rx="6" fill="none" stroke="#3b3d44" stroke-width="3"/><path d="M24 30V5M15 13l9-9 9 9" fill="none" stroke="#f6f4ef" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 36h12" stroke="#ff3b30" stroke-width="3" stroke-linecap="round"/></svg>';

  // ---------- the settings
  const settings = () => sheet('Einstellungen', close => {
    const say = h('span', { class: 'soft small' }), snd = h('button', { class: 'set', role: 'switch', onclick: () => { GymSound.mute(!GymSound.muted); GymSound.tap(); paint(); } }, h('span', {}, h('b', {}, 'Ton'), say), h('i', { class: 'flip', 'aria-hidden': 'true' }));
    const paint = () => { snd.setAttribute('aria-checked', String(!GymSound.muted)); say.textContent = GymSound.muted ? 'ist aus' : 'ist an'; }; paint();
    const row = (t, s, f) => h('button', { class: 'set', onclick: () => { close(); f(); } }, h('span', {}, h('b', {}, t), h('span', { class: 'soft small' }, s)), icon('next'));
    return h('div', { class: 'asc-set' }, snd, row('Daten sichern', 'Alles kopieren und aufheben', save), row('Daten einfügen', 'Eine Sicherung zurückholen', load), h('p', { class: 'soft small' }, stateText()));
  });
  // The logic only says at how many points the next rank begins. Its name comes from asking for the rank with exactly those points
  const titleAt = pts => { const n = Math.ceil(pts / 10); return L.rank([{ id: 'x', kg: n + 1, history: Array.from({ length: n }, (_, i) => ({ kg: i + 1, at: null })) }], []).title; };
  const points = r => sheet('So steigst du auf', () => h('div', { class: 'asc-pts' }, [['10', 'für jedes Training'], ['1', 'für jeden Satz, höchstens 30 pro Training'], ['10', 'für jedes neue Höchstgewicht']].map(([n, t]) => h('p', {}, h('b', { class: 'num' }, '+' + n), t)), h('p', { class: 'soft' }, `Du hast ${L.fmt(r.points)} Punkte.` + (r.next ? ` Ab ${L.fmt(r.next)} bist du „${titleAt(r.next)}“.` : ' Höher geht es nicht.'))));

  function climb() {
    if (!S.exercises().length) return { el: h('div', {}, empty()) };
    const top = h('div'), extra = h('div', { class: 'pad asc-extra' }), pane = h('div', { class: 'pane', role: 'tabpanel' }); let kept = [], sky = null, exs, ws;
    const read = () => { exs = S.exercises(); ws = done(); }, clear = () => { kept.forEach(k => k?.destroy?.()); kept = []; sky = null; };
    const seg = tabs([['fort', 'Fortschritt'], ['sky', 'Sternkarte'], ['medal', 'Erfolge']], part, v => { part = v; fill(); }, 'Aufstieg');
    const el = h('div', { class: 'asc' }, svg(DEFS), top, extra, h('div', { class: 'pad' }, seg.el), pane);

    function head() {
      const r = L.rank(exs, ws);
      top.replaceChildren(h('header', { class: 'asc-head' }, h('button', { class: 'asc-medal', 'aria-label': `Rang ${r.level}, ${r.title}. So steigst du auf`, onclick: () => points(r) }, medal(r)),
        h('div', {}, h('p', { class: 'soft' }, 'Rang ' + r.level), h('h1', { class: r.title.length > 10 ? 'long' : '' }, r.title), h('p', { class: 'way' }, r.next ? [h('span', {}, 'noch ', h('b', {}, L.fmt(r.next - r.points) + ' Punkte')), ' ', h('span', {}, 'bis ' + titleAt(r.next))] : h('span', {}, `${L.fmt(r.points)} Punkte, höchster Rang`))),
        h('button', { class: 'sq asc-gear', 'aria-label': 'Einstellungen', onclick: settings }, gear())));
    }

    // the journey through time and the picture to share. Each only if its part is there
    function extras() {
      const last = ws.reduce((a, w) => !a || w.start > a.start ? w : a, null), go2 = (name, sub, art, act) => h('button', { class: 'asc-go', onclick: () => { UI.tick(); act(); } }, svg(art), h('span', {}, h('b', {}, name), h('span', { class: 'soft small' }, sub)));
      const small = [window.GymGrow?.open && go2('Zeitreise', 'So bist du stärker geworden', TIME, () => GymGrow.open()), last && window.GymStory?.open && go2('Teilen', `${UI.DAY[last.day] || 'Training'} ${UI.when(last.start)}`, SHARE, () => GymStory.open(last))].filter(Boolean);
      extra.replaceChildren(...small); extra.classList.toggle('one', small.length < 2); extra.hidden = !small.length;
    }

    function progress() {
      const w = L.week(ws, now()), row = L.streak(ws, now()), kg = ws.reduce((s, x) => s + L.volume(x, exs), 0), first = ws.length ? Math.min(...ws.map(x => x.start)) : 0;
      // with a view behind it the tile is a button and carries a small arrow
      const tile = (val, name, sub, cls = '', view) => { const tap = view && window.GymHistory?.open; return h(tap ? 'button' : 'div', { class: 'tile rise ' + cls, onclick: tap ? () => { UI.tick(); GymHistory.open(view); } : null }, h('span', { class: 'num' }, val), h('span', { class: 'nm' }, name), sub, tap ? icon('next') : null); };
      const small = t => h('span', { class: 'soft small' }, t), pips = h('span', { class: 'pips', 'aria-hidden': 'true' }, Array.from({ length: Math.max(w.goal, w.count) }, (_, i) => h('i', { class: i < w.count ? 'on' : '' })));
      const tiles = h('div', { class: 'tiles' + (kg > 0 ? '' : ' three') },
        tile(count(ws.length), ws.length === 1 ? 'Training gesamt' : 'Trainings gesamt', small(first ? 'seit ' + new Date(first).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', ...(new Date(first).getFullYear() !== new Date(now()).getFullYear() && { year: 'numeric' }) }) : 'Dein erstes wartet'), '', 'total'),
        tile([count(w.count), h('span', { class: 'of' }, (w.count > w.goal ? ' Ziel ' : ' von ') + w.goal)], 'Diese Woche', pips, '', 'weeks'),
        tile(count(row), row === 1 ? 'Woche in Folge' : 'Wochen in Folge', small(`mit ${w.goal} Trainings`), '', 'streak'),
        kg > 0 ? tile(count(kg, { fmt: tons }), 'Gesamt bewegt', small('in allen Sätzen'), 'mass') : null);

      const up = exs.map(e => ({ e, g: L.gain(e) })).filter(x => x.g && x.g.diff > 0).sort((a, b) => (b.g.pct ?? -1) - (a.g.pct ?? -1)), max = Math.max(1, up[0]?.g.pct || 0), pcts = up.filter(x => x.g.pct != null), rest = exs.length - up.length;
      const gains = up.length ? [h('p', { class: 'soft lead' }, `${up.length} von ${exs.length} Übungen gesteigert` + (pcts.length ? `, im Schnitt um ${L.fmt(Math.round(pcts.reduce((s, x) => s + x.g.pct, 0) / pcts.length))} %.` : '.')),
        h('ol', { class: 'gains' }, up.map(({ e, g }, i) => h('li', { class: 'rise' }, h('a', { href: '#uebung-' + e.id, class: i ? '' : 'best' },
          h('span', { class: 'n' }, e.name), h('b', { class: 'num' }, g.pct == null ? `+${L.fmt(g.diff)} kg` : `+${L.fmt(Math.round(g.pct))} %`),
          h('span', { class: 'track', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.max(3, (g.pct || 0) / max * 100).toFixed(1)}%` })), h('span', { class: 'soft fromto' }, `${e.pair ? '2 × ' : ''}${L.fmt(g.from)} → ${L.fmt(g.to)} kg`))))),
        rest ? h('p', { class: 'soft small after' }, rest === 1 ? 'Eine Übung wartet noch auf ihre erste Steigerung.' : `${rest} Übungen warten noch auf ihre erste Steigerung.`) : null]
        : h('p', { class: 'soft' }, 'Sobald du bei einer Übung mehr Gewicht einträgst, siehst du hier, wie viel stärker du geworden bist.');
      const year = h('div', { class: 'chart' }), vol = h('div', { class: 'chart' });
      pane.replaceChildren(h('div', { class: 'pad' }, tiles), h('section', { class: 'b' }, h('h2', {}, 'Stärker geworden'), gains), h('section', { class: 'b' }, h('h2', {}, 'Deine Trainingstage'), year), h('section', { class: 'b' }, h('h2', {}, 'Bewegtes Gewicht'), kg > 0 ? vol : h('p', { class: 'soft' }, 'Trag im Training deine Sätze ein, dann siehst du hier Woche für Woche, wie viel du bewegt hast.')));
      kept.push(GymChart.year(year, ws, { now: now() })); if (kg > 0) kept.push(GymChart.volume(vol, ws, exs, { now: now() }));
    }

    function map() {
      const box = h('div', { class: 'sky' });
      pane.replaceChildren(h('p', { class: 'pad lead' }, 'Jeder Stern ist eine Übung. Je größer er ist, desto mehr hast du dich gesteigert.'), box);
      sky = GymSky.mount(box, { exercises: exs, workouts: ws, onPick: x => go('uebung-' + (x?.id || x)) }); kept.push(sky);
    }

    function medals() {
      const all = L.badges(exs, ws, now()), got = all.filter(b => b.done), open = all.filter(b => !b.done).sort((a, b) => (b.share || 0) - (a.share || 0));
      pane.replaceChildren(h('section', { class: 'b first' }, h('div', { class: 'head' }, h('h2', {}, 'Geschafft'), h('span', { class: 'soft' }, `${got.length} von ${all.length}`)),
        got.length ? h('div', { class: 'won' }, got.map(b => h('button', { class: 'rise', onclick: () => GymParty.badge(b) }, won(b), h('b', {}, b.name), h('span', { class: 'soft small' }, b.how)))) : h('p', { class: 'soft' }, 'Mit deinem ersten Training holst du dir die erste Medaille.')),
        open.length ? h('section', { class: 'b' }, h('h2', {}, 'Als Nächstes'), h('div', { class: 'todo' }, open.map((b, i) => { const p = Math.floor((b.share || 0) * 100); return h('button', { class: 'rise', onclick: () => toast(b.how) }, wait(b, !i && p > 0), h('span', {}, h('b', {}, b.name), h('span', { class: 'soft small' }, b.how)), p > 0 ? h('span', { class: 'num' }, p + ' %') : null); }))) : null);
    }

    function fill() { clear(); ({ fort: progress, sky: map, medal: medals })[part](); rise(pane); }
    read(); head(); extras();
    return { el, enter: fill, update() { read(); if (!exs.length) return App.draw(); head(); extras(); if (sky) sky.update({ exercises: exs, workouts: ws }); else fill(); }, leave: clear };
  }
  Screens.climb = climb;
})();
