// UX-hulpjes: thema, ongedaan maken, vegen op rijen, snel toevoegen, beloning laten vliegen.
import * as S from './store.js';
import { parseListAdd, addToList } from './more.js';
import { bindHighlight } from './polish.js';
import { esc, icon, toast, confirmSheet } from './ui.js';

// ---------- thema (licht / donker / automatisch) ----------
const mq = matchMedia('(prefers-color-scheme: dark)');
export function applyTheme() {
  const t = S.get().settings.theme || 'auto';
  const dark = t === 'dark' || (t === 'auto' && mq.matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#000000' : '#EEF0F7');
}
mq.addEventListener?.('change', applyTheme);

// ---------- ongedaan maken ----------
// Maakt een momentopname, voert de actie uit en toont een toast met "Ongedaan maken".
export function withUndo(text, emoji, fn) {
  const snap = JSON.stringify(S.get());
  fn();
  toast(text, emoji, { label: 'Ongedaan maken', run: () => { S.replaceAll(JSON.parse(snap)); toast('Teruggezet', '↩️'); } });
}

export const toggleWithUndo = id => {
  const it = S.get().items.find(i => i.id === id); if (!it) return;
  if (it.done) return S.toggleItem(id); // terugzetten heeft geen undo nodig
  withUndo('Afgevinkt', '✅', () => S.toggleItem(id));
};
export const moveTomorrow = id => {
  const it = S.get().items.find(i => i.id === id); if (!it) return;
  const base = it.date && it.date > S.today() ? it.date : S.today();
  const d = S.addDays(base, 1);
  withUndo(`Naar ${S.relDay(d).toLowerCase()}`, '➡️', () => S.editItem(id, { date: d, top: false }));
};
export const deleteWithUndo = id => {
  const it = S.get().items.find(i => i.id === id); if (!it) return;
  confirmSheet(`${it.kind === 'event' ? 'Afspraak' : 'Taak'} verwijderen?`, `Weet je zeker dat je “${it.title}” wilt verwijderen?`, 'Verwijder', () => withUndo('Verwijderd', '🗑️', () => S.deleteItem(id)));
};

// ---------- vegen op rijen ----------
// Een rij zit in <div class="sw">: naar rechts = afvinken, naar links = knoppen Morgen / Verwijder.
const ACT = 156;
export function swipeWrap(it, rowHtml) {
  const task = it.kind === 'task';
  return `<div class="sw" data-sw="${it.id}" data-task="${task ? 1 : 0}">
    <div class="sw-bg">
      <span class="sw-done">${icon.check}<b>${it.done ? 'Open' : 'Klaar'}</b></span>
      <span class="sw-acts">
        <button data-swact="tomorrow" style="--c:var(--indigo)">${icon.right}<b>Morgen</b></button>
        <button data-swact="del" style="--c:var(--red)">${icon.trash}<b>Verwijder</b></button>
      </span>
    </div>${rowHtml}</div>`;
}
let openRow = null;
const closeRow = w => { if (!w) return; w.classList.remove('open'); const r = w.querySelector(':scope > .row'); if (r) r.style.transform = ''; setTimeout(() => !w.classList.contains('open') && w.classList.remove('swiping'), 300); if (openRow === w) openRow = null; };
export function bindSwipe(root) {
  root.querySelectorAll('.sw').forEach(w => {
    const row = w.querySelector(':scope > .row');
    const id = w.dataset.sw, canRight = w.dataset.task === '1';
    let x0 = 0, y0 = 0, base = 0, v = 0, mode = null, last = 0;
    w.addEventListener('touchstart', e => {
      if (openRow && openRow !== w) closeRow(openRow);
      const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; mode = null; v = 0;
      base = w.classList.contains('open') ? -ACT : 0;
    }, { passive: true });
    w.addEventListener('touchmove', e => {
      const t = e.touches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (!mode) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) { mode = 'x'; w.classList.add('swiping'); row.style.transition = 'none'; }
        else if (Math.abs(dy) > 10) mode = 'y';
      }
      if (mode !== 'x') return;
      e.preventDefault();
      v = base + dx;
      if (!canRight) v = Math.min(0, v);
      if (v < -ACT) v = -ACT + (v + ACT) * .35;
      row.style.transform = `translateX(${v}px)`;
      const armed = canRight && v > 90;
      if (armed !== w.classList.contains('arm')) { w.classList.toggle('arm', armed); navigator.vibrate?.(8); }
    }, { passive: false });
    w.addEventListener('touchend', () => {
      if (mode !== 'x') return;
      last = Date.now();
      row.style.transition = '';
      if (canRight && v > 90) {
        row.style.transform = 'translateX(110%)';
        setTimeout(() => { w.classList.remove('arm'); toggleWithUndo(id); }, 220);
        return;
      }
      w.classList.remove('arm');
      if (v < -ACT / 2) { w.classList.add('open'); row.style.transform = `translateX(${-ACT}px)`; openRow = w; }
      else closeRow(w);
    });
    // na een veeg geen klik doorlaten; knoppen in de achtergrond afhandelen
    w.addEventListener('click', e => {
      const act = e.target.closest('[data-swact]');
      if (act) { e.stopPropagation(); closeRow(w); return act.dataset.swact === 'del' ? deleteWithUndo(id) : moveTomorrow(id); }
      if (Date.now() - last < 350 || w.classList.contains('open')) { e.stopPropagation(); e.preventDefault(); closeRow(w); }
    }, true);
  });
}
document.addEventListener('touchstart', e => { if (openRow && !openRow.contains(e.target)) closeRow(openRow); }, { passive: true });

