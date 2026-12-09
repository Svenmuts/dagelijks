// Zoeken, lijstjes, avond afsluiten, huiswerk, iPhone Agenda (.ics), planning delen en de hardloopgrafiek.
import * as S from './store.js';
import { stepsOn, fmtSteps, stepsSheet } from './steps.js';
import { esc, icon, sheet, toast, checkbox, confirmSheet, $, $$ } from './ui.js';
import { itemSheet, deadlineSheet } from './sheets.js';
import { bdaySheet, bdayLine } from './extras.js';
import { parseQuick, withUndo } from './ux.js';

const nl1 = n => String(Math.round(n * 10) / 10).replace('.', ',');
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

// ================= zoeken =================
export function searchSheet() {
  let q = '';
  const draw = el => {
    const out = $('[data-results]', el);
    const s = q.trim().toLowerCase();
    if (s.length < 2) {
      const stars = S.get().items.filter(i => i.star && !i.done).sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
      out.innerHTML = `${stars.length ? `<div class="form-label"><span class="star-ic">★</span> Belangrijk</div><div class="list" style="margin-bottom:16px">${stars.map(i => `<button class="row" data-sitem="${i.id}" style="--inset:16px"><span class="s-ic star-ic">★</span><div class="main"><div class="title">${esc(i.title)}</div><div class="sub">${esc(i.date ? S.relDay(i.date) : 'Later')}</div></div>${icon.chev}</button>`).join('')}</div>` : ''}
        <p class="muted center search-hint">Zoek in je taken, afspraken, subtaken, deadlines, verjaardagen, lijstjes en rooster.${stars.length ? '' : '<br>Tip: markeer taken als belangrijk (★), dan staan ze hier.'}</p>`;
      return;
    }
    const st = S.get(), t = S.today(), has = x => (x || '').toLowerCase().includes(s);
    const items = st.items.filter(i => has(i.title) || (i.subs || []).some(x => has(x.t)) || has(i.hw))
      .sort((a, b) => {
        const k = i => !i.date ? 1 : i.date >= t ? 0 : 2;
        return k(a) - k(b) || (k(a) === 2 ? (b.date || '').localeCompare(a.date || '') : (a.date || '').localeCompare(b.date || ''));
      }).slice(0, 40);
    const dls = st.deadlines.filter(x => has(x.title));
    const bds = st.birthdays.filter(b => has(b.name));
    const lists = st.lists.map(l => ({ l, hits: l.items.filter(x => has(x.t)) })).filter(x => x.hits.length || has(x.l.name));
    const seenL = new Set(), les = st.timetable.filter(l => has(l.title) && !seenL.has(l.title) && seenL.add(l.title));
    const sec = (title, rows) => rows.length ? `<div class="form-label">${title}</div><div class="list" style="margin-bottom:16px">${rows.join('')}</div>` : '';
    const row = (attr, ic, title, sub) => `<button class="row" ${attr} style="--inset:16px">${ic}<div class="main"><div class="title">${title}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>${icon.chev}</button>`;
    const mark = txt => { const e = esc(txt), i = e.toLowerCase().indexOf(esc(s)); return i < 0 ? e : `${e.slice(0, i)}<mark>${e.slice(i, i + esc(s).length)}</mark>${e.slice(i + esc(s).length)}`; };
    const html = [
      sec('Taken en afspraken', items.map(i => row(`data-sitem="${i.id}"`, `<span class="s-ic">${i.kind === 'event' ? '📅' : i.done ? '✅' : '⬜️'}</span>`, mark(i.title),
        [i.date ? S.relDay(i.date) : 'Later', i.time, (i.subs || []).find(x => has(x.t)) ? 'subtaak: ' + i.subs.find(x => has(x.t)).t : ''].filter(Boolean).join(' · ')))),
      sec('Deadlines', dls.map(x => row(`data-sdl="${x.id}"`, '<span class="s-ic">🚩</span>', mark(x.title), `${x.done ? 'Klaar · ' : ''}${S.relDay(x.date)}`))),
      sec('Verjaardagen', bds.map(b => row(`data-sbd="${b.id}"`, '<span class="s-ic">🎂</span>', mark(b.name), S.shortDate(S.nextBday(b))))),
      sec('Lijstjes', lists.map(({ l, hits }) => row(`data-slist="${l.id}"`, `<span class="s-ic">${l.emoji}</span>`, mark(l.name), hits.length ? hits.map(h => h.t).slice(0, 4).join(', ') : `${l.items.filter(x => !x.done).length} open`))),
      sec('Rooster', les.map(l => row('data-srooster', `<span class="s-ic">${l.cat === 'work' ? '💼' : '📚'}</span>`, mark(l.title), `Elke ${S.dayName(S.addDays(S.weekStart(t), l.day)).toLowerCase()} ${l.start}`))),
    ].join('');
    out.innerHTML = html || `<p class="muted center search-hint">Niks gevonden voor “${esc(q.trim())}”</p>`;
  };
  sheet({
    title: 'Zoeken', left: 'Sluit', full: true,
    body: `<label class="search-field">${icon.search}<input type="search" id="q" placeholder="Zoek…" autocomplete="off" enterkeyhint="search"></label><div data-results></div>`,
    onMount(el, close) {
      const i = $('#q', el);
      i.oninput = () => { q = i.value; draw(el); };
      i.onkeydown = e => { if (e.key === 'Enter') i.blur(); };
      draw(el);
      setTimeout(() => i.focus(), 350);
      $('[data-results]', el).onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        const st = S.get(), go = fn => { close(); setTimeout(fn, 300); };
        if (b.dataset.sitem) { const it = S.findItem(b.dataset.sitem); return it && go(() => itemSheet({ item: it })); }
        if (b.dataset.sdl) return go(() => deadlineSheet(st.deadlines.find(x => x.id === b.dataset.sdl)));
        if (b.dataset.sbd) return go(() => bdaySheet(st.birthdays.find(x => x.id === b.dataset.sbd)));
        if (b.dataset.slist) return go(() => listSheet(b.dataset.slist));
        if (b.hasAttribute('data-srooster')) return go(() => { document.querySelector('[data-tab=goals]')?.click(); setTimeout(() => document.querySelector('[data-seg="tab"] [data-segval="rooster"]')?.click(), 60); });
      };
    },
  });
}

