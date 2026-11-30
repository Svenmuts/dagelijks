// Agenda in de stijl van Apple Agenda: dagweergave met tijdlijn, maandoverzicht en een lijst "Later".
import * as S from '../store.js';
import { esc, icon, sheet, toast, checkbox, $, $$ } from '../ui.js';
import { itemSheet } from '../sheets.js';
import { itemRow } from './today.js';
import { bindSwipe, toggleWithUndo } from '../ux.js';
import { bdaySheet, bdayLine } from '../extras.js';
import { sharePlan } from '../more.js';

const HOUR = 56; // px per uur
const ui = { mode: 'day', sel: null, month: null, scrollTo: true, dir: 0 };
const go = (d, r) => { ui.dir = d > ui.sel ? 1 : d < ui.sel ? -1 : 0; ui.sel = d; };
const cap = s => s[0].toUpperCase() + s.slice(1);
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const colorOf = it => (it.area === 'study' && it.subjectId && S.subject(it.subjectId)?.color) || (S.AREAS[it.area] || S.AREAS.plan).color;

// stip onder een dag: grijs = iets gepland (lessen tellen niet mee, die staan er elke week), rood = deadline
function dot(d) {
  const st = S.get();
  if (st.deadlines.some(x => x.date === d && !x.done)) return 'has dl';
  return st.items.some(i => i.date === d) || S.bdaysOn(d).length ? 'has' : '';
}
export function showLater() { ui.mode = 'later'; }
const modes = () => `<div class="cal-modes">${[['day', 'Dag'], ['week', 'Week'], ['month', 'Maand']].map(([k, l]) => `<button class="${ui.mode === k ? 'on' : ''}" data-mode="${k}">${l}</button>`).join('')}</div>`;

// ---------- weekstrip ----------
function strip(t) {
  const days = S.weekDays(ui.sel);
  return `<div class="cal-week">${['M', 'D', 'W', 'D', 'V', 'Z', 'Z'].map(l => `<span class="wl">${l}</span>`).join('')}
    ${days.map(d => `<button class="cal-d ${d === t ? 'today' : ''} ${d === ui.sel ? 'sel' : ''}" data-day="${d}">
      <span class="n">${S.parse(d).getDate()}</span><i class="${dot(d)}"></i></button>`).join('')}</div>`;
}

// ---------- dagweergave ----------
function layoutBlocks(items) {
  // overlappende blokken naast elkaar zetten
  const blocks = items.map(it => {
    const s = toMin(it.time);
    let e = it.end ? toMin(it.end) : s + (it.kind === 'event' ? 60 : 30);
    if (e <= s) e = s + 30;
    return { it, s, e, col: 0, cols: 1 };
  }).sort((a, b) => a.s - b.s || b.e - a.e);
  let group = [], end = -1;
  const flush = () => { const n = Math.max(...group.map(g => g.col)) + 1; group.forEach(g => g.cols = n); group = []; };
  blocks.forEach(b => {
    if (b.s >= end && group.length) { flush(); end = -1; }
    const used = new Set(group.filter(g => g.e > b.s).map(g => g.col));
    let c = 0; while (used.has(c)) c++;
    b.col = c; group.push(b); end = Math.max(end, b.e);
  });
  if (group.length) flush();
  return blocks;
}