// ---------- snel toevoegen in één regel ----------
const DAGEN = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
const MND = ['jan', 'feb', 'mrt|maa', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const SPORT = /\b(gym|sportschool|fitness|hardlopen|rennen|training|trainen|sporten|workout)\b/i;
const EVENTW = /\b(les|college|afspraak|meeting|werkcollege|tentamen|toets|repetitie|voorstelling|show|dienst|klant|opbouw)\b/i;
const pad = n => String(n).padStart(2, '0');

const x2 = (s, w) => s.replace(new RegExp(`(^|\\s)${w}(?=\\s|$)`, 'i'), ' ');
// ---------- dag plannen: losse taken in de vrije gaten zetten ----------
const tM = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const tS = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export function planDay(d = S.today()) {
  const tasks = S.itemsOn(d).filter(i => i.kind === 'task' && !i.done && !i.time && !i.lesson);
  const now = new Date();
  let cur = d === S.today() ? Math.max(8 * 60, Math.ceil((now.getHours() * 60 + now.getMinutes() + 10) / 15) * 15) : 9 * 60;
  const out = [];
  const energy = S.get().checkins[d]?.energy || 3;
  const order = [...tasks].sort((a, b) => energy <= 2 ? (b.small ? 1 : 0) - (a.small ? 1 : 0) : energy >= 4 ? (a.small ? 1 : 0) - (b.small ? 1 : 0) : 0);
  for (const it of order) {
    const dur = it.small ? 15 : 30;
    while (cur + dur <= 22 * 60 && !S.isFree(d, cur, dur)) cur += 15;
    if (cur + dur > 22 * 60) break;
    out.push({ id: it.id, title: it.title, time: tS(cur), end: tS(cur + dur) });
    cur += dur + 10; cur = Math.ceil(cur / 5) * 5;
  }
  return out;
}

// ---------- back-up ----------
export async function doExport() {
  const json = S.exportJSON();
  const name = `dagelijks-backup-${S.today()}.json`;
  const file = new File([json], name, { type: 'application/json' });
  const done = () => S.update(s => { s.settings.lastBackup = S.today(); });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'Dagelijks back-up' }); done(); toast('Back-up gemaakt', '💾'); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  done(); toast('Back-up gedownload', '💾');
}
// na 3 weken zonder back-up een seintje op Vandaag (wegtikken = week rust)
export function backupDue() {
  const st = S.get(), t = S.today();
  const since = st.settings.lastBackup || st.seen.firstDay || t;
  if (st.seen.backupSnooze && S.diffDays(st.seen.backupSnooze, t) < 7) return false;
  return S.diffDays(since, t) >= 21;
}

