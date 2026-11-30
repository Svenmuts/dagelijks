// Extra's: dag plannen, ochtend-opruimen en het weekoverzicht.
import * as S from './store.js';
import { esc, icon, sheet, toast, confetti, $, $$ } from './ui.js';
import { planDay, withUndo } from './ux.js';
import { blockSheet } from './sheets.js';
import { calBday } from './more.js';

// ---------- verjaardagen ----------
const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
export const bdayLine = b => `${b.name}${b.age ? ` wordt ${b.age}` : ''}`;
export const inDaysTxt = n => n === 0 ? 'vandaag' : n === 1 ? 'morgen' : `over ${n} dagen`;
export function bdaySheet(bd, preset = {}) {
  const b = bd ? { ...bd } : { name: '', day: 1, month: 0, year: null, ...preset };
  let closeRef;
  const days = () => new Date(2024, b.month + 1, 0).getDate();
  const draw = el => {
    $('.body', el).innerHTML = `
      <div class="form-group">
        <label class="field"><span style="font-size:calc(22 * var(--u))">🎂</span><input id="b-n" value="${esc(b.name)}" placeholder="Naam" autocomplete="off"></label>
      </div>
      <div class="form-group">
        <label class="field"><span>Dag</span><select id="b-d">${Array.from({ length: days() }, (_, i) => `<option value="${i + 1}" ${b.day === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></label>
        <label class="field"><span>Maand</span><select id="b-m">${MAANDEN.map((m, i) => `<option value="${i}" ${b.month === i ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
        <label class="field"><span>Geboortejaar</span><input id="b-y" type="number" inputmode="numeric" placeholder="Optioneel" value="${b.year || ''}" style="max-width:110px;text-align:right"></label>
      </div>
      <p class="foot-note">Staat elk jaar vanzelf in je agenda. Met een geboortejaar zie je ook hoe oud iemand wordt.</p>
      ${bd ? `<button class="pill-btn full tinted mt" style="--c:var(--blue)" data-ical>${icon.cal} Zet in iPhone Agenda</button>` : ''}
      ${bd ? `<button class="pill-btn full tinted mt" style="--c:var(--red)" data-del>${icon.trash} Verwijder verjaardag</button>` : ''}`;
    const btn = $('[data-sheet=right]', el);
    const n = $('#b-n', el); n.oninput = () => { b.name = n.value; btn.disabled = !n.value.trim(); };
    btn.disabled = !b.name.trim();
    $('#b-d', el).onchange = e => b.day = +e.target.value;
    $('#b-m', el).onchange = e => { b.month = +e.target.value; b.day = Math.min(b.day, days()); draw(el); };
    $('#b-y', el).oninput = e => { const y = +e.target.value; b.year = y >= 1900 && y <= new Date().getFullYear() ? y : null; };
    const ic = $('[data-ical]', el); if (ic) ic.onclick = () => calBday({ ...bd, ...b });
    const del = $('[data-del]', el); if (del) del.onclick = () => { S.update(s => { s.birthdays = s.birthdays.filter(x => x.id !== bd.id); }); closeRef(); toast('Verjaardag verwijderd', '🗑️'); };
  };
  sheet({
    title: bd ? 'Verjaardag' : 'Nieuwe verjaardag', right: 'Bewaar',
    onMount(el, close) { closeRef = close; draw(el); if (!bd && !b.name) setTimeout(() => $('#b-n', el)?.focus(), 350); },
    onRight() {
      if (!b.name.trim()) return false;
      const data = { name: b.name.trim(), day: b.day, month: b.month, year: b.year || null };
      S.update(s => { if (bd) Object.assign(s.birthdays.find(x => x.id === bd.id), data); else s.birthdays.push({ id: S.uid(), ...data }); });
      toast(bd ? 'Bewaard' : `Verjaardag van ${data.name} staat erin`, '🎂');
    },
  });
}
export function bdayListSheet() {
  let closeRef;
  const draw = el => {
    const list = S.upcomingBdays(null);
    $('.body', el).innerHTML = `
      ${list.length ? `<div class="list">${list.map(b => `<button class="row" data-bd="${b.id}" style="--inset:58px">
        <span class="bd-e">🎂</span><div class="main"><div class="title">${esc(bdayLine(b))}</div><div class="sub">${esc(S.shortDate(b.date))} · ${inDaysTxt(b.inDays)}</div></div>${icon.chev}</button>`).join('')}</div>`
        : `<div class="list"><div class="empty"><span class="em">🎂</span>Nog geen verjaardagen. Tip: typ op Vandaag <b>verjaardag Tim 12 mei</b>.</div></div>`}
      <button class="pill-btn blue full mt" data-newbd>${icon.plus} Verjaardag toevoegen</button>`;
    $$('[data-bd]', el).forEach(x => x.onclick = () => { closeRef(); bdaySheet(S.get().birthdays.find(b => b.id === x.dataset.bd)); });
    $('[data-newbd]', el).onclick = () => { closeRef(); bdaySheet(); };
  };
  sheet({ title: 'Verjaardagen', left: 'Klaar', onMount(el, close) { closeRef = close; draw(el); } });
}

// ---------- plan mijn dag ----------
export function planDaySheet() {
  const plan = planDay();
  const left = S.itemsOn(S.today()).filter(i => i.kind === 'task' && !i.done && !i.time && !i.lesson).length - plan.length;
  if (!plan.length) { toast('Geen vrije tijd meer vandaag om taken in te plannen', '🌙'); return; }
  const on = new Set(plan.map(p => p.id));
  const draw = el => {
    $('.body', el).innerHTML = `
      <p class="muted center" style="margin:0 8px 14px;font-size:calc(15 * var(--u))">Zo past het tussen je lessen en afspraken. Vink uit wat je niet wilt inplannen.</p>
      <div class="list">${plan.map(p => `<button class="row plan-row ${on.has(p.id) ? '' : 'off'}" data-p="${p.id}" style="--inset:16px">
        <span class="pt">${p.time}</span><div class="main"><div class="title">${esc(p.title)}</div><div class="sub">${p.time}–${p.end}</div></div>
        <span class="pck">${on.has(p.id) ? icon.check : ''}</span></button>`).join('')}</div>
      ${left > 0 ? `<p class="foot-note">${left} ${left === 1 ? 'taak past' : 'taken passen'} vandaag niet meer. Die blijven gewoon op je lijst.</p>` : ''}`;
    $$('[data-p]', el).forEach(b => b.onclick = () => { on.has(b.dataset.p) ? on.delete(b.dataset.p) : on.add(b.dataset.p); draw(el); });
  };
  sheet({
    title: 'Plan mijn dag', right: 'Plan in',
    onMount(el) { draw(el); },
    onRight() {
      const pick = plan.filter(p => on.has(p.id));
      if (!pick.length) return;
      withUndo(`${pick.length} ${pick.length === 1 ? 'taak' : 'taken'} ingepland`, '🗓️', () => S.update(s => pick.forEach(p => Object.assign(s.items.find(i => i.id === p.id), { time: p.time, end: p.end }))));
    },
  });
}

// ---------- ochtend-opruimen ----------
export function cleanupSheet() {
  let closeRef;
  const draw = el => {
    const list = S.overdue();
    if (!list.length) { closeRef(); toast('Alles is opgeruimd', '✨'); return; }
    $('.body', el).innerHTML = `
      <p class="muted center" style="margin:0 8px 14px;font-size:calc(15 * var(--u))">Deze taken staan nog open van eerder. Wat doe je ermee?</p>
      <div class="list">${list.map(i => `<div class="row static cl-row" style="--inset:16px">
        <div class="main"><div class="title">${esc(i.title)}</div><div class="sub">${esc(S.relDay(i.date))}</div></div>
        <div class="cl-btns">
          <button data-cl="today" data-id="${i.id}" aria-label="Naar vandaag">Vandaag</button>
          <button data-cl="later" data-id="${i.id}" aria-label="Naar later">Later</button>
          <button data-cl="del" data-id="${i.id}" aria-label="Weg ermee" class="del">${icon.trash}</button>
        </div></div>`).join('')}</div>
      <button class="pill-btn blue full mt" data-all>Alles naar vandaag</button>`;
    $$('[data-cl]', el).forEach(b => b.onclick = () => {
      const id = b.dataset.id, k = b.dataset.cl;
      if (k === 'del') S.deleteItem(id); else S.editItem(id, { date: k === 'today' ? S.today() : null, time: null, end: null });
      draw(el);
    });
    $('[data-all]', el).onclick = () => { S.update(s => S.overdue().forEach(i => { const x = s.items.find(y => y.id === i.id); x.date = S.today(); x.time = null; x.end = null; })); closeRef(); toast('Alles staat op vandaag', '📋'); };
  };
  sheet({ title: 'Even opruimen', left: 'Klaar', onMount(el, close) { closeRef = close; draw(el); } });
}

// ---------- weekoverzicht (zondag en maandag) ----------
export function reviewWeek() {
  const t = S.today(), w = S.dow(t);
  if (w === 6) return S.weekStart(t);
  if (w === 0) return S.addDays(S.weekStart(t), -7);
  return null;
}
export const reviewDue = () => { const ws = reviewWeek(); return ws && S.get().seen.review !== ws ? ws : null; };

export function reviewSheet(ws = reviewWeek() || S.addDays(S.weekStart(S.today()), -7)) {
  const st = S.get(), we = S.addDays(ws, 6), inW = d => d >= ws && d <= we;
  const focus = S.studyMinutes(ws, we);
  const perProj = st.subjects.map(p => ({ p, m: S.studyMinutes(ws, we, p.id) })).filter(x => x.m);
  const wos = st.workouts.filter(x => inW(x.date));
  const km = wos.filter(x => x.type === 'run').reduce((a, x) => a + (+x.km || 0), 0);
  const tasks = st.items.filter(i => i.done && i.doneAt && inW(S.iso(new Date(i.doneAt)))).length;
  const days = Object.keys(st.city.completed).filter(inW).length;
  const hab = Object.entries(st.habitLog).filter(([d]) => inW(d)).reduce((a, [, l]) => a + l.length, 0);
  const ns = S.addDays(ws, 7), ne = S.addDays(ns, 6);
  const nextDl = st.deadlines.filter(x => !x.done && x.date >= ns && x.date <= ne).sort((a, b) => a.date.localeCompare(b.date));
  const lessons = S.weekDays(ns).reduce((a, d) => a + S.lessonsOn(d).length, 0);
  const events = st.items.filter(i => i.kind === 'event' && i.date >= ns && i.date <= ne).length;
  const nl = n => String(Math.round(n * 10) / 10).replace('.', ',');
  const mood = days >= 5 ? 'Topweek! 🔥' : focus >= 300 || wos.length >= 3 ? 'Sterke week 💪' : tasks + hab > 10 ? 'Lekker bezig 👍' : 'Rustige week. Volgende week weer een stapje 🌱';
  let closeRef;
  sheet({
    title: 'Je week', left: 'Klaar',
    body: `
      <p class="muted center" style="margin:0 8px 4px;font-size:calc(15 * var(--u))">${S.shortDate(ws)} – ${S.shortDate(we)}</p>
      <h2 class="rv-mood">${mood}</h2>
      <div class="rv-grid">
        <div><b>${S.fmtMin(focus)}</b><span>gefocust</span></div>
        <div><b>${wos.length}</b><span>${wos.length === 1 ? 'training' : 'trainingen'}${km ? ` · ${nl(km)} km` : ''}</span></div>
        <div><b>${tasks}</b><span>taken af</span></div>
        <div><b>${hab}</b><span>gewoontes</span></div>
        <div><b>${days}/7</b><span>dagen voltooid</span></div>
        <div><b>🔥 ${S.streak()}</b><span>dagen op rij</span></div>
      </div>
      ${perProj.length ? `<div class="form-label">Focus per project</div><div class="list" style="margin-bottom:16px">${perProj.map(({ p, m }) => `<div class="row static" style="--inset:16px"><span class="dot" style="--c:${p.color}"></span><div class="main">${esc(p.name)}</div><span class="trail">${S.fmtMin(m)}</span></div>`).join('')}</div>` : ''}
      <div class="form-label">Komende week</div>
      <div class="list">
        <div class="row static" style="--inset:16px"><div class="main">${lessons} lessen · ${events} afspraken</div></div>
        ${nextDl.map(x => { const bl = S.blocksOf(x.id).length; return `<div class="row static" style="--inset:16px"><span class="ic" style="--c:var(--red)">${icon.flag}</span><div class="main"><div class="title">${esc(x.title)}</div><div class="sub">${esc(S.relDay(x.date))}${bl ? ` · ${bl} studieblokjes gepland` : ''}</div></div>${bl ? '' : `<button class="pill-btn tinted" style="--c:var(--indigo);height:32px;padding:0 12px;font-size:calc(14 * var(--u))" data-blocks="${x.id}">Plan blokjes</button>`}</div>`; }).join('')}
        ${nextDl.length ? '' : `<div class="row static" style="--inset:16px"><div class="main muted">Geen deadlines volgende week</div></div>`}
      </div>`,
    onMount(el, close) {
      closeRef = close;
      $$('[data-blocks]', el).forEach(b => b.onclick = () => { close(); blockSheet(S.get().deadlines.find(x => x.id === b.dataset.blocks)); });
    },
    onClose() { S.update(s => { s.seen.review = ws; }); },
  });
}
