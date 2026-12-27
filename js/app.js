/* Which screen is shown, and when it is drawn again. */
window.App = (() => {
  const view = document.getElementById('view'), tabs = document.getElementById('tabs'), S = GymStore; let now = null, shown = '', app = { came: false };
  const scrolls = {};
  function make(hash) {
    if (hash.startsWith('uebung-')) return Screens.exercise(hash.slice(7)); if (hash === 'training') return Training.screen(); if (hash === 'plan') return Screens.plan(); if (hash === 'aufstieg') return Screens.climb(); return Screens.today();
  }
  function draw(keepScroll = true) {
    const hash = location.hash.slice(1) || 'heute', y = scrollY; try { now?.leave?.(); } catch (e) { console.error(e); } UI.leave(); now = null; const next = make(hash); now = next;
    view.className = (next.full ? 'full ' : '') + (hash.startsWith('uebung-') ? 'wide' : ''); view.replaceChildren(next.el); tabs.hidden = !!next.full; const tab = hash.startsWith('uebung-') ? 'plan' : hash;
    tabs.querySelectorAll('a').forEach(a => a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); const t = tabs.querySelector('[aria-current]'), all = [...tabs.querySelectorAll('a')]; tabs.style.setProperty('--i', Math.max(0, all.indexOf(t))); next.enter?.(); UI.rise(view); if (hash !== shown) { view.classList.remove('in'); void view.offsetWidth; view.classList.add('in'); } if (hash === shown) { if (keepScroll) scrollTo(0, y); } else scrollTo(0, scrolls[hash] || 0); shown = hash;
  }
  addEventListener('scroll', () => { if (shown && !shown.startsWith('uebung-')) scrolls[shown] = scrollY; }, { passive: true });
  addEventListener('hashchange', () => { app.came = true; document.querySelectorAll('dialog[open]').forEach(d => d.close()); draw(); });
  let queued = 0, fresh = false; S.on(why => {
    if (why === 'own') return; fresh ||= why === 'remote'; cancelAnimationFrame(queued);
    queued = requestAnimationFrame(() => { const news = fresh; fresh = false; if (now?.update) { if (news) now.update(); return; } if (document.querySelector('dialog[open]')) return; if (news || !S.exercises().length) draw(); });
  });
  addEventListener('pointerdown', () => GymSound.unlock(), { once: true });
  app.draw = () => draw();
  draw(); S.start();
  // the short overture, once a day
  const day = new Date().toDateString(); if (UI.local.get('intro', '') !== day && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const el = UI.h('div', { style: 'position:fixed;inset:0;z-index:80;background:#000' }); document.body.append(el); UI.local.set('intro', day); GymParty.intro(el).catch(() => {}).then(() => { el.style.transition = 'opacity .35s'; el.style.opacity = 0; setTimeout(() => el.remove(), 380); }); }
  return app;
})();
