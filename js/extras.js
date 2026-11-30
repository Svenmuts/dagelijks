// Extra's uit de vergelijking met grote apps: winkel met eigen beloningen, rustdag,
// dag plannen, ochtend-opruimen en het weekoverzicht.
import * as S from './store.js';
import { esc, icon, sheet, toast, confetti, $, $$ } from './ui.js';
import { planDay, withUndo } from './ux.js';
import { blockSheet } from './sheets.js';

// ---------- winkel: beloningen, rustdag, decoratie ----------
const REW_EMOJI = ['📺', '🍫', '☕️', '🎮', '🍕', '🛍️', '🎬', '🍦', '😴', '🎧', '🏖️', '🍔'];
export function shopSheet(tab = 'rewards') {
  let closeRef;
  const draw = el => {
    const st = S.get(), t = S.today();
    const free = S.DECOR_SLOTS - st.city.decor.length;
    const rest = S.isRestDay(t);
    const recent = [...st.rewardLog].reverse().slice(0, 3);
    $('.body', el).innerHTML = `
      <div class="coin-hero"><b>🪙 ${st.city.coins}</b><span>Verdien munten met taken (+1), trainingen (+2), focus van 25+ min (+1, +1 bonus als je in de app blijft) en een voltooide dag (+3).</span></div>
      <div class="seg shop-seg">${[['rewards', 'Beloningen'], ['rest', 'Rustdag'], ['decor', 'Stad']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>
      ${tab === 'rewards' ? `
        <div class="list">${st.rewards.map(r => `
          <div class="row static rw" style="--inset:62px">
            <span class="rw-e">${r.emoji}</span>
            <button class="main" data-editrw="${r.id}"><div class="title">${esc(r.title)}</div><div class="sub">🪙 ${r.cost}</div></button>
            <button class="pill-btn tinted" style="--c:var(--orange)" data-redeem="${r.id}" ${st.city.coins < r.cost ? 'disabled' : ''}>${st.city.coins < r.cost ? `Nog ${r.cost - st.city.coins}` : 'Pak hem'}</button>
          </div>`).join('')}
          <button class="row add-row" data-newrw style="--inset:16px">${icon.plus}<div class="main">Eigen beloning toevoegen</div></button>
        </div>
        ${recent.length ? `<p class="foot-note">Laatst verzilverd: ${recent.map(r => `${r.emoji} ${esc(r.title)} (${esc(S.relDay(r.date).toLowerCase())})`).join(' · ')}</p>`
          : `<p class="foot-note">Zet hier dingen waar je zin in hebt. Eerst je werk doen, dan genieten zonder schuldgevoel.</p>`}`
      : tab === 'rest' ? `
        <div class="card center rest-card">
          <div class="em">${rest ? '😌' : '🛋️'}</div>
          <b>${rest ? 'Vandaag is een rustdag' : 'Even niks? Neem een rustdag'}</b>
          <p>Op een rustdag vervalt je stad niet en blijft je reeks staan. Handig als je ziek bent of gewoon even moet opladen.</p>
          ${rest ? '' : `<button class="pill-btn blue full" data-rest ${st.city.coins < S.REST_PRICE ? 'disabled' : ''}>Rustdag nemen · 🪙 ${S.REST_PRICE}</button>`}
        </div>
        <p class="foot-note center">${(n => n === 1 ? "1 rustdag" : n + " rustdagen")(Object.keys(st.restDays).length)} genomen</p>`
      : `
        <div class="shop">${S.DECOR.map(d => `<button data-buy="${d.kind}" ${st.city.coins < d.price || !free ? 'disabled' : ''}>
          <span class="e">${d.emoji}</span>${esc(d.name)}<span class="p">🪙 ${d.price}</span></button>`).join('')}</div>
        <p class="foot-note center mt">${free ? `Nog ${free} vrije plekken in je stad.` : 'Je stad zit vol. Wat een plaatje!'}</p>`}`;
    $$('[data-tab]', el).forEach(b => b.onclick = () => { tab = b.dataset.tab; draw(el); });
    $$('[data-redeem]', el).forEach(b => b.onclick = () => {
      const r = S.get().rewards.find(x => x.id === b.dataset.redeem);
      if (S.redeem(r.id)) { confetti(); toast(`Geniet ervan: ${r.title}`, r.emoji); draw(el); }
    });
    $$('[data-editrw]', el).forEach(b => b.onclick = () => rewardSheet(S.get().rewards.find(x => x.id === b.dataset.editrw), () => draw(el)));
    const nr = $('[data-newrw]', el); if (nr) nr.onclick = () => rewardSheet(null, () => draw(el));
    const rs = $('[data-rest]', el); if (rs) rs.onclick = () => { if (S.takeRestDay()) { toast('Rustdag! Je stad en reeks staan vandaag stil', '😌'); draw(el); } };
    $$('[data-buy]', el).forEach(b => b.onclick = () => {
      const d = S.DECOR.find(x => x.kind === b.dataset.buy);
      if (S.buyDecor(d.kind)) { closeRef(); toast(`${d.name} geplaatst!`, d.emoji); }
    });
  };
  sheet({ title: 'Winkel', left: 'Klaar', onMount(el, close) { closeRef = close; draw(el); } });
}

