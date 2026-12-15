import * as S from './store.js';
import { initMiniHead } from './polish.js';
import { icon, toast, confetti } from './ui.js';
import * as Today from './views/today.js';
import * as Agenda from './views/agenda.js';
import * as Goals from './views/goals.js';
import * as Profile from './views/profile.js';
import { checkFocusFinished, openFocus } from './focus.js';
import { reminderTick } from './notify.js';
import { applyTheme } from './ux.js';

applyTheme();

const TABS = [
  ['today', 'Vandaag', icon.sun, Today],
  ['agenda', 'Agenda', icon.cal, Agenda],
  ['goals', 'Doelen', icon.target, Goals],
  ['profile', 'Profiel', icon.person, Profile],
];
const view = document.getElementById('view');
const miniUpd = initMiniHead(view);
const bar = document.getElementById('tabbar');
let current = null;
const scrolls = {};

function go(name, keepScroll = false) {
  const tab = TABS.find(t => t[0] === name) || TABS[0];
  if (current && current !== tab[0]) {
    scrolls[current] = view.scrollTop;
    TABS.find(t => t[0] === current)[3].unmount?.(view);
  }
  const same = current === tab[0];
  current = tab[0];
  const y = view.scrollTop;
  try { tab[3].render(view); }
  catch (e) {
    console.error(e); window.__dagErr?.(e);
    view.innerHTML = `<section class="card" style="margin:calc(env(safe-area-inset-top) + 24px) 16px;padding:20px"><b>Dit scherm laadt niet</b><p style="color:var(--text2,#8e8e93)">Je data is veilig. Probeer een ander tabblad of tik hieronder.</p><button class="pill-btn blue full" onclick="window.__dagFallback()">Wat ging er mis?</button></section>`;
  }
  view.scrollTop = same || keepScroll ? y : (scrolls[current] || 0);
  if (!same) { view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter'); clearTimeout(go.t); go.t = setTimeout(() => view.classList.remove('enter'), 900); }
  bar.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === current));
  const idx = TABS.findIndex(t => t[0] === current);
  bar.querySelector('.tab-ind').style.transform = `translateX(${idx * 100}%)`;
  try { sessionStorage.setItem('tab', current); } catch { }
  requestAnimationFrame(miniUpd);
}

bar.innerHTML = '<span class="tab-ind" aria-hidden="true"></span>' + TABS.map(([k, l, ic]) => `<button class="tab" data-tab="${k}" aria-label="${l}">${ic}<span>${l}</span></button>`).join('');
// schuiven over de tabbalk: indicator volgt je vinger, loslaten = naar die tab
{
  const ind = bar.querySelector('.tab-ind');
  let drag = null, eatClick = false;
  const tabAt = x => { const r = bar.getBoundingClientRect(), w = (r.width - 12) / TABS.length; return Math.max(0, Math.min(TABS.length - 1, Math.floor((x - r.left - 6) / w))); };
  bar.addEventListener('pointerdown', e => { if (e.button > 0) return; drag = { x0: e.clientX, on: false, id: e.pointerId }; });
  bar.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) { if (Math.abs(e.clientX - drag.x0) < 8) return; drag.on = true; bar.setPointerCapture?.(e.pointerId); bar.classList.add('dragging'); }
    const r = bar.getBoundingClientRect(), w = (r.width - 12) / TABS.length;
    const off = Math.max(0, Math.min(r.width - 12 - w, e.clientX - r.left - 6 - w / 2));
    ind.style.transform = `translateX(${off}px)`;
    const i = tabAt(e.clientX);
    bar.querySelectorAll('.tab').forEach((b, j) => b.classList.toggle('hover', j === i));
  });
  const end = e => {
    if (!drag) return; const d = drag; drag = null;
    if (!d.on) return;
    eatClick = true; setTimeout(() => eatClick = false, 50);
    bar.classList.remove('dragging'); bar.querySelectorAll('.tab.hover').forEach(b => b.classList.remove('hover'));
    const k = TABS[tabAt(e.clientX)][0];
    if (k !== current) go(k); else ind.style.transform = `translateX(${TABS.findIndex(t => t[0] === current) * 100}%)`;
  };
  bar.addEventListener('pointerup', end);
  bar.addEventListener('pointercancel', e => { if (drag?.on) { drag = null; bar.classList.remove('dragging'); ind.style.transform = `translateX(${TABS.findIndex(t => t[0] === current) * 100}%)`; } else drag = null; });
  bar.addEventListener('click', e => { if (eatClick) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}
// vegen over de pagina: naar de tab links of rechts
{
  const OWN = '[data-timeline],[data-swipe],[data-wswipe],.cal-week,.sw,input,select,textarea,[data-seg],.energy,.no-tabswipe';
  const scrollsX = (el) => { for (let n = el; n && n !== view; n = n.parentElement) { if (n.scrollWidth > n.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true; } return false; };
  let sx = null;
  view.addEventListener('touchstart', e => {
    sx = null;
    if (e.touches.length > 1 || e.target.closest(OWN) || scrollsX(e.target)) return;
    sx = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
  }, { passive: true });
  view.addEventListener('touchend', e => {
    if (!sx) return; const s0 = sx; sx = null;
    const dx = e.changedTouches[0].clientX - s0.x, dy = e.changedTouches[0].clientY - s0.y;
    if (Date.now() - s0.t > 600 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return;
    if (document.querySelector('.sheet.show')) return;
    const i = TABS.findIndex(t => t[0] === current) + (dx < 0 ? 1 : -1);
    if (i < 0 || i >= TABS.length) return;
    view.dataset.dir = dx < 0 ? 'r' : 'l';
    go(TABS[i][0]);
    setTimeout(() => delete view.dataset.dir, 600);
  });
}
bar.addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  if (b.dataset.tab === current) view.scrollTo({ top: 0, behavior: 'smooth' });
  else go(b.dataset.tab);
});

// opnieuw tekenen bij elke wijziging; scrollpositie blijft
let pending = false;
S.subscribe(() => {
  if (pending) return; pending = true;
  queueMicrotask(() => { pending = false; applyTheme(); go(current, true); });
});

// dag voltooid: klein seintje
S.onReward(r => { if (r.type === 'day') setTimeout(() => toast('Dag voltooid. Lekker bezig!', '🎉'), 300); });

// nieuwe dag? (app die de hele nacht open blijft)
let lastDay = S.today();
let lastOpen = Today.checkinOpen();
setInterval(() => {
  reminderTick();
  if (Today.checkinOpen() !== lastOpen) { lastOpen = Today.checkinOpen(); if (current === 'today') go(current, true); }
  if (S.today() !== lastDay) { lastDay = S.today(); S.topUpSeries(); go(current, true); }
}, 30000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  checkFocusFinished(); reminderTick();
  if (S.today() !== lastDay) { lastDay = S.today(); go('today'); Today.maybeAutoCheckin(); }
});

// start
if (!S.get().seen.firstDay) S.update(s => { s.seen.firstDay = S.today(); });
navigator.storage?.persist?.().catch(() => { });
S.topUpSeries();
checkFocusFinished();
let start = 'today';
try { start = new URLSearchParams(location.search).get('tab') || sessionStorage.getItem('tab') || 'today'; } catch { }
if (start === 'city') start = 'today';
go(start);
if (start === 'today') Today.maybeAutoCheckin();
if (S.get().focus) setTimeout(openFocus, 300);

window.__dagBooted = true;

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e));
}