export function parseQuick(text) {
  let s = ' ' + text.trim() + ' ';
  const t = S.today();
  let date = t, time = null, end = null, area = 'plan', subjectId = null, kind = 'task', later = false;
  const cut = re => { const m = s.match(re); if (m) s = s.replace(m[0], ' '); return m; };

  // datum
  let m;
  let evening = false, star = false;
  if (cut(/\s(!|belangrijk)\s/i)) star = true;
  if (cut(/\s(ooit|later)\s/i)) { date = null; later = true; }
  else if (cut(/\svanavond\s/i)) { date = t; evening = true; }
  else if (cut(/\sovermorgen\s/i)) date = S.addDays(t, 2);
  else if (cut(/\smorgen\s/i)) date = S.addDays(t, 1);
  else if (cut(/\svandaag\s/i)) date = t;
  else if ((m = cut(/\sover\s(\d{1,2})\s(dag|dagen|week|weken)\s/i))) date = S.addDays(t, +m[1] * (/week/i.test(m[2]) ? 7 : 1));
  else if (cut(/\svolgende\sweek\s/i)) date = S.addDays(S.weekStart(t), 7);
  else if ((m = cut(new RegExp(`\\s(?:(?:op|a\\.?s\\.?|volgende)\\s)?(${DAGEN.join('|')})\\s`, 'i')))) {
    const want = DAGEN.indexOf(m[1].toLowerCase());
    let n = (want - S.dow(t) + 7) % 7; if (n === 0 || /volgende/i.test(m[0])) n = n || 7;
    date = S.addDays(t, n);
  } else if ((m = cut(new RegExp(`\\s(?:op\\s)?(\\d{1,2})\\s(${MND.join('|')})[a-z]*\\.?\\s`, 'i')))) {
    const mi = MND.findIndex(x => new RegExp(`^(${x})`, 'i').test(m[2]));
    const y = new Date().getFullYear();
    let d = S.iso(new Date(y, mi, +m[1])); if (d < t) d = S.iso(new Date(y + 1, mi, +m[1]));
    date = d;
  } else if ((m = cut(/\s(?:op\s)?(\d{1,2})[/-](\d{1,2})\s/))) {
    const y = new Date().getFullYear();
    let d = S.iso(new Date(y, +m[2] - 1, +m[1])); if (d < t) d = S.iso(new Date(y + 1, +m[2] - 1, +m[1]));
    date = d;
  }
  // tijd: 14:00, 14.30, 9u, 9u30, om 14, 14-16 / 14:00-15:30
  const T = '(\\d{1,2})(?:[:.](\\d{2})|u(\\d{2})?)?';
  if ((m = cut(new RegExp(`\\s(?:van\\s|om\\s)?${T}\\s?(?:-|–|tot)\\s?${T}\\s`, 'i')))) {
    const h1 = +m[1], m1 = +(m[2] || m[3] || 0), h2 = +m[4], m2 = +(m[5] || m[6] || 0);
    if (h1 < 24 && h2 < 24 && m1 < 60 && m2 < 60) { time = `${pad(h1)}:${pad(m1)}`; end = `${pad(h2)}:${pad(m2)}`; }
  } else if ((m = cut(/\s(?:om\s)?(\d{1,2})(?:[:.](\d{2})|u(\d{2})?)\s/i)) || (m = cut(/\som\s(\d{1,2})()()\s/i))) {
    const h = +m[1], mm = +(m[2] || m[3] || 0);
    if (h < 24 && mm < 60) time = `${pad(h)}:${pad(mm)}`;
  }
  // project of sport
  const words = s.toLowerCase();
  const toks = words.split(/[^a-z0-9à-ÿ]+/).filter(w => w.length >= 3);
  const projects = S.get().subjects;
  const byId = id => projects.find(x => x.id === id);
  let hit = null;
  let subj = projects.find(x => { const n = x.name.toLowerCase(); hit = toks.find(w => w === n || (w.length >= 5 && n.startsWith(w)) || (x.id === 'mls' && w === 'mls')); return hit; });
  // projectnaam zelf hoort niet in de titel ("mutsaers offerte maken" -> "Offerte maken"), behalve als er dan niets overblijft
  if (subj && hit && x2(s, hit).trim()) s = x2(s, hit);
  if (!subj && /\b(les|college|studie|school|huiswerk|toets|tentamen|opdracht|verslag|leren)\b/i.test(words)) subj = byId('school');
  if (!subj && /\b(klant|offerte|factuur|opbouw|afbouw|klus|lichtshow)\b/i.test(words)) subj = byId('mls');
  if (subj) { area = 'study'; subjectId = subj.id; }
  else if (SPORT.test(words)) area = 'sport';
  if (cut(/\s#?taak\s/i)) kind = 'task';
  else if (time) kind = 'event';
  if (kind === 'event' && !end) { const [h, mm] = time.split(':').map(Number); const e = Math.min(23 * 60 + 59, h * 60 + mm + 60); end = `${pad(Math.floor(e / 60))}:${pad(e % 60)}`; }

  let title = s.replace(/\s+/g, ' ').trim().replace(/^(op|om)\s/i, '');
  title = title ? title[0].toUpperCase() + title.slice(1) : '';
  return { title, date, time, end: kind === 'event' ? end : null, area, subjectId, kind, later, ...(star && kind === 'task' ? { star } : {}), ...(evening && kind === 'task' && !time ? { evening } : {}) };
}

// "verjaardag Tim 12 mei (1998)" of "Tim jarig 3/4"
const BDAY = /\b(verjaardag|jarig)\b/i;
export function parseBirthday(text) {
  if (!BDAY.test(text)) return null;
  let s = ' ' + text + ' ', year = null;
  const ym = s.match(/\s((?:19|20)\d{2})\s/); if (ym) { year = +ym[1]; s = s.replace(ym[0], ' '); }
  const p = parseQuick(s);
  if (!p.date || p.date === S.today() && !/vandaag|\d/.test(s)) return null;
  const name = p.title.replace(/\b(verjaardag(en)?|jarig|van|is|word[t]?|geboren)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  if (!name) return null;
  const d = S.parse(p.date);
  return { name: name[0].toUpperCase() + name.slice(1), month: d.getMonth(), day: d.getDate(), year, date: p.date };
}

export function quickChips(p) {
  const a = S.AREAS[p.area];
  const subj = p.subjectId && S.subject(p.subjectId);
  return [
    `<span class="qc" style="--c:${p.kind === 'event' ? 'var(--red)' : 'var(--blue)'}">${p.kind === 'event' ? 'Afspraak' : 'Taak'}</span>`,
    `<span class="qc">${p.date ? esc(S.relDay(p.date)) : 'Later'}</span>`,
    p.time ? `<span class="qc">${p.time}${p.end ? '–' + p.end : ''}</span>` : '',
    `<span class="qc" style="--c:${subj?.color || a.color}">${esc(subj ? subj.name : a.name)}</span>`,
  ].join('');
}

export function quickBar(placeholder = 'Snel iets toevoegen…') {
  return `<form class="quick glass" data-quick autocomplete="off">
    <span class="qi">${icon.plus}</span>
    <span class="qwrap"><span class="qhl" aria-hidden="true"></span><input type="text" enterkeyhint="done" placeholder="${esc(placeholder)}" aria-label="Snel toevoegen" autocomplete="off" autocorrect="off" spellcheck="false"></span>
    <button type="submit" class="qgo" aria-label="Toevoegen">${icon.check}</button>
    <div class="qprev"></div></form>`;
}
export function bindQuick(root, opts = {}) {
  const f = root.querySelector('[data-quick]'); if (!f) return;
  const inp = f.querySelector('input'), prev = f.querySelector('.qprev');
  bindHighlight(f);
  const upd = () => {
    const v = inp.value.trim();
    f.classList.toggle('has', !!v);
    const la = v && parseListAdd(v);
    const bd = !la && v && parseBirthday(v);
    prev.innerHTML = la ? `<span class="qc" style="--c:var(--blue)">${la.list.emoji} ${esc(la.list.name)}</span>${la.items.map(x => `<span class="qc">${esc(x)}</span>`).join('')}` : bd ? `<span class="qc" style="--c:var(--pink)">🎂 Verjaardag</span><span class="qc">${esc(bd.name)}</span><span class="qc">${esc(S.shortDate(bd.date))}</span>${bd.year ? `<span class="qc">${bd.year}</span>` : ''}` : v ? quickChips(parseQuick(v)) : document.activeElement === inp ? '<span class="qhint">Probeer: <b>morgen 14:00 les geluid</b>, <b>vrijdag gym</b> of <b>ooit kast opruimen</b></span>' : '';
    f.classList.toggle('hint', !v && document.activeElement === inp);
  };
  inp.addEventListener('input', upd);
  inp.addEventListener('focus', upd);
  inp.addEventListener('blur', () => setTimeout(upd, 150));
  f.addEventListener('submit', e => {
    e.preventDefault();
    const v = inp.value.trim(); if (!v) return;
    const la = parseListAdd(v);
    if (la) { inp.value = ''; upd(); inp.blur(); return addToList(la); }
    const bd = parseBirthday(v);
    if (bd) { inp.value = ''; upd(); inp.blur(); const { date, ...b } = bd; return withUndo(`Verjaardag van ${b.name} staat erin`, '🎂', () => S.update(s => { s.birthdays.push({ id: S.uid(), ...b }); })); }
    const p = parseQuick(v);
    if (!p.title) return toast('Geef het nog een naam', '✏️');
    if (opts.date && p.date === S.today() && !/vandaag/i.test(v)) p.date = opts.date;
    inp.value = ''; upd(); inp.blur();
    const { later, ...item } = p;
    withUndo(`Toegevoegd · ${p.date ? S.relDay(p.date).toLowerCase() : 'later'}${p.time ? ' ' + p.time : ''}`, p.kind === 'event' ? '📅' : '✅', () => S.addItem(item));
  });
}
