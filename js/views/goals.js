import * as S from '../store.js';
import { runChart } from '../more.js';
import { routeCard, routeSheet, savedRouteSheet, findRoute } from '../route.js';
import { goalsCard, goalSheet, runPlanCard, runPlanSheet, volumeChart } from '../sport.js';
import { esc, icon, segmented, checkbox } from '../ui.js';
import { itemSheet, subjectSheet, deadlineSheet, gymSheet, runSheet, workoutDetail, habitSheet, routineSheet, blockSheet, lessonSheet, offSheet } from '../sheets.js';
import { openFocus } from '../focus.js';
import { stepsCard, stepsSheet, stepGoalSheet } from '../steps.js';

const ui = { tab: 'study', stype: 'gym' };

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
      const bl = S.blocksOf(x.id), bd = bl.filter(b => b.done).length;
      return `<div class="row dl-row ${n < 0 ? 'overdue' : ''}" data-dl="${x.id}" role="button" tabindex="0">
        <button data-dltoggle="${x.id}" aria-label="Afronden">${checkbox(false, s?.color)}</button>
        <div class="main"><div class="dl-top"><div class="title">${esc(x.title)}</div><span class="tag" style="--c:${n <= 2 ? 'var(--red)' : n <= 7 ? 'var(--orange)' : 'var(--label-2)'}">${when}</span></div><div class="sub">${esc(s?.name || '')} · ${S.shortDate(x.date)}</div>
          ${bl.length ? `<div class="bl-dots" aria-label="${bd} van ${bl.length} studieblokjes gedaan">${bl.map(b => `<i class="${b.done ? 'on' : ''}" style="--c:${s?.color || 'var(--indigo)'}"></i>`).join('')}<span>${bd}/${bl.length} blokjes</span></div>`
            : ''}</div>${!bl.length && n >= 1 ? `<button class="dl-plan" data-blocks="${x.id}">${icon.cal} Plannen</button>` : ''}</div>`;
    }).join('')}${doneDls.map(x => `<div class="row done" data-dl="${x.id}" role="button"><button data-dltoggle="${x.id}">${checkbox(true, S.subject(x.subjectId)?.color)}</button><div class="main"><div class="title">${esc(x.title)}</div></div></div>`).join('')}</div>`
      : `<div class="list"><div class="empty"><span class="em">🎯</span>Geen deadlines. Voeg opdrachten, toetsen of klussen toe, dan zie je hoeveel tijd je nog hebt.</div></div>`}

    <div class="section-title">Projecten <button class="link" data-newsubj>Nieuw</button></div>
    <div class="list">${st.subjects.map(s => {
      const pt = S.projectTasks(days[0], days[6], s.id), ptAll = S.projectTasks('0000', '9999', s.id);
      const m = S.studyMinutes(days[0], days[6], s.id) + pt.min;
      const all = S.studyMinutes('0000', '9999', s.id) + ptAll.min;
      const wk = [m ? S.fmtMin(m) : '', pt.n ? `${pt.n} ${pt.n === 1 ? 'taak' : 'taken'} af` : ''].filter(Boolean).join(' · ');
      return `<button class="row" data-subj="${s.id}">
        <span class="ic" style="--c:${s.color}">${s.id === 'mls' ? icon.sparkle : s.id === 'werk' ? icon.cal : s.id === 'algemeen' ? icon.target : icon.book}</span>
        <div class="main"><div class="title">${esc(s.name)}</div><div class="sub">${wk ? wk + ' deze week' : 'Deze week nog niets'} · ${S.hours1(all)} uur totaal</div></div>
        ${icon.chev}</button>`;
    }).join('') || '<div class="empty">Nog geen projecten.</div>'}</div>`;
}

