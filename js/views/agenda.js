import * as S from '../store.js';
import { esc, icon, segmented, sheet, toast, $ } from '../ui.js';
import { itemSheet } from '../sheets.js';
import { itemRow } from './today.js';

const ui = { mode: 'day', sel: null, week: null };

function dotsFor(d) {
  const st = S.get();
  const its = st.items.filter(i => i.date === d);
  const cols = [...new Set(its.map(i => (S.AREAS[i.area] || S.AREAS.plan).color))];
  if (st.deadlines.some(x => x.date === d && !x.done)) cols.push('#FF3B30');
  return cols.slice(0, 3).map(c => `<i style="--c:${c}"></i>`).join('');
}

function deadlineRows(d) {
  return S.get().deadlines.filter(x => x.date === d).map(x => {
    const s = S.subject(x.subjectId);
    return `<div class="row static ${x.done ? 'done' : ''}" style="--inset:16px">
      <span class="ic" style="--c:var(--red)">${icon.flag}</span>
      <div class="main"><div class="title">${esc(x.title)}</div><div class="sub">Deadline${s ? ' · ' + esc(s.name) : ''}</div></div></div>`;
  }).join('');
}

export function render(root) {
  const t = S.today();
  ui.sel ??= t;
  ui.week ??= S.weekStart(t);
  const days = S.weekDays(ui.week);
  const mid = S.parse(days[3]);
  const label = `${S.monthName(days[3])[0].toUpperCase()}${S.monthName(days[3]).slice(1)} ${mid.getFullYear()}`;
  const wkNum = (() => { const d = new Date(mid); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); const w1 = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7); })();

  let content = '';
  if (ui.mode === 'day') {
    const its = S.itemsOn(ui.sel);
    const dl = deadlineRows(ui.sel);
    content = `
      <div class="section-title">${esc(S.relDay(ui.sel) === S.shortDate(ui.sel) ? S.longDate(ui.sel) : S.relDay(ui.sel) + ' · ' + S.shortDate(ui.sel))}
        <button class="link" data-add>Nieuw</button></div>
      ${its.length || dl ? `<div class="list">${dl}${its.map(i => itemRow(i)).join('')}</div>`
        : `<div class="list"><div class="empty"><span class="em">${ui.sel < t ? '📜' : '☁️'}</span>${ui.sel < t ? 'Niets gepland op deze dag.' : 'Nog niets gepland. Lekker rustig.'}</div></div>`}`;
  } else if (ui.mode === 'week') {
    content = days.map(d => {
      const its = S.itemsOn(d);
      const dl = deadlineRows(d);
      return `<div class="week-day-h ${d === t ? 'today' : ''}">${S.dayName(d)} ${S.parse(d).getDate()}${d === t ? ' · vandaag' : ''}</div>
        ${its.length || dl ? `<div class="list">${dl}${its.map(i => itemRow(i)).join('')}</div>`
          : `<button class="list" data-addon="${d}" style="display:block;width:100%"><div class="row" style="min-height:44px;--inset:16px"><div class="main muted" style="font-size:15px">Vrij</div><span class="trail" style="color:var(--blue)">${icon.plus.replace('<svg', '<svg width="18" height="18"')}</span></div></button>`}`;
    }).join('');
  } else {
    const later = S.undated();
    const upcoming = S.get().items.filter(i => i.date && i.date > S.addDays(days[6], 0) && !i.done).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 20);
    content = `
      <div class="section-title">Later <button class="link" data-addlater>Nieuw</button></div>
      ${later.length ? `<div class="list">${later.map(i => `
        <div class="row" style="--inset:16px">
          <div class="main"><div class="title">${esc(i.title)}</div><div class="sub">${S.AREAS[i.area].name}</div></div>
          <button class="pill-btn tinted" style="height:32px;padding:0 12px;font-size:14px" data-plan="${i.id}">Inplannen</button>
        </div>`).join('')}</div>`
      : `<div class="list"><div class="empty"><span class="em">📥</span>Dingen die ooit moeten maar nog geen datum hebben, zet je hier.</div></div>`}
      <div class="section-title">Verder vooruit</div>
      ${upcoming.length ? `<div class="list">${upcoming.map(i => itemRow(i, { showDate: true })).join('')}</div>`
        : `<div class="list"><div class="empty">Nog niets gepland na deze week.</div></div>`}`;
  }

  root.innerHTML = `
    <header class="head">
      <div><div class="eyebrow">Week ${wkNum}</div><h1>Agenda</h1></div>
      <div class="actions"><button class="circle-btn solid" data-add aria-label="Toevoegen">${icon.plus}</button></div>
    </header>
    ${segmented([['day', 'Dag'], ['week', 'Week'], ['later', 'Later']], ui.mode, 'mode')}
    ${ui.mode !== 'later' ? `
      <div class="week-nav"><span class="lbl">${label}</span>
        <div class="arrows">
          ${ui.week !== S.weekStart(t) ? `<button data-today style="width:auto;padding:0 10px;font-size:15px;border-radius:99px">Vandaag</button>` : ''}
          <button data-wk="-1" aria-label="Vorige week">${icon.left}</button><button data-wk="1" aria-label="Volgende week">${icon.right}</button></div></div>
      <div class="strip">${days.map(d => `
        <button class="day ${d === t ? 'today' : ''} ${ui.mode === 'day' && d === ui.sel ? 'sel' : ''}" data-day="${d}">
          <span class="w">${S.dayShort(d)}</span><span class="d">${S.parse(d).getDate()}</span><span class="dots">${dotsFor(d)}</span>
        </button>`).join('')}</div>` : ''}
    ${content}`;

  // vegen over de weekstrip = andere week
  const strip = $('.strip', root);
  if (strip) {
    let x0 = null;
    strip.addEventListener('touchstart', e => x0 = e.touches[0].clientX, { passive: true });
    strip.addEventListener('touchend', e => {
      if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) { ui.week = S.addDays(ui.week, dx < 0 ? 7 : -7); if (ui.mode === 'day') ui.sel = S.addDays(ui.sel, dx < 0 ? 7 : -7); render(root); }
    });
  }

  root.onclick = e => {
    const tg = e.target;
    const seg = tg.closest('[data-segval]');
    if (seg) { ui.mode = seg.dataset.segval; return render(root); }
    const tog = tg.closest('[data-toggle]');
    if (tog) { e.stopPropagation(); return S.toggleItem(tog.dataset.toggle); }
    const wk = tg.closest('[data-wk]');
    if (wk) { const n = +wk.dataset.wk * 7; ui.week = S.addDays(ui.week, n); ui.sel = S.addDays(ui.sel, n); return render(root); }
    if (tg.closest('[data-today]')) { ui.week = S.weekStart(t); ui.sel = t; return render(root); }
    const day = tg.closest('[data-day]');
    if (day) { ui.sel = day.dataset.day; if (ui.mode === 'week') ui.mode = 'day'; return render(root); }
    const on = tg.closest('[data-addon]');
    if (on) return itemSheet({ date: on.dataset.addon });
    if (tg.closest('[data-addlater]')) return itemSheet({ date: null });
    if (tg.closest('[data-add]')) return itemSheet({ date: ui.mode === 'later' ? null : ui.sel });
    const pl = tg.closest('[data-plan]');
    if (pl) return planSheet(pl.dataset.plan);
    const ed = tg.closest('[data-edit]');
    if (ed) { const it = S.get().items.find(i => i.id === ed.dataset.edit); if (it) itemSheet({ item: it }); }
  };
}

function planSheet(id) {
  const it = S.get().items.find(i => i.id === id);
  const t = S.today();
  const opts = [0, 1, 2, 3, 4, 5, 6].map(n => S.addDays(t, n));
  sheet({
    title: 'Inplannen', left: 'Annuleer',
    body: `<p class="muted center" style="margin:0 0 14px;font-size:15px">${esc(it.title)}</p>
      <div class="list">${opts.map(d => `<button class="row" data-d="${d}" style="--inset:16px"><div class="main">${esc(S.relDay(d))}</div><span class="trail">${esc(S.shortDate(d))} ${icon.chev}</span></button>`).join('')}</div>
      <div class="form-group mt"><label class="field"><span>Andere datum</span><input type="date" id="p-d" min="${t}"></label></div>`,
    onMount(el, close) {
      const set = d => { S.editItem(id, { date: d }); close(); toast(`Ingepland: ${S.relDay(d).toLowerCase()}`, '📅'); };
      el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => set(b.dataset.d));
      $('#p-d', el).onchange = e => e.target.value && set(e.target.value);
    },
  });
}
