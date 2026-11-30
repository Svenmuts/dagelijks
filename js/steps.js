// Stappen: handmatig bijhouden (beginscherm-apps kunnen Gezondheid niet uitlezen)
import * as S from './store.js';
import { esc, icon, sheet, toast, $, $$ } from './ui.js';

export const stepGoal = () => S.get().settings.stepGoal || 8000;
export const stepsOn = d => (S.get().steps || {})[d] ?? null;
export const fmtSteps = n => n == null ? '–' : Math.round(n).toLocaleString('nl-NL');
export function setSteps(d, n) {
  S.update(s => { s.steps = s.steps || {}; if (n == null || isNaN(n)) delete s.steps[d]; else s.steps[d] = Math.max(0, Math.min(150000, Math.round(n))); });
}
const k = n => n >= 1000 ? (n / 1000).toLocaleString('nl-NL', { maximumFractionDigits: n >= 10000 ? 0 : 1 }) + 'k' : String(n);
// getal uit tekst halen: "9.412", "9 412 stappen", "9412"
export const parseSteps = v => { const m = String(v).replace(/[.\s ,](?=\d{3}\b)/g, '').match(/\d+/); return m ? +m[0] : null; };

function streak(goal) {
  const t = S.today(); let n = 0, d = stepsOn(t) != null && stepsOn(t) >= goal ? t : S.addDays(t, -1);
  while (stepsOn(d) != null && stepsOn(d) >= goal) { n++; d = S.addDays(d, -1); }
  return n;
}

export function stepsCard() {
  const t = S.today(), goal = stepGoal(), y = S.addDays(t, -1);
  const showDay = stepsOn(t) != null ? t : y, v = stepsOn(showDay);
  const days = Array.from({ length: 14 }, (_, i) => S.addDays(t, i - 13));
  const vals = days.map(d => stepsOn(d));
  const filled = vals.filter(x => x != null);
  const last7 = vals.slice(7).filter(x => x != null);
  const avg = last7.length ? last7.reduce((a, b) => a + b, 0) / last7.length : null;
  const hit = last7.filter(x => x >= goal).length;
  const max = Math.max(goal * 1.15, ...filled, 1);
  const p = v == null ? 0 : Math.min(1, v / goal), R = 34, C = 2 * Math.PI * R;
  const best = Object.entries(S.get().steps || {}).sort((a, b) => b[1] - a[1])[0];
  return `
  <section class="card mt st-card">
    <div class="st-top">
      <svg class="st-ring" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="${R}" class="bg"/><circle cx="42" cy="42" r="${R}" class="fg" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}"/><text x="42" y="47">👟</text></svg>
      <div class="st-main">
        <div class="k">${showDay === t ? 'Vandaag' : 'Gisteren'}</div>
        <div class="big">${fmtSteps(v)}<small> stappen</small></div>
        <div class="k">${v == null ? `Doel ${fmtSteps(goal)}` : v >= goal ? 'Doel gehaald 🎉' : `Nog ${fmtSteps(goal - v)} tot je doel`}</div>
      </div>
    </div>
    <button class="pill-btn full tinted mt" style="--c:var(--green)" data-steps="${stepsOn(t) != null ? t : y}">${icon.plus} Stappen invullen</button>
  </section>
  <div class="stat-grid mt">
    <div class="stat"><div class="top"><span class="k">Gemiddeld</span></div><div class="v">${avg == null ? '–' : fmtSteps(avg)}<small>per dag, 7 dagen</small></div></div>
    <div class="stat"><div class="top"><span class="k">Doel gehaald</span></div><div class="v">${hit}<small>van 7 dagen${streak(goal) > 1 ? ` · ${streak(goal)} op rij` : ''}</small></div></div>
  </div>
  <section class="card mt">
    <div class="chart-head"><div><div class="k">Afgelopen 2 weken</div><div class="big">${fmtSteps(filled.reduce((a, b) => a + b, 0))}<small> stappen</small></div></div>
      <button class="link" data-stepgoal>Doel ${k(goal)}</button></div>
    <div class="st-bars" style="--g:${(goal / max).toFixed(3)}">
      <i class="st-goal" aria-hidden="true"></i>
      ${days.map((d, i) => { const x = vals[i]; return `<button class="sb ${d === t ? 'now' : ''} ${x != null && x >= goal ? 'hit' : ''}" data-steps="${d}" aria-label="${esc(S.relDay(d))}: ${x == null ? 'niet ingevuld' : fmtSteps(x) + ' stappen'}">
        <span>${x == null ? '' : k(x)}</span><i style="height:${x == null ? '3px' : `max(4px, calc((100% - 31px) * ${(x / max).toFixed(3)}))`}" class="${x == null ? 'none' : ''}"></i><small>${S.dayShort(d)[0].toUpperCase()}</small></button>`; }).join('')}
    </div>
    <p class="muted st-hint">Tik op een dag om stappen in te vullen of aan te passen.${best ? ` Beste dag: <b>${fmtSteps(best[1])}</b> (${esc(S.shortDate(best[0]))}).` : ''}</p>
  </section>`;
}

