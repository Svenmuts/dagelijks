// Alle data staat lokaal op het toestel (localStorage). Geen account, geen server.
const KEY = 'dagelijks.v1';

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

// ---------- datums ----------
const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => iso(new Date());
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5); // b - a
export const weekStart = s => { const d = parse(s); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return iso(d); };
export const weekDays = s => { const st = weekStart(s); return [0, 1, 2, 3, 4, 5, 6].map(i => addDays(st, i)); };
export const weekNo = s => { const d = parse(s); const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3 - (d.getDay() + 6) % 7); const w1 = new Date(t.getFullYear(), 0, 4); return 1 + Math.round(((t - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7); }; // ISO-weeknummer
export const dow = s => (parse(s).getDay() + 6) % 7; // 0 = maandag

const DAGEN = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
const DAGEN_K = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
export const dayName = s => DAGEN[dow(s)];
export const dayShort = s => DAGEN_K[dow(s)];
export const longDate = s => { const d = parse(s); return `${DAGEN[dow(s)]} ${d.getDate()} ${MAANDEN[d.getMonth()]}`; };
export const shortDate = s => { const d = parse(s); return `${d.getDate()} ${MAANDEN[d.getMonth()].slice(0, 3)}`; };
export const monthName = s => MAANDEN[parse(s).getMonth()];
export const relDay = s => {
  const n = diffDays(today(), s);
  if (n === 0) return 'Vandaag';
  if (n === 1) return 'Morgen';
  if (n === -1) return 'Gisteren';
  if (n > 1 && n < 7) return DAGEN[dow(s)][0].toUpperCase() + DAGEN[dow(s)].slice(1);
  return shortDate(s);
};
export const fmtMin = m => {
  m = Math.round(m);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h}u ${r}m` : `${h} uur`;
};
export const hours1 = m => (Math.round(m / 6) / 10).toLocaleString('nl-NL');

// ---------- stad ----------
export const BUILDINGS = {
  office: { name: 'Kantoor', area: 'plan', emoji: '🏢', color: '#007AFF', what: 'taken & gewoontes', fix: 'Rond een taak af' },
  school: { name: 'School', area: 'study', emoji: '🏫', color: '#5856D6', what: 'focussessies & deadlines', fix: 'Doe een focussessie' },
  gym:    { name: 'Sportschool', area: 'sport', emoji: '🏋️', color: '#FF9500', what: 'trainingen', fix: 'Log een training' },
};
export const AREA_BUILDING = { plan: 'office', study: 'school', sport: 'gym' };
export const AREAS = {
  plan:  { name: 'Planning', color: '#007AFF' },
  study: { name: 'Project', color: '#5856D6' },
  sport: { name: 'Sport', color: '#FF9500' },
};
export const LEVELS = [0, 40, 120, 260, 460, 720, 1050]; // xp-grens per level (0 = bouwplaats)
export const MAX_LEVEL = LEVELS.length - 1;
export const levelOf = xp => { let l = 0; for (let i = 0; i < LEVELS.length; i++) if (xp >= LEVELS[i]) l = i; return l; };
export const levelProgress = xp => {
  const l = levelOf(xp);
  if (l >= MAX_LEVEL) return 1;
  return (xp - LEVELS[l]) / (LEVELS[l + 1] - LEVELS[l]);
};
export const DECAY_DAYS = 3;

export const DECOR = [
  { kind: 'tree',    name: 'Boom',      emoji: '🌳', price: 2 },
  { kind: 'pine',    name: 'Den',       emoji: '🌲', price: 2 },
  { kind: 'flowers', name: 'Bloemen',   emoji: '🌷', price: 1 },
  { kind: 'bench',   name: 'Bankje',    emoji: '🪑', price: 3 },
  { kind: 'lamp',    name: 'Lantaarn',  emoji: '🏮', price: 3 },
  { kind: 'fountain',name: 'Fontein',   emoji: '⛲', price: 8 },
];
export const DECOR_SLOTS = 16;

// ---------- standaarddata ----------
export const DEFAULT_PROJECTS = [
  { id: 'school', name: 'School', color: '#5856D6' },
  { id: 'mls', name: 'Mutsaerslichtshows', color: '#FF9500' },
  { id: 'werk', name: 'Werk', color: '#34C759' },
  { id: 'algemeen', name: 'Algemeen', color: '#30B0C7' },
];
// v1 had losse vakken; die gaan nu allemaal op in "School"
function migrate(s) {
  if ((s.v || 1) >= 2) {
    if (s.v >= 3) return false;
    // v3: eigen project "Werk" voor zijn baan (naast Mutsaerslichtshows)
    if (!s.subjects.some(x => x.id === 'werk')) s.subjects.splice(Math.min(2, s.subjects.length), 0, { id: 'werk', name: 'Werk', color: '#34C759' });
    s.v = 3; return true;
  }
  const OLD = ['geluid', 'licht', 'podium', 'video'];
  const map = id => OLD.includes(id) ? 'school' : id;
  s.subjects = [...DEFAULT_PROJECTS.map(p => ({ ...p })), ...(s.subjects || []).filter(x => !OLD.includes(x.id) && !DEFAULT_PROJECTS.some(p => p.id === x.id))];
  (s.sessions || []).forEach(x => x.subjectId = map(x.subjectId));
  (s.deadlines || []).forEach(x => x.subjectId = map(x.subjectId));
  (s.items || []).forEach(x => { if (x.subjectId) x.subjectId = map(x.subjectId); });
  (s.series || []).forEach(x => { if (x.tpl?.subjectId) x.tpl.subjectId = map(x.tpl.subjectId); });
  if (s.focus?.subjectId) s.focus.subjectId = map(s.focus.subjectId);
  s.v = 3;
  return true;
}
const fresh = () => {
  const t = today();
  return {
    v: 3,
    created: t,
    settings: { name: 'Sven', notifications: false, focusMinutes: 25, theme: 'auto' },
    items: [],        // {id,title,kind:'task'|'event',date,time,end,area,done,doneAt,top,subjectId,seriesId}
    series: [],       // herhalingen: {id, rule, start, end, upto, tpl}
    habits: [
      { id: uid(), title: 'Water drinken', emoji: '💧', days: [0, 1, 2, 3, 4, 5, 6] },
      { id: uid(), title: 'Stretchen', emoji: '🧘', days: [0, 1, 2, 3, 4, 5, 6] },
      { id: uid(), title: 'Lezen', emoji: '📖', days: [0, 1, 2, 3, 4, 5, 6] },
    ],
    habitLog: {},     // datum -> [habitId]
    checkins: {},     // datum -> {sleep, energy, at}
    subjects: DEFAULT_PROJECTS.map(p => ({ ...p })), // projecten: waar je focustijd naartoe gaat
    deadlines: [],    // {id,subjectId,title,date,done}
    sessions: [],     // {id,subjectId,minutes,date,at}
    timetable: [],    // schoolrooster {id,day(0=ma),start,end,title,room}
    ttSkip: {},       // datum -> [lesId] die uitvalt
    ttOff: [],        // vrije periodes {id,name,from,to}
    ttEdit: {},       // datum -> {lesId: {start,end,room}} wijziging voor één les
    routines: [],     // trainingsschema's {id,name,exercises:[{name,sets,reps}]}
    rewards: [        // eigen beloningen om munten aan uit te geven
      { id: 'r1', title: 'Aflevering kijken', emoji: '📺', cost: 8 },
      { id: 'r2', title: 'Iets lekkers', emoji: '🍫', cost: 5 },
      { id: 'r3', title: 'Koffie halen', emoji: '☕️', cost: 6 },
      { id: 'r4', title: 'Uurtje gamen', emoji: '🎮', cost: 12 },
      { id: 'r5', title: 'Iets kopen voor mezelf', emoji: '🛍️', cost: 40 },
    ],
    rewardLog: [],    // {id,rewardId,title,emoji,cost,date,at}
    birthdays: [],    // {id,name,month(0-11),day,year?}
    steps: {},        // datum -> aantal stappen
    runPlan: null,    // hardloopschema {id,kind,start,days}
    lists: [          // lijstjes {id,name,emoji,items:[{id,t,done}]}
      { id: 'boodschappen', name: 'Boodschappen', emoji: '🛒', items: [] },
      { id: 'inpak', name: 'Inpaklijst', emoji: '🧳', items: [] },
      { id: 'ideeen', name: 'Ideeën', emoji: '💡', items: [] },
    ],
    restDays: {},     // datum -> true: rustdag, stad en reeks staan stil
    workouts: [],     // {id,date,type:'gym'|'run',title,exercises:[{name,sets:[{reps,kg}]}],km,min,note}
    city: {
      coins: 3,
      b: { office: { xp: 0, last: null, decay: 0 }, school: { xp: 0, last: null, decay: 0 }, gym: { xp: 0, last: null, decay: 0 } },
      decor: [],      // {slot, kind}
      completed: {},  // datum -> true (voltooide dag, beloning gegeven)
    },
    focus: null,      // lopende timer {subjectId, minutes, startedAt, endsAt, pausedLeft}
    seen: {},         // eenmalige dingen (bv. check-in automatisch geopend)
  };
};

let state = load();
const subs = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      const f = fresh();
      // nieuwe velden aanvullen bij updates
      for (const k of Object.keys(f)) if (s[k] === undefined) s[k] = f[k];
      s.settings = { ...f.settings, ...s.settings };
      s.city = { ...f.city, ...s.city, b: { ...f.city.b, ...s.city.b } };
      if (migrate(s)) try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { }
      return s;
    }
  } catch (e) {
    console.warn('load', e);
    // data kon niet gelezen worden: bewaar de ruwe data apart zodat er nooit iets verloren gaat
    try { const raw = localStorage.getItem(KEY); if (raw && !localStorage.getItem(KEY + '.kapot')) localStorage.setItem(KEY + '.kapot', raw); } catch { }
    window.__dagErr?.(e);
  }
  return fresh();
}

export const get = () => state;
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('save', e); }
  subs.forEach(fn => fn(state));
}
export const subscribe = fn => (subs.add(fn), () => subs.delete(fn));
export function update(fn) { fn(state); save(); }
export function replaceAll(s) { state = s; save(); }
export function resetAll() { state = fresh(); save(); }
export const exportJSON = () => JSON.stringify(state, null, 2);

// ---------- events voor beloningen ----------
const rewardSubs = new Set();
export const onReward = fn => rewardSubs.add(fn);
const emit = r => rewardSubs.forEach(fn => fn(r));

function touch(bKey, xp) {
  const b = state.city.b[bKey];
  const before = levelOf(b.xp);
  b.xp = Math.max(0, b.xp + xp);
  if (xp > 0) { b.last = today(); b.decay = 0; }
  const after = levelOf(b.xp);
}

// ---------- items ----------
export function addItem(it) {
  const item = { id: uid(), kind: 'task', date: null, time: null, end: null, area: 'plan', done: false, doneAt: null, top: false, subjectId: null, ...it };
  state.items.push(item); save(); return item;
}
export function editItem(id, patch) { const it = state.items.find(i => i.id === id); if (it) Object.assign(it, patch); save(); }

// ---------- herhalingen ----------
// Een herhaling maakt echte losse items aan tot ~6 maanden vooruit; bij het openen van de app wordt dat aangevuld.
export const REPEATS = { daily: 'Elke dag', weekdays: 'Elke werkdag', weekly: 'Elke week', biweekly: 'Om de week', monthly: 'Elke maand' };
const HORIZON = 182;
function matches(rule, start, d) {
  const n = diffDays(start, d);
  if (n < 0) return false;
  if (rule === 'daily') return true;
  if (rule === 'weekdays') return dow(d) < 5;
  if (rule === 'weekly') return n % 7 === 0;
  if (rule === 'biweekly') return n % 14 === 0;
  if (rule === 'monthly') return parse(d).getDate() === parse(start).getDate();
  return false;
}
function fillSeries(se) {
  const horizon = addDays(today(), HORIZON);
  let d = se.upto ? addDays(se.upto, 1) : se.start;
  const last = se.end && se.end < horizon ? se.end : horizon;
  for (; d <= last; d = addDays(d, 1)) {
    if (matches(se.rule, se.start, d)) state.items.push({ id: uid(), ...se.tpl, date: d, done: false, doneAt: null, top: false, seriesId: se.id });
  }
  se.upto = last > (se.upto || '') ? last : se.upto;
}
export function addSeries(data, rule) {
  const se = { id: uid(), rule, start: data.date, end: null, upto: null, tpl: { kind: data.kind, title: data.title, time: data.time, end: data.end, area: data.area, subjectId: data.subjectId } };
  state.series.push(se); fillSeries(se); save(); return se;
}
export function topUpSeries() {
  let n = state.items.length;
  state.series.forEach(se => { if (!se.end || se.end > (se.upto || '')) fillSeries(se); });
  if (state.items.length !== n) save();
}
export const seriesOf = it => it?.seriesId ? state.series.find(s => s.id === it.seriesId) : null;
// wijzig deze en alle volgende
export function editSeriesFrom(id, patch) {
  const it = state.items.find(i => i.id === id); const se = seriesOf(it); if (!se) return editItem(id, patch);
  const { date, ...rest } = patch;
  state.items.forEach(i => { if (i.seriesId === se.id && i.date >= it.date) Object.assign(i, rest); });
  Object.assign(se.tpl, rest);
  save();
}
// verwijder deze en alle volgende
export function endSeriesFrom(id) {
  const it = state.items.find(i => i.id === id); const se = seriesOf(it); if (!se) return deleteItem(id);
  state.items = state.items.filter(i => !(i.seriesId === se.id && i.date >= it.date && !i.done));
  se.end = addDays(it.date, -1);
  if (se.end < se.start) state.series = state.series.filter(x => x !== se);
  save();
}
export function deleteItem(id) {
  const it = state.items.find(i => i.id === id);
  if (it && it.done) touch(AREA_BUILDING[it.area] || 'office', -xpFor(it));
  state.items = state.items.filter(i => i.id !== id); save();
}
const xpFor = it => (it.top ? 15 : 10);
export const recent = { id: null, at: 0 };
const mark = id => { recent.id = id; recent.at = Date.now(); };
export const isRecent = id => recent.id === id && Date.now() - recent.at < 900;
export function toggleItem(id) {
  mark(id);
  const it = state.items.find(i => i.id === id); if (!it) return;
  it.done = !it.done; it.doneAt = it.done ? Date.now() : null;
  touch(AREA_BUILDING[it.area] || 'office', it.done ? xpFor(it) : -xpFor(it));
  if (it.done) emit({ type: 'task', item: it });
  checkDayComplete(it.date || today());
  save();
}
// ---------- schoolrooster ----------
// Lessen worden niet opgeslagen als items, maar elke dag uit het rooster afgeleid.
// cat: 'school' (lessen) of 'work' (werkdiensten); zonder cat = allebei
export const isOffDay = (d, cat) => state.ttOff.find(o => d >= o.from && d <= o.to && (!cat || (o.cat || 'school') === cat)) || null;
export function lessonsOn(d, withCancelled = false) {
  if (!state.timetable.length) return [];
  const w = dow(d), skip = state.ttSkip[d] || [];
  const sid = state.subjects.some(s => s.id === 'school') ? 'school' : null;
  const ov = state.ttEdit[d] || {};
  return state.timetable.filter(l => l.day === w && !isOffDay(d, l.cat || 'school')).map(l => {
    const o = ov[l.id] || {}, work = l.cat === 'work';
    return {
      id: `L:${l.id}:${d}`, lessonId: l.id, lesson: true, work, kind: 'event', title: l.title, room: o.room ?? l.room ?? '',
      date: d, time: o.start || l.start, end: o.end || l.end, area: 'study', subjectId: work ? (subject(l.subjectId) ? l.subjectId : null) : sid, done: false, top: false,
      cancelled: skip.includes(l.id), changed: !!ov[l.id],
    };
  }).filter(x => withCancelled || !x.cancelled);
}
export function findItem(id) {
  if (!id) return null;
  if (id.startsWith('L:')) { const [, lid, d] = id.split(':'); return lessonsOn(d, true).find(x => x.lessonId === lid) || null; }
  return state.items.find(i => i.id === id) || null;
}
// één les op één dag aanpassen (tijd en/of lokaal); patch null = terug naar rooster
export function setLessonOverride(d, lessonId, patch) {
  const day = state.ttEdit[d] || (state.ttEdit[d] = {});
  if (patch) day[lessonId] = { ...(day[lessonId] || {}), ...patch };
  else delete day[lessonId];
  if (!Object.keys(day).length) delete state.ttEdit[d];
  save();
}
export function toggleLessonSkip(d, lessonId) {
  const arr = state.ttSkip[d] || (state.ttSkip[d] = []);
  const i = arr.indexOf(lessonId);
  if (i >= 0) arr.splice(i, 1); else arr.push(lessonId);
  if (!arr.length) delete state.ttSkip[d];
  save();
}
const byTime = (a, b) => (a.kind === 'event' ? 0 : 1) - (b.kind === 'event' ? 0 : 1) || (a.time || '99').localeCompare(b.time || '99') || a.done - b.done;
export const itemsOn = d => [...state.items.filter(i => i.date === d), ...lessonsOn(d)]
  .sort(byTime);
export const undated = () => state.items.filter(i => !i.date && !i.done);
export const overdue = () => state.items.filter(i => i.kind === 'task' && !i.done && !i.seriesId && i.date && i.date < today());

// ---------- check-in & voltooide dag ----------
export function saveCheckin(d, { sleep, energy, top }) {
  state.checkins[d] = { sleep, energy, at: Date.now() };
  // top 3: bestaande top-items van vandaag bijwerken
  const existing = state.items.filter(i => i.date === d && i.top);
  if (!top) { checkDayComplete(d); save(); return; }
  existing.forEach(i => { if (!top.some(t => t.id === i.id)) i.top = false; });
  top.forEach(t => {
    if (!t.title.trim()) return;
    if (t.id) { const it = state.items.find(i => i.id === t.id); if (it) { it.top = true; it.title = t.title.trim(); } }
    else state.items.push({ id: uid(), kind: 'task', title: t.title.trim(), date: d, time: null, end: null, area: t.area || 'plan', done: false, doneAt: null, top: true, subjectId: null });
  });
  checkDayComplete(d);
  save();
}
export const topOf = d => state.items.filter(i => i.date === d && i.top);

export function dayStatus(d) {
  const top = topOf(d);
  const tasks = state.items.filter(i => i.date === d && i.kind === 'task');
  const done = tasks.filter(i => i.done).length;
  const checked = !!state.checkins[d];
  const habits = habitsDue(d), hDone = habits.filter(h => habitDone(d, h.id)).length;
  const all = tasks.length + habits.length;
  const complete = checked && all > 0 && done === tasks.length && hDone === habits.length;
  return { checked, top, tasks, done, total: tasks.length, complete };
}
function checkDayComplete(d) {
  const st = dayStatus(d);
  if (st.complete && !state.city.completed[d]) {
    state.city.completed[d] = true;
    Object.keys(state.city.b).forEach(k => { if (state.city.b[k].last || k === 'office') touch(k, 10); });
    emit({ type: 'day', date: d });
  }
}

// ---------- gewoontes ----------
export const habitsOn = d => state.habits.filter(h => h.perWeek || h.days.includes(dow(d)));
// gewoontes die vandaag echt moeten (x-per-week telt alleen mee als je hem vandaag doet)
export const habitsDue = d => habitsOn(d).filter(h => !h.perWeek || habitDone(d, h.id));
export const habitWeekCount = (id, d = today()) => weekDays(d).filter(x => x <= d && habitDone(x, id)).length;
export const habitDone = (d, id) => (state.habitLog[d] || []).includes(id);
export function toggleHabit(d, id) {
  mark('h' + id);
  const log = state.habitLog[d] || (state.habitLog[d] = []);
  const i = log.indexOf(id);
  if (i >= 0) { log.splice(i, 1); touch('office', -5); }
  else { log.push(id); touch('office', 5); emit({ type: 'habit' }); }
  checkDayComplete(d);
  save();
}
export function habitStreak(id) {
  const h = state.habits.find(x => x.id === id); if (!h) return 0;
  if (h.perWeek) { // weken op rij gehaald
    let n = 0, w = weekStart(today());
    if (habitWeekCount(id) < h.perWeek) w = addDays(w, -7);
    while (n < 200 && habitWeekCount(id, addDays(w, 6)) >= h.perWeek) { n++; w = addDays(w, -7); }
    return n;
  }
  let n = 0, d = today();
  if (!habitDone(d, id)) d = addDays(d, -1);
  for (let i = 0; i < 400; i++) {
    if (h.days.includes(dow(d))) { if (habitDone(d, id)) n++; else break; }
    d = addDays(d, -1);
  }
  return n;
}

// ---------- studie ----------
export const focusBuilding = subjectId => subjectId === 'school' ? 'school' : 'office';
export function addSession(subjectId, minutes) {
  minutes = Math.round(minutes);
  if (minutes < 1) return;
  state.sessions.push({ id: uid(), subjectId, minutes, date: today(), at: Date.now() });
  touch(focusBuilding(subjectId), minutes);
  emit({ type: 'focus', minutes });
  save();
}
export const studyMinutes = (from, to, subjectId) => state.sessions
  .filter(s => s.date >= from && s.date <= to && (!subjectId || s.subjectId === subjectId))
  .reduce((a, s) => a + s.minutes, 0);
// afgevinkte taken van een project (met hun tijd als ze een begin- en eindtijd hebben)
export function projectTasks(from, to, subjectId) {
  const list = state.items.filter(i => i.kind === 'task' && i.done && i.subjectId === subjectId && (() => { const d = i.date || (i.doneAt ? iso(new Date(i.doneAt)) : null); return d && d >= from && d <= to; })());
  const min = list.reduce((a, i) => { if (!i.time || !i.end) return a; const [h1, m1] = i.time.split(':').map(Number), [h2, m2] = i.end.split(':').map(Number); return a + Math.max(0, h2 * 60 + m2 - h1 * 60 - m1); }, 0);
  return { n: list.length, min };
}
export const subject = id => state.subjects.find(s => s.id === id);
export function toggleDeadline(id) {
  const d = state.deadlines.find(x => x.id === id); if (!d) return;
  d.done = !d.done; touch('school', d.done ? 20 : -20);
  if (d.done) emit({ type: 'task' });
  save();
}

// ---------- sport ----------
export function addWorkout(w) {
  const wk = { id: uid(), date: today(), at: Date.now(), ...w };
  state.workouts.push(wk);
  // hardloopschema: run van die dag (of de eerstvolgende open run) afvinken
  if (wk.type === 'run' && state.runPlan) {
    const open = state.items.filter(i => i.runPlan === state.runPlan.id && !i.done).sort((a, b) => a.date.localeCompare(b.date));
    const hit = open.find(i => i.date === wk.date) || open.find(i => i.date <= wk.date && diffDays(i.date, wk.date) <= 6) || open.find(i => i.date > wk.date && diffDays(wk.date, i.date) <= 3);
    if (hit) { hit.done = true; hit.doneAt = Date.now(); }
  }
  touch('gym', 40);
  emit({ type: 'workout' });
  save();
  return wk;
}
export function deleteWorkout(id) {
  state.workouts = state.workouts.filter(w => w.id !== id);
  touch('gym', -40); save();
}
export const workoutsIn = (from, to) => state.workouts.filter(w => w.date >= from && w.date <= to);

// vorige keer dat je deze oefening deed: {date, sets}
export function lastExercise(name, exceptId) {
  const n = name.trim().toLowerCase(); if (!n) return null;
  const ws = state.workouts.filter(w => w.type === 'gym' && w.id !== exceptId).sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0));
  for (const w of ws) { const e = (w.exercises || []).find(x => x.name.toLowerCase() === n); if (e && e.sets.length) return { date: w.date, sets: e.sets }; }
  return null;
}
// persoonlijke records
export const paceOf = w => w.min / w.km; // min per km
export function records(list = state.workouts) {
  const lift = {};
  list.filter(w => w.type === 'gym').forEach(w => (w.exercises || []).forEach(e => e.sets.forEach(s => {
    if (!s.kg || !s.reps) return;
    const k = e.name, cur = lift[k];
    if (!cur || s.kg > cur.kg || (s.kg === cur.kg && s.reps > cur.reps)) lift[k] = { name: k, kg: s.kg, reps: s.reps, date: w.date };
  })));
  const runs = list.filter(w => w.type === 'run' && w.km && w.min);
  const best = (arr, f) => arr.reduce((a, w) => (!a || f(w) < f(a) ? w : a), null);
  return {
    lift,
    longest: runs.reduce((a, w) => (!a || w.km > a.km ? w : a), null),
    pace: best(runs.filter(w => w.km >= 1), paceOf),
    fiveK: best(runs.filter(w => w.km >= 5), paceOf),
  };
}
// nieuwe records die deze training zou zetten
export function newRecords(w) {
  const before = records(state.workouts.filter(x => x.id !== w.id));
  const after = records([...state.workouts.filter(x => x.id !== w.id), w]);
  const out = [];
  for (const [k, r] of Object.entries(after.lift)) {
    const b = before.lift[k];
    if (b && (r.kg > b.kg || (r.kg === b.kg && r.reps > b.reps))) out.push(`${k} ${String(r.kg).replace('.', ',')} kg`);
  }
  if (w.type === 'run' && before.longest) {
    if (after.longest === w && w.km > before.longest.km) out.push(`langste loop ${String(w.km).replace('.', ',')} km`);
    if (before.pace && after.pace === w) out.push('snelste tempo');
  }
  return out;
}

// ---------- deadlines: studieblokjes ----------
export const blocksOf = dlId => state.items.filter(i => i.deadlineId === dlId);
const tMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const tStr = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export function isFree(date, start, dur) {
  return ![...state.items.filter(i => i.date === date), ...lessonsOn(date)].some(i => i.time && (() => {
    const s = tMin(i.time), e = i.end ? tMin(i.end) : s + (i.kind === 'event' ? 60 : 30);
    return s < start + dur && e > start;
  })());
}
// Stel n blokjes voor, verspreid over de dagen tot de deadline, op een vrij moment.
export function suggestBlocks(dl, n, dur) {
  const t = today(), now = new Date();
  const first = now.getHours() < 18 ? t : addDays(t, 1);
  const last = addDays(dl.date, -1);
  const days = [];
  for (let d = first; d <= last; d = addDays(d, 1)) days.push(d);
  if (!days.length) return [];
  n = Math.min(n, days.length);
  const picks = [];
  for (let i = 0; i < n; i++) picks.push(days[Math.round((days.length - 1) * (n === 1 ? 1 : i / (n - 1)))]);
  const PREF = [19 * 60, 16 * 60, 14 * 60, 20 * 60, 10 * 60, 11 * 60, 13 * 60, 17 * 60, 9 * 60];
  return [...new Set(picks)].map(d => {
    const nowM = d === t ? now.getHours() * 60 + now.getMinutes() + 30 : 0;
    const start = PREF.find(m => m >= nowM && m + dur <= 23 * 60 && isFree(d, m, dur)) ?? PREF.find(m => m >= nowM) ?? 19 * 60;
    return { date: d, time: tStr(start), end: tStr(Math.min(start + dur, 23 * 60 + 59)), on: true };
  });
}
export function planBlocks(dl, blocks) {
  const list = blocks.filter(b => b.on);
  list.forEach((b, i) => state.items.push({
    id: uid(), kind: 'task', title: `${dl.title} · blok ${i + 1}/${list.length}`, date: b.date, time: b.time, end: b.end,
    area: 'study', subjectId: dl.subjectId, done: false, doneAt: null, top: false, deadlineId: dl.id,
  }));
  save();
  return list.length;
}

// ---------- verval ----------
// Na 3 dagen niets: gebouw ziet er verwaarloosd uit. Elke 3 dagen extra: één level terug.
export function applyDecay() {
  const t = today();
  let changed = false;
  for (const [k, b] of Object.entries(state.city.b)) {
    if (!b.last) continue;
    const idle = diffDays(b.last, t) - restBetween(b.last, t);
    const steps = Math.floor(idle / DECAY_DAYS) - 1; // eerste 3 dagen alleen waarschuwing
    while ((b.decay || 0) < steps) {
      const l = levelOf(b.xp);
      if (l > 1) b.xp = LEVELS[l - 1];
      b.decay = (b.decay || 0) + 1; changed = true;
    }
  }
  if (changed) save();
}
export function buildingState(k) {
  const b = state.city.b[k];
  const idle = b.last ? diffDays(b.last, today()) - restBetween(b.last, today()) : null;
  return {
    ...b, level: levelOf(b.xp), progress: levelProgress(b.xp),
    idle,
    neglected: idle !== null && idle >= DECAY_DAYS,
    daysLeft: idle === null ? null : Math.max(0, DECAY_DAYS - idle),
  };
}
export const isRestDay = d => !!state.restDays[d];

// ---------- verjaardagen ----------
// datum van de verjaardag in jaar y (29 feb valt in een gewoon jaar op 28 feb)
const bdayIn = (b, y) => iso(new Date(y, b.month, Math.min(b.day, new Date(y, b.month + 1, 0).getDate())));
export function nextBday(b, from = today()) {
  const y = parse(from).getFullYear();
  const d = bdayIn(b, y);
  return d >= from ? d : bdayIn(b, y + 1);
}
export const ageOn = (b, d) => b.year ? parse(d).getFullYear() - b.year : null;
export const bdaysOn = d => state.birthdays.filter(b => bdayIn(b, parse(d).getFullYear()) === d).map(b => ({ ...b, age: ageOn(b, d), date: d }));
export const upcomingBdays = (days, from = today()) => state.birthdays
  .map(b => { const d = nextBday(b, from); return { ...b, date: d, inDays: diffDays(from, d), age: ageOn(b, d) }; })
  .filter(x => days == null || x.inDays <= days).sort((a, b) => a.inDays - b.inDays || a.name.localeCompare(b.name));
function restBetween(a, b) { return Object.keys(state.restDays).filter(d => d > a && d <= b).length; }

export function buyDecor(kind) {
  const d = DECOR.find(x => x.kind === kind);
  if (!d || state.city.coins < d.price) return false;
  const used = new Set(state.city.decor.map(x => x.slot));
  let slot = -1;
  for (let i = 0; i < DECOR_SLOTS; i++) if (!used.has(i)) { slot = i; break; }
  if (slot < 0) return false;
  state.city.coins -= d.price;
  state.city.decor.push({ slot, kind });
  save(); return true;
}

// ---------- statistiek ----------
export function activeDays() {
  const set = new Set();
  state.items.forEach(i => i.done && i.doneAt && set.add(iso(new Date(i.doneAt))));
  state.sessions.forEach(s => set.add(s.date));
  state.workouts.forEach(w => set.add(w.date));
  Object.entries(state.habitLog).forEach(([d, l]) => l.length && set.add(d));
  return set;
}
export function streak() {
  const set = activeDays();
  Object.keys(state.restDays).forEach(d => set.add(d));
  let d = today(), n = 0;
  if (!set.has(d)) d = addDays(d, -1);
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
