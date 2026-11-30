import * as S from '../store.js';
import { esc, icon, checkbox, ring } from '../ui.js';
import { itemSheet, checkinSheet, habitSheet, deadlineSheet, blockSheet } from '../sheets.js';
import { openFocus } from '../focus.js';
import { swipeWrap, bindSwipe, quickBar, bindQuick, toggleWithUndo, doExport, backupDue } from '../ux.js';
import { showLater } from './agenda.js';
import { planDaySheet, cleanupSheet, reviewSheet, reviewDue, bdaySheet, bdayLine, inDaysTxt } from '../extras.js';
import { searchSheet, listsSheet, openListCount, eveningSheet, eveningDue } from '../more.js';
import { emojiFor, rings, dayTimeline, workload, bindHabitHold, hold } from '../polish.js';
import { toast } from '../ui.js';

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
    it.time ? `${it.time}${it.end ? '–' + it.end : ''}` : '',
    opts.showDate && it.date ? S.relDay(it.date) : '',
    isOver && !opts.showDate ? `Te laat · ${S.relDay(it.date)}` : '',
    it.room ? it.room : '',
    it.small && !it.done ? '🌱 klein' : '',
    subj && (!it.lesson || it.work) ? subj.name : '',
    it.subs?.length ? `☑️ ${it.subs.filter(x => x.done).length}/${it.subs.length}` : '',
    it.hw ? `📚 voor ${it.hw}` : '',
    it.seriesId ? '🔁' : '',
  ].filter(Boolean).join(' · ');
  let html;
  if (it.kind === 'event') {
    html = `<button class="row" data-edit="${it.id}" style="--inset:16px">
      <span class="ev-bar" style="--c:${it.work && subj ? subj.color : a.color}"></span>
      <div class="main"><div class="title">${(e => e ? `<span class="t-em">${e}</span>` : '')(emojiFor(it.title))}${esc(it.title)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>
      <span class="tag" style="--c:${it.work && subj ? subj.color : a.color}">${it.lesson ? (it.work ? 'Werk' : 'Les') : 'Afspraak'}</span></button>`;
  } else html = `<div class="row ${it.done ? 'done' : ''} ${isOver ? 'overdue' : ''} ${S.isRecent(it.id) ? 'pop' : ''}" data-edit="${it.id}" role="button" tabindex="0">
    <button data-toggle="${it.id}" aria-label="${it.done ? 'Markeer als open' : 'Afvinken'}">${checkbox(it.done, a.color)}</button>
    <div class="main"><div class="title">${(e => e ? `<span class="t-em">${e}</span>` : '')(emojiFor(it.title))}${esc(it.title)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>
    ${it.star && !it.done ? `<span class="star-ic" aria-label="Belangrijk">★</span>` : `<span class="dot" style="--c:${a.color}"></span>`}
  </div>`;
  return opts.swipe === false || it.lesson ? html : swipeWrap(it, html);
}

const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const endMin = i => i.end ? toMin(i.end) : toMin(i.time) + (i.kind === 'event' ? 60 : 30);
const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const inMin = n => n < 60 ? `${n} min` : `${Math.floor(n / 60)} u${n % 60 ? ' ' + (n % 60) + ' min' : ''}`;

// "Nu / straks": wat loopt er, wat komt eraan, of anders: wat is de volgende stap.
function nowNext(d, tasks) {
  const n = new Date(), nm = n.getHours() * 60 + n.getMinutes();
  const timed = S.itemsOn(d).filter(i => i.time && !i.done);
  const cur = timed.find(i => toMin(i.time) <= nm && endMin(i) > nm);
  const next = timed.filter(i => toMin(i.time) > nm && i !== cur).sort((a, b) => toMin(a.time) - toMin(b.time))[0];
  const rowOf = (lbl, it, sub, cls = '') => {
    const c = (S.AREAS[it.area] || S.AREAS.plan).color;
    return `<button class="nn ${cls}" data-edit="${it.id}" style="--c:${c}"><span class="lbl">${lbl}</span>
      <span class="main"><b>${esc(it.title)}</b><span>${esc(sub)}</span></span>${icon.chev}</button>`;
  };
  const parts = [];
  if (cur) parts.push(rowOf('Nu', cur, `tot ${hhmm(endMin(cur))} · nog ${inMin(endMin(cur) - nm)}`, 'live'));
  if (next) parts.push(rowOf('Straks', next, `${next.time}${next.end ? '–' + next.end : ''} · over ${inMin(toMin(next.time) - nm)}`));
  if (!parts.length) {
    const step = tasks.find(i => !i.done && !i.time);
    if (step) parts.push(rowOf('Volgende', step, 'Begin klein, 5 minuten is genoeg'));
  }
  nowNext.shown = [cur, next].filter(Boolean).map(i => i.id);
  return parts.length ? `<section class="nownext glass">${parts.join('')}</section>` : '';
}