// ================= lijstjes =================
const LIST_EMOJI = ['🛒', '🧳', '💡', '🎁', '🎬', '📚', '🛠️', '🎵', '✈️', '🏠', '💼', '📝'];
export const openListCount = () => S.get().lists.reduce((a, l) => a + l.items.filter(x => !x.done).length, 0);

export function listsSheet() {
  let closeRef;
  const draw = el => {
    const ls = S.get().lists;
    $('.body', el).innerHTML = `
      ${ls.length ? `<div class="list">${ls.map(l => { const open = l.items.filter(x => !x.done); return `<button class="row" data-l="${l.id}" style="--inset:58px">
        <span class="bd-e">${l.emoji}</span><div class="main"><div class="title">${esc(l.name)}</div><div class="sub">${open.length ? esc(open.slice(0, 4).map(x => x.t).join(', ')) + (open.length > 4 ? '…' : '') : 'Leeg'}</div></div>
        <span class="trail">${open.length || ''} ${icon.chev}</span></button>`; }).join('')}</div>` : `<div class="list"><div class="empty"><span class="em">📝</span>Nog geen lijstjes.</div></div>`}
      <button class="pill-btn blue full mt" data-newlist>${icon.plus} Nieuwe lijst</button>
      <p class="foot-note">Tip: typ op Vandaag <b>boodschappen: melk, eieren</b> om meteen iets op een lijst te zetten.</p>`;
    $$('[data-l]', el).forEach(b => b.onclick = () => { closeRef(); setTimeout(() => listSheet(b.dataset.l), 300); });
    $('[data-newlist]', el).onclick = () => { closeRef(); setTimeout(() => listEditSheet(), 300); };
  };
  sheet({ title: 'Lijstjes', left: 'Klaar', onMount(el, close) { closeRef = close; draw(el); } });
}

