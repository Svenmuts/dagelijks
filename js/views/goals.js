import * as S from '../store.js';
import { esc, icon, segmented, checkbox } from '../ui.js';
import { subjectSheet, deadlineSheet, gymSheet, runSheet, workoutDetail, habitSheet } from '../sheets.js';
import { openFocus } from '../focus.js';

const ui = { tab: 'study' };

export function weekBars(values, color, today) {
  const max = Math.max(...values.map(v => v.v), 1);
  return `<div class="bars">${values.map(v => `<div class="b ${v.d === today ? 'today' : ''}">
    <i class="${v.v ? '' : 'zero'}" style="height:${v.v ? Math.max(6, (v.v / max) * 100) : 4}%;--c:${color}"></i><span>${S.dayShort(v.d)[0].toUpperCase()}</span></div>`).join('')}</div>`;
}

function study() {
  const st = S.get(), t = S.today();
  const days = S.weekDays(t);
  const vals = days.map(d => ({ d, v: S.studyMinutes(d, d) }));
  const total = vals.reduce((a, b) => a + b.v, 0);
  const lastWeek = S.studyMinutes(S.addDays(days[0], -7), S.addDays(days[6], -7));
  const dls = st.deadlines.filter(x => !x.done).sort((a, b) => a.date.localeCompare(b.date));
  const doneDls = st.deadlines.filter(x => x.done).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const diff = total - lastWeek;

  return `
    <section class="card">
      <div class="chart-head">
        <div><div class="k">Focus deze week</div><div class="big">${S.hours1(total)}<small> uur</small></div></div>
        <div class="k" style="text-align:right">${lastWeek || total ? (diff >= 0 ? `▲ ${S.fmtMin(diff)}` : `▼ ${S.fmtMin(-diff)}`) + '<br>t.o.v. vorige week' : ''}</div>
      </div>
      ${weekBars(vals, 'var(--indigo)', t)}
    </section>
    <button class="focus-card mt" data-focus>
      <span class="ic">${icon.timer}</span>
      <div><div class="t">${st.focus ? 'Focus loopt…' : 'Start focussessie'}</div><div class="s">Telt automatisch je uren per project</div></div>
      <span class="go">${st.focus ? 'Open' : 'Start'}</span>
    </button>

    <div class="section-title">Deadlines <button class="link" data-newdl>Nieuw</button></div>
    ${dls.length ? `<div class="list">${dls.map(x => {
      const s = S.subject(x.subjectId); const n = S.diffDays(t, x.date);
      const when = n < 0 ? `${-n} dag${n === -1 ? '' : 'en'} te laat` : n === 0 ? 'Vandaag!' : n === 1 ? 'Morgen' : `Nog ${n} dagen`;
      return `<div class="row ${n < 0 ? 'overdue' : ''}" data-dl="${x.id}" role="button" tabindex="0">
        <button data-dltoggle="${x.id}" aria-label="Afronden">${checkbox(false, s?.color)}</button>
        <div class="main"><div class="title">${esc(x.title)}</div><div class="sub">${esc(s?.name || '')} · ${S.shortDate(x.date)}</div></div>
        <span class="tag" style="--c:${n <= 2 ? 'var(--red)' : n <= 7 ? 'var(--orange)' : 'var(--label-2)'}">${when}</span></div>`;
    }).join('')}${doneDls.map(x => `<div class="row done" data-dl="${x.id}" role="button"><button data-dltoggle="${x.id}">${checkbox(true, S.subject(x.subjectId)?.color)}</button><div class="main"><div class="title">${esc(x.title)}</div></div></div>`).join('')}</div>`
      : `<div class="list"><div class="empty"><span class="em">🎯</span>Geen deadlines. Voeg opdrachten, toetsen of klussen toe, dan zie je hoeveel tijd je nog hebt.</div></div>`}

    <div class="section-title">Projecten <button class="link" data-newsubj>Nieuw</button></div>
    <div class="list">${st.subjects.map(s => {
      const m = S.studyMinutes(days[0], days[6], s.id);
      const all = S.studyMinutes('0000', '9999', s.id);
      return `<button class="row" data-subj="${s.id}">
        <span class="ic" style="--c:${s.color}">${s.id === 'mls' ? icon.sparkle : s.id === 'algemeen' ? icon.target : icon.book}</span>
        <div class="main"><div class="title">${esc(s.name)}</div><div class="sub">${m ? S.fmtMin(m) + ' deze week' : 'Deze week nog niet'} · ${S.hours1(all)} uur totaal</div></div>
        ${icon.chev}</button>`;
    }).join('') || '<div class="empty">Nog geen projecten.</div>'}</div>`;
}

