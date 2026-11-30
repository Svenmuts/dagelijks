import * as S from './store.js';
import { stepsOn, setSteps, parseSteps, fmtSteps } from './steps.js';
import { esc, sheet, icon, segmented, toast, confirmSheet, checkbox, confetti, $, $$ } from './ui.js';
import { calItem, calDeadline, homeworkSheet } from './more.js';
import { workoutSummary } from './polish.js';

const areaChips = sel => Object.entries(S.AREAS).map(([k, a]) =>
  `<button class="chip ${sel === k ? 'on' : ''}" style="--c:${a.color}" data-area="${k}"><span class="dot" style="--c:${a.color}"></span>${a.name}</button>`).join('');

const subjectOptions = sel => S.get().subjects.map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('');

// ---------- Taak / afspraak toevoegen of bewerken ----------
export function itemSheet({ item, date, kind, time, preset } = {}) {
  if (item?.lesson) return lessonDaySheet(item);
  const st = S.get();
  const it = item ? { ...item } : { kind: kind || 'task', title: '', date: date === undefined ? S.today() : date, time: time || null, end: time ? `${String(Math.min(23, +time.slice(0, 2) + 1)).padStart(2, '0')}:${time.slice(3)}` : null, area: 'plan', subjectId: null, ...preset };
  const t = S.today();
  let subs = (it.subs || []).map(x => ({ ...x }));
  const saveSubs = () => { if (item) S.editItem(item.id, { subs: subs.filter(x => x.t.trim()).map(x => ({ ...x })) }); };
  const when = () => it.date === null ? 'later' : it.date === t && it.evening && it.kind === 'task' ? 'evening' : it.date === t ? 'today' : it.date === S.addDays(t, 1) ? 'tomorrow' : 'pick';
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
        ${[['today', 'Vandaag'], ...(it.kind === 'task' ? [['evening', 'Vanavond']] : []), ['tomorrow', 'Morgen'], ['pick', 'Datum…'], ...(it.kind === 'task' ? [['later', 'Later']] : [])]
          .map(([k, l]) => `<button class="chip ${w === k ? 'on' : ''}" data-when="${k}">${l}</button>`).join('')}
      </div>
      <div class="form-group">
        ${w !== 'later' ? `<label class="field"><span>Datum</span><input type="date" id="f-date" value="${it.date || t}"></label>` : ''}
        ${w !== 'later' ? `<label class="field"><span>${it.kind === 'event' ? 'Begin' : 'Begintijd'}</span><input type="time" id="f-time" value="${it.time || ''}"></label>` : ''}
        ${w !== 'later' && (it.kind === 'event' || it.time) ? `<label class="field"><span>${it.kind === 'event' ? 'Einde' : 'Eindtijd'}</span><input type="time" id="f-end" value="${it.end || ''}"></label>` : ''}
        ${w !== 'later' && !series ? `<label class="field"><span>Herhaal</span><select id="f-rep"><option value="">Nooit</option>${Object.entries(S.REPEATS).map(([k, l]) => `<option value="${k}" ${repeat === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
        ${series ? `<div class="field"><span>Herhaal</span><span style="margin-left:auto;color:var(--label-2)">${S.REPEATS[series.rule]}</span></div>` : ''}
        ${w === 'later' ? `<div class="field"><span class="muted" style="font-size:calc(15 * var(--u))">Komt in je lijst “Later” in Agenda. Plan hem in wanneer je wilt.</span></div>` : ''}
      </div>
      <div class="form-label">Hoort bij</div>
      <div class="chips" style="margin-bottom:12px">${areaChips(it.area)}</div>
      ${it.area === 'study' ? `<div class="form-group"><label class="field"><span>Project</span><select id="f-subj"><option value="">Geen</option>${subjectOptions(it.subjectId)}</select></label></div>` : ''}
      ${it.kind === 'task' ? `<div class="form-group"><div class="field"><span><span class="star-ic">★</span> Belangrijk</span><button class="switch ${it.star ? 'on' : ''}" data-star aria-label="Belangrijk" style="margin-left:auto"></button></div><div class="field"><span>Klein klusje <small class="muted">· max 15 min</small></span><button class="switch ${it.small ? 'on' : ''}" data-small aria-label="Klein klusje" style="margin-left:auto"></button></div></div>` : ''}
      ${it.kind === 'task' ? `<div class="form-label">Subtaken${subs.length ? ` <small>${subs.filter(x => x.done).length}/${subs.length}</small>` : ''}</div>
      <div class="form-group subs">
        ${subs.map(x => `<div class="field sub-row ${x.done ? 'done' : ''}"><button data-subt="${x.id}" aria-label="${x.done ? 'Terugzetten' : 'Afvinken'}">${checkbox(x.done, 'var(--blue)')}</button><input data-subi="${x.id}" value="${esc(x.t)}" autocomplete="off" enterkeyhint="done"><button class="sub-x" data-subx="${x.id}" aria-label="Verwijder subtaak">${icon.x}</button></div>`).join('')}
        <label class="field sub-add"><span class="sub-plus">${icon.plus}</span><input id="f-sub" placeholder="Subtaak toevoegen" autocomplete="off" enterkeyhint="done"></label>
      </div>` : ''}
      ${preset?.copy ? `<p class="foot-note" style="margin-top:0">Dit is een kopie. Kies een datum en tik op het vinkje.</p>` : ''}
      <div style="height:6px"></div>
      ${item ? `<div class="btn-pair">
        <button class="pill-btn tinted" style="--c:var(--blue)" data-dup>${icon.copy} Dupliceer</button>
        ${it.date ? `<button class="pill-btn tinted" style="--c:var(--blue)" data-ical>${icon.cal} In Agenda</button>` : ''}
      </div>
      <button class="pill-btn full tinted" style="--c:var(--red)" data-del>${icon.trash} Verwijderen</button>` : ''}`;
    const ti = $('#f-title', el);
    ti.oninput = () => { it.title = ti.value; $('[data-sheet=right]', el).disabled = !ti.value.trim(); };
    ti.onkeydown = e => { if (e.key === 'Enter') ti.blur(); };
    $('[data-sheet=right]', el).disabled = !it.title.trim();
    const fd = $('#f-date', el); if (fd) fd.onchange = () => { it.date = fd.value || t; render(el); };
    const ft = $('#f-time', el); if (ft) ft.onchange = () => { const had = !!it.time; it.time = ft.value || null; if (!it.time) it.end = null; if (it.kind === 'task' && had !== !!it.time) return render(el); if (it.kind === 'event' && it.time && !it.end) { const [h, m] = it.time.split(':').map(Number); it.end = `${String(Math.min(23, h + 1)).padStart(2, '0')}:${String(m).padStart(2, '0')}`; render(el); } };
    const fe = $('#f-end', el); if (fe) fe.onchange = () => { it.end = fe.value || null; };
    const fs = $('#f-subj', el); if (fs) fs.onchange = () => { it.subjectId = fs.value || null; };
    const fr = $('#f-rep', el); if (fr) fr.onchange = () => { repeat = fr.value; };
    $$('[data-segval]', el).forEach(b => b.onclick = () => { it.kind = b.dataset.segval; if (it.kind === 'event' && it.date === null) it.date = t; render(el); });
    $$('[data-when]', el).forEach(b => b.onclick = () => {
      const k = b.dataset.when;
      it.evening = k === 'evening';
      it.date = k === 'today' || k === 'evening' ? t : k === 'tomorrow' ? S.addDays(t, 1) : k === 'later' ? null : (it.date && it.date !== t ? it.date : S.addDays(t, 2));
      render(el);
      if (k === 'pick') { const f = $('#f-date', el); f?.showPicker?.(); }
    });
    $$('[data-area]', el).forEach(b => b.onclick = () => { it.area = b.dataset.area; render(el); });
    const sr = $('[data-star]', el); if (sr) sr.onclick = () => { it.star = !it.star; sr.classList.toggle('on', it.star); };
    const sm = $('[data-small]', el); if (sm) sm.onclick = () => { it.small = !it.small; sm.classList.toggle('on', it.small); };
    const fsub = $('#f-sub', el);
    if (fsub) fsub.onkeydown = e => {
      if (e.key !== 'Enter') return; e.preventDefault();
      const v = fsub.value.trim(); if (!v) return fsub.blur();
      subs.push({ id: S.uid(), t: v, done: false }); saveSubs(); render(el); $('#f-sub', el).focus();
    };
    $$('[data-subt]', el).forEach(b => b.onclick = () => { const x = subs.find(y => y.id === b.dataset.subt); x.done = !x.done; saveSubs(); render(el); });
    $$('[data-subx]', el).forEach(b => b.onclick = () => { subs = subs.filter(y => y.id !== b.dataset.subx); saveSubs(); render(el); });
    $$('[data-subi]', el).forEach(i => { i.oninput = () => { subs.find(y => y.id === i.dataset.subi).t = i.value; }; i.onchange = saveSubs; i.onkeydown = e => { if (e.key === 'Enter') i.blur(); }; });
    const dup = $('[data-dup]', el);
    if (dup) dup.onclick = () => { closeRef(); setTimeout(() => itemSheet({ preset: { copy: true, kind: it.kind, title: it.title, date: it.date, time: it.time, end: it.end, area: it.area, subjectId: it.subjectId, small: it.small, star: it.star, evening: it.evening, subs: subs.map(x => ({ ...x, id: S.uid(), done: false })) } }), 320); };
    const ical = $('[data-ical]', el); if (ical) ical.onclick = () => calItem({ ...item, ...it });
    const del = $('[data-del]', el);
    if (del) del.onclick = () => {
      if (!series) return confirmSheet(`${item.kind === 'event' ? 'Afspraak' : 'Taak'} verwijderen?`, `Weet je zeker dat je “${item.title}” wilt verwijderen?`, 'Verwijder', () => { S.deleteItem(item.id); closeRef(); toast('Verwijderd', '🗑️'); });
      seriesChoice('Herhaling verwijderen', 'Verwijder alleen deze', 'Verwijder deze en alle volgende', true, all => {
        if (all) S.endSeriesFrom(item.id); else S.deleteItem(item.id);
        closeRef(); toast('Verwijderd', '🗑️');
      });
    };
  };
  let closeRef;
  sheet({
    title: item ? 'Bewerk' : preset?.copy ? 'Kopie' : it.kind === 'event' ? 'Nieuwe afspraak' : 'Nieuw',
    right: item ? 'Bewaar' : 'Voeg toe',
    onMount(el, close) { closeRef = close; render(el); if (!item) setTimeout(() => $('#f-title', el)?.focus(), 350); },
    onRight(el) {
      if (!it.title.trim()) return false;
      const fs2 = $('#f-sub', el); if (fs2?.value.trim()) subs.push({ id: S.uid(), t: fs2.value.trim(), done: false });
      const data = { kind: it.kind, title: it.title.trim(), date: it.date, time: it.date ? it.time : null, end: it.date && it.time && it.end && it.end > it.time ? it.end : it.kind === 'event' && it.date ? it.end : null, area: it.area, subjectId: it.area === 'study' ? it.subjectId : null, small: it.kind === 'task' && !!it.small, star: it.kind === 'task' && !!it.star, evening: it.kind === 'task' && !!it.evening && it.date === t, subs: it.kind === 'task' ? subs.filter(x => x.t.trim()) : [] };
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
    body: `<p class="muted center" style="margin:0 8px 18px;font-size:calc(15 * var(--u))">${title === 'Les wijzigen' ? 'Dit is een les uit je rooster.' : title === 'Dienst wijzigen' ? 'Dit is een dienst uit je werkrooster.' : 'Dit is een herhalend item.'}</p>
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
  const data = {
    sleep: prev?.sleep ?? 7.5,
    energy: prev?.energy ?? null,
    steps: stepsOn(S.addDays(d, -1)),
  };

  const render = el => {
    const p = ((data.sleep - 3) / 9) * 100;
    $('.body', el).innerHTML = `
      <p class="muted" style="margin:0 4px 16px;font-size:calc(15 * var(--u))">Even kort inchecken: hoe sta je erbij vandaag?</p>
      <div class="form-label">Hoe lang heb je geslapen?</div>
      <div class="slider-wrap" style="margin-bottom:20px">
        <div class="val">${String(data.sleep).replace('.', ',')}<small> uur</small> <span style="font-size:calc(20 * var(--u))">${data.sleep < 6 ? '😵‍💫' : data.sleep < 7 ? '😌' : '😴'}</span></div>
        <input type="range" min="3" max="12" step="0.5" value="${data.sleep}" id="c-sleep" style="--p:${p}%;--c:var(--indigo)" aria-label="Uren slaap">
      </div>
      <div class="form-label">Hoeveel energie heb je?</div>
      <div class="energy" style="margin-bottom:20px">
        ${ENERGY.map(([e, l], i) => `<button class="${data.energy === i + 1 ? 'on' : ''}" data-en="${i + 1}" aria-label="${l}">${e}<small>${l}</small></button>`).join('')}
      </div>
      <div class="form-label">Stappen gisteren <span class="muted" style="font-weight:400">· optioneel</span></div>
      <div class="st-input ci-steps"><input id="c-steps" inputmode="numeric" pattern="[0-9]*" placeholder="Uit Gezondheid" value="${data.steps != null ? fmtSteps(data.steps) : ''}" aria-label="Stappen gisteren" autocomplete="off" enterkeyhint="done"><span>👟</span></div>
      <button class="pill-btn blue full" data-save style="height:50px;margin-top:4px">Start mijn dag</button>`;
    const cs = $('#c-steps', el);
    cs.oninput = () => { const n = parseSteps(cs.value); if (cs.value && n != null) cs.value = fmtSteps(n); };
    cs.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); cs.blur(); } };
    const r = $('#c-sleep', el);
    r.oninput = () => {
      data.sleep = +r.value;
      r.style.setProperty('--p', ((data.sleep - 3) / 9) * 100 + '%');
      $('.slider-wrap .val', el).innerHTML = `${String(data.sleep).replace('.', ',')}<small> uur</small> <span style="font-size:calc(20 * var(--u))">${data.sleep < 6 ? '😵‍💫' : data.sleep < 7 ? '😌' : '😴'}</span>`;
    };
    $$('[data-en]', el).forEach(b => b.onclick = () => { data.energy = +b.dataset.en; $$('[data-en]', el).forEach(x => x.classList.toggle('on', x === b)); });
    $('[data-save]', el).onclick = () => {
      S.saveCheckin(d, { sleep: data.sleep, energy: data.energy || 3 });
      if (cs.value.trim()) setSteps(S.addDays(d, -1), parseSteps(cs.value));
      closeRef();
      toast('Ingecheckt. Fijne dag!', '☀️');
      onDone?.();
    };
  };
  let closeRef;
  sheet({ title: 'Goedemorgen', left: 'Later', onMount(el, close) { closeRef = close; render(el); } });
}

