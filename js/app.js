import * as S from './store.js';
import { icon, toast, confetti } from './ui.js';
import * as Today from './views/today.js';
import * as Agenda from './views/agenda.js';
import * as Goals from './views/goals.js';
import * as City from './views/city.js';
import * as Profile from './views/profile.js';
import { checkFocusFinished, openFocus, markAwayOnStart } from './focus.js';
import { reminderTick } from './notify.js';
import { applyTheme, flyReward, cityBadge } from './ux.js';

applyTheme();

const TABS = [
  ['today', 'Vandaag', icon.sun, Today],
  ['agenda', 'Agenda', icon.cal, Agenda],
  ['goals', 'Doelen', icon.target, Goals],
  ['city', 'Stad', icon.city, City],
  ['profile', 'Profiel', icon.person, Profile],
];
const view = document.getElementById('view');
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
  tab[3].render(view);
  view.scrollTop = same || keepScroll ? y : (scrolls[current] || 0);
  if (!same) { view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter'); clearTimeout(go.t); go.t = setTimeout(() => view.classList.remove('enter'), 900); }
  bar.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === current));
  const idx = TABS.findIndex(t => t[0] === current);
  bar.querySelector('.tab-ind').style.transform = `translateX(${idx * 100}%)`;
  try { sessionStorage.setItem('tab', current); } catch { }
  cityBadge();
}

bar.innerHTML = '<span class="tab-ind" aria-hidden="true"></span>' + TABS.map(([k, l, ic]) => `<button class="tab" data-tab="${k}" aria-label="${l}">${ic}<span>${l}</span></button>`).join('');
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

// beloningen laten zien
S.onReward(r => {
  if (r.type === 'task') flyReward(r.item?.top ? '+15' : r.item ? '+10' : '+20');
  else if (r.type === 'workout') flyReward('+40');
  else if (r.type === 'habit') flyReward('+5');
  else if (r.type === 'focus') flyReward('+' + Math.round(r.minutes));
  if (r.type === 'level') toast(`${S.BUILDINGS[r.building].name} is nu level ${r.level}!`, S.BUILDINGS[r.building].emoji);
  else if (r.type === 'day') { confetti(); setTimeout(() => toast('Dag voltooid! +3 🪙 voor je stad', '🎉'), 300); }
});

// nieuwe dag? (app die de hele nacht open blijft)
let lastDay = S.today();
let lastOpen = Today.checkinOpen();
setInterval(() => {
  reminderTick();
  if (Today.checkinOpen() !== lastOpen) { lastOpen = Today.checkinOpen(); if (current === 'today') go(current, true); }
  if (S.today() !== lastDay) { lastDay = S.today(); S.topUpSeries(); S.applyDecay(); go(current, true); }
}, 30000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  S.applyDecay(); checkFocusFinished(); reminderTick();
  if (S.today() !== lastDay) { lastDay = S.today(); go('today'); Today.maybeAutoCheckin(); }
});

// start
if (!S.get().seen.firstDay) S.update(s => { s.seen.firstDay = S.today(); });
navigator.storage?.persist?.().catch(() => { });
S.topUpSeries();
S.applyDecay();
markAwayOnStart();
checkFocusFinished();
let start = 'today';
try { start = new URLSearchParams(location.search).get('tab') || sessionStorage.getItem('tab') || 'today'; } catch { }
go(start);
if (start === 'today') Today.maybeAutoCheckin();
if (S.get().focus) setTimeout(openFocus, 300);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e));
}
