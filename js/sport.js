// Inzichten (slaap/energie tegenover wat je af krijgt) en sport-uitbreidingen:
// maanddoelen, hardloopschema's en fitness-volume.
import * as S from './store.js';
import { esc, icon, sheet, toast, confirmSheet, $, $$ } from './ui.js';

const nl1 = n => String(Math.round(n * 10) / 10).replace('.', ',');
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;

// ================= inzichten =================
function dayStats(d) {
  const st = S.get();
  return {
    d,
    sleep: st.checkins[d]?.sleep, energy: st.checkins[d]?.energy,
    tasks: st.items.filter(i => i.done && i.doneAt && S.iso(new Date(i.doneAt)) === d).length,
    focus: S.studyMinutes(d, d),
    sport: S.workoutsIn(d, d).length,
    habits: (st.habitLog[d] || []).length,
  };
}
const MIN_DAYS = 14;
export function insightsHtml() {
  const st = S.get(), t = S.today();
  const days = Array.from({ length: 60 }, (_, i) => S.addDays(t, -i - 1)).filter(d => d >= (st.created || '0000'));
  const ds = days.map(dayStats), withCi = ds.filter(x => x.sleep != null);
  if (withCi.length < MIN_DAYS) {
    const n = withCi.length;
    return `<section class="card insight-empty"><span class="e">🔎</span><div><b>Inzichten komen eraan</b>
      <p>Na ${MIN_DAYS} dagen check-in zie je hier wat jou helpt: hoeveel je af krijgt na goed slapen, met veel energie of na het sporten.</p>
      <div class="progress" style="--c:var(--indigo)"><i style="width:${n / MIN_DAYS * 100}%"></i></div><small>${n} van ${MIN_DAYS} dagen</small></div></section>`;
  }
  const out = [];
  const cmp = (emoji, text, a, b, la, lb, unit) => {
    const m = Math.max(a, b, 0.01);
    out.push(`<div class="ins"><div class="ins-t"><span class="e">${emoji}</span><span>${text}</span></div>
      <div class="ins-bars"><div><span>${la}</span><i style="width:${a / m * 100}%"></i><b>${unit(a)}</b></div><div class="b"><span>${lb}</span><i style="width:${b / m * 100}%"></i><b>${unit(b)}</b></div></div></div>`);
  };
  const tk = n => nl1(n);
  const fm = n => S.fmtMin(Math.round(n));
  const prod = x => x.tasks + x.focus / 30; // taak ≈ half uur focus
  // slaap
  const good = withCi.filter(x => x.sleep >= 7.5), short = withCi.filter(x => x.sleep < 7);
  if (good.length >= 3 && short.length >= 3) {
    const useFocus = avg(good.map(x => x.focus)) + avg(short.map(x => x.focus)) > 30;
    const met = x => useFocus ? x.focus : x.tasks;
    const a = avg(good.map(met)), b = avg(short.map(met)), diff = b > 0 ? Math.round((a / b - 1) * 100) : null;
    const wat = useFocus ? 'focus je' : 'vink je af';
    cmp('😴', a > b && (diff == null || diff > 150) ? `Na een goede nacht ${wat} <b>veel meer</b> dan na een korte nacht.` : diff >= 10 ? `Na een goede nacht ${wat} <b>${diff}% meer</b>.` : diff <= -10 ? `Gek genoeg doe je na een korte nacht juist meer. Let wel op dat je niet uitput.` : `Slaap maakt bij jou weinig verschil in wat je af krijgt.`,
      a, b,
      '≥ 7,5 uur', '< 7 uur', useFocus ? fm : n => tk(n) + ' taken');
  }
  // energie
  const hi = withCi.filter(x => x.energy >= 4), lo = withCi.filter(x => x.energy <= 2);
  if (hi.length >= 3 && lo.length >= 3) {
    const a = avg(hi.map(x => x.tasks)), b = avg(lo.map(x => x.tasks));
    cmp('⚡', a > b * 1.15 ? `Op dagen met veel energie vink je gemiddeld <b>${tk(a)}</b> taken af, tegen ${tk(b)} als je moe bent.` : `Ook met weinig energie blijf je lekker doorgaan. Kleine taken helpen dan.`, a, b, 'Veel energie', 'Weinig', n => tk(n) + ' taken');
  }
  // sport -> energie de dag erna
  const after = withCi.filter(x => S.workoutsIn(S.addDays(x.d, -1), S.addDays(x.d, -1)).length), noAfter = withCi.filter(x => !S.workoutsIn(S.addDays(x.d, -1), S.addDays(x.d, -1)).length);
  if (after.length >= 3 && noAfter.length >= 3) {
    const a = avg(after.map(x => x.energy)), b = avg(noAfter.map(x => x.energy));
    cmp('🏃', a > b + 0.2 ? `Na een training heb je de dag erna <b>meer energie</b>.` : a < b - 0.2 ? `De dag na een training ben je wat vermoeider. Plan dan iets lichters.` : `Sporten kost je geen energie voor de dag erna. Mooi!`, a, b, 'Na sport', 'Zonder', n => nl1(n) + '/5');
  }
  // beste dag voor focus
  const byDow = Array.from({ length: 7 }, (_, w) => avg(ds.filter(x => S.dow(x.d) === w).map(x => x.focus)));
  const totalF = ds.reduce((a, x) => a + x.focus, 0);
  let best = '';
  if (totalF >= 120) {
    const w = byDow.indexOf(Math.max(...byDow));
    best = `<div class="ins"><div class="ins-t"><span class="e">🎯</span><span>Je focust het best op <b>${S.dayName(S.addDays(S.weekStart(t), w)).toLowerCase()}</b>. Plan zware dingen daar.</span></div>
      <div class="ins-dow">${byDow.map((v, i) => `<div class="${i === w ? 'on' : ''}"><i style="height:${Math.max(4, v / Math.max(...byDow, 1) * 100)}%"></i><span>${'mdwdvzz'[i]}</span></div>`).join('')}</div></div>`;
  }
  // slaaptrend
  const l7 = withCi.filter(x => x.d >= S.addDays(t, -7)), p7 = withCi.filter(x => x.d < S.addDays(t, -7) && x.d >= S.addDays(t, -14));
  let trend = '';
  if (l7.length >= 4 && p7.length >= 4) {
    const a = avg(l7.map(x => x.sleep)), b = avg(p7.map(x => x.sleep));
    if (Math.abs(a - b) >= 0.3) trend = `<div class="ins"><div class="ins-t"><span class="e">${a > b ? '🌙' : '⏰'}</span><span>Je slaapt deze week gemiddeld <b>${nl1(Math.abs(a - b))} uur ${a > b ? 'meer' : 'minder'}</b> dan vorige week (${nl1(a)} uur).</span></div></div>`;
  }
  const all = [...out, best, trend].filter(Boolean);
  return all.length ? `<section class="card insights">${all.join('')}<p class="ins-note">Op basis van ${withCi.length} dagen check-in.</p></section>`
    : `<section class="card insight-empty"><span class="e">🔎</span><div><b>Nog geen duidelijke patronen</b><p>Je dagen lijken veel op elkaar. Blijf inchecken, dan zie je hier vanzelf wat werkt.</p></div></section>`;
}