// deadlines die eraan komen (komende 7 dagen)
function countdown(d) {
  const dls = S.get().deadlines.filter(x => !x.done && S.diffDays(d, x.date) <= 7).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  if (!dls.length) return '';
  return `<section class="countdown">${dls.map(x => {
    const n = S.diffDays(d, x.date), s = S.subject(x.subjectId);
    const bl = S.blocksOf(x.id), bd = bl.filter(b => b.done).length;
    return `<button class="cd ${n <= 1 ? 'hot' : ''}" data-dlopen="${x.id}" style="--c:${s?.color || 'var(--indigo)'}">
      <span class="n"><b>${n < 0 ? '!' : n}</b><small>${n < 0 ? 'te laat' : n === 1 ? 'dag' : 'dagen'}</small></span>
      <span class="main"><b>${esc(x.title)}</b><span>${bl.length ? `${bd}/${bl.length} blokjes gedaan` : n >= 1 ? 'Tik om studieblokjes te plannen' : n === 0 ? 'Vandaag inleveren' : 'Deadline voorbij'}</span></span>
      ${bl.length ? `<span class="bar"><i style="width:${Math.round(bd / bl.length * 100)}%"></i></span>` : ''}</button>`;
  }).join('')}</section>`;
}

const ui = { showDone: false };

