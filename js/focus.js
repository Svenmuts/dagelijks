// Focustimer: kies project + tijd. Loopt door op basis van tijdstempels, dus ook als je de app even sluit.
import * as S from './store.js';
import { esc, toast, confetti, $, $$ } from './ui.js';
import { notify } from './notify.js';
import * as Snd from './sound.js';

let el = null, tick = null, wakeLock = null;
const PRESETS = [15, 25, 45, 60, 90];
const local = { minutes: null, subjectId: null, done: null }; // done = {minutes, name} na een sessie
const sessionsToday = () => S.get().sessions.filter(x => x.date === S.today());

export function openFocus() {
  if (el) return;
  const st = S.get();
  local.minutes ??= st.settings.focusMinutes || 25;
  local.subjectId ??= st.subjects[0]?.id || null;
  el = document.createElement('div');
  el.className = 'focus';
  el.setAttribute('role', 'dialog');
  document.body.append(el);
  draw();
  requestAnimationFrame(() => el.classList.add('show'));
  tick = setInterval(update, 1000);
}

function close() {
  if (!el) return;
  local.done = null;
  const e = el; el = null;
  clearInterval(tick);
  releaseWake();
  e.classList.remove('show');
  setTimeout(() => e.remove(), 350);
}

const left = f => f.pausedLeft != null ? f.pausedLeft : Math.max(0, f.endsAt - Date.now());
const mmss = ms => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

