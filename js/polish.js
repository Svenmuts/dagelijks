// UX/UI-ronde: emoji per taak, drie ringen, tijdlijn op Vandaag, werkdruk-meter,
// kleur in de snelbalk, gewoontes vasthouden, samenvatting na training, krimpende titel.
import * as S from './store.js';
import { esc, icon, sheet, toast, confetti, $, $$ } from './ui.js';

const nl1 = n => String(Math.round(n * 10) / 10).replace('.', ',');
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };

// ================= emoji per taak =================
const EMOJI = [
  [/tandarts|kies/, '🦷'], [/dokter|huisarts|ziekenhuis|fysio/, '🩺'], [/kapper|haar knippen/, '💇'],
  [/boodschap|supermarkt|albert heijn|\bah\b|jumbo|lidl/, '🛒'], [/koken|eten maken|avondeten|lunch|ontbijt/, '🍳'], [/eten|diner|restaurant/, '🍽️'],
  [/sport|gym|fitness|training|trainen/, '🏋️'], [/hardlo|rennen|\brun\b|joggen/, '🏃'], [/zwem/, '🏊'], [/fiets/, '🚴'], [/wandel/, '🚶'], [/voetbal/, '⚽'],
  [/verjaardag|feest|borrel/, '🎉'], [/cadeau/, '🎁'], [/afspraak met|date\b|vrienden|afspreken/, '👋'],
  [/bellen|telefoon|call\b/, '📞'], [/mail|e-mail|mailen/, '✉️'], [/vergader|meeting|overleg/, '🗣️'],
  [/school|les\b|college|huiswerk|studie|leren|toets|tentamen|examen/, '📚'], [/verslag|schrijven|essay|opdracht/, '📝'], [/presentatie|pitch/, '🎤'],
  [/licht|lichtshow|show|dmx|opbouw|afbouw/, '💡'], [/klant|offerte|factuur/, '💼'], [/werk\b|dienst/, '💼'],
  [/schoonmaken|opruimen|stofzuig|poetsen|afwas/, '🧹'], [/was\b|wassen|strijken/, '🧺'], [/vuilnis|afval|container/, '🗑️'],
  [/auto|apk|tanken|garage/, '🚗'], [/trein|ns\b|reis|vlucht|vliegen|vakantie/, '✈️'], [/pakket|post|ophalen/, '📦'],
  [/betalen|rekening|bank|geld/, '💳'], [/kopen|bestellen|shoppen/, '🛍️'], [/muziek|gitaar|piano|oefenen/, '🎸'],
  [/lezen|boek/, '📖'], [/film|serie|netflix/, '🎬'], [/gamen|game/, '🎮'], [/slapen|dutje/, '😴'], [/medicijn|pil/, '💊'],
  [/plant|tuin/, '🪴'], [/hond|kat|dieren/, '🐾'], [/oma|opa|familie|mama|papa|ouders/, '👨‍👩‍👦'], [/haar|douche/, '🚿'],
];
export function emojiFor(title) {
  const t = (title || '').toLowerCase();
  if (/^\p{Extended_Pictographic}/u.test(title || '')) return '';
  for (const [re, e] of EMOJI) if (re.test(t)) return e;
  return '';
}