function sport() {
  const st = S.get(), t = S.today();
  const days = S.weekDays(t);
  const wk = S.workoutsIn(days[0], days[6]);
  const km = wk.filter(w => w.type === 'run').reduce((a, w) => a + w.km, 0);
  const gym = wk.filter(w => w.type === 'gym').length;
  const vals = days.map(d => ({ d, v: S.workoutsIn(d, d).length }));
  const hist = [...st.workouts].sort((a, b) => b.date.localeCompare(a.date) || 0).slice(0, 15);
  return `
    <div class="btn-row">
      <button class="big-btn" data-gym><span class="ic" style="--c:var(--orange)">${icon.dumbbell}</span>Fitness loggen</button>
      <button class="big-btn" data-run><span class="ic" style="--c:var(--pink)">${icon.run}</span>Hardlopen loggen</button>
    </div>
    <div class="stat-grid mt">
      <div class="stat"><div class="top"><span class="k">Trainingen</span></div><div class="v">${wk.length}<small>deze week</small></div></div>
      <div class="stat"><div class="top"><span class="k">Hardgelopen</span></div><div class="v">${km.toLocaleString('nl-NL', { maximumFractionDigits: 1 })}<small>km</small></div></div>
    </div>
    <section class="card mt">
      <div class="chart-head"><div><div class="k">Actieve dagen</div><div class="big">${vals.filter(v => v.v).length}<small> / 7</small></div></div>
      <div class="k" style="text-align:right">${gym} x fitness<br>${wk.length - gym} x hardlopen</div></div>
      ${weekBars(vals, 'var(--orange)', t)}
    </section>
    <div class="section-title">Geschiedenis</div>
    ${hist.length ? `<div class="list">${hist.map(w => `
      <button class="row" data-w="${w.id}">
        <span class="ic" style="--c:${w.type === 'run' ? 'var(--pink)' : 'var(--orange)'}">${w.type === 'run' ? icon.run : icon.dumbbell}</span>
        <div class="main"><div class="title">${esc(w.title)}</div>
        <div class="sub">${w.type === 'run' ? `${String(w.km).replace('.', ',')} km · ${S.fmtMin(w.min)}` : `${w.exercises.length} oefening${w.exercises.length === 1 ? '' : 'en'} · ${w.exercises.reduce((a, e) => a + e.sets.length, 0)} sets`}</div></div>
        <span class="trail">${S.relDay(w.date)} ${icon.chev}</span></button>`).join('')}</div>`
      : `<div class="list"><div class="empty"><span class="em">👟</span>Nog geen trainingen. Log je eerste en zie je sportschool groeien.</div></div>`}`;
}

function habits() {
  const st = S.get();
  const DAYS = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
  const last7 = [6, 5, 4, 3, 2, 1, 0].map(n => S.addDays(S.today(), -n));
  return `
    <div class="section-title" style="margin-top:6px">Mijn gewoontes <button class="link" data-newhabit>Nieuw</button></div>
    ${st.habits.length ? `<div class="list">${st.habits.map(h => {
      const sk = S.habitStreak(h.id);
      return `<button class="row" data-habit="${h.id}" style="--inset:62px">
        <span style="font-size:calc(26 * var(--u));width:34px;text-align:center">${h.emoji}</span>
        <div class="main"><div class="title">${esc(h.title)}</div>
        <div class="sub">${h.days.length === 7 ? 'Elke dag' : h.days.map(d => DAYS[d]).join(' ')}${sk ? ` · 🔥 ${sk}` : ''}</div>
        <div style="display:flex;gap:4px;margin-top:6px">${last7.map(d => `<i style="width:16px;height:6px;border-radius:3px;background:${S.habitDone(d, h.id) ? 'var(--green)' : h.days.includes(S.dow(d)) ? 'var(--fill)' : 'transparent'}"></i>`).join('')}</div></div>
        ${icon.chev}</button>`;
    }).join('')}</div>` : `<div class="list"><div class="empty">Nog geen gewoontes.</div></div>`}
    <p class="foot-note">Afvinken doe je op Vandaag. Elke gewoonte geeft je kantoor een beetje groei.</p>`;
}

export function render(root) {
  root.innerHTML = `
    <header class="head"><div><div class="eyebrow">Focus & sport</div><h1>Doelen</h1></div></header>
    ${segmented([['study', 'Focus'], ['sport', 'Sport'], ['habits', 'Gewoontes']], ui.tab, 'tab')}
    ${ui.tab === 'study' ? study() : ui.tab === 'sport' ? sport() : habits()}`;

  root.onclick = e => {
    const t = e.target, st = S.get();
    const seg = t.closest('[data-segval]'); if (seg) { ui.tab = seg.dataset.segval; return render(root); }
    if (t.closest('[data-focus]')) return openFocus();
    const dt = t.closest('[data-dltoggle]'); if (dt) { e.stopPropagation(); return S.toggleDeadline(dt.dataset.dltoggle); }
    const dl = t.closest('[data-dl]'); if (dl) return deadlineSheet(st.deadlines.find(x => x.id === dl.dataset.dl));
    if (t.closest('[data-newdl]')) return deadlineSheet();
    if (t.closest('[data-newsubj]')) return subjectSheet();
    const sj = t.closest('[data-subj]'); if (sj) return subjectSheet(st.subjects.find(s => s.id === sj.dataset.subj));
    if (t.closest('[data-gym]')) return gymSheet();
    if (t.closest('[data-run]')) return runSheet();
    const w = t.closest('[data-w]'); if (w) return workoutDetail(st.workouts.find(x => x.id === w.dataset.w));
    if (t.closest('[data-newhabit]')) return habitSheet();
    const h = t.closest('[data-habit]'); if (h) return habitSheet(st.habits.find(x => x.id === h.dataset.habit));
  };
}
