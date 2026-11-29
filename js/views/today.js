import * as S from '../store.js';
import { esc, icon, checkbox, ring } from '../ui.js';
import { itemSheet, checkinSheet, habitSheet } from '../sheets.js';
import { openFocus } from '../focus.js';

const ENERGY = ['', '😴', '🥱', '🙂', '😊', '⚡'];
// De ochtend-check-in kan alleen tot 11:00.
export const CHECKIN_UNTIL = 11;
export const checkinOpen = () => new Date().getHours() < CHECKIN_UNTIL;

function greeting() {
  const h = new Date().getHours();
  return h < 6 ? 'Goedenacht' : h < 12 ? 'Goedemorgen' : h < 18 ? 'Goedemiddag' : 'Goedenavond';
}

export function itemRow(it, opts = {}) {
  const a = S.AREAS[it.area] || S.AREAS.plan;
  const subj = it.subjectId && S.subject(it.subjectId);
  const isOver = it.kind === 'task' && !it.done && it.date && it.date < S.today();
  const sub = [
    it.kind === 'event' && it.time ? `${it.time}${it.end ? '–' + it.end : ''}` : (it.time ? it.time : ''),
    opts.showDate && it.date ? S.relDay(it.date) : '',
    isOver && !opts.showDate ? `Te laat · ${S.relDay(it.date)}` : '',
    subj ? subj.name : '',
    it.seriesId ? '🔁' : '',
  ].filter(Boolean).join(' · ');
  if (it.kind === 'event') {
    return `<button class="row" data-edit="${it.id}" style="--inset:16px">
      <span class="ev-bar" style="--c:${a.color}"></span>
      <div class="main"><div class="title">${esc(it.title)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>
      <span class="tag" style="--c:${a.color}">Afspraak</span></button>`;
  }
  return `<div class="row ${it.done ? 'done' : ''} ${isOver ? 'overdue' : ''} ${S.isRecent(it.id) ? 'pop' : ''}" data-edit="${it.id}" role="button" tabindex="0">
    <button data-toggle="${it.id}" aria-label="${it.done ? 'Markeer als open' : 'Afvinken'}">${checkbox(it.done, a.color)}</button>
    <div class="main"><div class="title">${esc(it.title)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>
    ${it.top ? '<span class="tag" style="--c:var(--orange)">Top 3</span>' : `<span class="dot" style="--c:${a.color}"></span>`}
  </div>`;
}

