/* Gym: the brain. Pure functions, no DOM, never mutates an argument.
 *
 * Which workouts count: a workout counts as finished when it has an `end`, or when it was
 * never ended but has sets and a newer workout exists. The newest workout with `end: null` is
 * the running one. It may sit in the list: only volume, minutes, muscles and exportText use it,
 * and coach says that it runs.
 */
(function () {
  "use strict";

  const HOUR = 3600000;
  const GOAL = 4;
  const FADE_HOURS = 72;
  const DEFAULT_REPS = [8, 12];
  const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  const DAY_NAME = { push: "Push", pull: "Pull" };
  const MUSCLES = {
    brust: "Brust", schulter_v: "vordere Schulter", schulter_s: "seitliche Schulter",
    schulter_h: "hintere Schulter", trizeps: "Trizeps", bizeps: "Bizeps", unterarm: "Unterarm",
    lat: "Latissimus", trapez: "Trapez", rueckenstrecker: "Rückenstrecker", bauch: "Bauch",
    schraege: "schräge Bauchmuskeln", gluteus: "Gluteus", quadrizeps: "Quadrizeps",
    beinbeuger: "Beinbeuger", waden: "Waden"
  };

  /* ---------- small helpers ---------- */

  const isNum = (n) => typeof n === "number" && Number.isFinite(n);
  const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  const clamp01 = (n) => (n > 0 ? Math.min(1, n) : 0);
  const same = (a, b) => isNum(a) && isNum(b) && Math.abs(a - b) < 0.005;
  const list = (a) => (Array.isArray(a) ? a.filter(Boolean) : []);
  const setsOf = (w) => (w ? list(w.sets) : []);
  const historyOf = (ex) => list(ex && ex.history).filter((h) => isNum(h.kg));
  const stepOf = (ex) => (isNum(ex.step) && ex.step > 0 ? ex.step : 2.5);
  const byId = (exercises) => new Map(list(exercises).map((ex) => [ex.id, ex]));
  const plural = (n, one, many) => fmt(n) + " " + (n === 1 ? one : many);

  /* ---------- local calendar: day and week numbers do not care about daylight saving ---------- */

  function dayNo(ms) {
    const d = new Date(ms);
    return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }
  // Day 0 was a Thursday, so Monday is day -3 of week 0.
  const weekNo = (ms) => Math.floor((dayNo(ms) + 3) / 7);
  const weekday = (ms) => (new Date(ms).getDay() + 6) % 7; // 0 = Monday
  const two = (n) => String(n).padStart(2, "0");
  function dateText(ms) {
    const d = new Date(ms);
    return two(d.getDate()) + "." + two(d.getMonth() + 1) + "." + d.getFullYear();
  }
  function timeText(ms) {
    const d = new Date(ms);
    return two(d.getHours()) + ":" + two(d.getMinutes());
  }

  /* ---------- lists of workouts ---------- */

  // Oldest first, as a new array.
  function sorted(workouts) {
    return list(workouts).filter((w) => isNum(w.start)).sort((a, b) => a.start - b.start);
  }
  function finished(workouts) {
    const all = sorted(workouts);
    return all.filter((w, i) => isNum(w.end) || (i < all.length - 1 && setsOf(w).length > 0));
  }
  function running(workouts) {
    const all = sorted(workouts);
    const last = all[all.length - 1];
    return last && !isNum(last.end) ? last : null;
  }
  function lastMoment(w) {
    let t = isNum(w.end) ? w.end : w.start;
    if (!isNum(w.end)) for (const s of setsOf(w)) if (isNum(s.at) && s.at > t) t = s.at;
    return t;
  }

  // `lib` may be the entry of one exercise or the whole library.
  function entry(lib, ex) {
    if (!lib) return null;
    if (Array.isArray(lib.reps) || lib.primary || lib.secondary) return lib;
    if (Array.isArray(lib)) return lib.find((l) => l && (l.id === ex.motion || l.id === ex.id)) || null;
    return (ex.motion && lib[ex.motion]) || lib[ex.id] || null;
  }
  function repsOf(lib, ex) {
    const e = entry(lib, ex);
    const r = e && e.reps;
    if (Array.isArray(r) && isNum(r[0]) && isNum(r[1]) && r[0] > 0) return [Math.min(r[0], r[1]), Math.max(r[0], r[1])];
    return DEFAULT_REPS;
  }
  function loadOf(lib, ex) {
    const e = entry(lib, ex) || {};
    const m = e.muscles && !Array.isArray(e.muscles) ? e.muscles : e;
    const primary = list(m.primary);
    return { primary, secondary: list(m.secondary).filter((id) => !primary.includes(id)) };
  }

  /* ---------- numbers and weights ---------- */

  function fmt(n) {
    if (!isNum(n)) return "–";
    const cents = Math.round((Math.abs(n) + Number.EPSILON) * 100);
    const whole = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+$)/g, ".");
    const rest = two(cents % 100).replace(/0+$/, "");
    return (n < 0 && cents > 0 ? "−" : "") + whole + (rest ? "," + rest : "");
  }

  function kg(ex, value) {
    const v = value === undefined ? ex && ex.kg : value;
    if (!isNum(v)) return "–";
    return (ex && ex.pair ? "2 × " : "") + fmt(v) + " kg";
  }

  function parseKg(text) {
    let s = String(text === null || text === undefined ? "" : text).trim().toLowerCase();
    s = s.replace(/\s*(kg|kilo|kilogramm)\.?$/, "").replace(/^2\s*[x×*]\s*/, "");
    if (/^[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/.test(s)) s = s.replace(/\./g, ""); // "1.000" is a thousand
    if (!/^(\d+([.,]\d*)?|[.,]\d+)$/.test(s)) return null;
    const n = round2(Number(s.replace(",", ".")));
    return n >= 0 && n <= 1000 ? n : null;
  }

  function setWeight(ex, value, now = Date.now()) {
    if (!isNum(value) || value < 0 || value > 1000 || same(value, ex.kg)) return ex;
    const history = list(ex.history).slice();
    if (isNum(ex.kg)) history.push({ kg: ex.kg, at: isNum(ex.since) ? ex.since : null });
    return Object.assign({}, ex, { kg: round2(value), since: now, history });
  }

  function undoWeight(ex) {
    const history = list(ex.history);
    const last = history[history.length - 1];
    if (!last) return ex;
    return Object.assign({}, ex, { kg: last.kg, since: isNum(last.at) ? last.at : null, history: history.slice(0, -1) });
  }

  function gain(ex) {
    const h = historyOf(ex);
    if (!h.length || !isNum(ex.kg)) return null;
    const from = h[0].kg;
    const diff = round2(ex.kg - from);
    return { from, to: ex.kg, diff, pct: from > 0 ? Math.round((diff / from) * 1000) / 10 : null, steps: h.length };
  }

  // Every weight ever set, oldest first, with the current one.
  function weightsOf(ex) {
    const all = historyOf(ex).map((h) => h.kg);
    if (isNum(ex.kg)) all.push(ex.kg);
    return all;
  }
  // Only a new highest weight is a step: going down and up again earns nothing twice.
  function newPeaks(ex) {
    const all = weightsOf(ex);
    let peak = all[0];
    let n = 0;
    for (const w of all) if (w > peak + 0.005) { peak = w; n++; }
    return n;
  }

  function e1rm(weight, reps) {
    if (!isNum(weight) || !isNum(reps) || reps < 1) return 0;
    return reps === 1 ? weight : round2(weight * (1 + Math.min(reps, 12) / 30));
  }

  /* ---------- what to lift next ---------- */

  function lastSets(ex, workouts) {
    const all = finished(workouts);
    for (let i = all.length - 1; i >= 0; i--) {
      const sets = setsOf(all[i]).filter((s) => s.ex === ex.id);
      if (sets.length) return { at: all[i].start, sets };
    }
    return null;
  }

  function suggest(ex, workouts, lib) {
    return suggestFrom(ex, finished(workouts), lib);
  }

  function suggestFrom(ex, done, lib) {
    const [low, high] = repsOf(lib, ex);
    const range = low === high ? String(low) : low + " bis " + high;
    const step = stepOf(ex);

    // The last two workouts at the current weight, since it was last set. By day, because the
    // weight is often saved a moment after the first set with it.
    const from = isNum(ex.since) ? dayNo(ex.since) : -Infinity;
    const atWeight = [];
    let latest = null;
    for (let i = done.length - 1; i >= 0 && atWeight.length < 2; i--) {
      const mine = setsOf(done[i]).filter((s) => s.ex === ex.id && isNum(s.reps) && s.reps > 0);
      if (!mine.length) continue;
      if (!latest) latest = mine;
      if (!isNum(ex.kg) || dayNo(lastMoment(done[i])) < from) break;
      const working = mine.filter((s) => same(s.kg, ex.kg));
      if (working.length) atWeight.push(working);
    }

    if (!isNum(ex.kg)) {
      const used = latest ? latest.map((s) => s.kg).filter(isNum) : [];
      if (!used.length) return { kind: "start", kg: null, reason: "Trag dein erstes Gewicht ein, dann geht es los." };
      const top = Math.max(...used);
      return { kind: "start", kg: top, reason: "Zuletzt " + kg(ex, top) + ". Trag das als dein Gewicht ein." };
    }
    if (!latest) return { kind: "start", kg: ex.kg, reason: "Zum Start: " + range + " saubere Wiederholungen pro Satz." };
    if (!atWeight.length) return { kind: "hold", kg: ex.kg, reason: "Neues Gewicht. Ziel: " + range + " Wiederholungen pro Satz." };

    const last = atWeight[0];
    const up = round2(ex.kg + step);
    if (last.length >= 2 && last.every((s) => s.reps >= high)) {
      const all = last.length === 2 ? "Beide Sätze" : "Alle " + last.length + " Sätze";
      const more = last.some((s) => s.reps > high) ? " oder mehr" : "";
      return { kind: "up", kg: up, reason: all + " mit " + high + more + " Wiederholungen. Jetzt " + kg(ex, up) + "." };
    }

    const mostlyLow = (sets) => sets.filter((s) => s.reps < low).length * 2 > sets.length;
    if (atWeight.length === 2 && atWeight.every(mostlyLow)) {
      // Whole steps from the current weight, so the result exists on the same machine.
      const down = round2(ex.kg - Math.max(1, Math.round((ex.kg * 0.1) / step)) * step);
      if (down > 0) {
        return { kind: "down", kg: down, reason: "Zweimal meist unter " + low + " Wiederholungen. Mit " + kg(ex, down) + " baust du sauber neu auf." };
      }
    }

    let reason;
    if (mostlyLow(last)) {
      reason = "Erst " + low + " Wiederholungen in jedem Satz, dann weiter Richtung " + kg(ex, up) + ".";
    } else if (last.length < 2) {
      reason = "Mach mindestens 2 Sätze mit " + high + " Wiederholungen, dann " + kg(ex, up) + ".";
    } else {
      reason = "Noch " + plural(missingReps(last, high), "Wiederholung", "Wiederholungen") + ", dann " + kg(ex, up) + ".";
    }
    return { kind: "hold", kg: ex.kg, reason };
  }

  const missingReps = (sets, high) => sets.reduce((sum, s) => sum + Math.max(0, high - s.reps), 0);

  function warmup(ex) {
    if (!ex || !isNum(ex.kg) || ex.kg < 20) return [];
    const step = stepOf(ex);
    const plan = [[0.5, 10], [0.7, 6], [0.85, 3]].slice(0, ex.kg * (ex.pair ? 2 : 1) >= 40 ? 3 : 2);
    const out = [];
    for (const [part, reps] of plan) {
      const w = round2(ex.kg - Math.round((ex.kg * (1 - part)) / step) * step);
      const before = out.length ? out[out.length - 1].kg : 0;
      if (w > before && w < ex.kg) out.push({ kg: w, reps });
    }
    return out;
  }

  // An array for one side, with the weight that no plate covers as its property `rest`.
  function plates(kgPerSide, available = [25, 20, 15, 10, 5, 2.5, 1.25]) {
    const out = [];
    let left = isNum(kgPerSide) && kgPerSide > 0 ? Math.round(kgPerSide * 100) : 0;
    const sizes = list(available).filter((p) => isNum(p) && p >= 0.01).sort((a, b) => b - a);
    for (const p of sizes) {
      const c = Math.round(p * 100);
      for (; left >= c; left -= c) out.push(p);
    }
    Object.defineProperty(out, "rest", { value: left / 100 });
    Object.defineProperty(out, "plates", { value: out });
    return out;
  }

  /* ---------- rhythm ---------- */

  function nextDay(workouts) {
    const done = finished(workouts);
    return done.length && done[done.length - 1].day === "push" ? "pull" : "push";
  }

  function week(workouts, now = Date.now()) {
    const d = new Date(now);
    const today = weekday(now);
    const current = weekNo(now);
    const days = WEEKDAYS.map((label, i) => ({
      date: new Date(d.getFullYear(), d.getMonth(), d.getDate() - today + i).getTime(),
      done: false, today: i === today, day: null, label
    }));
    let count = 0;
    for (const w of finished(workouts)) {
      if (weekNo(w.start) !== current) continue;
      count++;
      const slot = days[weekday(w.start)];
      slot.done = true;
      slot.day = w.day;
    }
    return { count, goal: GOAL, days };
  }

  function weekCounts(done) {
    const counts = new Map();
    for (const w of done) {
      const n = weekNo(w.start);
      counts.set(n, (counts.get(n) || 0) + 1);
    }
    return counts;
  }

  function streak(workouts, now = Date.now(), goal = GOAL) {
    const need = Math.max(1, goal);
    const counts = weekCounts(finished(workouts));
    const reached = (n) => (counts.get(n) || 0) >= need;
    const current = weekNo(now);
    let n = reached(current) ? 1 : 0;
    for (let i = current - 1; reached(i); i--) n++;
    return n;
  }

  function longestStreak(counts, goal) {
    let best = 0;
    let run = 0;
    let prev = null;
    for (const n of [...counts.keys()].sort((a, b) => a - b)) {
      if (counts.get(n) < goal) continue;
      run = prev === n - 1 ? run + 1 : 1;
      prev = n;
      best = Math.max(best, run);
    }
    return best;
  }

  /* ---------- load ---------- */

  function volumeWith(workout, map) {
    let sum = 0;
    for (const s of setsOf(workout)) {
      if (!isNum(s.kg) || !isNum(s.reps) || s.reps <= 0) continue;
      const ex = map.get(s.ex);
      sum += s.kg * s.reps * (ex && ex.pair ? 2 : 1);
    }
    return round2(sum);
  }
  const volume = (workout, exercises) => volumeWith(workout, byId(exercises));

  function minutes(workout) {
    if (!workout || !isNum(workout.start)) return 0;
    return Math.max(0, Math.round((lastMoment(workout) - workout.start) / 60000));
  }

  const weightText = (sum) => (sum >= 1000 ? fmt(Math.round(sum / 100) / 10) + " t" : fmt(Math.round(sum)) + " kg");

  function muscles(workouts, exercises, lib, now = Date.now()) {
    const load = {};
    for (const id of Object.keys(MUSCLES)) load[id] = 0;
    const map = byId(exercises);
    const loads = new Map();
    for (const w of list(workouts)) {
      if (now - lastMoment(w) > (FADE_HOURS + 24) * HOUR) continue;
      for (const s of setsOf(w)) {
        const ex = map.get(s.ex);
        if (!ex) continue;
        const age = now - (isNum(s.at) ? s.at : w.start);
        if (age < -60000 || age >= FADE_HOURS * HOUR) continue;
        // Slow at first, fastest on the second day, nothing left after three.
        const left = 0.5 * (1 + Math.cos((Math.PI * Math.max(0, age)) / (FADE_HOURS * HOUR)));
        if (!loads.has(ex.id)) loads.set(ex.id, loadOf(lib, ex));
        const m = loads.get(ex.id);
        for (const id of m.primary) load[id] = (load[id] || 0) + left;
        for (const id of m.secondary) load[id] = (load[id] || 0) + 0.4 * left;
      }
    }
    // Three fresh sets are about 0.4, a whole training day for one muscle about 0.9.
    for (const id of Object.keys(load)) load[id] = clamp01(Math.round((1 - Math.exp(-load[id] / 6)) * 1000) / 1000);
    return load;
  }

  function fresh(workouts, exercises, lib, now = Date.now()) {
    const tired = muscles(workouts, exercises, lib, now);
    const map = byId(exercises);
    const last = new Map(); // muscle → when it was last trained as a main muscle
    for (const w of sorted(workouts)) {
      if (w.start > now) continue;
      for (const id of new Set(setsOf(w).map((s) => s.ex))) {
        const ex = map.get(id);
        if (ex) for (const m of loadOf(lib, ex).primary) last.set(m, w.start);
      }
    }
    return [...last.keys()].sort((a, b) => tired[a] - tired[b] || last.get(a) - last.get(b)).slice(0, 3);
  }

  /* ---------- records ---------- */

  const realSets = (w) => setsOf(w).filter((s) => isNum(s.kg) && isNum(s.reps) && s.reps > 0);
  const bestOf = (sets, value) => sets.reduce((best, s) => Math.max(best, value(s)), -Infinity);

  // For type "reps" the record also says at which weight, as `kg`.
  function records(before, workout, exercises) {
    if (!workout) return [];
    const mine = new Map();
    for (const s of realSets(workout)) {
      if (!mine.has(s.ex)) mine.set(s.ex, []);
      mine.get(s.ex).push(s);
    }
    const old = new Map();
    for (const w of list(before)) {
      if (w === workout || (w.id !== undefined && w.id === workout.id)) continue;
      for (const s of realSets(w)) {
        if (!mine.has(s.ex)) continue;
        if (!old.has(s.ex)) old.set(s.ex, []);
        old.get(s.ex).push(s);
      }
    }
    const known = byId(exercises);
    const out = [];
    for (const [ex, sets] of mine) {
      const past = old.get(ex);
      if (!past || (known.size && !known.has(ex))) continue;

      const top = bestOf(sets, (s) => s.kg);
      const pastTop = bestOf(past, (s) => s.kg);
      if (top > pastTop + 0.005) out.push({ ex, type: "weight", value: top, old: pastTop });

      const strong = bestOf(sets, (s) => e1rm(s.kg, s.reps));
      const pastStrong = bestOf(past, (s) => e1rm(s.kg, s.reps));
      if (strong > pastStrong + 0.05) out.push({ ex, type: "e1rm", value: strong, old: pastStrong });

      // More repetitions than ever at the same weight. Light warm-up sets do not count.
      const heavy = [...new Set(sets.map((s) => s.kg))].filter((w) => w >= top * 0.8).sort((a, b) => b - a);
      for (const w of heavy) {
        const pastReps = bestOf(past.filter((s) => same(s.kg, w)), (s) => s.reps);
        const reps = bestOf(sets.filter((s) => same(s.kg, w)), (s) => s.reps);
        if (pastReps > 0 && reps > pastReps) {
          out.push({ ex, type: "reps", value: reps, old: pastReps, kg: w });
          break;
        }
      }
    }
    return out;
  }

  /* ---------- rank and badges ---------- */

  const RANKS = [
    [0, "Sternenstaub"], [20, "Sternschnuppe"], [80, "Meteorit"], [200, "Komet"], [400, "Mond"], [750, "Planet"],
    [1300, "Sonne"], [2100, "Roter Riese"], [3200, "Supernova"], [4600, "Pulsar"], [6500, "Quasar"], [9000, "Urknall"]
  ];

  // 10 for a finished workout, 1 for each set (30 at most per workout), 10 for each new highest weight.
  function rank(exercises, workouts) {
    let points = 0;
    for (const w of finished(workouts)) points += 10 + Math.min(30, realSets(w).length);
    for (const ex of list(exercises)) points += 10 * newPeaks(ex);
    let i = RANKS.length - 1;
    while (points < RANKS[i][0]) i--;
    const next = i + 1 < RANKS.length ? RANKS[i + 1][0] : null;
    const share = next === null ? 1 : (points - RANKS[i][0]) / (next - RANKS[i][0]);
    return { level: i + 1, title: RANKS[i][1], points, next, share };
  }

  function badges(exercises, workouts, now = Date.now()) {
    const exs = list(exercises);
    const map = byId(exs);
    const done = finished(workouts).filter((w) => w.start <= now);
    const counts = weekCounts(done);
    const months = new Map();
    const split = new Map(); // week → [push, pull]
    const weekdays = new Set();
    const trained = new Set();
    let total = 0, most = 0, sets = 0, pause = 0;
    let early = false, late = false, sunday = false, newYear = false;
    let previous = null;

    for (const w of done) {
      const d = new Date(w.start);
      const day = dayNo(w.start);
      const month = d.getFullYear() * 12 + d.getMonth();
      months.set(month, (months.get(month) || 0) + 1);
      const n = weekNo(w.start);
      if (!split.has(n)) split.set(n, [0, 0]);
      if (w.day === "push") split.get(n)[0]++;
      if (w.day === "pull") split.get(n)[1]++;
      weekdays.add(weekday(w.start));
      const real = realSets(w);
      for (const s of real) if (map.has(s.ex)) trained.add(s.ex);
      sets += real.length;
      const v = volumeWith(w, map);
      total += v;
      most = Math.max(most, v);
      if (previous !== null) pause = Math.max(pause, day - previous);
      previous = day;

      const hour = d.getHours();
      const lastSet = setsOf(w).reduce((t, s) => (isNum(s.at) && s.at > t ? s.at : t), w.start);
      if (hour >= 4 && hour < 8) early = true;
      const lastHour = new Date(lastSet).getHours();
      if (hour >= 21 || hour < 4 || lastHour >= 21 || lastHour < 4) late = true;
      if (d.getDay() === 0) sunday = true;
      if (d.getMonth() === 0 && d.getDate() <= 7) newYear = true;
    }

    const maxOf = (values) => values.reduce((a, b) => Math.max(a, b), 0);
    const bestWeek = maxOf([...counts.values()]);
    const row = longestStreak(counts, GOAL);
    const pairWeek = maxOf([...split.values()].map(([a, b]) => Math.min(a, 2) + Math.min(b, 2)));
    const plus = maxOf(exs.map((ex) => { const all = weightsOf(ex); return all.length ? Math.max(...all) - all[0] : 0; }));
    const heaviest = maxOf(exs.map((ex) => (ex.pair ? 2 : 1) * maxOf(weightsOf(ex))));
    const peaks = exs.reduce((sum, ex) => sum + newPeaks(ex), 0);
    const weighed = exs.filter((ex) => isNum(ex.kg)).length;
    const yearDays = done.length ? dayNo(done[done.length - 1].start) - dayNo(done[0].start) : 0;
    const n = done.length;

    const badge = (id, name, how, value, target) => ({ id, name, how, done: target > 0 && value >= target, share: target > 0 ? clamp01(value / target) : 0 });
    return [
      badge("erstes_licht", "Erstes Licht", "Beende dein erstes Training.", n, 1),
      badge("viergestirn", "Viergestirn", "4 Trainings in einer Woche.", bestWeek, 4),
      badge("doppelstern", "Doppelstern", "2 × Push und 2 × Pull in einer Woche.", pairWeek, 4),
      badge("kleiner_wagen", "Kleiner Wagen", "10 Trainings geschafft.", n, 10),
      badge("umlaufbahn", "Umlaufbahn", "4 Wochen in Folge das Wochenziel erreicht.", row, 4),
      badge("vollmond", "Vollmond", "16 Trainings in einem Monat.", maxOf([...months.values()]), 16),
      badge("grosser_wagen", "Großer Wagen", "50 Trainings geschafft.", n, 50),
      badge("stabile_bahn", "Stabile Umlaufbahn", "12 Wochen in Folge das Wochenziel erreicht.", row, 12),
      badge("milchstrasse", "Milchstraße", "100 Trainings geschafft.", n, 100),
      badge("andromeda", "Andromeda", "200 Trainings geschafft.", n, 200),
      badge("sternkarte", "Volle Sternkarte", "Bei jeder Übung ein Gewicht eingetragen.", weighed, exs.length),
      badge("durchmusterung", "Durchmusterung", "Jede Übung mindestens einmal trainiert.", trained.size, exs.length),
      badge("schubphase", "Schubphase", "Eine Übung um 10 kg gesteigert.", plus, 10),
      badge("raketenstufen", "Raketenstufen", "25 Mal ein neues Höchstgewicht eingetragen.", peaks, 25),
      badge("dreistellig", "Dreistellig", "100 kg bei einer Übung, beide Seiten zählen zusammen.", heaviest, 100),
      badge("zehntonner", "Zehntonner", "10 t in einem Training bewegt.", most, 10000),
      badge("schwerlast", "Schwerlastrakete", "100 t insgesamt bewegt.", total, 100000),
      badge("raumstation", "Raumstation", "420 t insgesamt bewegt, etwa so viel wiegt die ISS.", total, 420000),
      badge("kilotonne", "Kilotonne", "1.000 t insgesamt bewegt.", total, 1000000),
      badge("tausend_sterne", "Tausend Sterne", "1.000 Sätze geschafft.", sets, 1000),
      badge("morgenstern", "Morgenstern", "Ein Training vor 8 Uhr begonnen.", early ? 1 : 0, 1),
      badge("spaetschicht", "Spätschicht", "Nach 21 Uhr noch trainiert.", late ? 1 : 0, 1),
      badge("sonnentag", "Sonnentag", "An einem Sonntag trainiert.", sunday ? 1 : 0, 1),
      badge("siebengestirn", "Siebengestirn", "An jedem Wochentag mindestens einmal trainiert.", weekdays.size, 7),
      badge("halley", "Halley", "Nach mindestens 14 Tagen Pause zurückgekommen.", pause >= 14 ? 1 : 0, 1),
      badge("neujahrsrakete", "Neujahrsrakete", "In den ersten 7 Tagen eines Jahres trainiert.", newYear ? 1 : 0, 1),
      badge("sonnenumrundung", "Einmal um die Sonne", "Ein Jahr nach dem ersten Training immer noch dabei.", yearDays, 365)
    ];
  }

  /* ---------- the line on the start screen ---------- */

  function coach(exercises, workouts, lib, now = Date.now()) {
    const exs = list(exercises);
    const live = running(workouts);
    const done = finished(workouts).filter((w) => w.start <= now);
    const next = nextDay(workouts);
    const nextName = DAY_NAME[next];

    if (!exs.length) return { title: "Noch keine Übung", text: "Leg deine erste Übung an, dann geht es los." };

    if (live && live.start <= now) {
      const name = DAY_NAME[live.day] || "Training";
      const n = setsOf(live).length;
      if (now - lastMoment(live) > 6 * HOUR) {
        return { title: "Noch offen", text: name + " vom " + dateText(live.start) + " läuft noch. Beende es, damit es zählt." };
      }
      const since = Math.max(1, Math.round((now - live.start) / 60000));
      return { title: name + " läuft", text: n ? plural(n, "Satz", "Sätze") + " in " + plural(since, "Minute", "Minuten") + "." : "Der erste Satz wartet." };
    }

    if (!done.length) {
      const open = exs.filter((ex) => ex.day === next && !isNum(ex.kg)).length;
      return {
        title: "Tag eins",
        text: open
          ? nextName + " macht den Anfang. Bei " + plural(open, "Übung", "Übungen") + " fehlt noch das Gewicht."
          : nextName + " macht den Anfang. Deine Gewichte stehen schon bereit."
      };
    }

    const last = done[done.length - 1];
    const idle = dayNo(now) - dayNo(last.start);
    const { count, goal } = week(done, now);
    const row = streak(done, now, goal);
    const missing = goal - count;
    const daysLeft = 7 - weekday(now);
    const inRow = row >= 2 ? " Das ist Woche " + row + " in Folge." : "";

    if (idle === 0) {
      const n = realSets(last).length;
      const what = n
        ? plural(n, "Satz", "Sätze") + " " + (DAY_NAME[last.day] || "Training") + ", " + weightText(volume(last, exs)) + " bewegt."
        : (DAY_NAME[last.day] || "Training") + " ist abgehakt.";
      if (count === goal) return { title: "Wochenziel steht", text: what + (inRow || " Damit sind es " + count + " von " + goal + ".") };
      return { title: "Für heute erledigt", text: what + " Als Nächstes kommt " + nextName + "." };
    }

    if (idle >= 10) return { title: idle + " Tage Pause", text: nextName + " ist dran. Nimm etwa 10 % weniger Gewicht und steigere dich wieder." };

    if (missing <= 0) {
      return { title: "Wochenziel steht", text: (missing < 0 ? count + " Trainings, " + goal + " waren das Ziel." : count + " von " + goal + " Trainings.") + (inRow || " Alles Weitere ist Zugabe.") };
    }

    if (row >= 1 && missing <= daysLeft && missing >= daysLeft - 1) {
      const until = daysLeft === 1 ? " heute" : " bis Sonntag";
      return { title: "Deine Serie wackelt", text: "Noch " + plural(missing, "Training", "Trainings") + until + ", dann sind es " + (row + 1) + " Wochen in Folge." };
    }

    const plan = exs.filter((ex) => ex.day === next).sort((a, b) => (a.order || 0) - (b.order || 0));
    const tired = muscles(done, exs, lib, now);
    const main = [...new Set(plan.flatMap((ex) => loadOf(lib, ex).primary))];
    const sore = main.filter((id) => tired[id] > 0.6).sort((a, b) => tired[b] - tired[a]);
    if (sore.length >= 2) {
      const names = sore.slice(0, 2).map((id) => MUSCLES[id] || id).join(" und ");
      return { title: "Lieber noch warten", text: names[0].toUpperCase() + names.slice(1) + " hatten gerade erst viele Sätze. " + nextName + " darf bis morgen warten." };
    }

    const tips = plan.filter((ex) => isNum(ex.kg)).map((ex) => ({ ex, s: suggestFrom(ex, done, lib) }));
    const ups = tips.filter((t) => t.s.kind === "up");
    if (ups.length) {
      const { ex, s } = ups[0];
      const more = ups.length > 1 ? " Auch bei " + (ups.length === 2 ? "einer weiteren Übung" : ups.length - 1 + " weiteren Übungen") + " geht mehr." : "";
      return { title: "Bereit für mehr", text: ex.name + ": heute " + kg(ex, s.kg) + " statt " + kg(ex) + "." + more };
    }
    const down = tips.find((t) => t.s.kind === "down");
    if (down) return { title: "Ein Schritt zurück", text: down.ex.name + ": " + down.s.reason };

    // The exercise that needs the fewest repetitions for its next weight.
    let close = null;
    for (const { ex, s } of tips) {
      const seen = s.kind === "hold" && lastSets(ex, done);
      const sets = seen ? seen.sets.filter((x) => same(x.kg, ex.kg)) : [];
      if (sets.length < 2 || !s.reason.startsWith("Noch ")) continue;
      const m = missingReps(sets, repsOf(lib, ex)[1]);
      if (m > 0 && m <= 4 && (!close || m < close.m)) close = { ex, s, m };
    }
    if (close) return { title: "Fast so weit", text: close.ex.name + ": " + close.s.reason };

    const state = count
      ? count + " von " + goal + " Trainings diese Woche."
      : idle === 1 ? "Neue Woche, " + goal + " Trainings sind das Ziel." : "Letztes Training vor " + idle + " Tagen.";
    const rest = missing <= daysLeft
      ? " Noch " + missing + (daysLeft === 1 ? " heute." : " bis Sonntag.")
      : " Heute wäre Nummer " + (count + 1) + ".";
    return { title: nextName + " ist dran", text: state + rest };
  }

  /* ---------- words and sums for the end ---------- */

  function setsText(ex, sets) {
    const groups = [];
    for (const s of sets) {
      const last = groups[groups.length - 1];
      if (last && (last.kg === s.kg || same(last.kg, s.kg))) last.reps.push(fmt(s.reps));
      else groups.push({ kg: s.kg, reps: [fmt(s.reps)] });
    }
    return groups.map((g) => kg(ex, g.kg === undefined ? null : g.kg) + ": " + g.reps.join(", ")).join(" | ");
  }

  function exportText(exercises, workouts) {
    const exs = list(exercises);
    const map = byId(exs);
    const all = sorted(workouts);
    const out = ["Gym, Sicherung", plural(exs.length, "Übung", "Übungen") + ", " + plural(all.length, "Training", "Trainings")];
    const days = [...new Set(["push", "pull", ...exs.map((ex) => ex.day)])];
    for (const day of days) {
      const mine = exs.filter((ex) => ex.day === day).sort((a, b) => (a.order || 0) - (b.order || 0));
      if (!mine.length) continue;
      out.push("", "== " + (DAY_NAME[day] || "Weitere Übungen") + " ==");
      for (const ex of mine) {
        out.push(ex.name + ": " + (isNum(ex.kg) ? kg(ex) + (isNum(ex.since) ? " (seit " + dateText(ex.since) + ")" : "") : "noch kein Gewicht"));
        const h = historyOf(ex);
        if (h.length) out.push("  Früher: " + h.map((x) => kg(ex, x.kg) + (isNum(x.at) ? " (ab " + dateText(x.at) + ")" : "")).join(", "));
        if (ex.note) out.push("  Notiz: " + String(ex.note).replace(/\s*\n\s*/g, " "));
      }
    }
    out.push("", "== Trainings, das neueste zuerst ==");
    if (!all.length) out.push("Noch keine.");
    for (const w of all.slice().reverse()) {
      out.push("", WEEKDAYS[weekday(w.start)] + " " + dateText(w.start) + ", " + timeText(w.start) + " Uhr, " + (DAY_NAME[w.day] || "Training") + ", " +
        plural(minutes(w), "Minute", "Minuten") + (isNum(w.end) ? "" : ", nicht beendet"));
      const groups = new Map();
      for (const s of setsOf(w)) {
        if (!groups.has(s.ex)) groups.set(s.ex, []);
        groups.get(s.ex).push(s);
      }
      if (!groups.size) out.push("  keine Sätze");
      for (const [id, sets] of groups) {
        const ex = map.get(id);
        out.push("  " + (ex ? ex.name : id) + ", " + setsText(ex, sets));
      }
    }
    return out.join("\n") + "\n";
  }

  // The set that came closest to, or furthest beyond, the best of all earlier workouts.
  // Exercises done for the first time only compete when there is nothing to compare with.
  function bestSet(workout, exercises, before) {
    const map = byId(exercises);
    const past = new Map();
    for (const w of list(before)) {
      if (w === workout || (w.id !== undefined && w.id === workout.id)) continue;
      for (const s of realSets(w)) past.set(s.ex, Math.max(past.get(s.ex) || 0, e1rm(s.kg, s.reps)));
    }
    let best = null;
    for (const s of realSets(workout)) {
      const ex = map.get(s.ex);
      const strong = e1rm(s.kg, s.reps);
      const old = past.get(s.ex) || 0;
      const score = [old > 0 ? strong / old : 0, strong * (ex && ex.pair ? 2 : 1)];
      if (!best || score[0] > best.score[0] || (score[0] === best.score[0] && score[1] > best.score[1])) {
        best = { score, set: { ex: s.ex, kg: s.kg, reps: s.reps, e1rm: strong } };
      }
    }
    return best ? best.set : null;
  }

  function summary(workout, exercises, before) {
    return {
      sets: setsOf(workout).length,
      volume: volume(workout, exercises),
      minutes: minutes(workout),
      records: records(before, workout, exercises),
      best: workout ? bestSet(workout, exercises, before) : null
    };
  }

  const GymLogic = {
    fmt, kg, parseKg, setWeight, undoWeight, gain, e1rm, lastSets, suggest, warmup, plates,
    nextDay, week, streak, volume, minutes, muscles, fresh, records, rank, badges, coach, exportText, summary
  };
  if (typeof window !== "undefined") window.GymLogic = GymLogic;
  if (typeof module !== "undefined" && module.exports) module.exports = GymLogic;
})();