export function listSheet(id) {
  const L = () => S.get().lists.find(l => l.id === id);
  if (!L()) return;
  let showDone = false;
  const draw = (el, keepFocus) => {
    const l = L(); if (!l) return;
    $('.bar h3', el).textContent = `${l.emoji} ${l.name}`;
    const open = l.items.filter(x => !x.done), done = l.items.filter(x => x.done);
    const r = x => `<div class="row static li-row ${x.done ? 'done' : ''}" style="--inset:52px">
      <button data-lt="${x.id}" aria-label="${x.done ? 'Terugzetten' : 'Afvinken'}">${checkbox(x.done, 'var(--blue)')}</button>
      <div class="main"><div class="title">${esc(x.t)}</div></div>
      <button class="li-x" data-lx="${x.id}" aria-label="Verwijder">${icon.x}</button></div>`;
    $('[data-items]', el).innerHTML = `
      ${open.length ? `<div class="list">${open.map(r).join('')}</div>` : `<div class="list"><div class="empty"><span class="em">${l.emoji}</span>${l.items.length ? 'Alles afgevinkt!' : 'Nog leeg. Typ hierboven wat erop moet.'}</div></div>`}
      ${done.length ? `<button class="done-toggle ${showDone ? 'open' : ''}" data-ldone>${icon.check}<span>${done.length} afgevinkt</span>${icon.chev}</button>
        ${showDone ? `<div class="list done-list">${done.map(r).join('')}</div><button class="pill-btn full tinted mt" style="--c:var(--label-2)" data-lclear>Afgevinkte wissen</button>` : ''}` : ''}
      <button class="pill-btn full tinted mt" style="--c:var(--blue)" data-ledit>Lijst bewerken</button>`;
    if (keepFocus) $('#li', el).focus();
  };
  const upd = fn => S.update(s => fn(s.lists.find(l => l.id === id)));
  sheet({
    title: '', left: 'Klaar', full: true,
    body: `<form class="li-add" data-liform><input id="li" placeholder="Toevoegen… (komma's = meerdere)" autocomplete="off" enterkeyhint="done"><button type="submit" aria-label="Toevoegen">${icon.plus}</button></form><div data-items></div>`,
    onMount(el, close) {
      draw(el);
      const inp = $('#li', el);
      $('[data-liform]', el).onsubmit = e => {
        e.preventDefault();
        const parts = inp.value.split(',').map(x => x.trim()).filter(Boolean); if (!parts.length) return;
        upd(l => l.items.unshift(...parts.map(t => ({ id: S.uid(), t, done: false }))));
        inp.value = ''; draw(el, true);
      };
      $('[data-items]', el).onclick = e => {
        const g = a => e.target.closest(`[${a}]`)?.getAttribute(a);
        let v;
        if ((v = g('data-lt'))) { upd(l => { const x = l.items.find(y => y.id === v); x.done = !x.done; }); return draw(el); }
        if ((v = g('data-lx'))) { upd(l => { l.items = l.items.filter(y => y.id !== v); }); return draw(el); }
        if (e.target.closest('[data-ldone]')) { showDone = !showDone; return draw(el); }
        if (e.target.closest('[data-lclear]')) { upd(l => { l.items = l.items.filter(y => !y.done); }); showDone = false; return draw(el); }
        if (e.target.closest('[data-ledit]')) { close(); setTimeout(() => listEditSheet(L()), 300); }
      };
    },
  });
}

function listEditSheet(list) {
  const f = list ? { name: list.name, emoji: list.emoji } : { name: '', emoji: '📝' };
  let closeRef;
  sheet({
    title: list ? 'Lijst bewerken' : 'Nieuwe lijst', right: 'Bewaar',
    body: `<div class="form-group"><label class="field"><input id="ln" value="${esc(f.name)}" placeholder="Naam, bijv. Cadeau-ideeën" autocomplete="off"></label></div>
      <div class="form-label">Icoon</div><div class="emoji-grid">${LIST_EMOJI.map(e => `<button class="${e === f.emoji ? 'on' : ''}" data-em="${e}">${e}</button>`).join('')}</div>
      ${list ? `<button class="pill-btn full tinted mt" style="--c:var(--red)" data-ldel>${icon.trash} Verwijder lijst</button>` : ''}`,
    onMount(el, close) {
      closeRef = close;
      const n = $('#ln', el), btn = $('[data-sheet=right]', el);
      btn.disabled = !f.name.trim();
      n.oninput = () => { f.name = n.value; btn.disabled = !n.value.trim(); };
      $$('[data-em]', el).forEach(b => b.onclick = () => { f.emoji = b.dataset.em; $$('[data-em]', el).forEach(x => x.classList.toggle('on', x === b)); });
      const d = $('[data-ldel]', el);
      if (d) d.onclick = () => confirmSheet('Lijst verwijderen?', `“${list.name}” en alles erop wordt verwijderd.`, 'Verwijder', () => { close(); S.update(s => { s.lists = s.lists.filter(l => l.id !== list.id); }); toast('Lijst verwijderd', '🗑️'); });
      if (!list) setTimeout(() => n.focus(), 350);
    },
    onRight() {
      if (!f.name.trim()) return false;
      let id = list?.id;
      S.update(s => { if (list) Object.assign(s.lists.find(l => l.id === list.id), { name: f.name.trim(), emoji: f.emoji }); else s.lists.push({ id: id = S.uid(), name: f.name.trim(), emoji: f.emoji, items: [] }); });
      setTimeout(() => listSheet(id), 320);
    },
  });
}

// "boodschappen: melk, eieren" in de snelbalk
export function parseListAdd(text) {
  const m = text.match(/^([^:]{2,30}):\s*(.+)$/); if (!m) return null;
  const k = m[1].trim().toLowerCase();
  const l = S.get().lists.find(x => { const n = x.name.toLowerCase(); return n === k || n.startsWith(k) || k.startsWith(n); });
  if (!l) return null;
  const items = m[2].split(',').map(x => x.trim()).filter(Boolean);
  return items.length ? { list: l, items } : null;
}
export function addToList(p) {
  withUndo(`${p.items.length === 1 ? esc(p.items[0]) : p.items.length + ' dingen'} op ${p.list.name}`, p.list.emoji, () => S.update(s => { s.lists.find(l => l.id === p.list.id).items.unshift(...p.items.map(t => ({ id: S.uid(), t, done: false }))); }));
}