function sport() {
  if (ui.stype === 'steps') return `${segmented([['gym', 'Fitness'], ['run', 'Hardlopen'], ['steps', 'Stappen']], 'steps', 'stype')}${stepsCard()}${routeCard('walk')}`;
  const st = S.get(), t = S.today(), run = ui.stype === 'run', type = run ? 'run' : 'gym';
  const c = run ? 'var(--pink)' : 'var(--orange)';
  const days = S.weekDays(t);
  const wk = S.workoutsIn(days[0], days[6]).filter(w => w.type === type);
  const km = wk.reduce((a, w) => a + (+w.km || 0), 0);
  const min = wk.reduce((a, w) => a + (+w.min || 0), 0);
  const sets = wk.reduce((a, w) => a + (w.exercises || []).reduce((x, e) => x + e.sets.length, 0), 0);
  const vals = days.map(d => ({ d, v: S.workoutsIn(d, d).filter(w => w.type === type).length }));
  const hist = st.workouts.filter(w => w.type === type).sort((a, b) => b.date.localeCompare(a.date) || 0).slice(0, 15);
  return `
    ${segmented([['gym', 'Fitness'], ['run', 'Hardlopen'], ['steps', 'Stappen']], type, 'stype')}
    <button class="big-btn wide mt" data-${run ? 'run' : 'gym'}><span class="ic" style="--c:${c}">${run ? icon.run : icon.dumbbell}</span>${run ? 'Hardlopen loggen' : 'Fitness loggen'}</button>
    ${goalsCard()}
    <div class="stat-grid mt">
      ${run ? `<div class="stat"><div class="top"><span class="k">Runs</span></div><div class="v">${wk.length}<small>deze week</small></div></div>
      <div class="stat"><div class="top"><span class="k">Afstand</span></div><div class="v">${km.toLocaleString('nl-NL', { maximumFractionDigits: 1 })}<small>km${min ? ' · ' + S.fmtMin(min) : ''}</small></div></div>`
      : `<div class="stat"><div class="top"><span class="k">Trainingen</span></div><div class="v">${wk.length}<small>deze week</small></div></div>
      <div class="stat"><div class="top"><span class="k">Sets</span></div><div class="v">${sets}<small>deze week</small></div></div>`}
    </div>
    <section class="card mt">
      <div class="chart-head"><div><div class="k">${run ? 'Hardgelopen' : 'Getraind'} deze week</div><div class="big">${vals.filter(v => v.v).length}<small> / 7 dagen</small></div></div></div>
      ${weekBars(vals, c, t)}
    </section>
    ${run ? `${routeCard('run')}${runPlanCard()}${runChart()}` : `${volumeChart()}
    <div class="section-title">Schema's <button class="link" data-newroutine>Nieuw</button></div>
    ${st.routines.length ? `<div class="list">${st.routines.map(r => `
      <div class="row" data-routine="${r.id}" role="button" tabindex="0">
        <span class="ic" style="--c:var(--orange)">${icon.dumbbell}</span>
        <div class="main"><div class="title">${esc(r.name)}</div><div class="sub">${r.exercises.length} oefening${r.exercises.length === 1 ? '' : 'en'} · ${esc(r.exercises.map(e => e.name).join(', '))}</div></div>
        <button class="pill-btn tinted go-sm" style="--c:var(--orange)" data-startroutine="${r.id}">Start</button></div>`).join('')}</div>`
      : `<div class="list"><button class="row" data-newroutine style="--inset:16px"><div class="main"><div class="title">Maak je eerste schema</div><div class="sub">Bijv. Push, Pull, Legs. Daarna start je een training met één tik.</div></div>${icon.chev}</button></div>`}`}

    ${recordsHtml(type)}

    <div class="section-title">Geschiedenis</div>
    ${hist.length ? `<div class="list">${hist.map(w => `
      <button class="row" data-w="${w.id}">
        <span class="ic" style="--c:${c}">${run ? icon.run : icon.dumbbell}</span>
        <div class="main"><div class="title">${esc(w.title)}</div>
        <div class="sub">${run ? `${String(w.km).replace('.', ',')} km · ${S.fmtMin(w.min)}` : `${w.exercises.length} oefening${w.exercises.length === 1 ? '' : 'en'} · ${(n => n + (n === 1 ? ' set' : ' sets'))(w.exercises.reduce((a, e) => a + e.sets.length, 0))}`}</div></div>
        <span class="trail">${S.relDay(w.date)} ${icon.chev}</span></button>`).join('')}</div>`
      : `<div class="list"><div class="empty"><span class="em">${run ? '👟' : '🏋️'}</span>Nog geen ${run ? 'runs' : 'trainingen'}. Log je eerste en zie hier je voortgang.</div></div>`}`;
}

const nl = n => String(Math.round(n * 10) / 10).replace('.', ',');
const paceTxt = p => `${Math.floor(p)}:${String(Math.round((p % 1) * 60) % 60).padStart(2, '0')}`;
function recordsHtml(type) {
  const r = S.records();
  const lifts = Object.values(r.lift).sort((a, b) => b.kg - a.kg).slice(0, 6);
  const cards = [
    ...(type === 'run' ? [] : lifts).map(l => ({ k: l.name, v: `${nl(l.kg)}<small>kg × ${l.reps}</small>`, d: l.date, c: 'var(--orange)' })),
    type !== 'gym' && r.longest && { k: 'Langste loop', v: `${nl(r.longest.km)}<small>km</small>`, d: r.longest.date, c: 'var(--pink)' },
    type !== 'gym' && r.pace && { k: 'Snelste tempo', v: `${paceTxt(S.paceOf(r.pace))}<small>/km</small>`, d: r.pace.date, c: 'var(--pink)' },
    type !== 'gym' && r.fiveK && { k: '5 km', v: `${paceTxt(S.paceOf(r.fiveK) * 5)}<small>min</small>`, d: r.fiveK.date, c: 'var(--pink)' },
  ].filter(Boolean);
  if (!cards.length) return '';
  return `<div class="section-title">Records 🏆</div>
    <div class="rec-row">${cards.map(c => `<div class="rec" style="--c:${c.c}"><div class="k">${esc(c.k)}</div><div class="v">${c.v}</div><div class="d">${esc(S.shortDate(c.d))}</div></div>`).join('')}</div>`;
}