// ================= maanddoelen =================
export function goalsCard() {
  const st = S.get(), t = S.today(), g = st.settings.sportGoals;
  const m0 = t.slice(0, 8) + '01', d = S.parse(t), dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const wk = S.workoutsIn(m0, t), km = wk.filter(w => w.type === 'run').reduce((a, w) => a + (+w.km || 0), 0);
  const maand = S.monthName(t);
  if (!g) return `<button class="soft-card goal-cta mt" data-sportgoal><span class="e">🎯</span><div class="main"><b>Stel een maanddoel</b><span>Bijv. 12 trainingen en 40 km in ${maand}</span></div>${icon.chev}</button>`;
  const exp = d.getDate() / dim;
  const bar = (lbl, v, goal, unit, c) => {
    if (!goal) return '';
    const p = Math.min(1, v / goal), ok = v >= goal * exp - 0.01;
    return `<div class="g-row"><div class="g-top"><span>${lbl}</span><b>${unit(v)} <small>/ ${unit(goal)}</small></b></div>
      <div class="g-bar" style="--c:${c}"><i style="width:${p * 100}%"></i><em style="left:${exp * 100}%"></em></div>
      <small class="g-sub">${v >= goal ? 'Doel gehaald! 🎉' : ok ? 'Op schema 👍' : `Nog ${unit(goal - v)} te gaan`}</small></div>`;
  };
  return `<section class="card mt sport-goals" data-sportgoal role="button" tabindex="0">
    <div class="chart-head"><div><div class="k">Doelen ${maand}</div></div><span class="k">${dim === d.getDate() ? 'Laatste dag' : dim - d.getDate() === 1 ? 'Nog 1 dag' : `Nog ${dim - d.getDate()} dagen`} ${icon.chev}</span></div>
    ${bar('Trainingen', wk.length, g.workouts, n => String(Math.round(n)), 'var(--orange)')}
    ${bar('Hardlopen', km, g.km, n => nl1(n) + ' km', 'var(--pink)')}
  </section>`;
}
export function goalSheet() {
  const g = { workouts: 12, km: 0, ...S.get().settings.sportGoals };
  sheet({
    title: 'Maanddoel', right: 'Bewaar',
    body: `<div class="form-group">
        <label class="field"><span>Trainingen per maand</span><input type="number" inputmode="numeric" id="gw" value="${g.workouts || ''}" placeholder="0" min="0" max="60"></label>
        <label class="field"><span>Kilometers hardlopen</span><input type="number" inputmode="decimal" id="gk" value="${g.km || ''}" placeholder="0" min="0" max="1000"></label>
      </div>
      <p class="foot-note">Telt fitness en hardlopen samen. Laat een veld leeg als je daar geen doel voor wilt. Het streepje in de balk laat zien waar je nu zou moeten zijn.</p>
      ${S.get().settings.sportGoals ? `<button class="pill-btn full tinted" style="--c:var(--red)" data-goff>Geen maanddoel</button>` : ''}`,
    onMount(el, close) { const o = $('[data-goff]', el); if (o) o.onclick = () => { S.update(s => { s.settings.sportGoals = null; }); close(); }; },
    onRight(el) {
      const w = Math.max(0, Math.round(+$('#gw', el).value || 0)), k = Math.max(0, +String($('#gk', el).value).replace(',', '.') || 0);
      S.update(s => { s.settings.sportGoals = w || k ? { workouts: w, km: k } : null; });
      toast(w || k ? 'Maanddoel staat' : 'Geen maanddoel', '🎯');
    },
  });
}

