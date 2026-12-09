import * as S from '../store.js';
import { esc, icon, toast, sheet, confirmSheet, segmented, $ } from '../ui.js';
import { weekBars } from './goals.js';
import * as N from '../notify.js';
import { doExport } from '../ux.js';
import { bdayListSheet } from '../extras.js';
import { insightsHtml } from '../sport.js';
import { calSyncSheet } from '../more.js';

const ui = { week: null };

export function render(root) {
  const st = S.get(), t = S.today();
  ui.week ??= S.weekStart(t);
  const days = S.weekDays(ui.week);
  const from = days[0], to = days[6];
  const isThis = ui.week === S.weekStart(t);
  const studyVals = days.map(d => ({ d, v: S.studyMinutes(d, d) }));
  const studyTotal = studyVals.reduce((a, b) => a + b.v, 0);
  const wk = S.workoutsIn(from, to);
  const tasksDone = st.items.filter(i => i.done && i.doneAt && (() => { const d = S.iso(new Date(i.doneAt)); return d >= from && d <= to; })()).length;
  const completed = days.filter(d => st.city.completed[d]).length;
  const checkins = days.map(d => st.checkins[d]).filter(Boolean);
  const avgSleep = checkins.length ? checkins.reduce((a, c) => a + c.sleep, 0) / checkins.length : null;
  const avgEnergy = checkins.length ? checkins.reduce((a, c) => a + c.energy, 0) / checkins.length : null;
  const habitTotal = days.reduce((a, d) => a + (st.habitLog[d]?.length || 0), 0);
  const streak = S.streak();
  const totalStudy = S.studyMinutes('0000', '9999');
  const perSubject = st.subjects.map(s => ({ s, m: S.studyMinutes(from, to, s.id) })).filter(x => x.m).sort((a, b) => b.m - a.m);
  const notifOk = N.supported();

  root.innerHTML = `
    <header class="head"><div><div class="eyebrow">Jij</div><h1>Profiel</h1></div></header>
    <section class="card profile-card">
      <div class="avatar">${esc((st.settings.name || '?')[0].toUpperCase())}</div>
      <div><div class="n">${esc(st.settings.name)}</div><div class="s">${streak ? `🔥 ${streak} ${streak === 1 ? 'dag' : 'dagen'} op rij actief` : 'Begin vandaag je reeks'}</div>
      <div class="s">${S.hours1(totalStudy)} uur gefocust · ${st.workouts.length} trainingen</div></div>
    </section>

    <div class="section-title">Statistieken</div>
    <div class="week-nav"><span class="lbl">${isThis ? 'Deze week' : `${S.shortDate(from)} – ${S.shortDate(to)}`}</span>
      <div class="arrows"><button data-wk="-1" aria-label="Vorige week">${icon.left}</button>
      <button data-wk="1" aria-label="Volgende week" ${isThis ? 'disabled style="opacity:.3"' : ''}>${icon.right}</button></div></div>
    <section class="card">
      <div class="chart-head"><div><div class="k">Focus-uren</div><div class="big">${S.hours1(studyTotal)}<small> uur</small></div></div></div>
      ${weekBars(studyVals, 'var(--indigo)', t)}
      ${perSubject.length ? `<div class="mt">${perSubject.map(x => `<div style="display:flex;align-items:center;gap:8px;margin-top:8px;font-size:calc(14 * var(--u))">
        <span class="dot" style="--c:${x.s.color}"></span><span style="flex:1">${esc(x.s.name)}</span><span class="muted">${S.fmtMin(x.m)}</span></div>
        <div class="progress" style="margin:4px 0 0 18px;--c:${x.s.color}"><i style="width:${(x.m / studyTotal) * 100}%"></i></div>`).join('')}</div>` : ''}
    </section>
    <div class="stat-grid mt">
      <div class="stat"><span class="ic" style="--c:var(--orange)">${icon.dumbbell}</span><div class="v">${wk.length}</div><div class="k">Trainingen</div></div>
      <div class="stat"><span class="ic" style="--c:var(--blue)">${icon.check}</span><div class="v">${tasksDone}</div><div class="k">Taken afgerond</div></div>
      <div class="stat"><span class="ic" style="--c:var(--green)">${icon.sparkle}</span><div class="v">${completed}<small>/7</small></div><div class="k">Voltooide dagen</div></div>
      <div class="stat"><span class="ic" style="--c:var(--teal)">${icon.repeat}</span><div class="v">${habitTotal}</div><div class="k">Gewoontes gedaan</div></div>
      <div class="stat"><span class="ic" style="--c:var(--indigo)">😴</span><div class="v">${avgSleep ? avgSleep.toLocaleString('nl-NL', { maximumFractionDigits: 1 }) : '–'}<small>${avgSleep ? 'uur' : ''}</small></div><div class="k">Gem. slaap</div></div>
      <div class="stat"><span class="ic" style="--c:var(--yellow)">⚡</span><div class="v">${avgEnergy ? avgEnergy.toLocaleString('nl-NL', { maximumFractionDigits: 1 }) : '–'}<small>${avgEnergy ? '/5' : ''}</small></div><div class="k">Gem. energie</div></div>
    </div>

    <div class="section-title">Inzichten</div>
    ${insightsHtml()}

    <div class="section-title">Instellingen</div>
    <div class="list">
      <div class="row static theme-row"><span class="ic" style="--c:var(--indigo)">${icon.moon}</span><div class="main">Weergave</div>
        ${segmented([['auto', 'Auto'], ['light', 'Licht'], ['dark', 'Donker']], st.settings.theme || 'auto', 'theme')}</div>
      <button class="row" data-bdays><span class="ic" style="--c:var(--pink)">🎂</span><div class="main">Verjaardagen</div><span class="trail">${st.birthdays.length || ''} ${icon.chev}</span></button>
      <button class="row" data-cal><span class="ic" style="--c:var(--red)">📆</span><div class="main">iPhone Agenda</div><span class="trail">${(st.settings.cal?.on || []).length || ''} ${icon.chev}</span></button>
      <button class="row" data-name><span class="ic" style="--c:var(--label-2)">${icon.person}</span><div class="main">Naam</div><span class="trail">${esc(st.settings.name)} ${icon.chev}</span></button>
      <div class="row static" data-notif role="switch" aria-checked="${st.settings.notifications}"><span class="ic" style="--c:var(--red)">${icon.bell}</span>
        <div class="main"><div class="title">Meldingen</div><div class="sub">Focustimer klaar, afspraak over 15 min</div></div>
        <button class="switch ${st.settings.notifications ? 'on' : ''}" data-notiftoggle aria-label="Meldingen aan of uit"></button></div>
    </div>
    <p class="foot-note">${notifOk ? 'Meldingen werken terwijl de app open is of op de achtergrond nog actief is. Vaste herinneringen op tijden (ook als de app dicht is) komen in een latere versie.' : 'Meldingen werken pas als je de app op je beginscherm hebt gezet (iOS 16.4 of nieuwer).'}</p>

    <div class="section-title">Je data</div>
    <div class="list">
      <button class="row" data-export><span class="ic" style="--c:var(--blue)">${icon.download}</span><div class="main">Back-up maken</div><span class="trail">${st.settings.lastBackup ? esc(S.relDay(st.settings.lastBackup)) : 'Nog nooit'} ${icon.chev}</span></button>
      <label class="row" style="cursor:pointer"><span class="ic" style="--c:var(--green)">${icon.upload}</span><div class="main">Back-up terugzetten</div>${icon.chev}<input type="file" accept="application/json,.json" data-import hidden></label>
      <button class="row" data-reset><span class="ic" style="--c:var(--red)">${icon.trash}</span><div class="main danger">Alles wissen</div></button>
    </div>
    <p class="foot-note">Alles staat alleen op deze telefoon. Maak af en toe een back-up (bijv. naar Bestanden of iCloud Drive), dan ben je nooit iets kwijt.</p>
    <p class="foot-note center" style="margin-top:24px">Dagelijks · versie 1.0</p>`;

  root.onclick = async e => {
    const tg = e.target;
    const wkb = tg.closest('[data-wk]');
    if (wkb && !wkb.disabled) { ui.week = S.addDays(ui.week, +wkb.dataset.wk * 7); return render(root); }
    const th = tg.closest('[data-seg="theme"] [data-segval]');
    if (th) return S.update(s => { s.settings.theme = th.dataset.segval; });
    if (tg.closest('[data-bdays]')) return bdayListSheet();
    if (tg.closest('[data-cal]')) return calSyncSheet();
    if (tg.closest('[data-name]')) return nameSheet();
    if (tg.closest('[data-notiftoggle]') || tg.closest('[data-notif]')) {
      if (st.settings.notifications) { N.disable(); toast('Meldingen uit', '🔕'); }
      else {
        const r = await N.enable();
        if (r.ok) { toast('Meldingen aan', '🔔'); N.notify('Meldingen staan aan', 'Zo ziet een melding van Dagelijks eruit.'); }
        else if (r.reason === 'unsupported') toast('Zet de app eerst op je beginscherm', '📲');
        else toast('Sta meldingen toe in Instellingen > Dagelijks', '⚙️');
      }
      return;
    }
    if (tg.closest('[data-export]')) return doExport();
    if (tg.closest('[data-reset]')) return confirmSheet('Alles wissen?', 'Al je taken, uren, trainingen en gewoontes worden verwijderd. Dit kan niet ongedaan worden.', 'Wis alles', () => { S.resetAll(); toast('Alles gewist', '🧹'); });
  };
  $('[data-import]', root).onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        if (!data.items || !data.city) throw 0;
        confirmSheet('Back-up terugzetten?', 'Je huidige data wordt vervangen door de back-up.', 'Zet terug', () => { S.replaceAll(data); toast('Back-up teruggezet', '✅'); });
      } catch { toast('Dit is geen geldige back-up', '⚠️'); }
    };
    r.readAsText(f);
  };
}

function nameSheet() {
  let v = S.get().settings.name;
  sheet({
    title: 'Naam', right: 'Bewaar',
    body: `<div class="form-group"><label class="field"><input id="n" value="${esc(v)}" autocomplete="off"></label></div>`,
    onMount(el) { const i = $('#n', el); i.oninput = () => v = i.value; setTimeout(() => i.focus(), 350); },
    onRight() { if (!v.trim()) return false; S.update(s => { s.settings.name = v.trim(); }); },
  });
}