// ---------- Gewoonte ----------
const EMOJIS = ['💧', '🧘', '📖', '🦷', '🛏️', '🍎', '🚶', '💊', '🧹', '📵', '🎧', '✍️', '🌅', '🥗', '💪', '🎸'];
// ---------- Schoolrooster ----------
const WEEKDAGEN = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag'];
function lessonDaySheet(it) {
  const les = S.get().timetable.find(l => l.id === it.lessonId);
  const W = it.work ? { een: 'dienst', De: 'Dienst', plek: 'Locatie', ph: 'Bijv. magazijn', icon: '💼' } : { een: 'les', De: 'Les', plek: 'Lokaal', ph: 'Bijv. B1.12', icon: '📚' };
  const f = { start: it.time, end: it.end, room: it.room || '' };
  let closeRef;
  sheet({
    title: it.title, left: 'Sluit', right: 'Bewaar',
    body: `
      <p class="muted center" style="margin:0 8px 14px;font-size:calc(15 * var(--u))">${esc(S.relDay(it.date))} · uit je rooster (elke ${WEEKDAGEN[S.dow(it.date)].toLowerCase()})${it.changed ? ' · aangepast' : ''}</p>
      <div class="form-group">
        <label class="field"><span>Begin</span><input type="time" id="ld-s" value="${f.start}" step="300"></label>
        <label class="field"><span>Einde</span><input type="time" id="ld-e" value="${f.end}" step="300"></label>
        <label class="field"><span>${W.plek}</span><input id="ld-r" value="${esc(f.room)}" placeholder="${W.ph}" style="text-align:right" autocomplete="off"></label>
      </div>
      ${!it.work && !it.cancelled ? `<button class="pill-btn full tinted" style="--c:var(--indigo);margin-bottom:10px" data-hw>📚 Huiswerk opgeven</button>` : ''}
      ${it.cancelled ? '' : `<button class="pill-btn full tinted" style="--c:var(--red);margin-bottom:10px" data-skip>Deze ${W.een} valt uit</button>`}
      ${it.cancelled ? `<button class="pill-btn full tinted" style="--c:var(--green);margin-bottom:10px" data-skip>${W.De} gaat toch door</button>` : ''}
      ${it.changed ? `<button class="pill-btn full tinted" style="--c:var(--label-2);margin-bottom:10px" data-reset>Terug naar rooster (${les ? `${les.start}–${les.end}${les.room ? ', ' + esc(les.room) : ''}` : ''})</button>` : ''}`,
    onMount(el, close) {
      closeRef = close;
      const btn = $('[data-sheet=right]', el);
      const chk = () => btn.disabled = !f.start || !f.end || f.end <= f.start;
      $('#ld-s', el).onchange = e => {
        const old = f.start; f.start = e.target.value;
        if (old && f.end > old) { f.end = fromM(Math.min(23 * 60 + 59, toM(f.start) + toM(f.end) - toM(old))); $('#ld-e', el).value = f.end; }
        chk();
      };
      $('#ld-e', el).onchange = e => { f.end = e.target.value; chk(); };
      $('#ld-r', el).oninput = e => f.room = e.target.value;
      chk();
      $('[data-skip]', el).onclick = () => { close(); S.toggleLessonSkip(it.date, it.lessonId); toast(it.cancelled ? `${W.De} staat weer in je agenda` : `${W.De} valt uit`, it.cancelled ? W.icon : '🎉'); };
      const hw = $('[data-hw]', el); if (hw) hw.onclick = () => { close(); setTimeout(() => homeworkSheet(it), 320); };
      const rs = $('[data-reset]', el); if (rs) rs.onclick = () => { close(); S.setLessonOverride(it.date, it.lessonId, null); toast('Terug naar je rooster', '↩️'); };
    },
    onRight() {
      if (!f.start || !f.end || f.end <= f.start) return false;
      const patch = { start: f.start, end: f.end, room: f.room.trim() };
      if (patch.start === it.time && patch.end === it.end && patch.room === (it.room || '')) return;
      // vraag: alleen deze les of het hele rooster?
      setTimeout(() => seriesChoice(`${W.De} wijzigen`, `Alleen ${S.relDay(it.date).toLowerCase()}`, 'Elke week (rooster aanpassen)', false, all => {
        if (all && les) {
          S.update(s => { Object.assign(s.timetable.find(l => l.id === les.id), { start: patch.start, end: patch.end, room: patch.room }); });
          S.setLessonOverride(it.date, it.lessonId, null);
          toast('Rooster aangepast', W.icon);
        } else { S.setLessonOverride(it.date, it.lessonId, patch); toast(`Alleen ${S.relDay(it.date).toLowerCase()} aangepast`, '✏️'); }
      }), 320);
    },
  });
}
export function lessonSheet(les, day = 0, cat = 'school') {
  const work = (les?.cat || cat) === 'work';
  const subs = S.get().subjects;
  const l = les ? { ...les } : { title: work ? 'Werken' : '', room: '', day, start: work ? '09:00' : '08:30', end: work ? '17:00' : '10:00', ...(work ? { cat: 'work', subjectId: subs.some(x => x.id === 'werk') ? 'werk' : subs[0]?.id || null } : {}) };
  const W = work ? { een: 'dienst', De: 'Dienst', icon: '💼' } : { een: 'les', De: 'Les', icon: '📚' };
  let closeRef;
  sheet({
    title: les ? W.De : `Nieuwe ${W.een}`, right: 'Bewaar',
    body: `
      <div class="form-group">
        <label class="field"><input id="l-t" value="${esc(l.title)}" placeholder="${work ? 'Wat, bijv. Werken of Opbouw' : 'Vak, bijv. Geluid'}" autocomplete="off"></label>
        <label class="field"><input id="l-r" value="${esc(l.room)}" placeholder="${work ? 'Locatie (optioneel)' : 'Lokaal (optioneel)'}" autocomplete="off"></label>
        ${work ? `<label class="field"><span>Project</span><select id="l-p"><option value="">Geen</option>${subs.map(x => `<option value="${x.id}" ${x.id === l.subjectId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>` : ''}
      </div>
      <div class="form-group">
        <label class="field"><span>Dag</span><select id="l-d">${WEEKDAGEN.map((n, i) => `<option value="${i}" ${i === l.day ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="field"><span>Begin</span><input type="time" id="l-s" value="${l.start}" step="300"></label>
        <label class="field"><span>Einde</span><input type="time" id="l-e" value="${l.end}" step="300"></label>
      </div>
      <p class="foot-note">Deze ${W.een} staat vanaf nu elke week in je agenda, behalve in vrije periodes.</p>
      ${les ? `<button class="pill-btn full tinted mt" style="--c:var(--red)" data-del>${icon.trash} Verwijder ${W.een}</button>` : ''}`,
    onMount(el, close) {
      closeRef = close;
      const btn = $('[data-sheet=right]', el);
      const chk = () => btn.disabled = !l.title.trim() || !l.start || !l.end || l.end <= l.start;
      $('#l-t', el).oninput = e => { l.title = e.target.value; chk(); };
      $('#l-r', el).oninput = e => l.room = e.target.value;
      const lp = $('#l-p', el); if (lp) lp.onchange = e => l.subjectId = e.target.value || null;
      $('#l-d', el).onchange = e => l.day = +e.target.value;
      $('#l-s', el).onchange = e => {
        const old = l.start; l.start = e.target.value;
        if (old && l.end > old) { const dur = toM(l.end) - toM(old); l.end = fromM(Math.min(23 * 60 + 59, toM(l.start) + dur)); $('#l-e', el).value = l.end; }
        chk();
      };
      $('#l-e', el).onchange = e => { l.end = e.target.value; chk(); };
      chk();
      const del = $('[data-del]', el); if (del) del.onclick = () => confirmSheet(`${W.De} verwijderen?`, `Weet je zeker dat je “${les.title}” op ${WEEKDAGEN[les.day].toLowerCase()} uit je rooster wilt halen?`, 'Verwijder', () => { closeRef(); S.update(s => { s.timetable = s.timetable.filter(x => x.id !== les.id); }); toast(`${W.De} verwijderd`, '🗑️'); });
      if (!les) setTimeout(() => $('#l-t', el).focus(), 350);
    },
    onRight() {
      if (!l.title.trim() || l.end <= l.start) return false;
      const data = { title: l.title.trim(), room: l.room.trim(), day: l.day, start: l.start, end: l.end, ...(work ? { cat: 'work', subjectId: l.subjectId || null } : {}) };
      S.update(s => { if (les) Object.assign(s.timetable.find(x => x.id === les.id), data); else s.timetable.push({ id: S.uid(), ...data }); });
      toast(les ? `${W.De} bijgewerkt` : `${W.De} toegevoegd aan je rooster`, W.icon);
    },
  });
}
const toM = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fromM = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export function offSheet(off, cat = 'school') {
  const o = off ? { ...off } : { name: '', from: S.today(), to: S.addDays(S.today(), 6), cat };
  const work = (o.cat || 'school') === 'work';
  let closeRef;
  sheet({
    title: off ? 'Vrije periode' : 'Vakantie of vrije dag', right: 'Bewaar',
    body: `
      <div class="form-group">
        <label class="field"><input id="o-n" value="${esc(o.name)}" placeholder="${work ? 'Naam, bijv. Vakantie of vrij' : 'Naam, bijv. Kerstvakantie'}" autocomplete="off"></label>
        <label class="field"><span>Van</span><input type="date" id="o-f" value="${o.from}"></label>
        <label class="field"><span>Tot en met</span><input type="date" id="o-t" value="${o.to}"></label>
      </div>
      <p class="foot-note">In deze periode staan er geen ${work ? 'werkdiensten' : 'lessen'} in je agenda.</p>
      ${off ? `<button class="pill-btn full tinted mt" style="--c:var(--red)" data-del>${icon.trash} Verwijder</button>` : ''}`,
    onMount(el, close) {
      closeRef = close;
      $('#o-n', el).oninput = e => o.name = e.target.value;
      $('#o-f', el).onchange = e => { o.from = e.target.value || o.from; if (o.to < o.from) { o.to = o.from; $('#o-t', el).value = o.to; } };
      $('#o-t', el).onchange = e => { o.to = e.target.value || o.to; };
      const del = $('[data-del]', el); if (del) del.onclick = () => confirmSheet('Vrije periode verwijderen?', `Weet je zeker dat je “${off.name || 'deze periode'}” wilt verwijderen? Je ${work ? 'diensten' : 'lessen'} staan dan weer in de agenda.`, 'Verwijder', () => { closeRef(); S.update(s => { s.ttOff = s.ttOff.filter(x => x.id !== off.id); }); });
    },
    onRight() {
      if (o.to < o.from) { toast('De einddatum ligt voor de begindatum', '⚠️'); return false; }
      const data = { name: o.name.trim() || 'Vrij', from: o.from, to: o.to, cat: o.cat || 'school' };
      S.update(s => { if (off) Object.assign(s.ttOff.find(x => x.id === off.id), data); else s.ttOff.push({ id: S.uid(), ...data }); });
      toast(off ? 'Bijgewerkt' : 'Vrije periode toegevoegd', '🌴');
    },
  });
}

export function habitSheet(habit) {
  const h = habit ? { ...habit, days: [...habit.days] } : { title: '', emoji: '✨', days: [0, 1, 2, 3, 4, 5, 6] };
  let mode = h.perWeek ? 'week' : 'days', pw = h.perWeek || 3;
  const render = el => {
    $('.body', el).innerHTML = `
      <div class="form-group"><label class="field"><span style="font-size:calc(24 * var(--u))">${h.emoji}</span><input id="h-t" placeholder="Bijv. 10 min lezen" value="${esc(h.title)}" autocomplete="off"></label></div>
      <div class="form-label">Icoon</div>
      <div class="chips" style="margin-bottom:20px">${EMOJIS.map(e => `<button class="chip ${h.emoji === e ? 'on' : ''}" data-em="${e}" style="width:44px;height:44px;padding:0;justify-content:center;font-size:calc(22 * var(--u))">${e}</button>`).join('')}</div>
      <div class="form-label">Hoe vaak?</div>
      <div class="seg hb-seg">${[['days', 'Vaste dagen'], ['week', 'Keer per week']].map(([k, l]) => `<button class="${mode === k ? 'on' : ''}" data-hmode="${k}">${l}</button>`).join('')}</div>
      ${mode === 'days' ? `<div class="chips" style="margin-bottom:24px">${['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map((l, i) => `<button class="chip ${h.days.includes(i) ? 'on' : ''}" data-day="${i}" style="width:42px;padding:0;justify-content:center;--c:var(--green)">${l}</button>`).join('')}</div>`
      : `<div class="chips" style="margin-bottom:10px">${[1, 2, 3, 4, 5, 6].map(n => `<button class="chip ${pw === n ? 'on' : ''}" data-pw="${n}" style="width:46px;padding:0;justify-content:center;--c:var(--green)">${n}×</button>`).join('')}</div>
        <p class="foot-note" style="margin:0 4px 22px">Hij staat elke dag klaar tot je ${pw}× deze week hebt gehaald. Een dag overslaan mag.</p>`}
      ${habit ? `<button class="pill-btn full tinted" style="--c:var(--red)" data-del>${icon.trash} Verwijder gewoonte</button>` : ''}`;
    const t = $('#h-t', el); t.oninput = () => { h.title = t.value; $('[data-sheet=right]', el).disabled = !t.value.trim(); };
    $('[data-sheet=right]', el).disabled = !h.title.trim();
    $$('[data-em]', el).forEach(b => b.onclick = () => { h.emoji = b.dataset.em; render(el); });
    $$('[data-hmode]', el).forEach(b => b.onclick = () => { mode = b.dataset.hmode; render(el); });
    $$('[data-pw]', el).forEach(b => b.onclick = () => { pw = +b.dataset.pw; render(el); });
    $$('[data-day]', el).forEach(b => b.onclick = () => { const i = +b.dataset.day; h.days = h.days.includes(i) ? h.days.filter(x => x !== i) : [...h.days, i].sort(); render(el); });
    const del = $('[data-del]', el); if (del) del.onclick = () => confirmSheet('Gewoonte verwijderen?', `Weet je zeker dat je “${habit.title}” wilt verwijderen? Je reeks gaat dan verloren.`, 'Verwijder', () => { closeRef(); S.update(s => { s.habits = s.habits.filter(x => x.id !== habit.id); }); toast('Gewoonte verwijderd', '🗑️'); });
  };
  let closeRef;
  sheet({
    title: habit ? 'Gewoonte' : 'Nieuwe gewoonte', right: 'Bewaar',
    onMount(el, close) { closeRef = close; render(el); },
    onRight() {
      if (!h.title.trim()) return false;
      if (mode === 'days' && !h.days.length) { toast('Kies minstens één dag', '📅'); return false; }
      const data = { title: h.title.trim(), emoji: h.emoji, days: mode === 'week' ? [0, 1, 2, 3, 4, 5, 6] : h.days, perWeek: mode === 'week' ? pw : undefined };
      S.update(s => { if (habit) { const x = s.habits.find(y => y.id === habit.id); Object.assign(x, data); if (!data.perWeek) delete x.perWeek; } else s.habits.push({ id: S.uid(), ...data }); });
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
      ${dl ? (() => { const bl = S.blocksOf(dl.id).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), dn = bl.filter(b => b.done).length;
        return `<div class="form-label">Voorbereiding</div><div class="list" style="margin-bottom:16px">
          ${bl.map(b => `<div class="row static" style="--inset:16px"><div class="main"><div class="title ${b.done ? 'muted' : ''}">${b.done ? '✓ ' : ''}${esc(S.relDay(b.date))} · ${b.time}–${b.end}</div></div></div>`).join('')}
          <button class="row" data-plan style="--inset:16px"><span class="ic" style="--c:var(--indigo)">${icon.cal}</span><div class="main"><div class="title">${bl.length ? 'Meer blokjes plannen' : 'Plannen'}</div>${bl.length ? `<div class="sub">${dn}/${bl.length} gedaan</div>` : ''}</div>${icon.chev}</button></div>`; })() : ''}
      ${dl ? `<button class="pill-btn full tinted" style="--c:var(--blue);margin-bottom:10px" data-ical>${icon.cal} Zet in iPhone Agenda</button>` : ''}
      ${dl ? `<button class="pill-btn full tinted" style="--c:var(--red)" data-del>${icon.trash} Verwijder deadline</button>` : ''}`,
    onMount(el, close) {
      const t = $('#d-t', el);
      const btn = $('[data-sheet=right]', el);
      btn.disabled = !d.title.trim();
      t.oninput = () => { d.title = t.value; btn.disabled = !t.value.trim(); };
      $('#d-s', el).onchange = e => d.subjectId = e.target.value;
      $('#d-d', el).onchange = e => d.date = e.target.value || d.date;
      const del = $('[data-del]', el); if (del) del.onclick = () => confirmSheet('Deadline verwijderen?', `Weet je zeker dat je “${dl.title}” wilt verwijderen? Open studieblokjes verdwijnen ook.`, 'Verwijder', () => { close(); S.update(s => { s.deadlines = s.deadlines.filter(x => x.id !== dl.id); s.items = s.items.filter(i => i.deadlineId !== dl.id || i.done); }); toast('Deadline verwijderd', '🗑️'); });
      const ic = $('[data-ical]', el); if (ic) ic.onclick = () => calDeadline({ ...dl, title: d.title || dl.title, date: d.date });
      const pl = $('[data-plan]', el); if (pl) pl.onclick = () => { close(); setTimeout(() => blockSheet(S.get().deadlines.find(x => x.id === dl.id)), 300); };
      if (!dl) setTimeout(() => t.focus(), 350);
    },
    onRight() {
      if (!d.title.trim()) return false;
      let created = null;
      S.update(s => { if (dl) Object.assign(s.deadlines.find(x => x.id === dl.id), { title: d.title.trim(), subjectId: d.subjectId, date: d.date }); else s.deadlines.push(created = { id: S.uid(), title: d.title.trim(), subjectId: d.subjectId, date: d.date, done: false }); });
      if (created) {
        if (S.diffDays(S.today(), created.date) >= 1) setTimeout(() => blockSheet(created, true), 380);
        else toast('Deadline toegevoegd', '🎯');
      }
    },
  });
}

// ---------- Studieblokjes voor een deadline ----------
export function blockSheet(dl, fresh = false) {
  if (!dl) return;
  const daysLeft = S.diffDays(S.today(), dl.date);
  const o = { n: Math.max(1, Math.min(4, Math.ceil(daysLeft / 2))), dur: 60 };
  let blocks = S.suggestBlocks(dl, o.n, o.dur);
  const regen = () => { blocks = S.suggestBlocks(dl, o.n, o.dur); };
  const render = el => {
    const on = blocks.filter(b => b.on).length;
    $('.body', el).innerHTML = `
      <div class="dl-hero"><span class="em">🎯</span><div><b>${esc(dl.title)}</b><span>${daysLeft <= 0 ? 'Vandaag inleveren' : `Nog ${daysLeft} ${daysLeft === 1 ? 'dag' : 'dagen'} · ${esc(S.shortDate(dl.date))}`}</span></div></div>
      ${blocks.length ? `
      <p class="muted" style="font-size:calc(15 * var(--u));margin:0 4px 14px">Ik heb ${blocks.length === 1 ? 'een blokje' : `${blocks.length} blokjes`} op vrije momenten gezet. Vink uit wat niet uitkomt of pas de tijd aan.</p>
      <div class="bl-opts">
        <div class="stepper"><button data-n="-1" aria-label="Minder blokjes">−</button><span>${o.n} ${o.n === 1 ? 'blok' : 'blokken'}</span><button data-n="1" aria-label="Meer blokjes">+</button></div>
        ${segmented([['30', '30m'], ['60', '1u'], ['90', '1,5u']], String(o.dur), 'bldur')}
      </div>
      <div class="list bl-list">${blocks.map((b, i) => `
        <div class="row static bl ${b.on ? '' : 'off'}" style="--inset:52px">
          <button data-on="${i}" aria-label="${b.on ? 'Niet inplannen' : 'Wel inplannen'}">${checkbox(b.on, 'var(--indigo)')}</button>
          <div class="main"><div class="title">${esc(S.relDay(b.date))}</div><div class="sub">${esc(S.shortDate(b.date))} · tot ${b.end}</div></div>
          <input type="time" data-time="${i}" value="${b.time}" step="900" aria-label="Begintijd">
        </div>`).join('')}</div>
      <button class="pill-btn full mt" style="background:var(--indigo);color:#fff" data-go ${on ? '' : 'disabled'}>${on ? `Plan ${on} ${on === 1 ? 'blokje' : 'blokjes'} in` : 'Niets geselecteerd'}</button>`
      : `<div class="list"><div class="empty">Er zit geen dag meer tussen tot de deadline. Succes!</div></div>`}`;
    $$('[data-n]', el).forEach(b => b.onclick = () => { o.n = Math.max(1, Math.min(6, o.n + +b.dataset.n)); regen(); render(el); });
    $$('[data-seg="bldur"] [data-segval]', el).forEach(b => b.onclick = () => { o.dur = +b.dataset.segval; regen(); render(el); });
    $$('[data-on]', el).forEach(b => b.onclick = () => { const x = blocks[+b.dataset.on]; x.on = !x.on; render(el); });
    $$('[data-time]', el).forEach(inp => inp.onchange = () => {
      const x = blocks[+inp.dataset.time]; if (!inp.value) return;
      const [h, m] = inp.value.split(':').map(Number); const e = Math.min(23 * 60 + 59, h * 60 + m + o.dur);
      x.time = inp.value; x.end = `${String(Math.floor(e / 60)).padStart(2, '0')}:${String(e % 60).padStart(2, '0')}`;
      render(el);
    });
    const go = $('[data-go]', el); if (go) go.onclick = () => { const n = S.planBlocks(dl, blocks); closeRef(); toast(`${n} ${n === 1 ? 'blokje' : 'blokjes'} ingepland`, '📚'); };
  };
  let closeRef;
  sheet({
    title: 'Voorbereiding', left: fresh ? 'Later' : 'Annuleer',
    onMount(el, close) { closeRef = close; render(el); },
  });
}

// ---------- Fitness loggen ----------
const EXERCISES = ['Bankdrukken', 'Squat', 'Deadlift', 'Schouderdrukken', 'Lat pulldown', 'Roeien', 'Bicep curl', 'Triceps pushdown', 'Leg press', 'Pull-ups', 'Dips', 'Lunges'];
const kgTxt = kg => kg ? `${String(kg).replace('.', ',')} kg` : 'eigen gewicht';
const setsTxt = sets => {
  const same = sets.every(x => x.reps === sets[0].reps && x.kg === sets[0].kg);
  return same ? `${sets.length}×${sets[0].reps} · ${kgTxt(sets[0].kg)}` : sets.map(x => `${x.reps}×${x.kg ? String(x.kg).replace('.', ',') : '–'}`).join(', ');
};
const blankSets = (n = 3, reps = 10) => Array.from({ length: n }, () => ({ reps, kg: null }));
// sets voor een oefening: neem de gewichten van vorige keer over, anders het schema
// voorstel om zwaarder te gaan: vorige keer alle sets met het doel-aantal gehaald
function suggestKg(ex, prev) {
  if (!prev || !prev.sets.length) return null;
  const kg = Math.max(...prev.sets.map(x => x.kg || 0));
  const tgt = ex.target || Math.max(...prev.sets.map(x => x.reps || 0));
  if (!kg || !tgt || prev.sets.length < 2) return null;
  if (!prev.sets.every(x => (x.reps || 0) >= tgt && (x.kg || 0) >= kg)) return null;
  const next = Math.round((kg + (kg < 20 ? 1 : 2.5)) * 2) / 2;
  return ex.sets.some(x => (x.kg || 0) >= next) ? null : next;
}
function setsFor(name, plan) {
  const prev = S.lastExercise(name);
  if (plan) return Array.from({ length: plan.sets }, (_, i) => ({ reps: plan.reps, kg: prev?.sets[Math.min(i, prev.sets.length - 1)]?.kg ?? null }));
  return prev ? prev.sets.map(x => ({ ...x })) : blankSets();
}

export function gymSheet(opts = {}) {
  const st = S.get();
  const last = [...st.workouts].reverse().find(w => w.type === 'gym');
  const w = { title: 'Fitness', exercises: [], min: 60, routineId: null };
  const useRoutine = r => { w.title = r.name; w.routineId = r.id; w.exercises = r.exercises.map(e => ({ name: e.name, target: e.reps, sets: setsFor(e.name, e) })); };
  const fromLast = () => { w.title = last.title || 'Fitness'; w.exercises = last.exercises.map(e => ({ name: e.name, sets: e.sets.map(x => ({ ...x })) })); };
  if (opts.routine) useRoutine(opts.routine);
  const recs = S.records().lift;

  const render = el => {
    const routines = S.get().routines;
    $('.body', el).innerHTML = `
      <div class="form-group">
        <label class="field"><span>Naam</span><input id="g-t" value="${esc(w.title)}" style="text-align:right" placeholder="Bijv. Push day"></label>
        <label class="field"><span>Duur</span><input id="g-m" type="number" inputmode="numeric" value="${w.min}" style="max-width:80px"><span class="unit">min</span></label>
      </div>
      ${!w.exercises.length && (routines.length || last) ? `
        <div class="form-label">Begin snel</div>
        <div class="chips" style="margin-bottom:18px">
          ${routines.map(r => `<button class="chip start-chip" data-routine="${r.id}">${icon.dumbbell}${esc(r.name)}</button>`).join('')}
          ${last ? `<button class="chip start-chip" data-repeat>${icon.repeat}Vorige training</button>` : ''}
        </div>` : ''}
      ${w.exercises.map((ex, ei) => {
        const prev = ex.name && S.lastExercise(ex.name);
        const pr = recs[ex.name];
        const sug = suggestKg(ex, prev);
        return `
        <div class="ex">
          <div class="ex-h"><input data-exn="${ei}" value="${esc(ex.name)}" placeholder="Oefening"><button data-exdel="${ei}" aria-label="Verwijder oefening">${icon.trash}</button></div>
          ${prev || pr ? `<div class="ex-prev">${prev ? `<span>Vorige keer (${esc(S.relDay(prev.date).toLowerCase())}): ${esc(setsTxt(prev.sets))}</span>` : ''}${pr ? `<span class="pr">🏆 ${esc(kgTxt(pr.kg))} × ${pr.reps}</span>` : ''}</div>` : ''}
          ${sug ? `<button class="ex-sug" data-sug="${ei}" data-sugkg="${sug}">💡 Vorige keer alles gehaald. Probeer ${esc(kgTxt(sug))}</button>` : ''}
          ${ex.sets.map((x, si) => {
            const beat = pr && x.kg && (x.kg > pr.kg || (x.kg === pr.kg && (x.reps || 0) > pr.reps));
            return `<div class="set-row ${beat ? 'beat' : ''}">
            <span class="i">${beat ? '🏆' : si + 1}</span>
            <label><input data-reps="${ei}.${si}" type="number" inputmode="numeric" value="${x.reps ?? ''}" placeholder="0"><span>x</span></label>
            <label><input data-kg="${ei}.${si}" type="number" inputmode="decimal" step="0.5" value="${x.kg ?? ''}" placeholder="0"><span>kg</span></label>
            <button class="x" data-setdel="${ei}.${si}" aria-label="Verwijder set">${icon.x}</button></div>`;
          }).join('')}
          <button class="add-link" data-addset="${ei}">+ Set</button>
        </div>`;
      }).join('')}
      <div class="form-label">Oefening toevoegen</div>
      <div class="chips" style="margin-bottom:20px">
        ${EXERCISES.filter(n => !w.exercises.some(e => e.name === n)).map(n => `<button class="chip" data-addex="${esc(n)}" style="font-size:calc(14 * var(--u));height:34px">${esc(n)}</button>`).join('')}
        <button class="chip" data-addex="" style="font-size:calc(14 * var(--u));height:34px;color:var(--blue)">+ Eigen</button>
      </div>
      ${w.exercises.length && !w.routineId ? `<button class="pill-btn full tinted" style="--c:var(--orange);margin-bottom:12px" data-asroutine>${icon.plus} Bewaar als schema</button>` : ''}`;
    $('#g-t', el).oninput = e => w.title = e.target.value;
    $('#g-m', el).oninput = e => w.min = +e.target.value || 0;
    const rep = $('[data-repeat]', el); if (rep) rep.onclick = () => { fromLast(); render(el); };
    $$('[data-routine]', el).forEach(b => b.onclick = () => { useRoutine(S.get().routines.find(r => r.id === b.dataset.routine)); render(el); });
    $$('[data-exn]', el).forEach(i => { i.oninput = () => w.exercises[+i.dataset.exn].name = i.value; i.onchange = () => render(el); });
    const num = (i, key) => { const [a, b] = i.dataset[key].split('.'); w.exercises[a].sets[b][key] = i.value === '' ? null : +i.value; };
    $$('[data-reps]', el).forEach(i => { i.oninput = () => num(i, 'reps'); i.onchange = () => { render(el); if (i.value) startRest(); }; });
    $$('[data-sug]', el).forEach(b => b.onclick = () => { w.exercises[+b.dataset.sug].sets.forEach(x => x.kg = +b.dataset.sugkg); render(el); toast(`Op naar ${kgTxt(+b.dataset.sugkg)}!`, '💪'); });
    $$('[data-kg]', el).forEach(i => { i.oninput = () => num(i, 'kg'); i.onchange = () => render(el); });
    $$('[data-addset]', el).forEach(b => b.onclick = () => { const ex = w.exercises[+b.dataset.addset]; const ls = ex.sets[ex.sets.length - 1]; ex.sets.push(ls ? { ...ls } : { reps: 10, kg: null }); render(el); });
    $$('[data-setdel]', el).forEach(b => b.onclick = () => { const [a, c] = b.dataset.setdel.split('.'); w.exercises[a].sets.splice(c, 1); render(el); });
    $$('[data-exdel]', el).forEach(b => b.onclick = () => { w.exercises.splice(+b.dataset.exdel, 1); render(el); });
    $$('[data-addex]', el).forEach(b => b.onclick = () => {
      const name = b.dataset.addex;
      w.exercises.push({ name, sets: name ? setsFor(name) : blankSets() });
      render(el);
      if (!name) $(`[data-exn="${w.exercises.length - 1}"]`, el)?.focus();
    });
    const asr = $('[data-asroutine]', el); if (asr) asr.onclick = () => {
      const ex = w.exercises.filter(e => e.name.trim());
      if (!ex.length) return;
      const r = { id: S.uid(), name: w.title.trim() || 'Mijn schema', exercises: ex.map(e => ({ name: e.name.trim(), sets: e.sets.length || 3, reps: e.sets[0]?.reps || 10 })) };
      S.update(s => { s.routines.push(r); });
      w.routineId = r.id; render(el);
      toast(`Schema "${r.name}" bewaard`, '📋');
    };
  };
  // rusttimer tussen sets (zoals Strong/Hevy)
  let restEl = null, restEnd = 0, restT = null;
  const REST = () => S.get().settings.restSec || 90;
  const restTick = () => {
    const left = Math.ceil((restEnd - Date.now()) / 1000);
    if (left <= 0) {
      clearInterval(restT); restT = null; navigator.vibrate?.([200, 100, 200]);
      restEl.innerHTML = `<span class="rt">Rust voorbij · volgende set 💪</span>`; restEl.classList.add('end');
      setTimeout(() => { if (!restT) restEl.classList.remove('show', 'end'); }, 3500);
      return;
    }
    $('.rt b', restEl).textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  };
  const startRest = (sec = REST()) => {
    restEnd = Date.now() + sec * 1000; clearInterval(restT);
    restEl.classList.remove('end');
    restEl.innerHTML = `<span class="rt">⏱️ Rust <b></b></span><button data-rplus>+30</button><button data-rstop aria-label="Stop rusttimer">${icon.x}</button>`;
    restEl.classList.add('show'); restTick(); restT = setInterval(restTick, 250);
    $('[data-rplus]', restEl).onclick = () => { restEnd += 30000; restTick(); };
    $('[data-rstop]', restEl).onclick = () => { clearInterval(restT); restT = null; restEl.classList.remove('show'); };
  };
  sheet({
    title: 'Fitness loggen', right: 'Bewaar', full: true,
    onMount(el) { render(el); restEl = document.createElement('div'); restEl.className = 'rest-pill'; el.append(restEl); },
    onClose() { clearInterval(restT); },
    onRight() {
      const exercises = w.exercises.filter(e => e.name.trim()).map(e => ({ name: e.name.trim(), sets: e.sets.filter(x => x.reps) }));
      if (!exercises.length) { toast('Voeg minstens één oefening toe', '🏋️'); return false; }
      const draft = { id: '_new', type: 'gym', title: w.title.trim() || 'Fitness', exercises, min: w.min, date: S.today() };
      const prs = S.newRecords(draft);
      const wk = S.addWorkout({ type: 'gym', title: draft.title, exercises, min: w.min, routineId: w.routineId });
      setTimeout(() => workoutSummary(wk, prs), 380);
    },
  });
}

// ---------- Trainingsschema ----------
export function routineSheet(routine) {
  const r = routine ? JSON.parse(JSON.stringify(routine)) : { name: '', exercises: [] };
  let closeRef;
  const render = el => {
    $('.body', el).innerHTML = `
      <div class="form-group"><label class="field"><input id="rt-n" value="${esc(r.name)}" placeholder="Naam, bijv. Push day" autocomplete="off"></label></div>
      ${r.exercises.length ? `<div class="list" style="margin-bottom:16px">${r.exercises.map((e, i) => `
        <div class="row static rt-row" style="--inset:16px">
          <div class="main"><div class="title">${esc(e.name)}</div></div>
          <label class="mini-num"><input data-rs="${i}" type="number" inputmode="numeric" value="${e.sets}" aria-label="Sets"><span>sets</span></label>
          <label class="mini-num"><input data-rr="${i}" type="number" inputmode="numeric" value="${e.reps}" aria-label="Herhalingen"><span>x</span></label>
          <button class="x" data-rdel="${i}" aria-label="Verwijder">${icon.x}</button>
        </div>`).join('')}</div>` : `<p class="muted center" style="font-size:calc(15 * var(--u));margin:6px 0 16px">Kies hieronder de oefeningen van dit schema.</p>`}
      <div class="form-label">Oefening toevoegen</div>
      <div class="chips" style="margin-bottom:20px">
        ${EXERCISES.filter(n => !r.exercises.some(e => e.name === n)).map(n => `<button class="chip" data-radd="${esc(n)}" style="font-size:calc(14 * var(--u));height:34px">${esc(n)}</button>`).join('')}
        <label class="chip" style="font-size:calc(14 * var(--u));height:34px;padding:0 10px"><input id="rt-own" placeholder="+ Eigen" style="border:0;background:none;font:inherit;color:var(--label);width:90px;outline:none" enterkeyhint="done"></label>
      </div>
      ${routine ? `<button class="pill-btn full tinted" style="--c:var(--red)" data-rtdel>${icon.trash} Verwijder schema</button>` : ''}`;
    const n = $('#rt-n', el); n.oninput = () => { r.name = n.value; check(el); };
    $$('[data-rs]', el).forEach(i => i.oninput = () => r.exercises[+i.dataset.rs].sets = Math.max(1, +i.value || 1));
    $$('[data-rr]', el).forEach(i => i.oninput = () => r.exercises[+i.dataset.rr].reps = Math.max(1, +i.value || 1));
    $$('[data-rdel]', el).forEach(b => b.onclick = () => { r.exercises.splice(+b.dataset.rdel, 1); render(el); });
    $$('[data-radd]', el).forEach(b => b.onclick = () => { const p = S.lastExercise(b.dataset.radd); r.exercises.push({ name: b.dataset.radd, sets: p?.sets.length || 3, reps: p?.sets[0]?.reps || 10 }); render(el); });
    const own = $('#rt-own', el);
    own.onkeydown = e => { if (e.key === 'Enter' && own.value.trim()) { e.preventDefault(); r.exercises.push({ name: own.value.trim(), sets: 3, reps: 10 }); render(el); } };
    own.onchange = () => { if (own.value.trim()) { r.exercises.push({ name: own.value.trim(), sets: 3, reps: 10 }); render(el); } };
    const del = $('[data-rtdel]', el); if (del) del.onclick = () => confirmSheet('Schema verwijderen?', `"${routine.name}" verdwijnt. Je gelogde trainingen blijven bewaard.`, 'Verwijder', () => { closeRef(); S.update(s => { s.routines = s.routines.filter(x => x.id !== routine.id); }); });
    check(el);
  };
  const check = el => { $('[data-sheet=right]', el).disabled = !r.name.trim() || !r.exercises.length; };
  sheet({
    title: routine ? 'Schema' : 'Nieuw schema', right: 'Bewaar', full: true,
    onMount(el, close) { closeRef = close; render(el); if (!routine) setTimeout(() => $('#rt-n', el)?.focus(), 350); },
    onRight() {
      if (!r.name.trim() || !r.exercises.length) return false;
      S.update(s => { if (routine) Object.assign(s.routines.find(x => x.id === routine.id), { name: r.name.trim(), exercises: r.exercises }); else s.routines.push({ id: S.uid(), name: r.name.trim(), exercises: r.exercises }); });
      toast(routine ? 'Schema bijgewerkt' : 'Schema bewaard', '📋');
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
      const run = { id: '_new', type: 'run', title: 'Hardlopen', km, min: Math.round(min * 10) / 10, note: r.note.trim(), exercises: [], date: S.today() };
      const prs = S.newRecords(run);
      const wk = S.addWorkout({ type: 'run', title: 'Hardlopen', km, min: run.min, note: run.note, exercises: [] });
      setTimeout(() => workoutSummary(wk, prs), 380);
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