function dayView(t) {
  const st = S.get(), d = ui.sel;
  const its = S.itemsOn(d);
  const timed = its.filter(i => i.time);
  const allDay = its.filter(i => !i.time);
  const dls = st.deadlines.filter(x => x.date === d);
  const bds = S.bdaysOn(d);
  const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
  const blocks = layoutBlocks([...timed, ...S.lessonsOn(d, true).filter(l => l.cancelled)]);
  const off = S.isOffDay(d);

  return `
    <div class="cal-sticky">
      <div class="cal-top">
        <button class="cal-back" data-month>${icon.left}<span>${cap(S.monthName(d))}</span></button>
        <div class="cal-actions">
          <button class="cal-link" data-share aria-label="Planning delen">${icon.share}</button>
          <button class="cal-link" data-later aria-label="Later">${icon.inbox}</button>
          <button class="cal-link" data-add aria-label="Nieuw">${icon.plus}</button>
        </div>
      </div>
      ${modes()}
      ${strip(t)}
      <div class="cal-date ${ui.dir ? 'fade' : ''}">${cap(S.longDate(d))} ${S.parse(d).getFullYear()}${off ? ` · <span class="off">${esc(off.name || 'Vrij')}</span>` : ''}</div>
    ${allDay.length || dls.length || bds.length ? `<div class="cal-allday"><span class="lbl">${allDay.length ? 'taken' : bds.length && !dls.length ? 'jarig' : 'deadline'}</span><div class="chips-col">
      ${bds.map(b => `<div class="ad" style="--c:var(--pink)" data-bd="${b.id}">🎂 <span>${esc(bdayLine(b))}</span></div>`).join('')}
      ${dls.map(x => { const sj = S.subject(x.subjectId); return `<div class="ad ${x.done ? 'done' : ''}" style="--c:var(--red)">🎯 ${esc(x.title)}${sj ? ` · ${esc(sj.name)}` : ''}</div>`; }).join('')}
      ${allDay.map(i => `<div class="ad ${i.done ? 'done' : ''} ${i.kind}" style="--c:${colorOf(i)}" data-edit="${i.id}">
        ${i.kind === 'task' ? `<button data-toggle="${i.id}" aria-label="Afvinken">${checkbox(i.done, colorOf(i))}</button>` : ''}<span>${esc(i.title)}</span></div>`).join('')}
    </div></div>` : ''}
    </div>

    <div class="timeline ${ui.dir > 0 ? 'in-r' : ui.dir < 0 ? 'in-l' : ''}" style="height:${24 * HOUR + 24}px" data-timeline>
      ${Array.from({ length: 25 }, (_, h) => `<div class="hr" style="top:${h * HOUR + 12}px"><span ${d === t && Math.abs(nowMin - h * 60) < 12 ? 'class="hide"' : ''}>${String(h % 24).padStart(2, '0')}:00</span></div>`).join('')}
      ${blocks.map(b => {
        const c = colorOf(b.it), h = Math.max(24, (b.e - b.s) / 60 * HOUR - 2);
        return `<div class="ev ${b.it.kind} ${b.it.lesson ? 'lesson' : ''} ${b.it.cancelled ? 'cancelled' : ''} ${b.it.done ? 'done' : ''} ${h < 40 ? 'short' : ''} ${S.isRecent(b.it.id) ? 'pop' : ''}" data-edit="${b.it.id}"
          style="--c:${c};top:${b.s / 60 * HOUR + 13}px;height:${h}px;left:calc(56px + (100% - 60px) * ${b.col / b.cols});width:calc((100% - 60px) / ${b.cols} - 2px)">
          ${b.it.kind === 'task' ? `<button data-toggle="${b.it.id}" aria-label="Afvinken">${checkbox(b.it.done, c)}</button>` : ''}
          <div class="tx"><b>${esc(b.it.title)}</b>${h >= 40 ? `<span>${b.it.cancelled ? 'Valt uit' : `${b.it.time}${b.it.end ? '–' + b.it.end : ''}${b.it.room ? ' · ' + esc(b.it.room) : ''}`}</span>` : ''}</div>
          ${b.it.cancelled ? '' : `<span class="ev-move" data-move aria-label="Verslepen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>${h >= 40 ? '<span class="ev-size" data-grip aria-label="Langer of korter maken"></span>' : ''}`}</div>`;
      }).join('')}
      ${d === t ? `<div class="now" style="top:${nowMin / 60 * HOUR + 12}px"><span>${hhmm(nowMin)}</span></div>` : ''}
    </div>`;
}