// ================= hardloopschema =================
export const RUN_PLANS = {
  '5k': { name: '5 km', weeks: [
    ['Rustig 2,5 km', 'Intervallen: 6× 1 min snel, 2 min rustig', 'Duurloop 3 km'],
    ['Rustig 3 km', 'Intervallen: 6× 2 min snel, 2 min rustig', 'Duurloop 3,5 km'],
    ['Rustig 3 km', 'Tempo: 2× 8 min stevig', 'Duurloop 4 km'],
    ['Rustig 3,5 km', 'Intervallen: 5× 3 min snel', 'Duurloop 4,5 km'],
    ['Rustig 4 km', 'Tempo: 15 min stevig', 'Duurloop 5 km'],
    ['Rustig 3 km', 'Kort: 4× 1 min snel', '🏁 Doelrun 5 km'],
  ] },
  '10k': { name: '10 km', weeks: [
    ['Rustig 4 km', 'Intervallen: 6× 2 min snel', 'Duurloop 5 km'],
    ['Rustig 4 km', 'Tempo: 2× 10 min stevig', 'Duurloop 6 km'],
    ['Rustig 5 km', 'Intervallen: 5× 3 min snel', 'Duurloop 6,5 km'],
    ['Rustig 4 km', 'Tempo: 20 min stevig', 'Duurloop 7 km'],
    ['Rustig 5 km', 'Intervallen: 6× 3 min snel', 'Duurloop 8 km'],
    ['Rustig 5 km', 'Tempo: 25 min stevig', 'Duurloop 8,5 km'],
    ['Rustig 5 km', 'Intervallen: 4× 5 min snel', 'Duurloop 9 km'],
    ['Rustig 4 km', 'Kort: 5× 1 min snel', '🏁 Doelrun 10 km'],
  ] },
  'hm': { name: 'Halve marathon', weeks: [
    ['Rustig 5 km', 'Intervallen: 6× 3 min', 'Duurloop 8 km'], ['Rustig 6 km', 'Tempo: 20 min', 'Duurloop 10 km'],
    ['Rustig 6 km', 'Intervallen: 5× 4 min', 'Duurloop 11 km'], ['Rustig 5 km', 'Tempo: 25 min', 'Duurloop 9 km'],
    ['Rustig 6 km', 'Intervallen: 6× 4 min', 'Duurloop 13 km'], ['Rustig 7 km', 'Tempo: 30 min', 'Duurloop 14 km'],
    ['Rustig 6 km', 'Intervallen: 4× 6 min', 'Duurloop 16 km'], ['Rustig 5 km', 'Tempo: 25 min', 'Duurloop 12 km'],
    ['Rustig 7 km', 'Intervallen: 5× 5 min', 'Duurloop 18 km'], ['Rustig 7 km', 'Tempo: 35 min', 'Duurloop 19 km'],
    ['Rustig 6 km', 'Tempo: 20 min', 'Duurloop 12 km'], ['Rustig 4 km', 'Kort: 5× 1 min snel', '🏁 Doelrun 21,1 km'],
  ] },
};
const DAG = ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'];
export const planItems = () => { const p = S.get().runPlan; return p ? S.get().items.filter(i => i.runPlan === p.id).sort((a, b) => a.date.localeCompare(b.date)) : []; };