// ================= drie ringen =================
export function rings(vals, size = 78) {
  const sw = 8, gap = 2;
  return `<div class="rings" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}">${vals.map((v, i) => {
    const r = size / 2 - sw / 2 - i * (sw + gap), c = 2 * Math.PI * r;
    return `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="rbg" style="--c:${v.c};stroke-width:${sw}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="rfg" style="--c:${v.c};stroke-width:${sw}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, v.p))}"/>`;
  }).join('')}</svg></div>`;
}

// ================= tijdlijn van vandaag =================
export function dayTimeline(d) {
  const its = S.itemsOn(d).filter(i => i.time).sort((a, b) => a.time.localeCompare(b.time));
  if (!its.length) return '';
  const nm = nowMin(), isToday = d === S.today();
  const end = i => i.end ? toMin(i.end) : toMin(i.time) + (i.kind === 'event' ? 60 : 30);
  let nowDone = !isToday;
  const rows = [];
  its.forEach(i => {
    if (!nowDone && toMin(i.time) > nm) { rows.push(`<div class="dt-now"><span>${hhmm(nm)}</span></div>`); nowDone = true; }
    const a = S.AREAS[i.area] || S.AREAS.plan, subj = i.subjectId && S.subject(i.subjectId);
    const c = i.work && subj ? subj.color : a.color;
    const past = isToday && end(i) <= nm, live = isToday && toMin(i.time) <= nm && end(i) > nm;
    const em = emojiFor(i.title) || (i.lesson ? (i.work ? '💼' : '📚') : '');
    rows.push(`<button class="dt-row ${past ? 'past' : ''} ${live ? 'live' : ''} ${i.done ? 'done' : ''}" data-edit="${i.id}" style="--c:${c}">
      <span class="dt-time">${i.time}</span><span class="dt-dot"></span>
      <span class="dt-main"><b>${em ? em + ' ' : ''}${esc(i.title)}</b><span>${i.time}${i.end ? '–' + i.end : ''}${i.room ? ' · ' + esc(i.room) : ''}${live ? ' · nu bezig' : ''}</span></span></button>`);
  });
  if (!nowDone) rows.push(`<div class="dt-now"><span>${hhmm(nm)}</span></div>`);
  return `<div class="section-title">Je dag</div><section class="card day-tl">${rows.join('')}</section>`;
}

// ================= werkdruk-meter =================
export function workload(d) {
  if (d !== S.today()) return '';
  const nm = nowMin(), dayEnd = Math.max(22 * 60, nm);
  const avail = dayEnd - nm;
  if (avail < 30) return '';
  const its = S.itemsOn(d).filter(i => !i.done && !i.cancelled);
  let planned = 0;
  its.forEach(i => {
    if (i.time) { const s = Math.max(toMin(i.time), nm), e = i.end ? toMin(i.end) : toMin(i.time) + (i.kind === 'event' ? 60 : 30); planned += Math.max(0, Math.min(e, dayEnd) - s); }
    else if (i.kind === 'task') planned += i.small ? 15 : 30;
  });
  S.overdue().forEach(i => { planned += i.small ? 15 : 30; });
  if (!planned) return '';
  const p = planned / avail, cls = p > 1 ? 'over' : p > 0.8 ? 'full' : 'ok';
  const txt = p > 1 ? `Te vol: ${S.fmtMin(planned - avail)} meer dan je tijd. Schuif iets naar morgen.` : p > 0.8 ? 'Best vol. Plan niks meer bij.' : 'Ruim te doen 👍';
  return `<section class="workload ${cls}"><div class="wl-top"><span><b>${S.fmtMin(planned)}</b> gepland</span><span>${S.fmtMin(avail)} tot ${hhmm(dayEnd)}</span></div>
    <div class="wl-bar"><i style="width:${Math.min(100, p * 100)}%"></i></div><div class="wl-sub">${txt}</div></section>`;
}

// ================= kleur in de snelbalk =================
const DAGEN = 'maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag';
const MND = 'jan|feb|mrt|maa|apr|mei|jun|jul|aug|sep|okt|nov|dec';
const TT = '\\d{1,2}(?:[:.]\\d{2}|u(?:\\d{2})?)?';
export function highlightQuick(text) {
  const proj = S.get().subjects.map(s => s.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp([
    `(?<date>\\b(?:vandaag|vanavond|overmorgen|morgen|volgende week|over \\d{1,2} (?:dagen|dag|weken|week)|(?:op |volgende )?(?:${DAGEN})|\\d{1,2} (?:${MND})[a-z]*\\.?|\\d{1,2}[/-]\\d{1,2}|ooit|later)\\b)`,
    `(?<time>(?:\\b(?:van|om) )?\\b\\d{1,2}(?:[:.]\\d{2}|u(?:\\d{2})?)?\\s?(?:-|–|tot)\\s?${TT}\\b|\\b(?:om )?\\d{1,2}[:.]\\d{2}\\b|\\b\\d{1,2}u(?:\\d{2})?\\b|\\bom \\d{1,2}\\b)`,
    `(?<proj>\\b(?:${[...proj, 'mls'].join('|')})\\b)`,
    `(?<star>(?:^|\\s)!(?=\\s|$)|\\bbelangrijk\\b)`,
  ].join('|'), 'gi');
  let out = '', last = 0, m;
  while ((m = re.exec(text))) {
    if (!m[0]) { re.lastIndex++; continue; }
    const k = Object.entries(m.groups).find(([, v]) => v)?.[0];
    let cstyle = '';
    if (k === 'proj') { const s = S.get().subjects.find(x => x.name.toLowerCase() === m[0].toLowerCase()) || S.subject('mls'); cstyle = ` style="--c:${s?.color || 'var(--indigo)'}"`; }
    out += esc(text.slice(last, m.index)) + `<span class="qh-${k}"${cstyle}>${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + esc(text.slice(last));
}
export function bindHighlight(form) {
  const inp = form.querySelector('input'), hl = form.querySelector('.qhl');
  if (!inp || !hl) return;
  const up = () => { hl.innerHTML = highlightQuick(inp.value) + ' '; hl.scrollLeft = inp.scrollLeft; };
  inp.addEventListener('input', up); inp.addEventListener('scroll', () => hl.scrollLeft = inp.scrollLeft);
  inp.addEventListener('keyup', () => hl.scrollLeft = inp.scrollLeft);
  form.addEventListener('submit', () => setTimeout(up, 0));
  up();
}