const DAGNAMEN = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag'];
function rooster() {
  const st = S.get(), t = S.today();
  const cat = ui.rcat || 'school', work = cat === 'work';
  const tt = st.timetable.filter(l => (l.cat || 'school') === cat);
  const days = [0, 1, 2, 3, 4, 5, 6].filter(d => d < 5 || tt.some(l => l.day === d) || work);
  const colorOf = l => (work ? S.subject(l.subjectId)?.color : S.subject('school')?.color) || 'var(--indigo)';
  const offs = st.ttOff.filter(o => (o.cat || 'school') === cat && o.to >= t).sort((a, b) => a.from.localeCompare(b.from));
  const nowOff = S.isOffDay(t, cat);
  const mins = tt.reduce((a, l) => { const [h1, m1] = l.start.split(':').map(Number), [h2, m2] = l.end.split(':').map(Number); return a + (h2 * 60 + m2 - h1 * 60 - m1); }, 0);
  const een = work ? 'dienst' : 'les', veel = work ? 'diensten' : 'lessen';
  return `
    <div class="seg hb-seg rooster-seg">${[['school', '📚 School'], ['work', '💼 Werk']].map(([k, l]) => `<button class="${cat === k ? 'on' : ''}" data-rcat="${k}">${l}</button>`).join('')}</div>
    ${tt.length ? `<p class="foot-note" style="margin:2px 4px 6px">${tt.length} ${tt.length === 1 ? een : veel} per week · ${S.hours1(mins)} uur. Je rooster staat elke week vanzelf in je agenda.${nowOff ? ` Nu vrij: ${esc(nowOff.name)} 🌴` : ''}</p>`
      : `<div class="list mt"><div class="empty"><span class="em">${work ? '💼' : '🗓️'}</span>${work ? 'Zet je vaste werktijden hier één keer neer. Daarna staan ze elke week vanzelf in je agenda en op Vandaag.' : 'Zet je lessen hier één keer neer. Daarna staan ze elke week vanzelf in je agenda en op Vandaag.'}</div></div>`}
    ${days.map(d => {
      const ls = tt.filter(l => l.day === d).sort((a, b) => a.start.localeCompare(b.start));
      return `<div class="section-title">${DAGNAMEN[d]} <button class="link" data-newles="${d}">+ ${work ? 'Dienst' : 'Les'}</button></div>
        ${ls.length ? `<div class="list">${ls.map(l => `
          <button class="row les-row" data-les="${l.id}" style="--inset:16px">
            <span class="les-time">${l.start}<small>${l.end}</small></span>
            <span class="ev-bar" style="--c:${colorOf(l)}"></span>
            <div class="main"><div class="title">${esc(l.title)}</div>${l.room || (work && S.subject(l.subjectId)) ? `<div class="sub">${esc([l.room, work ? S.subject(l.subjectId)?.name : ''].filter(Boolean).join(' · '))}</div>` : ''}</div>${icon.chev}</button>`).join('')}</div>`
          : `<div class="list"><button class="row empty-row" data-newles="${d}" style="--inset:16px"><div class="main muted">${work ? 'Vrij' : 'Geen lessen'}</div></button></div>`}`;
    }).join('')}
    <div class="section-title">${work ? 'Vrij & vakantie' : 'Vakanties & vrije dagen'} <button class="link" data-newoff>Nieuw</button></div>
    ${offs.length ? `<div class="list">${offs.map(o => `
      <button class="row" data-off="${o.id}" style="--inset:16px"><span class="ic" style="--c:var(--green)">🌴</span>
        <div class="main"><div class="title">${esc(o.name)}</div><div class="sub">${esc(S.shortDate(o.from))}${o.to !== o.from ? ` t/m ${esc(S.shortDate(o.to))}` : ''}</div></div>${icon.chev}</button>`).join('')}</div>`
      : `<div class="list"><div class="empty">${work ? 'Geen vrije periodes. Een losse dienst die niet doorgaat zet je uit door erop te tikken in je agenda.' : 'Geen vakanties gepland. Een losse les die uitvalt zet je uit door erop te tikken in je agenda.'}</div></div>`}`;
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
        <div class="sub">${h.perWeek ? `${h.perWeek}× per week · ${S.habitWeekCount(h.id)}/${h.perWeek} gehaald${sk ? ` · 🔥 ${sk} ${sk === 1 ? 'week' : 'weken'}` : ''}` : `${h.days.length === 7 ? 'Elke dag' : h.days.map(d => DAYS[d]).join(' ')}${sk ? ` · 🔥 ${sk}` : ''}`}</div>
        <div style="display:flex;gap:4px;margin-top:6px">${last7.map(d => `<i style="width:16px;height:6px;border-radius:3px;background:${S.habitDone(d, h.id) ? 'var(--green)' : h.perWeek || h.days.includes(S.dow(d)) ? 'var(--fill)' : 'transparent'}"></i>`).join('')}</div></div>
        ${icon.chev}</button>`;
    }).join('')}</div>` : `<div class="list"><div class="empty">Nog geen gewoontes.</div></div>`}
    <p class="foot-note">Afvinken doe je op Vandaag.</p>`;
}

export function render(root) {
  root.innerHTML = `
    <header class="head"><div><div class="eyebrow">School, focus & sport</div><h1>Doelen</h1></div></header>
    ${segmented([['study', 'Focus'], ['rooster', 'Rooster'], ['sport', 'Sport'], ['habits', 'Gewoontes']], ui.tab, 'tab')}
    ${ui.tab === 'study' ? study() : ui.tab === 'rooster' ? rooster() : ui.tab === 'sport' ? sport() : habits()}`;

  root.onclick = e => {
    const t = e.target, st = S.get();
    const sseg = t.closest('[data-seg="stype"] [data-segval]'); if (sseg) { ui.stype = sseg.dataset.segval; return render(root); }
    const seg = t.closest('[data-segval]'); if (seg) { ui.tab = seg.dataset.segval; return render(root); }
    if (t.closest('[data-focus]')) return openFocus();
    const sp = t.closest('[data-steps]'); if (sp) return stepsSheet(sp.dataset.steps);
    if (t.closest('[data-stepgoal]')) return stepGoalSheet();
    const rc = t.closest('[data-rcat]'); if (rc) { ui.rcat = rc.dataset.rcat; return render(root); }
    const nl = t.closest('[data-newles]'); if (nl) return lessonSheet(null, +nl.dataset.newles, ui.rcat || 'school');
    const ls = t.closest('[data-les]'); if (ls) return lessonSheet(st.timetable.find(x => x.id === ls.dataset.les));
    if (t.closest('[data-newoff]')) return offSheet(null, ui.rcat || 'school');
    const of = t.closest('[data-off]'); if (of) return offSheet(st.ttOff.find(x => x.id === of.dataset.off));
    const dt = t.closest('[data-dltoggle]'); if (dt) { e.stopPropagation(); return S.toggleDeadline(dt.dataset.dltoggle); }
    const bk = t.closest('[data-blocks]'); if (bk) { e.stopPropagation(); return blockSheet(st.deadlines.find(x => x.id === bk.dataset.blocks)); }
    const dl = t.closest('[data-dl]'); if (dl) return deadlineSheet(st.deadlines.find(x => x.id === dl.dataset.dl));
    if (t.closest('[data-newdl]')) return deadlineSheet();
    if (t.closest('[data-newsubj]')) return subjectSheet();
    const sj = t.closest('[data-subj]'); if (sj) return subjectSheet(st.subjects.find(s => s.id === sj.dataset.subj));
        const sr = t.closest('[data-startroutine]'); if (sr) { e.stopPropagation(); return gymSheet({ routine: st.routines.find(x => x.id === sr.dataset.startroutine) }); }
    const ro = t.closest('[data-routine]'); if (ro) return routineSheet(st.routines.find(x => x.id === ro.dataset.routine));
    if (t.closest('[data-newroutine]')) return routineSheet();
    if (t.closest('[data-gym]')) return gymSheet();
    const rn = t.closest('[data-routenew]'); if (rn) return routeSheet(rn.dataset.routenew);
    const rr = t.closest('[data-route]'); if (rr) return savedRouteSheet(findRoute(rr.dataset.route));
    if (t.closest('[data-run]')) return runSheet();
    if (t.closest('[data-sportgoal]')) return goalSheet();
    if (t.closest('[data-runplan]') || t.closest('[data-runplanmenu]')) return runPlanSheet();
    const ri = t.closest('[data-runitem]'); if (ri) { const it = S.findItem(ri.dataset.runitem); if (it) return itemSheet({ item: it }); }
    const w = t.closest('[data-w]'); if (w) return workoutDetail(st.workouts.find(x => x.id === w.dataset.w));
    if (t.closest('[data-newhabit]')) return habitSheet();
    const h = t.closest('[data-habit]'); if (h) return habitSheet(st.habits.find(x => x.id === h.dataset.habit));
  };
}