export function render(root) {
  const st = S.get();
  const d = S.today();
  const ci = st.checkins[d];
  const ds = S.dayStatus(d);
  const items = S.itemsOn(d);
  const events = items.filter(i => i.kind === 'event');
  const tasks = items.filter(i => i.kind === 'task');
  const late = S.overdue();
  const energy = ci?.energy || 3;
  const heavy = i => i.area === 'study' || i.area === 'work';
  const rank = i => energy <= 2 ? (i.small ? 0 : 1) : energy >= 4 ? (i.small ? 1 : heavy(i) ? 0 : 0.5) : 0;
  const allOpen = [...late, ...tasks.filter(t => !t.done)].map((t, n) => [t, n]).sort((a, b) => (b[0].star ? 1 : 0) - (a[0].star ? 1 : 0) || rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]);
  const openTasks = allOpen.filter(t => !(t.evening && t.date === d));
  const eveTasks = allOpen.filter(t => t.evening && t.date === d);
  const energyTip = openTasks.length > 1 && ci ? (energy <= 2 ? (openTasks.some(i => i.small) ? 'Weinig energie: begin met iets kleins 🌱' : 'Weinig energie: kies één ding en doe 5 minuten 🌱') : energy >= 4 && openTasks.some(heavy) ? 'Veel energie: pak eerst het zware werk 💪' : '') : '';
  const unplanned = tasks.filter(i => !i.done && !i.time).length;
  const review = reviewDue();
  const bdays = S.upcomingBdays(3);
  const doneTasks = tasks.filter(t => t.done);
  const habits = S.habitsOn(d);
  const due = S.habitsDue(d);
  const hDone = due.filter(h => S.habitDone(d, h.id)).length;
  const studied = S.studyMinutes(d, d);
  const focusGoal = st.settings.focusGoal || 60;
  const totalAll = ds.total + due.length;
  const doneAll = ds.done + hDone;
  const pct = totalAll ? doneAll / totalAll : 0;
  const nn = nowNext(d, openTasks);
  const nm = new Date().getHours() * 60 + new Date().getMinutes();
  // afspraken die al voorbij zijn of al in Nu/Straks staan niet nog eens tonen
  const restEvents = events.filter(e => !nowNext.shown.includes(e.id) && !(e.time && endMin(e) <= nm));
  const laterN = S.undated().filter(i => !i.done).length;

  root.innerHTML = `
    <header class="head">
      <div><div class="eyebrow">${esc(S.longDate(d))}</div><h1>Vandaag</h1></div>
      <div class="actions"><button class="circle-btn" data-search aria-label="Zoeken">${icon.search}</button><button class="circle-btn solid" data-add aria-label="Toevoegen">${icon.plus}</button></div>
    </header>

    ${quickBar()}

    ${!ci && checkinOpen() ? `
      <section class="hero morning">
        <div class="sun"></div>
        <h2>${greeting()}, ${esc(st.settings.name)} 👋</h2>
        <p>Check even in: hoe heb je geslapen en hoeveel energie heb je vandaag?</p>
        <button class="pill-btn" data-checkin>Check-in doen</button>
      </section>` : `
      <section class="card summary">
        ${rings([{ p: ds.total ? ds.done / ds.total : 0, c: 'var(--blue)' }, { p: due.length ? hDone / due.length : 0, c: 'var(--green)' }, { p: studied / focusGoal, c: 'var(--indigo)' }])}
        <div class="stats">
          <div class="mini"><div class="k"><i class="kd" style="--c:var(--blue)"></i>Taken</div><div class="v">${ds.done}/${ds.total}</div></div>
          <div class="mini"><div class="k"><i class="kd" style="--c:var(--green)"></i>Gewoontes</div><div class="v">${hDone}/${due.length}</div></div>
          <div class="mini"><div class="k"><i class="kd" style="--c:var(--indigo)"></i>Focus</div><div class="v">${S.fmtMin(studied)}<small> / ${S.fmtMin(focusGoal)}</small></div></div>
          <div class="mini"><div class="k">Slaap</div><div class="v">${ci ? String(ci.sleep).replace('.', ',') + 'u ' + (ENERGY[ci.energy] || '🙂') : '–'}</div></div>
        </div>
      </section>`}

    ${nn}
    ${workload(d)}
    ${bdays.length ? `<section class="soft-card bday"><span class="e">🎂</span><div class="main">${bdays.map(b => `<button data-bd="${b.id}">${b.inDays === 0 ? `<b>${esc(bdayLine(b))} vandaag!</b>` : `<span>${esc(b.name)} ${inDaysTxt(b.inDays)} jarig${b.age ? ` (${b.age})` : ''}</span>`}</button>`).join('')}</div></section>` : ''}
    ${eveningDue() ? `<button class="soft-card evening" data-evening><span class="e">🌙</span><div class="main"><b>Dag afsluiten</b><span>${openTasks.length ? `${openTasks.length} open ${openTasks.length === 1 ? 'taak' : 'taken'} · ` : ''}zet morgen alvast klaar</span></div>${icon.chev}</button>` : ''}
    ${review ? `<button class="soft-card review" data-review><span class="e">📊</span><div class="main"><b>${S.dow(d) === 6 ? 'Je week in het kort' : 'Terugblik op vorige week'}</b><span>Kijk terug en zet volgende week klaar</span></div>${icon.chev}</button>` : ''}
    ${late.length ? `<button class="soft-card cleanup" data-cleanup><span class="e">🧹</span><div class="main"><b>${late.length} ${late.length === 1 ? 'taak' : 'taken'} van eerder</b><span>Even opruimen: vandaag, later of weg</span></div>${icon.chev}</button>` : ''}
    ${countdown(d)}

    <div class="section-title">Gewoontes ${ds.complete ? '<small>Dag voltooid 🎉</small>' : due.length ? `<small>${hDone}/${due.length}</small>` : ''}</div>
    <div class="habits">
      ${habits.map(h => `<button class="habit ${S.habitDone(d, h.id) ? 'on' : ''} ${S.isRecent('h' + h.id) ? 'pop' : ''}" data-habit="${h.id}">
        <span class="e">${h.emoji}</span><span class="n">${esc(h.title)}</span>${h.perWeek ? `<span class="pw">${S.habitWeekCount(h.id)}/${h.perWeek} deze week</span>` : ''}</button>`).join('')}
      <button class="habit add" data-newhabit><span class="e" style="background:none">${icon.plus}</span><span class="n">Nieuwe</span></button>
    </div>

    <button class="focus-card" data-focus style="margin-top:22px">
      <span class="ic">${icon.timer}</span>
      <div><div class="t">${st.focus ? (st.focus.break ? 'Pauze loopt…' : 'Focus loopt…') : 'Focussessie'}</div><div class="s">${studied ? `${S.fmtMin(studied)} gefocust vandaag` : 'Kies een project en een tijd'}</div></div>
      <span class="go">${st.focus ? 'Open' : 'Start'}</span>
    </button>

    ${dayTimeline(d)}

    <div class="section-title">Taken <span class="links">${unplanned ? '<button class="link" data-planday>Plan mijn dag</button>' : ''}<button class="link" data-add>Nieuw</button></span></div>
    ${energyTip ? `<p class="energy-tip">${energyTip}</p>` : ''}
    ${openTasks.length ? `<div class="list">${openTasks.map(t => itemRow(t)).join('')}</div>`
      : `<div class="list"><div class="empty"><span class="em">${doneTasks.length ? '✨' : '🌿'}</span>${doneTasks.length ? 'Alles van vandaag is af. Lekker bezig!' : 'Geen taken voor vandaag.<br>Typ hierboven of tik op + om iets toe te voegen.'}</div></div>`}
    ${eveTasks.length ? `<div class="section-title">Vanavond 🌙</div><div class="list">${eveTasks.map(t => itemRow(t)).join('')}</div>` : ''}
    ${doneTasks.length ? `
      <button class="done-toggle ${ui.showDone ? 'open' : ''}" data-showdone aria-expanded="${ui.showDone}">${icon.check}<span>${doneTasks.length} afgerond</span>${icon.chev}</button>
      ${ui.showDone ? `<div class="list done-list">${doneTasks.map(t => itemRow(t)).join('')}</div>` : ''}` : ''}
    <button class="later-link" data-lists>${icon.list}<span>Lijstjes${(n => n ? ` · ${n} open` : '')(openListCount())}</span>${icon.chev}</button>
    ${laterN ? `<button class="later-link" data-later>${icon.inbox}<span>${laterN} ${laterN === 1 ? 'ding' : 'dingen'} voor later</span>${icon.chev}</button>` : ''}
    ${backupDue() ? `<section class="backup-nudge"><span class="e">💾</span><div class="main"><b>Tijd voor een back-up</b><span>${st.settings.lastBackup ? 'Laatste: ' + esc(S.relDay(st.settings.lastBackup).toLowerCase()) : 'Je hebt nog nooit een back-up gemaakt'}</span></div><button class="pill-btn tinted" style="--c:var(--blue)" data-backup>Maak</button><button class="x" data-backupx aria-label="Later herinneren">${icon.x}</button></section>` : ''}
    <p class="foot-note center hint">Veeg een taak naar rechts om af te vinken, naar links voor morgen of verwijderen.</p>
  `;

  bindQuick(root);
  bindSwipe(root);

  root.onclick = e => {
    const t = e.target;
    const tog = t.closest('[data-toggle]');
    if (tog) { e.stopPropagation(); toggleWithUndo(tog.dataset.toggle); return; }
    if (t.closest('[data-quick]')) return;
    if (t.closest('[data-add]')) return itemSheet({ date: d });
    if (t.closest('[data-checkin]')) return checkinOpen() ? checkinSheet(afterCheckin) : render(root);
    if (t.closest('[data-focus]')) return openFocus();
    const dlo = t.closest('[data-dlopen]');
    if (dlo) { const x = S.get().deadlines.find(y => y.id === dlo.dataset.dlopen); if (x) return S.blocksOf(x.id).length || S.diffDays(d, x.date) < 1 ? deadlineSheet(x) : blockSheet(x); }
    const bdb = t.closest('[data-bd]'); if (bdb) return bdaySheet(S.get().birthdays.find(b => b.id === bdb.dataset.bd));
    if (t.closest('[data-planday]')) return planDaySheet();
    if (t.closest('[data-search]')) return searchSheet();
    if (t.closest('[data-lists]')) return listsSheet();
    if (t.closest('[data-evening]')) return eveningSheet();
    if (t.closest('[data-cleanup]')) return cleanupSheet();
    if (t.closest('[data-review]')) return reviewSheet();
    if (t.closest('[data-later]')) { showLater(); return document.querySelector('[data-tab=agenda]')?.click(); }
    if (t.closest('[data-backup]')) return doExport();
    if (t.closest('[data-backupx]')) return S.update(s => { s.seen.backupSnooze = d; });
    if (t.closest('[data-showdone]')) { ui.showDone = !ui.showDone; return render(root); }
    const hb = t.closest('[data-habit]');
    if (hb) { if (Date.now() - hold.at < 800) return; hb.classList.remove('nudge'); void hb.offsetWidth; hb.classList.add('nudge'); return toast('Houd even vast om af te vinken', '👆'); }
    if (t.closest('[data-newhabit]')) return habitSheet();
    const ed = t.closest('[data-edit]');
    if (ed) { const it = S.findItem(ed.dataset.edit); if (it) itemSheet({ item: it }); }
  };
  bindHabitHold(root, d);
}

// na de check-in meteen oude taken opruimen (zoals de ochtendreview in Things)
const afterCheckin = () => { if (S.overdue().length) setTimeout(cleanupSheet, 500); };

export function maybeAutoCheckin() {
  const st = S.get(), d = S.today();
  if (checkinOpen() && !st.checkins[d] && st.seen.autoCheckin !== d) {
    S.update(s => { s.seen.autoCheckin = d; });
    setTimeout(() => checkinSheet(afterCheckin), 450);
  }
}