// ---------- maand ----------
function monthView(t) {
  const m = ui.month;
  const first = S.parse(m);
  const startD = S.weekStart(m);
  const y = first.getFullYear(), mo = first.getMonth();
  const days = [];
  const lastDay = S.iso(new Date(y, mo + 1, 0));
  for (let w = startD; w <= lastDay; w = S.addDays(w, 7)) for (let i = 0; i < 7; i++) days.push(S.addDays(w, i));
  const its = S.itemsOn(ui.sel);
  const dls = S.get().deadlines.filter(x => x.date === ui.sel);
  const bds = S.bdaysOn(ui.sel);
  return `
    <div class="cal-sticky">
      <div class="cal-top">
        <button class="cal-back cal-year" data-year aria-label="Kies een jaar en maand"><span>${y}</span><svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1.5 1.5L6 6l4.5-4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <div class="cal-actions">
          <button class="cal-link" data-share aria-label="Planning delen">${icon.share}</button>
          <button class="cal-link" data-later aria-label="Later">${icon.inbox}</button>
          <button class="cal-link" data-add aria-label="Nieuw">${icon.plus}</button>
        </div>
      </div>
      ${modes()}
    </div>
    <h1 class="cal-mtitle">${cap(S.monthName(m))}</h1>
    <div class="cal-month" data-swipe>
      ${['M', 'D', 'W', 'D', 'V', 'Z', 'Z'].map(l => `<span class="wl">${l}</span>`).join('')}
      ${days.map(d => {
        const out = S.parse(d).getMonth() !== mo;
        return `<button class="cal-d ${out ? 'out' : ''} ${d === t ? 'today' : ''} ${d === ui.sel ? 'sel' : ''}" data-mday="${d}">
          <span class="n">${S.parse(d).getDate()}</span><i class="${dot(d)}"></i></button>`;
      }).join('')}
    </div>
    <div class="cal-list-h">${cap(S.longDate(ui.sel))}</div>
    ${its.length || dls.length || bds.length ? `<div class="list">
      ${bds.map(bdRow).join('')}
      ${dls.map(x => `<div class="row static" style="--inset:16px"><span class="ic" style="--c:var(--red)">${icon.flag}</span><div class="main"><div class="title">${esc(x.title)}</div><div class="sub">Deadline</div></div></div>`).join('')}
      ${its.map(i => itemRow(i)).join('')}</div>`
      : `<div class="list"><div class="empty">Geen activiteiten</div></div>`}
    <button class="cal-open" data-openday>Open dagweergave ${icon.chev}</button>`;
}

const bdRow = b => `<button class="row" data-bd="${b.id}" style="--inset:16px"><span class="bd-e">🎂</span><div class="main"><div class="title">${esc(bdayLine(b))}</div><div class="sub">Verjaardag</div></div></button>`;