// ================= gewoontes vasthouden =================
export const hold = { at: 0 };
export function bindHabitHold(root, d) {
  $$('[data-habit]', root).forEach(b => {
    let tm = null, x0 = 0, y0 = 0;
    const cancel = () => { clearTimeout(tm); tm = null; b.classList.remove('holding'); };
    b.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      x0 = e.clientX; y0 = e.clientY;
      b.classList.add('holding');
      tm = setTimeout(() => { tm = 'done'; b.classList.remove('holding'); hold.at = Date.now(); S.toggleHabit(d, b.dataset.habit); }, 450);
    });
    b.addEventListener('pointermove', e => { if (tm && tm !== 'done' && (Math.abs(e.clientX - x0) > 8 || Math.abs(e.clientY - y0) > 8)) cancel(); });
    b.addEventListener('pointerup', () => { if (tm !== 'done') cancel(); });
    b.addEventListener('pointercancel', cancel);
    b.addEventListener('pointerleave', () => { if (tm !== 'done') cancel(); });
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
}

// ================= samenvatting na training =================
const pace = m => { const s = Math.round(m * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const vol = w => (w.exercises || []).reduce((a, e) => a + (e.sets || []).reduce((x, s) => x + (+s.kg || 0) * (+s.reps || 0), 0), 0);
export function workoutSummary(w, prs = []) {
  const st = S.get();
  const prev = st.workouts.filter(x => x.id !== w.id && x.type === w.type && (w.type === 'run' || x.title === w.title) && (x.date < w.date || (x.date === w.date && (x.at || 0) < (w.at || 0)))).sort((a, b) => (b.date + (b.at || 0)).localeCompare(a.date + (a.at || 0)))[0];
  let tiles, cmp = '';
  if (w.type === 'run') {
    const p = w.min / w.km;
    tiles = [[nl1(w.km), 'km'], [S.fmtMin(Math.round(w.min)), 'tijd'], [pace(p), 'min/km']];
    if (prev) { const d = Math.round((prev.min / prev.km - p) * 60); cmp = d > 2 ? `⚡ ${d} sec/km sneller dan vorige keer` : d < -2 ? `${-d} sec/km rustiger dan vorige keer. Ook goed!` : 'Zelfde tempo als vorige keer. Lekker constant.'; }
  } else {
    const sets = w.exercises.reduce((a, e) => a + e.sets.length, 0), v = vol(w);
    tiles = [[w.exercises.length, w.exercises.length === 1 ? 'oefening' : 'oefeningen'], [sets, 'sets'], [v >= 1000 ? nl1(v / 1000) + ' t' : Math.round(v) + ' kg', 'volume']];
    if (prev && vol(prev)) { const d = Math.round((v / vol(prev) - 1) * 100); cmp = d > 2 ? `📈 ${d}% meer volume dan vorige ${esc(w.title)}` : d < -2 ? `${-d}% minder volume dan vorige keer. Herstel telt ook.` : 'Net zoveel als vorige keer. Volgende keer een kilo erbij?'; }
  }
  const monthN = S.workoutsIn(S.today().slice(0, 8) + '01', S.today()).length;
  sheet({
    title: w.type === 'run' ? 'Run gelogd' : 'Training gelogd', left: 'Sluit',
    body: `<div class="ws-hero ${w.type}"><span class="e">${w.type === 'run' ? '🏃' : '🏋️'}</span><b>${prs.length ? 'Nieuw record!' : w.type === 'run' ? 'Lekker gelopen!' : 'Sterk bezig!'}</b><span>${esc(w.title)} · ${esc(S.relDay(w.date))}</span></div>
      <div class="rv-grid">${tiles.map(([v, k]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>
      ${prs.length ? `<div class="ws-prs">${prs.map(p => `<span>🏆 ${esc(p)}</span>`).join('')}</div>` : ''}
      ${cmp ? `<p class="ws-cmp">${cmp}</p>` : ''}
      <p class="ws-month">${monthN}${monthN === 1 ? 'e' : 'e'} training deze maand</p>
      <button class="pill-btn blue full" data-ok style="height:50px">Top!</button>`,
    onMount(el, close) { $('[data-ok]', el).onclick = close; if (prs.length) setTimeout(confetti, 300); },
  });
}

// ================= krimpende titel =================
export function initMiniHead(view) {
  const mh = document.createElement('div');
  mh.className = 'mini-head'; mh.setAttribute('aria-hidden', 'true');
  mh.innerHTML = '<span></span>';
  document.body.append(mh);
  const upd = () => {
    const h = view.querySelector('.head h1');
    if (!h) { mh.classList.remove('show'); return; }
    mh.firstChild.textContent = h.textContent;
    const show = view.scrollTop > h.offsetTop + h.offsetHeight - 8;
    mh.classList.toggle('show', show);
    view.classList.toggle('scrolled', show);
  };
  view.addEventListener('scroll', upd, { passive: true });
  return upd;
}