// ================= planning delen =================
export function planText(dates) {
  const st = S.get();
  return dates.map(d => {
    const its = S.itemsOn(d).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
    const lines = [
      ...S.bdaysOn(d).map(b => `🎂 ${bdayLine(b)}`),
      ...st.deadlines.filter(x => x.date === d && !x.done).map(x => `🚩 Deadline: ${x.title}`),
      ...its.filter(i => i.kind === 'event').map(i => `${i.time ? i.time + (i.end ? '–' + i.end : '') : 'Hele dag'}  ${i.title}${i.room ? ` (${i.room})` : ''}`),
      ...its.filter(i => i.kind === 'task').map(i => `${i.done ? '✅' : '⬜️'} ${i.time ? i.time + ' ' : ''}${i.title}`),
    ];
    return `📅 ${cap(S.longDate(d))}\n${lines.length ? lines.join('\n') : 'Niks gepland'}`;
  }).join('\n\n');
}
export async function sharePlan(dates) {
  const text = planText(dates);
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
  } catch (e) { if (e?.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Planning gekopieerd. Plak hem in WhatsApp', '📋'); }
  catch { toast('Delen lukt hier niet', '⚠️'); }
}

// ================= iPhone Agenda (.ics) =================
const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
const icsD = d => d.replace(/-/g, '');
const icsDT = (d, t) => `${icsD(d)}T${t.replace(':', '')}00`;
// ev: {uid, title, date, time?, end?, alarm (minuten vóór begin; bij hele dag: t.o.v. 00:00), yearly?, note?}
export function icsFile(evs, calName) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const body = evs.map(e => {
    const L = ['BEGIN:VEVENT', `UID:${e.uid}@dagelijks`, `DTSTAMP:${stamp}`, `SUMMARY:${icsEsc(e.title)}`];
    if (e.time) {
      const end = e.end && e.end > e.time ? e.end : (() => { const [h, m] = e.time.split(':').map(Number); const x = Math.min(23 * 60 + 59, h * 60 + m + 30); return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; })();
      L.push(`DTSTART:${icsDT(e.date, e.time)}`, `DTEND:${icsDT(e.date, end)}`);
    } else L.push(`DTSTART;VALUE=DATE:${icsD(e.date)}`, `DTEND;VALUE=DATE:${icsD(S.addDays(e.date, 1))}`);
    if (e.yearly) L.push('RRULE:FREQ=YEARLY');
    if (e.note) L.push(`DESCRIPTION:${icsEsc(e.note)}`);
    if (e.loc) L.push(`LOCATION:${icsEsc(e.loc)}`);
    if (e.alarm != null) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(e.title)}`, `TRIGGER:${e.alarm >= 0 ? '-' : ''}PT${Math.abs(e.alarm)}M`, 'END:VALARM');
    L.push('END:VEVENT');
    return L.join('\r\n');
  }).join('\r\n');
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Dagelijks//NL\r\nCALSCALE:GREGORIAN\r\n${calName ? `X-WR-CALNAME:${icsEsc(calName)}\r\n` : ''}${body}\r\nEND:VCALENDAR\r\n`;
}
export function addToCalendar(evs, name = 'afspraak', calName) {
  const blob = new Blob([icsFile(evs, calName)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `${name.replace(/[^\w\- ]+/g, '').trim() || 'afspraak'}.ics`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast('Tik op “Voeg toe” om hem in je Agenda te zetten', '📆');
}
export const calItem = it => addToCalendar([{ uid: it.id, title: it.title, date: it.date, time: it.time, end: it.end || null, alarm: it.time ? (it.kind === 'event' ? 15 : 0) : -9 * 60 }], it.title);
export const calDeadline = dl => addToCalendar([{ uid: dl.id, title: `🚩 ${dl.title}`, date: dl.date, alarm: 15 * 60, note: 'Deadline uit Dagelijks' }], dl.title);
export const calBday = b => addToCalendar([{ uid: b.id, title: `🎂 ${b.name} jarig`, date: S.nextBday(b), yearly: true, alarm: -9 * 60 }], b.name);

// ---------- hele projecten naar de iPhone Agenda ----------
// Per project een .ics; iOS vraagt bij het toevoegen in welke agenda (iCloud, Google, ...).
// settings.cal = {on:[projectIds], days, untimed, onlyNew, sent:{uid:hash}}
const BDAYS = 'bdays';
const calSet = () => {
  const s = S.get().settings;
  return s.cal || { on: [], days: 30, untimed: false, onlyNew: true, sent: {} };
};
const evHash = e => [e.title, e.date, e.time || '', e.end || '', e.loc || ''].join('|');
function calEvents(pid, c) {
  const st = S.get(), t = S.today(), to = S.addDays(t, c.days);
  if (pid === BDAYS) return st.birthdays.map(b => ({ uid: b.id, title: `🎂 ${b.name} jarig`, date: S.nextBday(b), yearly: true, alarm: -9 * 60 }));
  const mine = x => (x.subjectId && S.subject(x.subjectId) ? x.subjectId : 'algemeen') === pid;
  const out = [];
  for (let d = t; d <= to; d = S.addDays(d, 1)) {
    for (const it of S.itemsOn(d)) {
      if (!mine(it) || (it.kind === 'task' && it.done)) continue;
      if (it.kind === 'task' && !it.time && !c.untimed) continue;
      const title = it.lesson ? (it.work ? it.title : `📚 ${it.title}`) : `${it.emoji ? it.emoji + ' ' : ''}${it.title}`;
      out.push({ uid: it.id.replace(/:/g, '-'), title, date: d, time: it.time, end: it.end || null, loc: it.room || '',
        alarm: it.time ? (it.kind === 'event' && !it.lesson ? 15 : null) : null });
    }
  }
  st.deadlines.filter(dl => !dl.done && dl.date >= t && dl.date <= to && mine(dl))
    .forEach(dl => out.push({ uid: dl.id, title: `🚩 ${dl.title}`, date: dl.date, alarm: 15 * 60, note: 'Deadline uit Dagelijks' }));
  return out;
}
export function calSyncSheet() {
  const c = structuredClone(calSet());
  const done = new Set();
  const projects = () => [...S.get().subjects, { id: BDAYS, name: 'Verjaardagen', color: 'var(--pink)' }];
  const save = () => S.update(s => { s.settings.cal = { ...c, sent: { ...(s.settings.cal?.sent || {}), ...c.sent } }; });
  const pending = (pid) => {
    const all = calEvents(pid, c);
    return c.onlyNew ? all.filter(e => c.sent[e.uid] !== evHash(e)) : all;
  };
  const draw = el => {
    const ps = projects();
    const chosen = ps.filter(p => c.on.includes(p.id));
    $('.body', el).innerHTML = `
      <p class="muted center" style="margin:0 8px 14px;font-size:calc(15 * var(--u))">Kies welke projecten naar je iPhone Agenda gaan. Bij het toevoegen kies je zelf de agenda, in iCloud of Google.</p>
      <div class="list">${ps.map(p => `<div class="row static" data-cp="${p.id}" role="switch" aria-checked="${c.on.includes(p.id)}" style="cursor:pointer">
        <span class="dot" style="--c:${p.color};margin:0 4px 0 2px"></span><div class="main"><div class="title">${esc(p.name)}</div><div class="sub">${calEvents(p.id, c).length} ${p.id === BDAYS ? 'verjaardagen' : `in de komende ${({ 14: '2 weken', 30: 'maand', 91: '3 maanden', 182: 'half jaar' })[c.days]}`}</div></div>
        <button class="switch ${c.on.includes(p.id) ? 'on' : ''}" aria-label="${esc(p.name)} aan of uit"></button></div>`).join('')}</div>
      <div class="form-label mt">Periode</div>
      <div class="chips">${[[14, '2 weken'], [30, 'Maand'], [91, '3 maanden'], [182, 'Half jaar']].map(([v, l]) => `<button class="chip ${c.days === v ? 'on' : ''}" data-days="${v}">${l}</button>`).join('')}</div>
      <div class="list mt">
        <div class="row static" data-opt="untimed" style="cursor:pointer"><div class="main"><div class="title">Taken zonder tijd</div><div class="sub">Als hele-dag-item</div></div><button class="switch ${c.untimed ? 'on' : ''}" aria-label="Taken zonder tijd"></button></div>
        <div class="row static" data-opt="onlyNew" style="cursor:pointer"><div class="main"><div class="title">Alleen nieuw of gewijzigd</div><div class="sub">Zo krijg je geen dubbele afspraken</div></div><button class="switch ${c.onlyNew ? 'on' : ''}" aria-label="Alleen nieuw of gewijzigd"></button></div>
      </div>
      ${chosen.length ? `<div class="form-label mt">Toevoegen</div><div class="list">${chosen.map(p => {
        const n = pending(p.id).length;
        return `<button class="row" data-go="${p.id}" ${n ? '' : 'disabled'}><span class="dot" style="--c:${p.color};margin:0 4px 0 2px"></span>
          <div class="main"><div class="title">${esc(p.name)}</div><div class="sub">${done.has(p.id) ? 'Toegevoegd ✓' : n ? `${n} ${n === 1 ? 'item' : 'items'} klaar` : 'Niks nieuws'}</div></div>
          <span class="trail" style="color:var(--blue)">${n ? 'Zet in Agenda' : ''}</span></button>`;
      }).join('')}</div>` : ''}
      <p class="foot-note">Elk project komt als een eigen bestand. Tik op “Voeg alles toe” en kies de agenda waar het in moet. Iets verplaatst of geschrapt in de app? Dat pas je in de iPhone Agenda zelf aan, daar kan de app niet bij.</p>`;
    $$('[data-cp]', el).forEach(r => r.onclick = () => { const id = r.dataset.cp; c.on = c.on.includes(id) ? c.on.filter(x => x !== id) : [...c.on, id]; save(); draw(el); });
    $$('[data-days]', el).forEach(b => b.onclick = () => { c.days = +b.dataset.days; save(); draw(el); });
    $$('[data-opt]', el).forEach(r => r.onclick = () => { c[r.dataset.opt] = !c[r.dataset.opt]; save(); draw(el); });
    $$('[data-go]', el).forEach(b => b.onclick = () => {
      const p = projects().find(x => x.id === b.dataset.go), evs = pending(p.id);
      if (!evs.length) return;
      addToCalendar(evs, `Dagelijks ${p.name}`, p.name);
      evs.forEach(e => c.sent[e.uid] = evHash(e));
      done.add(p.id); save(); draw(el);
    });
  };
  sheet({ title: 'iPhone Agenda', left: 'Klaar', onMount(el) { draw(el); } });
}

// ================= huiswerk bij een les =================
export function nextLessonOf(it) {
  for (let i = 1; i <= 42; i++) {
    const d = S.addDays(it.date, i);
    const l = S.lessonsOn(d).find(x => !x.work && (x.lessonId === it.lessonId || x.title.toLowerCase() === it.title.toLowerCase()));
    if (l) return l;
  }
  return null;
}
export function homeworkSheet(les) {
  const nxt = nextLessonOf(les), t = S.today();
  const f = { text: '', due: nxt ? 'next' : 'tomorrow', date: S.addDays(t, 1) };
  const taskDate = () => f.due === 'next' && nxt ? (S.addDays(nxt.date, -1) < t ? t : S.addDays(nxt.date, -1)) : f.due === 'tomorrow' ? S.addDays(t, 1) : f.date;
  const draw = el => {
    $('.body', el).innerHTML = `
      <p class="muted center" style="margin:0 8px 14px;font-size:calc(15 * var(--u))">📚 ${esc(les.title)}</p>
      <div class="form-group"><label class="field"><input id="hw" placeholder="Bijv. H3 opdracht 1 t/m 5" value="${esc(f.text)}" autocomplete="off"></label></div>
      <div class="form-label">Af hebben voor</div>
      <div class="chips" style="margin-bottom:10px">
        ${nxt ? `<button class="chip ${f.due === 'next' ? 'on' : ''}" data-due="next">Volgende les · ${esc(S.relDay(nxt.date).toLowerCase())}</button>` : ''}
        <button class="chip ${f.due === 'tomorrow' ? 'on' : ''}" data-due="tomorrow">Morgen</button>
        <button class="chip ${f.due === 'pick' ? 'on' : ''}" data-due="pick">Datum…</button>
      </div>
      ${f.due === 'pick' ? `<div class="form-group"><label class="field"><span>Datum</span><input type="date" id="hwd" value="${f.date}"></label></div>` : ''}
      <p class="foot-note">De taak komt op ${esc(S.relDay(taskDate()).toLowerCase())}${f.due === 'next' && nxt ? ', de dag vóór de les' : ''}.</p>`;
    const i = $('#hw', el), btn = $('[data-sheet=right]', el);
    btn.disabled = !f.text.trim();
    i.oninput = () => { f.text = i.value; btn.disabled = !i.value.trim(); };
    $$('[data-due]', el).forEach(b => b.onclick = () => { f.due = b.dataset.due; draw(el); if (f.due === 'pick') $('#hwd', el)?.showPicker?.(); });
    const dd = $('#hwd', el); if (dd) dd.onchange = () => { f.date = dd.value || f.date; draw(el); };
  };
  sheet({
    title: 'Huiswerk', right: 'Voeg toe',
    onMount(el) { draw(el); setTimeout(() => $('#hw', el)?.focus(), 350); },
    onRight() {
      if (!f.text.trim()) return false;
      const d = taskDate();
      const hw = f.due === 'next' && nxt ? `${les.title}, ${S.relDay(nxt.date).toLowerCase()}` : les.title;
      S.addItem({ kind: 'task', title: f.text.trim(), date: d, area: 'study', subjectId: les.subjectId || null, hw });
      toast(`Huiswerk staat op ${S.relDay(d).toLowerCase()}`, '📚');
    },
  });
}

// ================= avond afsluiten =================
export const EVENING_FROM = 19;
export const eveningDue = () => { const h = new Date().getHours(); return h >= EVENING_FROM && S.get().seen.evening !== S.today(); };

export function eveningSheet() {
  const d = S.today(), tm = S.addDays(d, 1);
  let closeRef;
  const draw = el => {
    const st = S.get();
    const ds = S.dayStatus(d), focus = S.studyMinutes(d, d), due = S.habitsDue(d), hd = due.filter(h => S.habitDone(d, h.id)).length;
    const open = [...S.overdue(), ...S.itemsOn(d).filter(i => i.kind === 'task' && !i.done)];
    const tItems = S.itemsOn(tm).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
    const tEv = tItems.filter(i => i.kind === 'event'), tTasks = tItems.filter(i => i.kind === 'task');
    const tDl = st.deadlines.filter(x => !x.done && x.date >= tm && x.date <= S.addDays(tm, 2));
    const tBd = S.bdaysOn(tm);
    $('.body', el).innerHTML = `
      <div class="rv-grid ev-grid">
        <div><b>${ds.done}</b><span>${ds.done === 1 ? 'taak' : 'taken'} af</span></div>
        <div><b>${S.fmtMin(focus)}</b><span>gefocust</span></div>
        <div><b>${hd}/${due.length}</b><span>gewoontes</span></div>
      </div>
      <div class="list" style="margin-bottom:6px"><button class="row ev-steps" data-evsteps style="--inset:16px"><span class="s-ic">👟</span><div class="main"><div class="title">${stepsOn(d) != null ? fmtSteps(stepsOn(d)) + ' stappen vandaag' : 'Stappen van vandaag invullen'}</div></div>${icon.chev}</button></div>
      <div class="form-label">Nog open (${open.length})</div>
      ${open.length ? `<div class="list">${open.map(i => `<div class="row static cl-row" style="--inset:16px">
        <div class="main"><div class="title">${esc(i.title)}</div>${i.date !== d ? `<div class="sub">${esc(S.relDay(i.date))}</div>` : ''}</div>
        <div class="cl-btns"><button data-ev="tm" data-id="${i.id}">Morgen</button><button data-ev="later" data-id="${i.id}">Later</button><button data-ev="done" data-id="${i.id}" class="ok" aria-label="Afvinken">${icon.check}</button></div></div>`).join('')}</div>
        <button class="pill-btn blue full mt" data-evall>Alles naar morgen</button>`
        : `<div class="list"><div class="empty"><span class="em">✨</span>Niks meer open. Lekker gewerkt!</div></div>`}
      <div class="form-label" style="margin-top:22px">Morgen · ${esc(S.longDate(tm))}</div>
      <div class="list">
        ${tBd.map(b => `<div class="row static" style="--inset:16px"><span class="s-ic">🎂</span><div class="main">${esc(bdayLine(b))}</div></div>`).join('')}
        ${tDl.map(x => `<div class="row static" style="--inset:16px"><span class="s-ic">🚩</span><div class="main"><div class="title">${esc(x.title)}</div><div class="sub">Deadline ${esc(S.relDay(x.date).toLowerCase())}</div></div></div>`).join('')}
        ${tEv.map(i => `<div class="row static" style="--inset:16px"><span class="pt">${i.time || ''}</span><div class="main"><div class="title">${esc(i.title)}</div>${i.room ? `<div class="sub">${esc(i.room)}</div>` : ''}</div></div>`).join('')}
        ${tTasks.length ? `<div class="row static" style="--inset:16px"><span class="s-ic">⬜️</span><div class="main"><div class="title">${tTasks.length} ${tTasks.length === 1 ? 'taak' : 'taken'}</div><div class="sub">${esc(tTasks.slice(0, 4).map(i => i.title).join(', '))}${tTasks.length > 4 ? '…' : ''}</div></div></div>` : ''}
        ${!tBd.length && !tDl.length && !tEv.length && !tTasks.length ? `<div class="row static" style="--inset:16px"><div class="main muted">Nog niks gepland voor morgen</div></div>` : ''}
      </div>
      <form class="li-add mt" data-tmadd><input id="tmq" placeholder="Iets voor morgen toevoegen…" autocomplete="off" enterkeyhint="done"><button type="submit" aria-label="Toevoegen">${icon.plus}</button></form>
      <button class="pill-btn full tinted mt" style="--c:var(--blue)" data-evshare>${icon.share} Deel planning van morgen</button>
      <button class="pill-btn full mt" style="background:var(--indigo);color:#fff;height:50px" data-evdone>Klaar voor vandaag 🌙</button>`;
    $$('[data-ev]', el).forEach(b => b.onclick = () => {
      const id = b.dataset.id, k = b.dataset.ev;
      if (k === 'done') S.toggleItem(id); else S.editItem(id, { date: k === 'tm' ? tm : null, time: null, end: null });
      draw(el);
    });
    const all = $('[data-evall]', el);
    if (all) all.onclick = () => { const ids = open.map(i => i.id); S.update(s => s.items.forEach(i => { if (ids.includes(i.id)) Object.assign(i, { date: tm, time: null, end: null }); })); toast(`${ids.length} ${ids.length === 1 ? 'taak staat' : 'taken staan'} op morgen`, '🌙'); draw(el); };
    $('[data-tmadd]', el).onsubmit = e => {
      e.preventDefault();
      const v = $('#tmq', el).value.trim(); if (!v) return;
      const p = parseQuick(v); if (!p.title) return;
      const { later, ...item } = p;
      if (!/vandaag|morgen|overmorgen|maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag|\d+[-/ ]/i.test(v)) item.date = tm;
      S.addItem(item); draw(el); $('#tmq', el).focus();
    };
    $('[data-evshare]', el).onclick = () => sharePlan([tm]);
    $('[data-evsteps]', el).onclick = () => stepsSheet(d, () => draw(el));
    $('[data-evdone]', el).onclick = () => { closeRef(); toast('Lekker gewerkt vandaag. Slaap lekker!', '🌙'); };
  };
  sheet({
    title: 'Dag afsluiten', left: 'Sluit', full: true,
    onMount(el, close) { closeRef = close; draw(el); },
    onClose() { S.update(s => { s.seen.evening = d; }); },
  });
}

// ================= hardloopgrafiek =================
const pace = m => { const s = Math.round(m * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export function runChart() {
  const st = S.get(), t = S.today();
  const runs = st.workouts.filter(w => w.type === 'run' && w.km > 0 && w.min > 0).sort((a, b) => a.date.localeCompare(b.date));
  if (!runs.length) return '';
  const ws = S.weekStart(t);
  const weeks = Array.from({ length: 8 }, (_, i) => { const a = S.addDays(ws, (i - 7) * 7), b = S.addDays(a, 6); return { a, km: runs.filter(r => r.date >= a && r.date <= b).reduce((x, r) => x + +r.km, 0) }; });
  const max = Math.max(...weeks.map(w => w.km), 1);
  const tot = weeks.reduce((a, w) => a + w.km, 0);
  const last = runs.slice(-10), paces = last.map(r => S.paceOf(r));
  const avg = paces.slice(-5).reduce((a, p) => a + p, 0) / Math.min(5, paces.length);
  const best = Math.min(...runs.map(r => S.paceOf(r)));
  let spark = '';
  if (paces.length >= 2) {
    const lo = Math.min(...paces), hi = Math.max(...paces), rng = Math.max(hi - lo, 0.2);
    const W = 300, H = 64, px = i => 8 + i * (W - 16) / (paces.length - 1), py = p => 8 + (p - lo) / rng * (H - 16); // sneller = hoger
    const pts = paces.map((p, i) => `${px(i).toFixed(1)},${py(p).toFixed(1)}`).join(' ');
    spark = `<div class="run-k"><span>Tempo laatste ${paces.length} runs</span><span>hoger = sneller</span></div>
      <svg class="pace-line" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="Tempo per run"><polyline points="${pts}" fill="none" stroke="var(--pink)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
      <div class="pace-dots">${paces.map((p, i) => `<i style="left:${(px(i) / W * 100).toFixed(2)}%;top:${(py(p) / H * 100).toFixed(2)}%"></i>`).join('')}</div>`;
  }
  return `<section class="card mt run-card">
    <div class="chart-head"><div><div class="k">Hardlopen · 8 weken</div><div class="big">${nl1(tot)}<small> km</small></div></div>
      <div class="k" style="text-align:right">Gem. tempo<br><b class="pace-b">${pace(avg)} /km</b><br>Snelste ${pace(best)}</div></div>
    <div class="rbars">${weeks.map((w, i) => `<div class="rb ${i === 7 ? 'now' : ''}"><span>${w.km ? nl1(w.km) : ''}</span><i style="height:${Math.max(w.km ? 6 : 2, w.km / max * 100)}%"></i><small>wk ${S.weekNo(w.a)}</small></div>`).join('')}</div>
    <div class="spark-wrap">${spark}</div>
  </section>`;
}