export function runPlanCard() {
  const p = S.get().runPlan;
  if (!p) return `<button class="soft-card run-cta mt" data-runplan><span class="e">🏃</span><div class="main"><b>Start een hardloopschema</b><span>Naar 5 km, 10 km of een halve marathon, 3× per week in je agenda</span></div>${icon.chev}</button>`;
  const its = planItems(), done = its.filter(i => i.done).length, t = S.today();
  const plan = RUN_PLANS[p.kind], wkNo = Math.min(plan.weeks.length, Math.max(1, Math.floor(S.diffDays(p.start, t) / 7) + 1));
  const next = its.find(i => !i.done && i.date >= t) || its.find(i => !i.done);
  const finished = done === its.length;
  return `<section class="card mt run-plan">
    <div class="chart-head"><div><div class="k">Schema ${esc(plan.name)}</div><div class="big">${finished ? 'Klaar! 🏁' : `Week ${wkNo}<small> / ${plan.weeks.length}</small>`}</div></div>
      <button class="rp-edit" data-runplanmenu>Wijzig</button></div>
    <div class="g-bar" style="--c:var(--pink)"><i style="width:${its.length ? done / its.length * 100 : 0}%"></i></div>
    <small class="g-sub">${done} van ${its.length} runs gedaan</small>
    ${next ? `<button class="rp-next" data-runitem="${next.id}"><span class="lbl">${next.date === t ? 'Vandaag' : 'Volgende'}</span><span class="main"><b>${esc(next.title.replace(/^🏃 /, ''))}</b><span>${esc(S.relDay(next.date))}</span></span>${icon.chev}</button>` : ''}
  </section>`;
}

export function runPlanSheet() {
  const cur = S.get().runPlan;
  if (cur) {
    const plan = RUN_PLANS[cur.kind];
    return sheet({
      title: `Schema ${plan.name}`, left: 'Sluit',
      body: `<div class="list">${planItems().map(i => `<div class="row static" style="--inset:16px"><span class="s-ic">${i.done ? '✅' : '⬜️'}</span><div class="main"><div class="title ${i.done ? 'muted' : ''}">${esc(i.title.replace(/^🏃 /, ''))}</div><div class="sub">Week ${i.runWeek} · ${esc(S.relDay(i.date))}</div></div></div>`).join('')}</div>
        <p class="foot-note">Log je een run, dan vinkt de app de run van die dag (of de eerstvolgende open run) vanzelf af.</p>
        <button class="pill-btn full tinted" style="--c:var(--red)" data-stopplan>Stop met dit schema</button>`,
      onMount(el, close) {
        $('[data-stopplan]', el).onclick = () => confirmSheet('Schema stoppen?', 'De runs die nog open staan verdwijnen uit je agenda. Gedane runs blijven.', 'Stop', () => {
          close(); S.update(s => { s.items = s.items.filter(i => i.runPlan !== cur.id || i.done); s.runPlan = null; }); toast('Schema gestopt', '🏃');
        });
      },
    });
  }
  const t = S.today(), w = S.dow(t);
  const f = { kind: '5k', days: [1, 3, 5], start: w <= 1 ? S.weekStart(t) : S.addDays(S.weekStart(t), 7) };
  const draw = el => {
    $('.body', el).innerHTML = `
      <div class="form-label">Doel</div>
      <div class="list" style="margin-bottom:16px">${Object.entries(RUN_PLANS).map(([k, p]) => `<button class="row plan-pick ${f.kind === k ? 'on' : ''}" data-kind="${k}" style="--inset:16px"><div class="main"><div class="title">${esc(p.name)}</div><div class="sub">${p.weeks.length} weken · 3 runs per week</div></div><span class="pck">${f.kind === k ? icon.check : ''}</span></button>`).join('')}</div>
      <div class="form-label">Op welke dagen? (kies 3)</div>
      <div class="day-pick">${DAG.map((d, i) => `<button class="${f.days.includes(i) ? 'on' : ''}" data-day="${i}">${d}</button>`).join('')}</div>
      <div class="form-group mt"><label class="field"><span>Startweek</span><input type="date" id="rps" value="${f.start}"></label></div>
      <p class="foot-note">De runs komen als taken in je agenda. Je eerste run: ${esc(S.relDay(S.addDays(f.start, f.days[0] ?? 0)).toLowerCase())}.</p>`;
    const btn = $('[data-sheet=right]', el); btn.disabled = f.days.length !== 3;
    $$('[data-kind]', el).forEach(b => b.onclick = () => { f.kind = b.dataset.kind; draw(el); });
    $$('[data-day]', el).forEach(b => b.onclick = () => {
      const i = +b.dataset.day;
      if (f.days.includes(i)) f.days = f.days.filter(x => x !== i); else if (f.days.length < 3) f.days = [...f.days, i].sort();
      else { f.days = [...f.days.slice(1), i].sort(); }
      draw(el);
    });
    $('#rps', el).onchange = e => { if (e.target.value) f.start = S.weekStart(e.target.value); draw(el); };
  };
  sheet({
    title: 'Hardloopschema', right: 'Start',
    onMount(el) { draw(el); },
    onRight() {
      if (f.days.length !== 3) return false;
      const id = S.uid(), plan = RUN_PLANS[f.kind], today = S.today();
      S.update(s => {
        s.runPlan = { id, kind: f.kind, start: f.start, days: f.days };
        plan.weeks.forEach((sess, wi) => sess.forEach((title, si) => {
          const d = S.addDays(f.start, wi * 7 + f.days[si]);
          if (d < today) return;
          s.items.push({ id: S.uid(), kind: 'task', title: `🏃 ${title}`, date: d, time: null, end: null, area: 'sport', done: false, doneAt: null, top: false, subjectId: null, runPlan: id, runWeek: wi + 1 });
        }));
      });
      toast(`Schema ${plan.name} staat in je agenda`, '🏃');
    },
  });
}

