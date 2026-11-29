// Focustimer: kies vak + tijd. Loopt door op basis van tijdstempels, dus ook als je de app even sluit.
import * as S from './store.js';
import { esc, toast, confetti, $, $$ } from './ui.js';
import { notify } from './notify.js';

let el = null, tick = null, wakeLock = null;
const PRESETS = [15, 25, 45, 60, 90];
const local = { minutes: null, subjectId: null };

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
  if (!f) {
    el.innerHTML = `
      <div class="top"><button data-close>Sluit</button><span class="muted" style="font-size:15px">Vandaag ${S.fmtMin(todayMin)}</span></div>
      <h2>Focus</h2><div class="subj">Telefoon weg, even alleen dit.</div>
      <div class="dial"><svg viewBox="0 0 300 300"><circle class="bg" cx="150" cy="150" r="${R}"/></svg>
        <div class="t"><b>${String(local.minutes).padStart(2, '0')}:00</b><span>minuten</span></div></div>
      <div class="picker"><button data-step="-5" aria-label="5 minuten minder">−</button><button data-step="5" aria-label="5 minuten meer">+</button></div>
      <div class="presets chips">${PRESETS.map(p => `<button class="chip ${p === local.minutes ? 'on' : ''}" data-preset="${p}">${p}</button>`).join('')}</div>
      <div class="subjects"><div class="form-label center" style="margin-bottom:8px">Vak</div>
        <div class="chips">${st.subjects.map(s => `<button class="chip ${s.id === local.subjectId ? 'on' : ''}" data-subj="${s.id}" style="--c:${s.color}"><span class="dot" style="--c:${s.color}"></span>${esc(s.name)}</button>`).join('')}</div></div>
      <div class="spacer"></div>
      <div class="ctrl"><button class="pill-btn start" data-start>Start ${local.minutes} min</button></div>`;
  } else {
    const ms = left(f), total = f.minutes * 60000;
    el.innerHTML = `
      <div class="top"><button data-close>Verberg</button><span class="muted" style="font-size:15px">${f.pausedLeft != null ? 'Gepauzeerd' : 'Bezig'}</span></div>
      <div class="spacer" style="flex:.6"></div>
      <h2>${esc(subj?.name || 'Focus')}</h2><div class="subj">${f.minutes} minuten focus</div>
      <div class="dial ${f.pausedLeft == null ? 'running' : ''}"><svg viewBox="0 0 300 300"><circle class="bg" cx="150" cy="150" r="${R}"/>
        <circle class="fg" cx="150" cy="150" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - ms / total)}" style="stroke:${subj?.color || 'var(--indigo)'}"/></svg>
        <div class="t"><b data-left>${mmss(ms)}</b><span>${f.pausedLeft != null ? 'tik op hervat' : 'nog te gaan'}</span></div></div>
      <div class="spacer"></div>
      <p class="muted center" style="font-size:13px;margin:0 0 14px">Sluit je de app? De timer loopt gewoon door.</p>
      <div class="ctrl">
        <button class="pill-btn sec" data-stop>Stop</button>
        <button class="pill-btn start" data-pause>${f.pausedLeft != null ? 'Hervat' : 'Pauze'}</button>
      </div>`;
  }

  el.onclick = e => {
    const t = e.target, st = S.get();
    if (t.closest('[data-close]')) return close();
    const step = t.closest('[data-step]');
    if (step) { local.minutes = Math.min(180, Math.max(5, local.minutes + +step.dataset.step)); return draw(); }
    const pr = t.closest('[data-preset]'); if (pr) { local.minutes = +pr.dataset.preset; return draw(); }
    const sj = t.closest('[data-subj]'); if (sj) { local.subjectId = sj.dataset.subj; return draw(); }
    if (t.closest('[data-start]')) {
      if (!local.subjectId) { toast('Voeg eerst een vak toe bij Doelen', '📚'); return; }
      const now = Date.now();
      S.update(s => { s.focus = { subjectId: local.subjectId, minutes: local.minutes, startedAt: now, endsAt: now + local.minutes * 60000, pausedLeft: null }; s.settings.focusMinutes = local.minutes; });
      requestWake();
      return draw();
    }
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
      if (done >= 1) { S.addSession(f.subjectId, done); toast(`${S.fmtMin(done)} bij ${S.subject(f.subjectId)?.name || 'studie'} opgeteld`, '📚'); }
      else toast('Sessie gestopt', '⏹️');
      releaseWake();
      return draw();
    }
  };
}

function update() {
  const f = S.get().focus;
  if (!el) return;
  if (!f) return;
  if (f.pausedLeft == null && Date.now() >= f.endsAt) return finish();
  const l = $('[data-left]', el); if (l) l.textContent = mmss(left(f));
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
  S.addSession(f.subjectId, f.minutes);
  const name = S.subject(f.subjectId)?.name || 'studie';
  toast(`Klaar! ${f.minutes} min ${name}. Je school groeit 🏫`, '🎉');
  if (!silent) { confetti(); notify('Focussessie klaar 🎉', `${f.minutes} minuten ${name} gedaan. Neem even pauze.`); }
  releaseWake();
  if (el) draw();
}

async function requestWake() { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { } }
function releaseWake() { try { wakeLock?.release(); } catch { } wakeLock = null; }

// elke seconde ook buiten het scherm checken (bijv. timer verborgen)
setInterval(() => { if (!el) checkFocusFinished(); }, 2000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkFocusFinished(); if (el && S.get().focus) requestWake(); } });