function draw() {
  const st = S.get(), f = st.focus;
  const R = 140, C = 2 * Math.PI * R;
  const subj = S.subject(f ? f.subjectId : local.subjectId);
  const todayMin = S.studyMinutes(S.today(), S.today());
  const ses = sessionsToday();
  const counter = `${ses.length} ${ses.length === 1 ? 'sessie' : 'sessies'} · ${S.fmtMin(todayMin)}`;
  el.classList.toggle('break', !!f?.break);
  if (!f && local.done) {
    const dn = local.done;
    el.innerHTML = `
      <div class="top"><button data-close>Sluit</button><span class="muted" style="font-size:calc(15 * var(--u))">Vandaag ${counter}</span></div>
      <div class="spacer" style="flex:.7"></div>
      ${dn.break ? `<div class="done-em">☕️</div><h2>Pauze voorbij</h2><div class="subj">Klaar voor de volgende ronde?</div>`
        : `<div class="done-em">🎉</div><h2>Sessie klaar!</h2><div class="subj">${dn.minutes} min ${esc(dn.name)} · je ${S.BUILDINGS[S.focusBuilding(local.subjectId)].name.toLowerCase()} groeit 🏙️</div>${dn.bonus ? '<div class="bonus">🪙 +1 bonus: ongestoord gebouwd</div>' : ''}`}
      <div class="sessions" aria-label="${ses.length} sessies vandaag">${ses.map((x, i) => `<i style="--c:${S.subject(x.subjectId)?.color || 'var(--indigo)'};animation-delay:${i * 60}ms"></i>`).join('')}</div>
      <div class="count">${ses.length === 1 ? 'Je eerste sessie van vandaag' : `${ses.length} sessies vandaag`}</div>
      <div class="spacer"></div>
      <div class="ctrl col">
        ${dn.break ? '' : `<button class="pill-btn start" data-break style="background:var(--green)">5 min pauze</button>`}
        <button class="pill-btn ${dn.break ? 'start' : 'sec'}" data-again>Nog een sessie van ${local.minutes} min</button>
      </div>`;
  } else if (!f) {
    el.innerHTML = `
      <div class="top"><button data-close>Sluit</button><span class="muted" style="font-size:calc(15 * var(--u))">Vandaag ${counter}</span></div>
      <h2>Focus</h2><div class="subj">Telefoon weg, even alleen dit.</div>
      <div class="dial"><svg viewBox="0 0 300 300"><circle class="bg" cx="150" cy="150" r="${R}"/></svg>
        <div class="t"><b>${String(local.minutes).padStart(2, '0')}:00</b><span>minuten</span></div></div>
      <div class="picker"><button data-step="-5" aria-label="5 minuten minder">−</button><button data-step="5" aria-label="5 minuten meer">+</button></div>
      <div class="presets chips">${PRESETS.map(p => `<button class="chip ${p === local.minutes ? 'on' : ''}" data-preset="${p}">${p}</button>`).join('')}</div>
      <div class="subjects"><div class="form-label center" style="margin-bottom:8px">Waar werk je aan?</div>
        <div class="chips">${st.subjects.map(s => `<button class="chip ${s.id === local.subjectId ? 'on' : ''}" data-subj="${s.id}" style="--c:${s.color}"><span class="dot" style="--c:${s.color}"></span>${esc(s.name)}</button>`).join('')}</div></div>
      <div class="spacer"></div>
      <div class="ctrl"><button class="pill-btn start" data-start>Start ${local.minutes} min</button></div>`;
  } else {
    const ms = left(f), total = f.minutes * 60000;
    el.innerHTML = `
      <div class="top"><button data-close>Verberg</button><span class="muted" style="font-size:calc(15 * var(--u))">${f.pausedLeft != null ? 'Gepauzeerd' : 'Bezig'}</span></div>
      <div class="spacer" style="flex:.6"></div>
      <h2>${f.break ? 'Pauze' : esc(subj?.name || 'Focus')}</h2><div class="subj">${f.break ? 'Even weg van je scherm, strek je benen.' : `${f.minutes} minuten focus · sessie ${ses.length + 1} vandaag`}</div>
      <div class="dial ${f.pausedLeft == null ? 'running' : ''}"><svg viewBox="0 0 300 300"><circle class="bg" cx="150" cy="150" r="${R}"/>
        <circle class="fg" cx="150" cy="150" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - ms / total)}" style="stroke:${f.break ? 'var(--green)' : subj?.color || 'var(--indigo)'}"/></svg>
        <div class="t"><b data-left>${mmss(ms)}</b><span>${f.pausedLeft != null ? 'tik op hervat' : 'nog te gaan'}</span></div></div>
      ${f.break ? '' : buildHtml(f, ms / total)}
      <div class="sounds">${Snd.SOUNDS.map(([k, e, l]) => `<button class="${(st.settings.focusSound || 'off') === k ? 'on' : ''}" data-snd="${k}" aria-label="${l}">${e}<small>${l}</small></button>`).join('')}</div>
      <div class="spacer"></div>
      <div class="ctrl">
        <button class="pill-btn sec" data-stop>${f.break ? 'Sla over' : 'Stop'}</button>
        <button class="pill-btn start" data-pause>${f.pausedLeft != null ? 'Hervat' : f.break ? 'Wacht even' : 'Pauze'}</button>
      </div>`;
  }

  const bp0 = $('[data-build]', el); if (bp0 && f) updateBuild(bp0, 1 - left(f) / (f.minutes * 60000));
  el.onclick = e => {
    const t = e.target, st = S.get();
    if (t.closest('[data-close]')) return close();
    const snd = t.closest('[data-snd]');
    if (snd) { S.update(s => { s.settings.focusSound = snd.dataset.snd; }); Snd.play(snd.dataset.snd); return draw(); }
    if (t.closest('[data-break]')) {
      const now = Date.now(); local.done = null;
      S.update(s => { s.focus = { break: true, subjectId: null, minutes: 5, startedAt: now, endsAt: now + 5 * 60000, pausedLeft: null }; });
      requestWake(); return draw();
    }
    if (t.closest('[data-again]')) { local.done = null; return startSession(); }
    const step = t.closest('[data-step]');
    if (step) { local.minutes = Math.min(180, Math.max(5, local.minutes + +step.dataset.step)); return draw(); }
    const pr = t.closest('[data-preset]'); if (pr) { local.minutes = +pr.dataset.preset; return draw(); }
    const sj = t.closest('[data-subj]'); if (sj) { local.subjectId = sj.dataset.subj; return draw(); }
    if (t.closest('[data-start]')) return startSession();
    if (t.closest('[data-pause]')) {
      S.update(s => {
        const f = s.focus; if (!f) return;
        if (f.pausedLeft != null) { f.endsAt = Date.now() + f.pausedLeft; f.pausedLeft = null; }
        else f.pausedLeft = Math.max(0, f.endsAt - Date.now());
      });
      return draw();
    }
    if (t.closest('[data-stop]')) {
      const f = st.focus;
      const done = (f.minutes * 60000 - left(f)) / 60000;
      S.update(s => { s.focus = null; });
      Snd.stop();
      if (f.break) toast('Pauze gestopt', '☕️');
      else if (done >= 1) { S.addSession(f.subjectId, done); toast(`${S.fmtMin(done)} bij ${S.subject(f.subjectId)?.name || 'focus'} opgeteld`, '⏱️'); }
      else toast('Sessie gestopt', '⏹️');
      releaseWake();
      return draw();
    }
  };
}