export function stepsSheet(d, onDone) {
  const cur = stepsOn(d);
  let closeRef;
  const save = el => {
    const n = parseSteps($('#st-in', el).value);
    setSteps(d, n);
    const g = stepGoal();
    if (n != null) toast(n >= g ? `${fmtSteps(n)} stappen, doel gehaald!` : `${fmtSteps(n)} stappen opgeslagen`, '👟');
    onDone?.();
  };
  sheet({
    title: 'Stappen', left: 'Annuleer', right: 'Bewaar',
    onMount(el, close) {
      closeRef = close;
      let day = d;
      const draw = () => {
        const v = stepsOn(day);
        $('.body', el).innerHTML = `
          <div class="chips st-days">${[-2, -1, 0].map(o => { const x = S.addDays(S.today(), o); return `<button class="chip ${x === day ? 'on' : ''}" data-sday="${x}">${esc(S.relDay(x))}</button>`; }).join('')}
            ${![-2, -1, 0].some(o => S.addDays(S.today(), o) === day) ? `<button class="chip on">${esc(S.shortDate(day))}</button>` : ''}</div>
          <div class="st-input"><input id="st-in" inputmode="numeric" pattern="[0-9]*" placeholder="0" value="${v ?? ''}" aria-label="Aantal stappen" autocomplete="off" enterkeyhint="done"><span>stappen</span></div>
          <button class="pill-btn full tinted" style="--c:var(--blue)" data-spaste>${icon.copy || ''} Plakken</button>
          <p class="muted st-hint">Je stappen staan op je iPhone in <b>Gezondheid › Stappen</b>. Typ het getal over, of kopieer het en tik op Plakken.</p>
          <div class="form-label" style="margin-top:18px">Dagdoel</div>
          <div class="chips">${[6000, 8000, 10000, 12000].map(g => `<button class="chip ${stepGoal() === g ? 'on' : ''}" data-sgoal="${g}">${fmtSteps(g)}</button>`).join('')}</div>
          ${v != null ? `<button class="pill-btn full mt" style="background:transparent;color:var(--red)" data-sdel>Verwijder voor deze dag</button>` : ''}`;
        const inp = $('#st-in', el);
        inp.oninput = () => { const n = parseSteps(inp.value); if (inp.value && n != null) inp.value = n.toLocaleString('nl-NL'); };
        if (inp.value) inp.value = (+inp.value).toLocaleString('nl-NL');
        inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); d = day; save(el); close(); } };
        $$('[data-sday]', el).forEach(b => b.onclick = () => { day = b.dataset.sday; d = day; draw(); });
        $$('[data-sgoal]', el).forEach(b => b.onclick = () => { S.update(s => { s.settings.stepGoal = +b.dataset.sgoal; }); $$('[data-sgoal]', el).forEach(x => x.classList.toggle('on', x === b)); });
        $('[data-spaste]', el).onclick = async () => {
          try { const n = parseSteps(await navigator.clipboard.readText()); if (n == null) toast('Geen getal gevonden op het klembord', '📋'); else inp.value = n.toLocaleString('nl-NL'); }
          catch { toast('Plakken lukte niet, typ het getal even over', '📋'); }
        };
        const del = $('[data-sdel]', el); if (del) del.onclick = () => { setSteps(day, null); close(); onDone?.(); };
      };
      draw();
    },
    onRight(el) { save(el); },
  });
}

export function stepGoalSheet(onDone) {
  sheet({
    title: 'Stappendoel', left: 'Sluit',
    onMount(el, close) {
      $('.body', el).innerHTML = `<p class="muted" style="margin:0 4px 14px">Hoeveel stappen wil je per dag zetten?</p>
        <div class="list">${[5000, 6000, 7000, 8000, 10000, 12000, 15000].map(g => `<button class="row" data-g="${g}" style="--inset:16px"><div class="main"><div class="title">${fmtSteps(g)} stappen</div></div>${stepGoal() === g ? `<span style="color:var(--blue)">${icon.check}</span>` : ''}</button>`).join('')}</div>`;
      $$('[data-g]', el).forEach(b => b.onclick = () => { S.update(s => { s.settings.stepGoal = +b.dataset.g; }); close(); onDone?.(); });
    },
  });
}