function rewardSheet(rw, after) {
  const r = rw ? { ...rw } : { title: '', emoji: '🎬', cost: 10 };
  let closeRef;
  const draw = el => {
    $('.body', el).innerHTML = `
      <div class="form-group">
        <label class="field"><span style="font-size:calc(24 * var(--u))">${r.emoji}</span><input id="rw-t" placeholder="Bijv. film kijken" value="${esc(r.title)}" autocomplete="off"></label>
        <label class="field"><span>Prijs</span><input id="rw-c" type="number" inputmode="numeric" min="1" value="${r.cost}" style="max-width:80px;text-align:right"><span class="unit">munten</span></label>
      </div>
      <div class="form-label">Icoon</div>
      <div class="chips" style="margin-bottom:20px">${REW_EMOJI.map(e => `<button class="chip ${r.emoji === e ? 'on' : ''}" data-em="${e}" style="width:44px;height:44px;padding:0;justify-content:center;font-size:calc(22 * var(--u))">${e}</button>`).join('')}</div>
      <p class="foot-note" style="margin:0 4px 18px">Tip: kleine dingen 5 tot 10 munten, iets groots 30 of meer. Zo voelt het echt verdiend.</p>
      ${rw ? `<button class="pill-btn full tinted" style="--c:var(--red)" data-del>${icon.trash} Verwijder beloning</button>` : ''}`;
    const ti = $('#rw-t', el); ti.oninput = () => { r.title = ti.value; $('[data-sheet=right]', el).disabled = !ti.value.trim(); };
    $('#rw-c', el).oninput = e => r.cost = Math.max(1, Math.round(+e.target.value || 1));
    $('[data-sheet=right]', el).disabled = !r.title.trim();
    $$('[data-em]', el).forEach(b => b.onclick = () => { r.emoji = b.dataset.em; draw(el); });
    const del = $('[data-del]', el); if (del) del.onclick = () => { S.update(s => { s.rewards = s.rewards.filter(x => x.id !== rw.id); }); closeRef(); after?.(); };
  };
  sheet({
    title: rw ? 'Beloning' : 'Nieuwe beloning', right: 'Bewaar',
    onMount(el, close) { closeRef = close; draw(el); if (!rw) setTimeout(() => $('#rw-t', el)?.focus(), 350); },
    onRight() {
      if (!r.title.trim()) return false;
      S.update(s => { if (rw) Object.assign(s.rewards.find(x => x.id === rw.id), { title: r.title.trim(), emoji: r.emoji, cost: r.cost }); else s.rewards.push({ id: S.uid(), title: r.title.trim(), emoji: r.emoji, cost: r.cost }); });
      setTimeout(() => after?.(), 50);
    },
  });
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
        <div><b>🪙 ${st.city.coins}</b><span>munten</span></div>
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
