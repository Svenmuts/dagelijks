// Looproutes: maak een rondje of route en open hem in Apple Kaarten of Google Maps.
import * as S from './store.js';
import { esc, icon, sheet, toast, confirmSheet, $, $$ } from './ui.js';

const KINDS = { run: { l: 'Hardlopen', e: '🏃', c: 'var(--pink)' }, walk: { l: 'Wandelen', e: '🚶', c: 'var(--green)' } };
const DIRS = [['n', 'Noord', 0], ['o', 'Oost', 90], ['z', 'Zuid', 180], ['w', 'West', 270]];
const ROAD = 1.25; // wegen zijn langer dan een rechte lijn
const routes = () => S.get().routes || [];
const nl1 = n => (Math.round(n * 10) / 10).toLocaleString('nl-NL');

// ---------- rekenen ----------
function offset([lat, lng], km, deg) {
  const r = deg * Math.PI / 180;
  return [lat + km / 111.32 * Math.cos(r), lng + km / (111.32 * Math.cos(lat * Math.PI / 180)) * Math.sin(r)];
}
// rondje: vierkant op een cirkel, start ligt op de cirkel, richting = waar het verste punt ligt
export function loopPoints(start, km, bearing) {
  const r = km / (4 * Math.SQRT2 * ROAD);
  const c = offset(start, r, bearing), a0 = bearing + 180;
  return [90, 180, 270].map(a => offset(c, r, a0 + a));
}
const ll = p => `${p[0].toFixed(5)},${p[1].toFixed(5)}`;

export function appleUrl(r) {
  const q = new URLSearchParams();
  if (r.type === 'loop') { q.append('source', ll(r.start)); q.append('destination', ll(r.start)); r.pts.forEach(p => q.append('waypoint', ll(p))); }
  else q.append('destination', r.dest);
  q.append('mode', 'walking');
  return 'https://maps.apple.com/directions?' + q.toString();
}
export function googleUrl(r) {
  const q = new URLSearchParams({ api: '1' });
  if (r.type === 'loop') { q.set('origin', ll(r.start)); q.set('destination', ll(r.start)); q.set('waypoints', r.pts.map(ll).join('|')); }
  else q.set('destination', r.dest);
  q.set('travelmode', 'walking');
  return 'https://www.google.com/maps/dir/?' + q.toString();
}
function pace(kind) {
  if (kind === 'walk') return 12;
  const runs = S.get().workouts.filter(w => w.type === 'run' && +w.km && +w.min).slice(-10);
  const km = runs.reduce((a, w) => a + +w.km, 0), min = runs.reduce((a, w) => a + +w.min, 0);
  return km ? Math.min(12, Math.max(3, min / km)) : 6;
}
const estimate = (kind, km) => S.fmtMin(Math.round(km * pace(kind)));

