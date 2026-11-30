import * as S from './store.js';
import { esc, sheet, icon, segmented, toast, confirmSheet, $, $$ } from './ui.js';

const areaChips = sel => Object.entries(S.AREAS).map(([k, a]) =>
  `<button class="chip ${sel === k ? 'on' : ''}" style="--c:${a.color}" data-area="${k}"><span class="dot" style="--c:${a.color}"></span>${a.name}</button>`).join('');

const subjectOptions = sel => S.get().subjects.map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('');

// ---------- Taak / afspraak toevoegen of bewerken ----------
export function itemSheet({ item, date, kind, time } = {}) {
  const st = S.get();
  const it = item ? { ...item } : { kind: kind || 'task', title: '', date: date === undefined ? S.today() : date, time: time || null, end: time ? `${String(Math.min(23, +time.slice(0, 2) + 1)).padStart(2, '0')}:${time.slice(3)}` : null, area: 'plan', subjectId: null };
  const t = S.today();
  const when = () => it.date === null ? 'later' : it.date === t ? 'today' : it.date === S.addDays(t, 1) ? 'tomorrow' : 'pick';
  const series = item ? S.seriesOf(item) : null;
  let repeat = series ? series.rule : '';

  const render = el => {
    const w = when();
    $('.body', el).innerHTML = `
      ${segmented([['task', 'Taak'], ['event', 'Afspraak']], it.kind, 'kind')}
      <div class="form-group">
        <label class="field"><input id="f-title" placeholder="${it.kind === 'event' ? 'Bijv. Les geluid, tandarts…' : 'Wat moet er gebeuren?'}" value="${esc(it.title)}" autocomplete="off" enterkeyhint="done"></label>
      </div>
      <div class="form-label">Wanneer</div>
      <div class="chips" style="margin-bottom:10px">
        ${[['today', 'Vandaag'], ['tomorrow', 'Morgen'], ['pick', 'Datum…'], ...(it.kind === 'task' ? [['later', 'Later']] : [])]
          .map(([k, l]) => `<button class="chip ${w === k ? 'on' : ''}" data-when="${k}">${l}</button>`).join('')}
      </div>
      <div class="form-group">
        ${w !== 'later' ? `<label class="field"><span>Datum</span><input type="date" id="f-date" value="${it.date || t}"></label>` : ''}
        ${w !== 'later' ? `<label class="field"><span>${it.kind === 'event' ? 'Begin' : 'Tijd (optioneel)'}</span><input type="time" id="f-time" value="${it.time || ''}"></label>` : ''}
        ${w !== 'later' && it.kind === 'event' ? `<label class="field"><span>Einde</span><input type="time" id="f-end" value="${it.end || ''}"></label>` : ''}
        ${w !== 'later' && !series ? `<label class="field"><span>Herhaal</span><select id="f-rep"><option value="">Nooit</option>${Object.entries(S.REPEATS).map(([k, l]) => `<option value="${k}" ${repeat === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
        ${series ? `<div class="field"><span>Herhaal</span><span style="margin-left:auto;color:var(--label-2)">${S.REPEATS[series.rule]}</span></div>` : ''}
        ${w === 'later' ? `<div class="field"><span class="muted" style="font-size:calc(15 * var(--u))">Komt in je lijst “Later” in Agenda. Plan hem in wanneer je wilt.</span></div>` : ''}
      </div>
      <div class="form-label">Hoort bij</div>
      <div class="chips" style="margin-bottom:12px">${areaChips(it.area)}</div>
      ${it.area === 'study' ? `<div class="form-group"><label class="field"><span>Project</span><select id="f-subj"><option value="">Geen</option>${subjectOptions(it.subjectId)}</select></label></div>` : ''}
      <p class="foot-note" style="margin:0 4px 18px">Elke afgeronde taak laat je ${S.BUILDINGS[S.AREA_BUILDING[it.area]].name.toLowerCase()} groeien ${S.BUILDINGS[S.AREA_BUILDING[it.area]].emoji}</p>
      ${item ? `<button class="pill-btn full tinted" style="--c:var(--red)" data-del>${icon.trash} Verwijderen</button>` : ''}`;
    const ti = $('#f-title', el);
    ti.oninput = () => { it.title = ti.value; $('[data-sheet=right]', el).disabled = !ti.value.trim(); };
    ti.onkeydown = e => { if (e.key === 'Enter') ti.blur(); };
    $('[data-sheet=right]', el).disabled = !it.title.trim();
    const fd = $('#f-date', el); if (fd) fd.onchange = () => { it.date = fd.value || t; render(el); };
    const ft = $('#f-time', el); if (ft) ft.onchange = () => { it.time = ft.value || null; if (it.kind === 'event' && it.time && !it.end) { const [h, m] = it.time.split(':').map(Number); it.end = `${String(Math.min(23, h + 1)).padStart(2, '0')}:${String(m).padStart(2, '0')}`; render(el); } };
    const fe = $('#f-end', el); if (fe) fe.onchange = () => { it.end = fe.value || null; };
    const fs = $('#f-subj', el); if (fs) fs.onchange = () => { it.subjectId = fs.value || null; };
    const fr = $('#f-rep', el); if (fr) fr.onchange = () => { repeat = fr.value; };
    $$('[data-segval]', el).forEach(b => b.onclick = () => { it.kind = b.dataset.segval; if (it.kind === 'event' && it.date === null) it.date = t; render(el); });
    $$('[data-when]', el).forEach(b => b.onclick = () => {
      const k = b.dataset.when;
      it.date = k === 'today' ? t : k === 'tomorrow' ? S.addDays(t, 1) : k === 'later' ? null : (it.date && it.date !== t ? it.date : S.addDays(t, 2));
      render(el);
      if (k === 'pick') { const f = $('#f-date', el); f?.showPicker?.(); }
    });
    $$('[data-area]', el).forEach(b => b.onclick = () => { it.area = b.dataset.area; render(el); });
    const del = $('[data-del]', el);
    if (del) del.onclick = () => {
      if (!series) { S.deleteItem(item.id); closeRef(); toast('Verwijderd', '🗑️'); return; }
      seriesChoice('Herhaling verwijderen', 'Verwijder alleen deze', 'Verwijder deze en alle volgende', true, all => {
        if (all) S.endSeriesFrom(item.id); else S.deleteItem(item.id);
        closeRef(); toast('Verwijderd', '🗑️');
      });
    };
  };
  let closeRef;
  sheet({
    title: item ? 'Bewerk' : it.kind === 'event' ? 'Nieuwe afspraak' : 'Nieuw',
    right: item ? 'Bewaar' : 'Voeg toe',
    onMount(el, close) { closeRef = close; render(el); if (!item) setTimeout(() => $('#f-title', el)?.focus(), 350); },
    onRight() {
      if (!it.title.trim()) return false;
      const data = { kind: it.kind, title: it.title.trim(), date: it.date, time: it.date ? it.time : null, end: it.kind === 'event' && it.date ? it.end : null, area: it.area, subjectId: it.area === 'study' ? it.subjectId : null };
      if (item && series) {
        seriesChoice('Herhaling wijzigen', 'Alleen deze', 'Deze en alle volgende', false, all => {
          if (all) S.editSeriesFrom(item.id, data); else S.editItem(item.id, data);
          closeRef(); toast('Bewaard', '✅');
        });
        return false;
      }
      if (item) S.editItem(item.id, data);
      else if (repeat && data.date) { S.addSeries(data, repeat); toast(`${S.REPEATS[repeat]} ingepland`, '🔁'); return; }
      else S.addItem(data);
      if (!item) toast(it.kind === 'event' ? 'Afspraak gepland' : 'Taak toegevoegd', it.kind === 'event' ? '📅' : '✅');
    },
  });
}

function seriesChoice(title, one, all, danger, cb) {
  sheet({
    title, left: 'Annuleer',
    body: `<p class="muted center" style="margin:0 8px 18px;font-size:calc(15 * var(--u))">Dit is een herhalend item.</p>
      <button class="pill-btn full tinted" data-one style="margin-bottom:10px;${danger ? '--c:var(--red)' : ''}">${esc(one)}</button>
      <button class="pill-btn full ${danger ? '' : 'blue'}" data-all style="${danger ? 'background:var(--red);color:#fff' : ''}">${esc(all)}</button>`,
    onMount(el, close) {
      $('[data-one]', el).onclick = () => { close(); cb(false); };
      $('[data-all]', el).onclick = () => { close(); cb(true); };
    },
  });
}

// ---------- Ochtend-check-in ----------
const ENERGY = [['😴', 'Op'], ['🥱', 'Moe'], ['🙂', 'Oké'], ['😊', 'Goed'], ['⚡', 'Top']];
export function checkinSheet(onDone) {
  const d = S.today();
  const prev = S.get().checkins[d];
  const tops = S.topOf(d);
  const data = {
    sleep: prev?.sleep ?? 7.5,
    energy: prev?.energy ?? null,
    top: [0, 1, 2].map(i => tops[i] ? { id: tops[i].id, title: tops[i].title, area: tops[i].area } : { id: null, title: '', area: 'plan' }),
  };
  // suggesties: open taken van vandaag/te laat + deadlines binnenkort
  const sug = [
    ...S.get().items.filter(i => i.kind === 'task' && !i.done && !i.top && (i.date === d || (i.date && i.date < d))).map(i => ({ id: i.id, title: i.title, area: i.area })),
    ...S.get().deadlines.filter(x => !x.done && S.diffDays(d, x.date) >= 0 && S.diffDays(d, x.date) <= 7).map(x => ({ id: null, title: `Werken aan ${x.title}`, area: 'study' })),
  ].slice(0, 6);

  const render = el => {
    const p = ((data.sleep - 3) / 9) * 100;
    $('.body', el).innerHTML = `
      <p class="muted" style="margin:0 4px 16px;font-size:calc(15 * var(--u))">Even kort inchecken, dan weet je waar je vandaag op focust.</p>
      <div class="form-label">Hoe lang heb je geslapen?</div>
      <div class="slider-wrap" style="margin-bottom:20px">
        <div class="val">${String(data.sleep).replace('.', ',')}<small> uur</small> <span style="font-size:calc(20 * var(--u))">${data.sleep < 6 ? '😵‍💫' : data.sleep < 7 ? '😌' : '😴'}</span></div>
        <input type="range" min="3" max="12" step="0.5" value="${data.sleep}" id="c-sleep" style="--p:${p}%;--c:var(--indigo)" aria-label="Uren slaap">
      </div>
      <div class="form-label">Hoeveel energie heb je?</div>
      <div class="energy" style="margin-bottom:20px">
        ${ENERGY.map(([e, l], i) => `<button class="${data.energy === i + 1 ? 'on' : ''}" data-en="${i + 1}" aria-label="${l}">${e}<small>${l}</small></button>`).join('')}
      </div>
      <div class="form-label">Jouw top 3 voor vandaag</div>
      <div class="form-group" style="margin-bottom:10px">
        ${data.top.map((t, i) => `<label class="field"><span class="num" style="width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:calc(13 * var(--u));font-weight:700;color:var(--orange);background:color-mix(in srgb,var(--orange) 14%,var(--mix))">${i + 1}</span>
          <input data-top="${i}" value="${esc(t.title)}" placeholder="${['Het belangrijkste', 'Daarna', 'En als laatste'][i]}" autocomplete="off" enterkeyhint="next"></label>`).join('')}
      </div>
      ${sug.length ? `<div class="chips" style="margin:0 0 16px">${sug.map((s, i) => `<button class="chip" data-sug="${i}" style="font-size:calc(14 * var(--u));height:32px">+ ${esc(s.title.length > 26 ? s.title.slice(0, 25) + '…' : s.title)}</button>`).join('')}</div>` : ''}
      <button class="pill-btn blue full" data-save style="height:50px;margin-top:4px">Start mijn dag</button>`;
    const r = $('#c-sleep', el);
    r.oninput = () => {
      data.sleep = +r.value;
      r.style.setProperty('--p', ((data.sleep - 3) / 9) * 100 + '%');
      $('.slider-wrap .val', el).innerHTML = `${String(data.sleep).replace('.', ',')}<small> uur</small> <span style="font-size:calc(20 * var(--u))">${data.sleep < 6 ? '😵‍💫' : data.sleep < 7 ? '😌' : '😴'}</span>`;
    };
    $$('[data-en]', el).forEach(b => b.onclick = () => { data.energy = +b.dataset.en; $$('[data-en]', el).forEach(x => x.classList.toggle('on', x === b)); });
    $$('[data-top]', el).forEach(inp => {
      inp.oninput = () => { const t = data.top[+inp.dataset.top]; t.title = inp.value; if (t.id && !inp.value) t.id = null; };
      inp.onkeydown = e => { if (e.key === 'Enter') { const n = $(`[data-top="${+inp.dataset.top + 1}"]`, el); n ? n.focus() : inp.blur(); } };
    });
    $$('[data-sug]', el).forEach(b => b.onclick = () => {
      const s = sug[+b.dataset.sug];
      const slot = data.top.find(t => !t.title.trim());
      if (!slot) return toast('Je top 3 is al vol', '👌');
      Object.assign(slot, s); b.remove();
      $$('[data-top]', el).forEach((inp, i) => inp.value = data.top[i].title);
    });
    $('[data-save]', el).onclick = () => {
      S.saveCheckin(d, { sleep: data.sleep, energy: data.energy || 3, top: data.top });
      closeRef();
      toast(data.top.some(t => t.title.trim()) ? 'Top 3 staat klaar. Jij kan dit!' : 'Ingecheckt', '☀️');
      onDone?.();
    };
  };
  let closeRef;
  sheet({ title: 'Goedemorgen', left: 'Later', onMount(el, close) { closeRef = close; render(el); } });
}

// ---------- Gewoonte ----------
const EMOJIS = ['💧', '🧘', '📖', '🦷', '🛏️', '🍎', '🚶', '💊', '🧹', '📵', '🎧', '✍️', '🌅', '🥗', '💪', '🎸'];
export function habitSheet(habit) {
  const h = habit ? { ...habit, days: [...habit.days] } : { title: '', emoji: '✨', days: [0, 1, 2, 3, 4, 5, 6] };
  const render = el => {
    $('.body', el).innerHTML = `
      <div class="form-group"><label class="field"><span style="font-size:calc(24 * var(--u))">${h.emoji}</span><input id="h-t" placeholder="Bijv. 10 min lezen" value="${esc(h.title)}" autocomplete="off"></label></div>
      <div class="form-label">Icoon</div>
      <div class="chips" style="margin-bottom:20px">${EMOJIS.map(e => `<button class="chip ${h.emoji === e ? 'on' : ''}" data-em="${e}" style="width:44px;height:44px;padding:0;justify-content:center;font-size:calc(22 * var(--u))">${e}</button>`).join('')}</div>
      <div class="form-label">Op welke dagen?</div>
      <div class="chips" style="margin-bottom:24px">${['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map((l, i) => `<button class="chip ${h.days.includes(i) ? 'on' : ''}" data-day="${i}" style="width:42px;padding:0;justify-content:center;--c:var(--green)">${l}</button>`).join('')}</div>
      ${habit ? `<button class="pill-btn full tinted" style="--c:var(--red)" data-del>${icon.trash} Verwijder gewoonte</button>` : ''}`;
    const t = $('#h-t', el); t.oninput = () => { h.title = t.value; $('[data-sheet=right]', el).disabled = !t.value.trim(); };
    $('[data-sheet=right]', el).disabled = !h.title.trim();
    $$('[data-em]', el).forEach(b => b.onclick = () => { h.emoji = b.dataset.em; render(el); });
    $$('[data-day]', el).forEach(b => b.onclick = () => { const i = +b.dataset.day; h.days = h.days.includes(i) ? h.days.filter(x => x !== i) : [...h.days, i].sort(); render(el); });
    const del = $('[data-del]', el); if (del) del.onclick = () => { closeRef(); S.update(s => { s.habits = s.habits.filter(x => x.id !== habit.id); }); };
  };
  let closeRef;
  sheet({
    title: habit ? 'Gewoonte' : 'Nieuwe gewoonte', right: 'Bewaar',
    onMount(el, close) { closeRef = close; render(el); },
    onRight() {
      if (!h.title.trim() || !h.days.length) { toast('Kies minstens één dag', '📅'); return false; }
      S.update(s => { if (habit) Object.assign(s.habits.find(x => x.id === habit.id), { title: h.title.trim(), emoji: h.emoji, days: h.days }); else s.habits.push({ id: S.uid(), title: h.title.trim(), emoji: h.emoji, days: h.days }); });
    },
  });
}

// ---------- Project ----------
const COLORS = ['#5856D6', '#FF9500', '#34C759', '#FF2D55', '#007AFF', '#30B0C7', '#AF52DE', '#A2845E'];
export function subjectSheet(subj) {
  const s = subj ? { ...subj } : { name: '', color: COLORS[S.get().subjects.length % COLORS.length] };
  const render = el => {
    $('.body', el).innerHTML = `
      <div class="form-group"><label class="field"><span class="dot" style="--c:${s.color};width:14px;height:14px"></span><input id="s-n" placeholder="Naam van het project" value="${esc(s.name)}" autocomplete="off"></label></div>
      <div class="form-label">Kleur</div>
      <div class="chips" style="margin-bottom:24px">${COLORS.map(c => `<button class="chip" data-col="${c}" aria-label="kleur" style="width:40px;padding:0;justify-content:center;background:${c};box-shadow:${s.color === c ? '0 0 0 3px #fff inset, 0 0 0 2px ' + c : 'none'}"></button>`).join('')}</div>
      ${subj ? `<button class="pill-btn full tinted" style="--c:var(--red)" data-del>${icon.trash} Verwijder project</button><p class="foot-note center">Je gelogde uren blijven meetellen in je totaal.</p>` : ''}`;
    const n = $('#s-n', el); n.oninput = () => { s.name = n.value; $('[data-sheet=right]', el).disabled = !n.value.trim(); };
    $('[data-sheet=right]', el).disabled = !s.name.trim();
    $$('[data-col]', el).forEach(b => b.onclick = () => { s.color = b.dataset.col; render(el); });
    const del = $('[data-del]', el); if (del) del.onclick = () => confirmSheet('Project verwijderen?', `“${subj.name}” en de deadlines van dit project verdwijnen.`, 'Verwijder', () => { closeRef(); S.update(st => { st.subjects = st.subjects.filter(x => x.id !== subj.id); st.deadlines = st.deadlines.filter(x => x.subjectId !== subj.id); }); });
  };
  let closeRef;
  sheet({
    title: subj ? 'Project' : 'Nieuw project', right: 'Bewaar',
    onMount(el, close) { closeRef = close; render(el); },
    onRight() {
      if (!s.name.trim()) return false;
      S.update(st => { if (subj) Object.assign(st.subjects.find(x => x.id === subj.id), { name: s.name.trim(), color: s.color }); else st.subjects.push({ id: S.uid(), name: s.name.trim(), color: s.color }); });
    },
  });
}

// ---------- Deadline ----------
export function deadlineSheet(dl) {
  const st = S.get();
  if (!st.subjects.length) { toast('Voeg eerst een project toe', '📁'); return; }
  const d = dl ? { ...dl } : { title: '', subjectId: st.subjects[0].id, date: S.addDays(S.today(), 7) };
  sheet({
    title: dl ? 'Deadline' : 'Nieuwe deadline', right: 'Bewaar',
    body: `
      <div class="form-group">
        <label class="field"><input id="d-t" placeholder="Bijv. Verslag lichtplan" value="${esc(d.title)}" autocomplete="off"></label>
        <label class="field"><span>Project</span><select id="d-s">${subjectOptions(d.subjectId)}</select></label>
        <label class="field"><span>Inleveren op</span><input type="date" id="d-d" value="${d.date}"></label>
      </div>
      ${dl ? `<button class="pill-btn full tinted" style="--c:var(--red)" data-del>${icon.trash} Verwijder deadline</button>` : ''}`,
    onMount(el, close) {
      const t = $('#d-t', el);
      const btn = $('[data-sheet=right]', el);
      btn.disabled = !d.title.trim();
      t.oninput = () => { d.title = t.value; btn.disabled = !t.value.trim(); };
      $('#d-s', el).onchange = e => d.subjectId = e.target.value;
      $('#d-d', el).onchange = e => d.date = e.target.value || d.date;
      const del = $('[data-del]', el); if (del) del.onclick = () => { close(); S.update(s => { s.deadlines = s.deadlines.filter(x => x.id !== dl.id); }); };
      if (!dl) setTimeout(() => t.focus(), 350);
    },
    onRight() {
      if (!d.title.trim()) return false;
      S.update(s => { if (dl) Object.assign(s.deadlines.find(x => x.id === dl.id), { title: d.title.trim(), subjectId: d.subjectId, date: d.date }); else s.deadlines.push({ id: S.uid(), title: d.title.trim(), subjectId: d.subjectId, date: d.date, done: false }); });
      if (!dl) toast('Deadline toegevoegd', '🎯');
    },
  });
}

// ---------- Fitness loggen ----------
const EXERCISES = ['Bankdrukken', 'Squat', 'Deadlift', 'Schouderdrukken', 'Lat pulldown', 'Roeien', 'Bicep curl', 'Triceps pushdown', 'Leg press', 'Pull-ups', 'Dips', 'Lunges'];
export function gymSheet(prevWorkout) {
  const last = [...S.get().workouts].reverse().find(w => w.type === 'gym');
  const w = { title: 'Fitness', exercises: [], min: 60, note: '' };
  const fromLast = () => { if (last) { w.title = last.title || 'Fitness'; w.exercises = last.exercises.map(e => ({ name: e.name, sets: e.sets.map(s => ({ ...s })) })); } };
  if (prevWorkout) fromLast();

  const render = el => {
    $('.body', el).innerHTML = `
      <div class="form-group">
        <label class="field"><span>Naam</span><input id="g-t" value="${esc(w.title)}" style="text-align:right" placeholder="Bijv. Push day"></label>
        <label class="field"><span>Duur</span><input id="g-m" type="number" inputmode="numeric" value="${w.min}" style="max-width:80px"><span class="unit">min</span></label>
      </div>
      ${last && !w.exercises.length ? `<button class="pill-btn full tinted" style="--c:var(--orange);margin-bottom:16px" data-repeat>${icon.repeat} Herhaal vorige training</button>` : ''}
      ${w.exercises.map((ex, ei) => `
        <div class="ex">
          <div class="ex-h"><input data-exn="${ei}" value="${esc(ex.name)}" placeholder="Oefening"><button data-exdel="${ei}" aria-label="Verwijder oefening">${icon.trash}</button></div>
          ${ex.sets.map((s, si) => `<div class="set-row">
            <span class="i">${si + 1}</span>
            <label><input data-reps="${ei}.${si}" type="number" inputmode="numeric" value="${s.reps ?? ''}" placeholder="0"><span>x</span></label>
            <label><input data-kg="${ei}.${si}" type="number" inputmode="decimal" step="0.5" value="${s.kg ?? ''}" placeholder="0"><span>kg</span></label>
            <button class="x" data-setdel="${ei}.${si}" aria-label="Verwijder set">${icon.x}</button></div>`).join('')}
          <button class="add-link" data-addset="${ei}">+ Set</button>
        </div>`).join('')}
      <div class="form-label">Oefening toevoegen</div>
      <div class="chips" style="margin-bottom:20px">
        ${EXERCISES.filter(n => !w.exercises.some(e => e.name === n)).map(n => `<button class="chip" data-addex="${esc(n)}" style="font-size:calc(14 * var(--u));height:34px">${esc(n)}</button>`).join('')}
        <button class="chip" data-addex="" style="font-size:calc(14 * var(--u));height:34px;color:var(--blue)">+ Eigen</button>
      </div>`;
    $('#g-t', el).oninput = e => w.title = e.target.value;
    $('#g-m', el).oninput = e => w.min = +e.target.value || 0;
    const rep = $('[data-repeat]', el); if (rep) rep.onclick = () => { fromLast(); render(el); };
    $$('[data-exn]', el).forEach(i => i.oninput = () => w.exercises[+i.dataset.exn].name = i.value);
    $$('[data-reps]', el).forEach(i => i.oninput = () => { const [a, b] = i.dataset.reps.split('.'); w.exercises[a].sets[b].reps = i.value === '' ? null : +i.value; });
    $$('[data-kg]', el).forEach(i => i.oninput = () => { const [a, b] = i.dataset.kg.split('.'); w.exercises[a].sets[b].kg = i.value === '' ? null : +i.value; });
    $$('[data-addset]', el).forEach(b => b.onclick = () => { const ex = w.exercises[+b.dataset.addset]; const ls = ex.sets[ex.sets.length - 1]; ex.sets.push(ls ? { ...ls } : { reps: 10, kg: null }); render(el); });
    $$('[data-setdel]', el).forEach(b => b.onclick = () => { const [a, c] = b.dataset.setdel.split('.'); w.exercises[a].sets.splice(c, 1); render(el); });
    $$('[data-exdel]', el).forEach(b => b.onclick = () => { w.exercises.splice(+b.dataset.exdel, 1); render(el); });
    $$('[data-addex]', el).forEach(b => b.onclick = () => {
      const name = b.dataset.addex;
      const prev = [...S.get().workouts].reverse().flatMap(x => x.exercises || []).find(e => e.name === name && name);
      w.exercises.push({ name, sets: prev ? prev.sets.map(s => ({ ...s })) : [{ reps: 10, kg: null }, { reps: 10, kg: null }, { reps: 10, kg: null }] });
      render(el);
      if (!name) $(`[data-exn="${w.exercises.length - 1}"]`, el)?.focus();
    });
  };
  sheet({
    title: 'Fitness loggen', right: 'Bewaar', full: true,
    onMount(el) { render(el); },
    onRight() {
      const exercises = w.exercises.filter(e => e.name.trim()).map(e => ({ name: e.name.trim(), sets: e.sets.filter(s => s.reps) }));
      if (!exercises.length) { toast('Voeg minstens één oefening toe', '🏋️'); return false; }
      S.addWorkout({ type: 'gym', title: w.title.trim() || 'Fitness', exercises, min: w.min });
      toast('Training gelogd. Sterk bezig!', '💪');
    },
  });
}

// ---------- Hardlopen loggen ----------
export function runSheet() {
  const r = { km: '', min: '', sec: '', note: '' };
  const pace = () => {
    const km = parseFloat(String(r.km).replace(',', '.')), t = (+r.min || 0) + (+r.sec || 0) / 60;
    if (!km || !t) return '–';
    const p = t / km; const m = Math.floor(p), s = Math.round((p - m) * 60);
    return `${m}:${String(s === 60 ? 0 : s).padStart(2, '0')} /km`;
  };
  sheet({
    title: 'Hardlopen loggen', right: 'Bewaar',
    body: `
      <div class="form-group">
        <label class="field"><span>Afstand</span><input id="r-km" type="text" inputmode="decimal" placeholder="5,0"><span class="unit">km</span></label>
        <div class="field"><span>Tijd</span><input id="r-min" type="number" inputmode="numeric" placeholder="30"><span class="unit">min</span><input id="r-sec" type="number" inputmode="numeric" placeholder="00" style="max-width:52px"><span class="unit">sec</span></div>
        <div class="field"><span>Tempo</span><span id="r-pace" style="margin-left:auto;color:var(--label-2)">–</span></div>
      </div>
      <div class="form-group"><label class="field"><input id="r-note" placeholder="Notitie (optioneel), bijv. rondje park"></label></div>`,
    onMount(el) {
      const up = () => $('#r-pace', el).textContent = pace();
      $('#r-km', el).oninput = e => { r.km = e.target.value; up(); };
      $('#r-min', el).oninput = e => { r.min = e.target.value; up(); };
      $('#r-sec', el).oninput = e => { r.sec = e.target.value; up(); };
      $('#r-note', el).oninput = e => r.note = e.target.value;
      setTimeout(() => $('#r-km', el).focus(), 350);
    },
    onRight() {
      const km = parseFloat(String(r.km).replace(',', '.'));
      const min = (+r.min || 0) + (+r.sec || 0) / 60;
      if (!km || !min) { toast('Vul afstand en tijd in', '🏃'); return false; }
      S.addWorkout({ type: 'run', title: 'Hardlopen', km, min: Math.round(min * 10) / 10, note: r.note.trim(), exercises: [] });
      toast(`${String(km).replace('.', ',')} km gelopen. Lekker!`, '🏃');
    },
  });
}

export function workoutDetail(w) {
  const body = w.type === 'run'
    ? `<div class="list"><div class="row static"><div class="main">Afstand</div><div class="trail">${String(w.km).replace('.', ',')} km</div></div>
       <div class="row static" style="--inset:16px"><div class="main">Tijd</div><div class="trail">${S.fmtMin(w.min)}</div></div>
       <div class="row static" style="--inset:16px"><div class="main">Tempo</div><div class="trail">${(() => { const p = w.min / w.km; return `${Math.floor(p)}:${String(Math.round((p % 1) * 60)).padStart(2, '0')} /km`; })()}</div></div>
       ${w.note ? `<div class="row static" style="--inset:16px"><div class="main">${esc(w.note)}</div></div>` : ''}</div>`
    : w.exercises.map(e => `<div class="ex"><div style="font-weight:600">${esc(e.name)}</div>${e.sets.map((s, i) => `<div class="muted" style="font-size:calc(15 * var(--u));margin-top:4px">Set ${i + 1}: ${s.reps} x ${s.kg ? String(s.kg).replace('.', ',') + ' kg' : 'eigen gewicht'}</div>`).join('')}</div>`).join('');
  sheet({
    title: `${w.title} · ${S.relDay(w.date)}`, left: 'Sluit',
    body: body + `<button class="pill-btn full tinted mt2" style="--c:var(--red)" data-del>${icon.trash} Verwijder training</button>`,
    onMount(el, close) { $('[data-del]', el).onclick = () => confirmSheet('Training verwijderen?', 'Je sportschool verliest de punten van deze training.', 'Verwijder', () => { close(); S.deleteWorkout(w.id); }); },
  });
}