export function render(root) {
  const st = S.get();
  const d = S.today();
  const ci = st.checkins[d];
  const ds = S.dayStatus(d);
  const top = ds.top;
  const items = S.itemsOn(d).filter(i => !i.top);
  const events = items.filter(i => i.kind === 'event');
  const tasks = items.filter(i => i.kind === 'task');
  const late = S.overdue();
  const habits = S.habitsOn(d);
  const hDone = habits.filter(h => S.habitDone(d, h.id)).length;
  const studied = S.studyMinutes(d, d);
  const totalAll = ds.total + habits.length;
  const doneAll = ds.done + hDone;
  const pct = totalAll ? doneAll / totalAll : 0;

  root.innerHTML = `
    <header class="head">
      <div><div class="eyebrow">${esc(S.longDate(d))}</div><h1>Vandaag</h1></div>
      <div class="actions"><button class="circle-btn solid" data-add aria-label="Toevoegen">${icon.plus}</button></div>
    </header>

    ${!ci && checkinOpen() ? `
      <section class="hero morning">
        <div class="sun"></div>
        <h2>${greeting()}, ${esc(st.settings.name)} 👋</h2>
        <p>Check even in: hoe heb je geslapen, hoeveel energie heb je en wat zijn je 3 belangrijkste dingen vandaag?</p>
        <button class="pill-btn" data-checkin>Check-in doen</button>
      </section>` : `
      <section class="card summary">
        ${ring(pct, 74, 8, ds.complete ? 'var(--green)' : 'var(--blue)', `${Math.round(pct * 100)}%`)}
        <div class="stats">
          <div class="mini"><div class="k">Slaap</div><div class="v">${ci ? String(ci.sleep).replace('.', ',') + ' uur' : '–'}</div></div>
          <div class="mini"><div class="k">Energie</div><div class="v">${ci ? ENERGY[ci.energy] || '🙂' : '–'}</div></div>
          <div class="mini"><div class="k">Gedaan</div><div class="v">${doneAll}/${totalAll}</div></div>
          <div class="mini"><div class="k">Studie</div><div class="v">${S.fmtMin(studied)}</div></div>
        </div>
      </section>`}

    ${ci ? `
      <div class="section-title">Top 3 ${ds.complete ? '<small>Dag voltooid 🎉</small>' : checkinOpen() ? `<button class="link" data-checkin>Wijzig</button>` : ''}</div>
      ${top.length ? `<div class="list top3">${top.map((it, i) => `
        <div class="row ${it.done ? 'done' : ''} ${S.isRecent(it.id) ? 'pop' : ''}" data-edit="${it.id}" role="button" tabindex="0">
          <button data-toggle="${it.id}" aria-label="Afvinken">${checkbox(it.done, 'var(--orange)', 'big')}</button>
          <div class="main"><div class="title" style="font-weight:500">${esc(it.title)}</div></div>
          <span class="num">${i + 1}</span>
        </div>`).join('')}</div>
        ${!ds.complete ? `<p class="foot-note">Rond je top 3 af voor een voltooide dag: +3 🪙 voor je stad.</p>` : ''}`
      : checkinOpen() ? `<div class="list"><button class="row" data-checkin style="--inset:16px"><div class="main muted">Nog geen top 3 gekozen</div><span class="trail">Kies ${icon.chev}</span></button></div>` : ''}` : ''}

    <div class="section-title" style="margin-top:22px"></div>
    <button class="focus-card" data-focus>
      <span class="ic">${icon.timer}</span>
      <div><div class="t">${st.focus ? 'Focus loopt…' : 'Focussessie'}</div><div class="s">${studied ? `${S.fmtMin(studied)} gestudeerd vandaag` : 'Kies een vak en een tijd'}</div></div>
      <span class="go">${st.focus ? 'Open' : 'Start'}</span>
    </button>

    ${events.length ? `
      <div class="section-title">Afspraken</div>
      <div class="list">${events.map(e => itemRow(e)).join('')}</div>` : ''}

    <div class="section-title">Taken <button class="link" data-add>Nieuw</button></div>
    ${tasks.length || late.length ? `<div class="list">${[...late.filter(l => !l.top), ...tasks].map(t => itemRow(t)).join('')}</div>`
      : `<div class="list"><div class="empty"><span class="em">🌿</span>Geen andere taken voor vandaag.<br>Tik op + om iets toe te voegen.</div></div>`}

    <div class="section-title">Gewoontes <small>${hDone}/${habits.length}</small></div>
    <div class="habits">
      ${habits.map(h => `<button class="habit ${S.habitDone(d, h.id) ? 'on' : ''} ${S.isRecent('h' + h.id) ? 'pop' : ''}" data-habit="${h.id}">
        <span class="e">${h.emoji}</span><span class="n">${esc(h.title)}</span></button>`).join('')}
      <button class="habit add" data-newhabit><span class="e" style="background:none">${icon.plus}</span><span class="n">Nieuwe</span></button>
    </div>
  `;

  root.onclick = e => {
    const t = e.target;
    const tog = t.closest('[data-toggle]');
    if (tog) { e.stopPropagation(); S.toggleItem(tog.dataset.toggle); return; }
    if (t.closest('[data-add]')) return itemSheet({ date: d });
    if (t.closest('[data-checkin]')) return checkinOpen() ? checkinSheet() : render(root);
    if (t.closest('[data-focus]')) return openFocus();
    const hb = t.closest('[data-habit]');
    if (hb) return S.toggleHabit(d, hb.dataset.habit);
    if (t.closest('[data-newhabit]')) return habitSheet();
    const ed = t.closest('[data-edit]');
    if (ed) { const it = st.items.find(i => i.id === ed.dataset.edit); if (it) itemSheet({ item: it }); }
  };
  // lang indrukken op een gewoonte = bewerken
  root.querySelectorAll('[data-habit]').forEach(b => {
    let tm;
    b.addEventListener('touchstart', () => { tm = setTimeout(() => { tm = 'fired'; habitSheet(st.habits.find(h => h.id === b.dataset.habit)); }, 550); }, { passive: true });
    const cancel = () => { if (tm !== 'fired') clearTimeout(tm); };
    b.addEventListener('touchend', e => { if (tm === 'fired') { e.preventDefault(); tm = null; } else cancel(); });
    b.addEventListener('touchmove', cancel, { passive: true });
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
}

export function maybeAutoCheckin() {
  const st = S.get(), d = S.today();
  if (checkinOpen() && !st.checkins[d] && st.seen.autoCheckin !== d) {
    S.update(s => { s.seen.autoCheckin = d; });
    setTimeout(() => checkinSheet(), 450);
  }
}