// ================= fitness-volume =================
export function volumeChart() {
  const st = S.get(), t = S.today();
  const gym = st.workouts.filter(w => w.type === 'gym');
  if (!gym.length) return '';
  const vol = w => (w.exercises || []).reduce((a, e) => a + (e.sets || []).reduce((x, s) => x + (+s.kg || 0) * (+s.reps || 0), 0), 0);
  const ws = S.weekStart(t);
  const weeks = Array.from({ length: 8 }, (_, i) => { const a = S.addDays(ws, (i - 7) * 7), b = S.addDays(a, 6), list = gym.filter(w => w.date >= a && w.date <= b); return { a, v: list.reduce((x, w) => x + vol(w), 0), n: list.length }; });
  const max = Math.max(...weeks.map(w => w.v), 1);
  const ton = v => v >= 1000 ? nl1(v / 1000) + ' t' : Math.round(v) + ' kg';
  const thisW = weeks[7].v, lastW = weeks[6].v;
  const diff = lastW ? Math.round((thisW / lastW - 1) * 100) : null;
  // spiergroep-achtige telling: welke oefeningen deze maand het vaakst
  const m0 = t.slice(0, 8) + '01', cnt = {};
  gym.filter(w => w.date >= m0).forEach(w => (w.exercises || []).forEach(e => { cnt[e.name] = (cnt[e.name] || 0) + (e.sets || []).length; }));
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 4);
  return `<section class="card mt run-card">
    <div class="chart-head"><div><div class="k">Fitness-volume · 8 weken</div><div class="big">${ton(thisW || lastW)}<small> ${thisW || !lastW ? 'deze week' : 'vorige week'}</small></div></div>
      <div class="k" style="text-align:right">${diff == null || !thisW ? 'kg × herhalingen' : `${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff)}%<br>t.o.v. vorige week`}</div></div>
    <div class="rbars orange">${weeks.map((w, i) => `<div class="rb ${i === 7 ? 'now' : ''}"><span>${w.n ? w.n + '×' : ''}</span><i style="height:${Math.max(w.v ? 6 : 2, w.v / max * 100)}%"></i><small>wk ${S.weekNo(w.a)}</small></div>`).join('')}</div>
    ${top.length ? `<div class="run-k"><span>Meeste sets deze maand</span></div><div class="top-ex">${top.map(([n, c]) => `<span>${esc(n)} <b>${c}</b></span>`).join('')}</div>` : ''}
  </section>`;
}