// ---------- week ----------
function weekView(t) {
  const days = S.weekDays(ui.sel);
  const st = S.get();
  const a = S.parse(days[0]), b = S.parse(days[6]);
  const range = a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${S.monthName(days[6])}` : `${S.shortDate(days[0])} – ${S.shortDate(days[6])}`;
  return `
    <div class="cal-sticky">
      <div class="cal-top">
        <button class="cal-back" data-month>${icon.left}<span>${cap(S.monthName(ui.sel))}</span></button>
        <div class="cal-actions">
          <button class="cal-link" data-share aria-label="Planning delen">${icon.share}</button>
          <button class="cal-link" data-later aria-label="Later">${icon.inbox}</button>
          <button class="cal-link" data-add aria-label="Nieuw">${icon.plus}</button>
        </div>
      </div>
      ${modes()}
      <div class="cal-date">Week ${S.weekNo(days[0])} · ${range}</div>
    </div>
    <div class="week-list ${ui.dir > 0 ? 'in-r' : ui.dir < 0 ? 'in-l' : ''}" data-wswipe>
      ${days.map(d => {
        const its = S.itemsOn(d).sort((x, y) => (x.time || '99').localeCompare(y.time || '99'));
        const dls = st.deadlines.filter(x => x.date === d && !x.done);
        const bds = S.bdaysOn(d);
        const off = S.isOffDay(d);
        return `<button class="wk-h ${d === t ? 'today' : ''} ${d < t ? 'past' : ''}" data-wday="${d}">
            <span class="n">${S.parse(d).getDate()}</span><span class="w">${cap(S.longDate(d).split(' ')[0])}</span>${off ? `<span class="off">${esc(off.name || 'Vrij')}</span>` : ''}${icon.chev}</button>
          ${its.length || dls.length || bds.length ? `<div class="list">
            ${bds.map(bdRow).join('')}
            ${dls.map(x => `<div class="row static" style="--inset:16px"><span class="ic" style="--c:var(--red)">${icon.flag}</span><div class="main"><div class="title">${esc(x.title)}</div><div class="sub">Deadline</div></div></div>`).join('')}
            ${its.map(i => itemRow(i)).join('')}</div>` : `<div class="wk-empty">Niets gepland</div>`}`;
      }).join('')}
    </div>`;
}

// ---------- later ----------
function laterView() {
  const later = S.undated();
  const t = S.today();
  const upcoming = S.get().items.filter(i => i.date && i.date > S.addDays(t, 6) && !i.done).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 20);
  return `
    <div class="cal-sticky"><div class="cal-top">
      <button class="cal-back" data-backday>${icon.left}<span>Agenda</span></button>
      <div class="cal-actions"><button class="cal-link" data-addlater aria-label="Nieuw">${icon.plus}</button></div>
    </div></div>
    <h1 class="cal-mtitle">Later</h1>
    ${later.length ? `<div class="list">${later.map(i => `
      <div class="row" style="--inset:16px">
        <div class="main"><div class="title">${esc(i.title)}</div><div class="sub">${S.AREAS[i.area].name}</div></div>
        <button class="pill-btn tinted" style="height:32px;padding:0 12px;font-size:calc(14 * var(--u));--c:var(--red)" data-plan="${i.id}">Inplannen</button>
      </div>`).join('')}</div>`
      : `<div class="list"><div class="empty"><span class="em">📥</span>Dingen die ooit moeten maar nog geen datum hebben, zet je hier.</div></div>`}
    <div class="section-title">Verder vooruit</div>
    ${upcoming.length ? `<div class="list">${upcoming.map(i => itemRow(i, { showDate: true })).join('')}</div>`
      : `<div class="list"><div class="empty">Nog niets gepland na deze week.</div></div>`}`;
}

export function render(root) {
  const t = S.today();
  ui.sel ??= t;
  ui.month ??= ui.sel.slice(0, 8) + '01';
  root.innerHTML = `<div class="cal">${ui.mode === 'day' ? dayView(t) : ui.mode === 'week' ? weekView(t) : ui.mode === 'month' ? monthView(t) : laterView()}</div>
    ${ui.mode !== 'later' && ui.sel !== t ? `<button class="cal-today" data-today>Vandaag</button>` : ''}`;

  ui.dir = 0;
  if (ui.mode === 'day' && ui.scrollTo) {
    ui.scrollTo = false;
    const tl = $('[data-timeline]', root);
    const now = new Date();
    const firstTimed = S.itemsOn(ui.sel).filter(i => i.time).map(i => toMin(i.time)).sort((a, b) => a - b)[0];
    const target = ui.sel === t ? now.getHours() * 60 - 150 : (firstTimed ?? 8 * 60) - 30;
    requestAnimationFrame(() => { const sh = $('.cal-sticky', root)?.offsetHeight || 0; root.scrollTop = Math.max(0, tl.offsetTop - sh + target / 60 * HOUR); });
  }

  // vegen: dag of maand wisselen
  const swipeEl = $('[data-timeline]', root) || $('[data-swipe]', root) || $('[data-wswipe]', root) || $('.cal-week', root);
  [swipeEl, $('.cal-week', root)].filter(Boolean).forEach(el => {
    let x0 = null, y0 = 0;
    el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchend', e => {
      if (x0 === null) return;
      if (Date.now() - dragAt < 400) { x0 = null; return; }
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const dir = dx < 0 ? 1 : -1;
      if (ui.mode === 'month') { const d = S.parse(ui.month); d.setMonth(d.getMonth() + dir); ui.month = S.iso(d); }
      else go(S.addDays(ui.sel, el.classList.contains('cal-week') || ui.mode === 'week' ? dir * 7 : dir));
      ui.scrollTo = ui.mode === 'day' && !el.classList.contains('cal-week') ? false : ui.scrollTo;
      render(root);
    });
  });

  bindSwipe(root);
  const tlEl = $('[data-timeline]', root);
  if (tlEl) bindDrag(tlEl);

  root.onclick = e => {
    const tg = e.target;
    if (Date.now() - dragAt < 400) return;
    const tog = tg.closest('[data-toggle]');
    if (tog) { e.stopPropagation(); return toggleWithUndo(tog.dataset.toggle); }
    const mo = tg.closest('[data-mode]');
    if (mo) {
      ui.mode = mo.dataset.mode; root.scrollTop = 0;
      if (ui.mode === 'month') ui.month = ui.sel.slice(0, 8) + '01';
      if (ui.mode === 'day') ui.scrollTo = true;
      return render(root);
    }
    const wd = tg.closest('[data-wday]');
    if (wd) { go(wd.dataset.wday); ui.mode = 'day'; ui.scrollTo = true; root.scrollTop = 0; return render(root); }
    const day = tg.closest('[data-day]');
    if (day) { go(day.dataset.day); ui.scrollTo = true; return render(root); }
    const md = tg.closest('[data-mday]');
    if (md) {
      if (md.dataset.mday === ui.sel) { ui.mode = 'day'; ui.scrollTo = true; }
      ui.sel = md.dataset.mday;
      if (S.parse(ui.sel).getMonth() !== S.parse(ui.month).getMonth()) ui.month = ui.sel.slice(0, 8) + '01';
      return render(root);
    }
    if (tg.closest('[data-openday]')) { ui.mode = 'day'; ui.scrollTo = true; return render(root); }
    if (tg.closest('[data-month]')) { ui.mode = 'month'; ui.month = ui.sel.slice(0, 8) + '01'; root.scrollTop = 0; return render(root); }
    if (tg.closest('[data-year]')) return yearSheet(root);
    if (tg.closest('[data-share]')) return sharePlan(ui.mode === 'week' ? S.weekDays(ui.sel) : [ui.sel]);
    if (tg.closest('[data-later]')) { ui.mode = 'later'; root.scrollTop = 0; return render(root); }
    if (tg.closest('[data-backday]')) { ui.mode = 'day'; ui.scrollTo = true; return render(root); }
    if (tg.closest('[data-today]')) { go(t); ui.month = t.slice(0, 8) + '01'; ui.scrollTo = true; return render(root); }
    if (tg.closest('[data-addlater]')) return itemSheet({ date: null });
    if (tg.closest('[data-add]')) return itemSheet({ date: ui.sel, kind: 'event' });
    const bdb = tg.closest('[data-bd]'); if (bdb) return bdaySheet(S.get().birthdays.find(b => b.id === bdb.dataset.bd));
    const pl = tg.closest('[data-plan]');
    if (pl) return planSheet(pl.dataset.plan);
    if (tg.closest('[data-move], [data-grip]') || Date.now() - dragAt < 400) return;
    const ed = tg.closest('[data-edit]');
    if (ed) { const it = S.findItem(ed.dataset.edit); if (it) itemSheet({ item: it }); return; }
    // tik op een leeg stuk tijdlijn = nieuwe afspraak op dat uur
    const tl = tg.closest('[data-timeline]');
    if (tl) {
      const y = e.clientY - tl.getBoundingClientRect().top - 12;
      const h = Math.max(0, Math.min(23, Math.floor(y / HOUR)));
      return itemSheet({ date: ui.sel, kind: 'event', time: `${String(h).padStart(2, '0')}:00` });
    }
  };
}

// ---------- blokken slepen (icoon rechtsboven) en uitrekken (hoekje rechtsonder) ----------
let dragAt = 0;
const SNAP = 15;
function bindDrag(tl) {
  let st = null, timer = null;
  const reset = () => { clearTimeout(timer); timer = null; };
  tl.addEventListener('touchstart', e => {
    const ev = e.target.closest('.ev');
    if (!ev || !e.target.closest('[data-move], [data-grip]') || e.touches.length > 1) return;
    const it = S.findItem(ev.dataset.edit); if (!it || !it.time || it.cancelled) return;
    const s0 = toMin(it.time);
    let e0 = it.end ? toMin(it.end) : s0 + (it.kind === 'event' ? 60 : 30);
    if (e0 <= s0) e0 = s0 + 30;
    const begin = mode => {
      st.mode = mode;
      ev.classList.add('dragging', 'lift'); tl.classList.add('dragmode');
      navigator.vibrate?.(10);
      ev.insertAdjacentHTML('beforeend', `<span class="drag-t"></span>`);
      label();
    };
    st = { ev, it, s0, e0, y0: e.touches[0].clientY, x0: e.touches[0].clientX, mode: null, ns: s0, ne: e0, begin };
    if (e.target.closest('[data-move]')) begin('move');
    else if (e.target.closest('[data-grip]')) begin('resize');
    else st = null; // gewoon scrollen over een blok verschuift niks
  }, { passive: true });
  const label = () => { const t = st.ev.querySelector('.drag-t'); if (t) t.textContent = `${hhmm(st.ns)}–${hhmm(st.ne)}`; };
  tl.addEventListener('touchmove', e => {
    if (!st) return;
    const t = e.touches[0], dy = t.clientY - st.y0;
    if (!st.mode) { if (Math.abs(dy) > 8 || Math.abs(t.clientX - st.x0) > 8) { reset(); st = null; } return; }
    e.preventDefault();
    const delta = Math.round(dy / HOUR * 60 / SNAP) * SNAP;
    if (st.mode === 'move') {
      const dur = st.e0 - st.s0;
      st.ns = Math.max(0, Math.min(24 * 60 - dur, st.s0 + delta)); st.ne = st.ns + dur;
      st.ev.style.top = `${st.ns / 60 * HOUR + 13}px`;
    } else {
      st.ne = Math.max(st.s0 + SNAP, Math.min(24 * 60 - 1, st.e0 + delta));
      st.ev.style.height = `${Math.max(24, (st.ne - st.s0) / 60 * HOUR - 2)}px`;
    }
    label();
  }, { passive: false });
  const end = () => {
    reset();
    if (!st) return;
    const { mode, it, ns, ne, s0, e0, ev } = st; st = null;
    if (!mode) return;
    dragAt = Date.now();
    ev.classList.remove('dragging'); tl.classList.remove('dragmode');
    if (ns === s0 && ne === e0) { ev.querySelector('.drag-t')?.remove(); ev.classList.remove('lift'); return; }
    const patch = { time: hhmm(ns) };
    if (it.end || mode === 'resize' || it.kind === 'event') patch.end = hhmm(Math.min(ne, 24 * 60 - 1));
    if (it.lesson) S.setLessonOverride(it.date, it.lessonId, { start: patch.time, end: patch.end });
    else S.editItem(it.id, patch);
    toast(`${it.title}: ${patch.time}${patch.end ? '–' + patch.end : ''}`, mode === 'move' ? '🕑' : '↕️');
  };
  tl.addEventListener('touchend', end);
  tl.addEventListener('touchcancel', end);
  tl.addEventListener('contextmenu', e => { if (e.target.closest('.ev')) e.preventDefault(); });
}

// jaar en maand kiezen
const MND = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
function yearSheet(root) {
  const cur = S.parse(ui.month), now = new Date();
  let year = cur.getFullYear();
  const draw = el => {
    const years = [];
    for (let y = now.getFullYear() - 2; y <= now.getFullYear() + 4; y++) years.push(y);
    $('.body', el).innerHTML = `
      <div class="year-row">${years.map(y => `<button class="chip ${y === year ? 'on' : ''}" data-y="${y}" style="--c:var(--red)">${y}</button>`).join('')}</div>
      <div class="month-grid">${MND.map((m, i) => {
        const isCur = year === cur.getFullYear() && i === cur.getMonth(), isNow = year === now.getFullYear() && i === now.getMonth();
        return `<button class="mg ${isCur ? 'sel' : ''} ${isNow ? 'now' : ''}" data-m="${i}">${m}</button>`;
      }).join('')}</div>`;
    $$('[data-y]', el).forEach(b => b.onclick = () => { year = +b.dataset.y; draw(el); el.querySelector('.year-row .on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); });
    $$('[data-m]', el).forEach(b => b.onclick = () => {
      ui.month = S.iso(new Date(year, +b.dataset.m, 1));
      ui.sel = year === now.getFullYear() && +b.dataset.m === now.getMonth() ? S.today() : ui.month;
      ui.mode = 'month'; closeRef(); root.scrollTop = 0; render(root);
    });
  };
  let closeRef;
  sheet({
    title: 'Ga naar', left: 'Sluit',
    onMount(el, close) { closeRef = close; draw(el); requestAnimationFrame(() => el.querySelector('.year-row .on')?.scrollIntoView({ inline: 'center', block: 'nearest' })); },
  });
}

function planSheet(id) {
  const it = S.get().items.find(i => i.id === id);
  const t = S.today();
  const opts = [0, 1, 2, 3, 4, 5, 6].map(n => S.addDays(t, n));
  sheet({
    title: 'Inplannen', left: 'Annuleer',
    body: `<p class="muted center" style="margin:0 0 14px;font-size:calc(15 * var(--u))">${esc(it.title)}</p>
      <div class="list">${opts.map(d => `<button class="row" data-d="${d}" style="--inset:16px"><div class="main">${esc(S.relDay(d))}</div><span class="trail">${esc(S.shortDate(d))} ${icon.chev}</span></button>`).join('')}</div>
      <div class="form-group mt"><label class="field"><span>Andere datum</span><input type="date" id="p-d" min="${t}"></label></div>`,
    onMount(el, close) {
      const set = d => { S.editItem(id, { date: d }); close(); toast(`Ingepland: ${S.relDay(d).toLowerCase()}`, '📅'); };
      $$('[data-d]', el).forEach(b => b.onclick = () => set(b.dataset.d));
      $('#p-d', el).onchange = e => e.target.value && set(e.target.value);
    },
  });
}

// nu-lijn elke minuut bijwerken
setInterval(() => {
  const n = document.querySelector('.timeline .now');
  if (!n) return;
  const d = new Date(), m = d.getHours() * 60 + d.getMinutes();
  n.style.top = `${m / 60 * HOUR + 12}px`;
  n.querySelector('span').textContent = hhmm(m);
}, 30000);