function startSession() {
  if (!local.subjectId) { toast('Voeg eerst een project toe bij Doelen', '📁'); return; }
  const now = Date.now();
  S.update(s => { s.focus = { subjectId: local.subjectId, minutes: local.minutes, startedAt: now, endsAt: now + local.minutes * 60000, pausedLeft: null, away: false }; s.settings.focusMinutes = local.minutes; });
  Snd.play(S.get().settings.focusSound);
  requestWake();
  draw();
}

function update() {
  const f = S.get().focus;
  if (!el) return;
  if (!f) return;
  if (f.pausedLeft == null && Date.now() >= f.endsAt) return finish();
  const l = $('[data-left]', el); if (l) l.textContent = mmss(left(f));
  const bp = $('[data-build]', el); if (bp && !f.break) updateBuild(bp, 1 - left(f) / (f.minutes * 60000));
  const fg = $('.fg', el);
  if (fg) { const C = 2 * Math.PI * 140; fg.setAttribute('stroke-dashoffset', C * (1 - left(f) / (f.minutes * 60000))); }
}

// wordt ook bij het opstarten aangeroepen
export function checkFocusFinished() {
  const f = S.get().focus;
  if (f && f.pausedLeft == null && Date.now() >= f.endsAt) finish(true);
}
function finish(silent) {
  const f = S.get().focus; if (!f) return;
  S.update(s => { s.focus = null; });
  releaseWake(); Snd.stop();
  if (f.break) {
    if (!silent) notify('Pauze voorbij ☕️', 'Klaar voor de volgende focussessie?');
    if (el) { local.done = { break: true }; draw(); } else toast('Pauze voorbij', '☕️');
    return;
  }
  const bonus = !f.away && f.minutes >= 15;
  S.addSession(f.subjectId, f.minutes, bonus);
  const name = S.subject(f.subjectId)?.name || 'focus';
  if (!silent) { confetti(); notify('Focussessie klaar 🎉', `${f.minutes} minuten ${name} gedaan. Neem even pauze.`); }
  local.subjectId = f.subjectId; local.minutes = f.minutes;
  if (el) { local.done = { minutes: f.minutes, name, bonus }; draw(); }
  else toast(`Klaar! ${f.minutes} min ${name}. Je stad groeit 🏙️`, '🎉');
}

// gebouw dat verdieping voor verdieping groeit tijdens je sessie
const FLOORS = 8;
function buildHtml(f, p) {
  const b = S.BUILDINGS[S.focusBuilding(f.subjectId)];
  return `<div class="build ${f.away ? 'away' : ''}" data-build>
    <svg viewBox="0 0 60 92" aria-hidden="true">${Array.from({ length: FLOORS }, (_, i) => `<g class="fl" data-fl="${i}"><rect x="10" y="${82 - (i + 1) * 9}" width="40" height="8.2" rx="1.2"/>${[15, 24, 33, 42].map(x => `<rect class="w" x="${x}" y="${82 - (i + 1) * 9 + 2.4}" width="4" height="3.4" rx=".6"/>`).join('')}</g>`).join('')}
      <rect x="4" y="82" width="52" height="3" rx="1.5" class="gr"/></svg>
    <div class="bt"><b>${esc(b.name)} in aanbouw</b><span data-bp>${Math.round(p * 100)}%</span><small>${f.away ? 'Je was even weg uit de app. Geen bonusmunt deze keer.' : 'Blijf in de app voor een bonusmunt 🪙'}</small></div></div>`;
}
function updateBuild(el, p) {
  const n = Math.floor(p * FLOORS + 0.0001);
  el.querySelectorAll('.fl').forEach((g, i) => { g.classList.toggle('on', i < n); g.classList.toggle('cur', i === n); });
  const t = el.querySelector('[data-bp]'); if (t) t.textContent = `${Math.round(p * 100)}%`;
}
// weg uit de app tijdens focus (langer dan 15 s) = geen bonus
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  const f = S.get().focus;
  if (!f || f.break || f.pausedLeft != null) { hiddenAt = 0; return; }
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > 15000 && !f.away) { S.update(s => { if (s.focus) s.focus.away = true; }); if (el) draw(); }
});
export function markAwayOnStart() { const f = S.get().focus; if (f && !f.break && !f.away) S.update(s => { s.focus.away = true; }); }

async function requestWake() { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { } }
function releaseWake() { try { wakeLock?.release(); } catch { } wakeLock = null; }

// elke seconde ook buiten het scherm checken (bijv. timer verborgen)
setInterval(() => { if (!el) checkFocusFinished(); }, 2000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkFocusFinished(); if (el && S.get().focus) requestWake(); } });