function locate() {
  return new Promise((ok, no) => {
    if (!navigator.geolocation) return no(new Error('geen'));
    navigator.geolocation.getCurrentPosition(p => ok([p.coords.latitude, p.coords.longitude]), no, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  });
}

// kleine schets van het rondje
function sketch(start, pts, color) {
  const all = [start, ...pts];
  const lats = all.map(p => p[0]), lngs = all.map(p => p[1] * Math.cos(start[0] * Math.PI / 180));
  const x0 = Math.min(...lngs), x1 = Math.max(...lngs), y0 = Math.min(...lats), y1 = Math.max(...lats);
  const sc = 76 / Math.max(x1 - x0, y1 - y0, 1e-9);
  const xy = all.map((p, i) => [12 + (lngs[i] - x0) * sc + (76 - (x1 - x0) * sc) / 2, 12 + (y1 - lats[i]) * sc + (76 - (y1 - y0) * sc) / 2]);
  const d = xy.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('') + 'Z';
  return `<svg class="rt-sketch" viewBox="0 0 100 100" aria-hidden="true">
    <text x="50" y="9" text-anchor="middle">N</text>
    <path d="${d}" fill="none" stroke="${color}" stroke-width="4" stroke-linejoin="round" stroke-dasharray="1 7" stroke-linecap="round"/>
    <circle cx="${xy[0][0].toFixed(1)}" cy="${xy[0][1].toFixed(1)}" r="6" fill="${color}" stroke="#fff" stroke-width="2.5"/></svg>`;
}

// ---------- kaart in Sport ----------
export function routeCard(kind = 'run') {
  const list = routes().filter(r => r.kind === kind);
  return `<section class="card mt rt-card">
    <div class="chart-head"><div><div class="k">Looproute</div><div class="rt-lead">Rondje in Kaarten</div></div>
      <button class="pill-btn tinted go-sm" style="--c:${KINDS[kind].c}" data-routenew="${kind}">${icon.plus} Maak</button></div>
    ${list.length ? `<div class="rt-list">${list.slice(0, 5).map(r => `
      <button class="rt-row" data-route="${r.id}"><span class="e">${r.type === 'loop' ? '🔁' : '📍'}</span>
        <span class="main"><b>${esc(r.name)}</b><span>${r.type === 'loop' ? `${nl1(r.km)} km · ± ${estimate(r.kind, r.km)}` : esc(r.dest)}</span></span>${icon.chev}</button>`).join('')}</div>` : ''}
  </section>`;
}

// ---------- route maken ----------
export function routeSheet(kind = 'run') {
  const home = S.get().settings.home;
  const f = { kind, type: 'loop', km: kind === 'walk' ? 3 : 5, dir: 'x', bearing: Math.random() * 360, from: home ? 'home' : 'here', here: null, err: '', busy: false, dest: '', name: '' };
  let el;
  const start = () => f.from === 'home' && S.get().settings.home ? S.get().settings.home : f.here;
  const route = () => {
    if (f.type === 'to') return f.dest.trim() ? { type: 'to', dest: f.dest.trim() } : null;
    const s = start(); if (!s || !(f.km > 0)) return null;
    return { type: 'loop', start: s, km: f.km, pts: loopPoints(s, f.km, f.bearing) };
  };
  const findHere = () => {
    if (f.here || f.busy || f.err) return;
    f.busy = true; f.err = '';
    locate().then(p => { f.here = p; }).catch(e => {
      f.err = e && e.code === 1 ? 'Geen toegang tot je locatie. Zet hem aan via Instellingen › Privacy › Locatievoorzieningen › Safari-websites.' : 'Je locatie lukt even niet. Probeer het zo nog eens.';
    }).finally(() => { f.busy = false; if (el) draw(); });
  };
  const draw = () => {
    if (f.type === 'loop' && f.from === 'here') findHere();
    const r = route(), k = KINDS[f.kind], homeNow = S.get().settings.home;
    $('.body', el).innerHTML = `
      <div class="chips rt-chips">${Object.entries(KINDS).map(([v, o]) => `<button class="chip ${f.kind === v ? 'on' : ''}" style="--c:${o.c}" data-rk="${v}">${o.e} ${o.l}</button>`).join('')}</div>
      <div class="chips rt-chips">${[['loop', '🔁 Rondje'], ['to', '📍 Naar een plek']].map(([v, l]) => `<button class="chip ${f.type === v ? 'on' : ''}" data-rt="${v}">${l}</button>`).join('')}</div>
      ${f.type === 'loop' ? `
        <div class="form-label">Afstand</div>
        <div class="chips rt-chips">${(f.kind === 'walk' ? [2, 3, 5, 8] : [3, 5, 8, 10, 15]).map(n => `<button class="chip ${f.km === n ? 'on' : ''}" style="--c:${k.c}" data-km="${n}">${n} km</button>`).join('')}</div>
        <div class="form-group"><label class="field"><span>Andere afstand</span><input id="rt-km" type="text" inputmode="decimal" placeholder="bijv. 6,5" value="${[2, 3, 5, 8, 10, 15].includes(f.km) ? '' : String(f.km).replace('.', ',')}"><span class="unit">km</span></label></div>
        <div class="form-label mt">Richting</div>
        <div class="chips rt-chips">${DIRS.map(([v, l]) => `<button class="chip ${f.dir === v ? 'on' : ''}" data-dir="${v}">${l}</button>`).join('')}<button class="chip ${f.dir === 'x' ? 'on' : ''}" data-dir="x">🎲 ${f.dir === 'x' ? 'Andere' : 'Verras me'}</button></div>
        <div class="form-label mt">Start</div>
        <div class="chips rt-chips"><button class="chip ${f.from === 'here' ? 'on' : ''}" data-from="here">📍 Waar ik nu ben</button>${homeNow ? `<button class="chip ${f.from === 'home' ? 'on' : ''}" data-from="home">🏠 Thuis</button>` : ''}</div>
        <div class="rt-preview">
          ${r ? sketch(r.start, r.pts, k.c) : `<div class="rt-sketch wait">${f.busy ? '<span class="spin"></span>' : '📍'}</div>`}
          <div class="main">${r ? `<b>Rondje van ± ${nl1(f.km)} km</b><span>${k.l} ± ${estimate(f.kind, f.km)}. Kaarten volgt de echte wegen, dus de afstand kan iets afwijken.</span>`
            : f.err ? `<b>Geen locatie</b><span>${esc(f.err)}</span>` : `<b>Locatie zoeken…</b><span>Nodig om een rondje vanaf hier te maken.</span>`}</div>
        </div>
        ${f.here && f.from === 'here' ? `<button class="link rt-home" data-sethome>${homeNow ? 'Deze plek als thuis bewaren (vervangt oude)' : '🏠 Deze plek als thuis bewaren'}</button>` : ''}
        ${f.err && f.from === 'here' ? `<button class="link rt-home" data-retry>Opnieuw proberen</button>` : ''}`
      : `<div class="form-group"><label class="field"><span>Waarheen?</span><input id="rt-dest" type="text" enterkeyhint="done" placeholder="Adres of plek" value="${esc(f.dest)}" autocomplete="off"></label></div>
        <p class="foot-note">Kaarten maakt een wandelroute vanaf waar je nu bent.</p>`}
      <div class="rt-open">
        <a class="pill-btn full blue ${r ? '' : 'off'}" data-open="apple" ${r ? `href="${esc(appleUrl(r))}" target="_blank" rel="noopener"` : ''}>Open in Apple Kaarten</a>
        <a class="pill-btn full tinted ${r ? '' : 'off'}" data-open="google" ${r ? `href="${esc(googleUrl(r))}" target="_blank" rel="noopener"` : ''}>Open in Google Maps</a>
      </div>
      <div class="form-group mt"><label class="field"><span>Naam</span><input id="rt-name" type="text" placeholder="${esc(defaultName(f))}" value="${esc(f.name)}" autocomplete="off"></label></div>
      <p class="foot-note">Tik op ✓ om deze route te bewaren, dan open je hem later met één tik.</p>`;
    $('[data-sheet=right]', el).disabled = !r;
    $$('[data-rk]', el).forEach(b => b.onclick = () => { if (f.kind !== b.dataset.rk) { f.kind = b.dataset.rk; f.km = f.kind === 'walk' ? 3 : 5; } draw(); });
    $$('[data-rt]', el).forEach(b => b.onclick = () => { f.type = b.dataset.rt; draw(); });
    $$('[data-km]', el).forEach(b => b.onclick = () => { f.km = +b.dataset.km; draw(); });
    $$('[data-dir]', el).forEach(b => b.onclick = () => {
      const d = DIRS.find(x => x[0] === b.dataset.dir);
      f.dir = b.dataset.dir; f.bearing = d ? d[2] : (f.bearing + 70 + Math.random() * 220) % 360; draw();
    });
    $$('[data-from]', el).forEach(b => b.onclick = () => { f.from = b.dataset.from; draw(); });
    const km = $('#rt-km', el); if (km) km.onchange = e => { const v = parseFloat(String(e.target.value).replace(',', '.')); if (v > 0 && v <= 100) { f.km = Math.round(v * 10) / 10; draw(); } };
    const ds = $('#rt-dest', el); if (ds) ds.oninput = e => { f.dest = e.target.value; refreshLinks(); };
    $('#rt-name', el).oninput = e => { f.name = e.target.value; };
    const sh = $('[data-sethome]', el); if (sh) sh.onclick = () => { S.update(s => { s.settings.home = f.here; }); f.from = 'home'; toast('Thuis bewaard', '🏠'); draw(); };
    const rt = $('[data-retry]', el); if (rt) rt.onclick = () => { f.err = ''; draw(); };
  };
  // links bijwerken zonder het invoerveld opnieuw te tekenen (toetsenbord blijft open)
  const refreshLinks = () => {
    const r = route();
    $$('[data-open]', el).forEach(a => {
      a.classList.toggle('off', !r);
      if (r) { a.href = a.dataset.open === 'apple' ? appleUrl(r) : googleUrl(r); a.target = '_blank'; a.rel = 'noopener'; } else a.removeAttribute('href');
    });
    $('[data-sheet=right]', el).disabled = !r;
    const n = $('#rt-name', el); if (n) n.placeholder = defaultName(f);
  };
  sheet({
    title: 'Looproute', right: 'Bewaar',
    onMount(e) { el = e; draw(); },
    onClose() { el = null; },
    onRight() {
      const r = route(); if (!r) return false;
      const name = f.name.trim() || defaultName(f);
      S.update(s => { s.routes = [{ id: S.uid(), name, kind: f.kind, ...r, created: S.today() }, ...(s.routes || [])].slice(0, 30); });
      toast('Route bewaard', KINDS[f.kind].e);
    },
  });
}
function defaultName(f) {
  if (f.type === 'to') return f.dest.trim() ? `Naar ${f.dest.trim().split(',')[0]}` : 'Route';
  const d = DIRS.find(x => x[0] === f.dir);
  return `Rondje ${nl1(f.km)} km${d ? ' ' + d[1].toLowerCase() : ''}`;
}

// ---------- bewaarde route ----------
export function savedRouteSheet(r) {
  if (!r) return;
  const k = KINDS[r.kind] || KINDS.run;
  sheet({
    title: r.name,
    body: `${r.type === 'loop' ? `<div class="rt-preview">${sketch(r.start, r.pts, k.c)}<div class="main"><b>Rondje van ± ${nl1(r.km)} km</b><span>${k.l} ± ${estimate(r.kind, r.km)}</span></div></div>`
        : `<div class="rt-preview"><div class="rt-sketch wait">📍</div><div class="main"><b>${esc(r.dest)}</b><span>${k.l} vanaf waar je dan bent</span></div></div>`}
      <div class="rt-open">
        <a class="pill-btn full blue" href="${esc(appleUrl(r))}" target="_blank" rel="noopener">Open in Apple Kaarten</a>
        <a class="pill-btn full tinted" href="${esc(googleUrl(r))}" target="_blank" rel="noopener">Open in Google Maps</a>
      </div>
      <button class="pill-btn full tinted mt" style="--c:var(--red)" data-rdel>${icon.trash} Verwijder route</button>`,
    onMount(el, close) {
      $('[data-rdel]', el).onclick = () => confirmSheet('Route verwijderen?', `"${r.name}" verdwijnt uit je lijst.`, 'Verwijder', () => {
        close(); S.update(s => { s.routes = (s.routes || []).filter(x => x.id !== r.id); }); toast('Route verwijderd', '🗑️');
      });
    },
  });
}
export const findRoute = id => routes().find(r => r.id === id);
