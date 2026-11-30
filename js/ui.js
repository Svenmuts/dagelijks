// Kleine UI-hulpjes: escapen, iconen, sheets, toasts.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

const svg = (p, vb = '0 0 24 24', extra = '') => `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${p}</svg>`;
export const icon = {
  sun: svg('<circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/>'),
  cal: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="8.5" cy="14.5" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="14.5" r="1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="14.5" r="1" fill="currentColor" stroke="none"/>'),
  target: svg('<circle cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>'),
  city: svg('<path d="M3 21h18M5 21V10l5-3v14M10 21V4.5l9 3.5v13"/><path d="M13.5 10.5h2M13.5 14h2M13.5 17.5h2M7 13h1M7 16.5h1"/>'),
  person: svg('<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.2-3.9 4.1-5.8 7.5-5.8s6.3 1.9 7.5 5.8"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>', '0 0 24 24', 'stroke-width="2.4"'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', '0 0 24 24', 'stroke-width="3.2"'),
  chev: svg('<path d="M1.5 1.5L6.5 7l-5 5.5"/>', '0 0 8 14', 'class="chev" stroke-width="2.2"'),
  left: svg('<path d="M15 5l-7 7 7 7"/>', '0 0 24 24', 'stroke-width="2.4"'),
  right: svg('<path d="M9 5l7 7-7 7"/>', '0 0 24 24', 'stroke-width="2.4"'),
  timer: svg('<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 2.5h5"/>'),
  book: svg('<path d="M4 5.5C4 4.1 5.1 3 6.5 3H20v15H6.5C5.1 18 4 19.1 4 20.5z"/><path d="M4 20.5C4 21.9 5.1 23 6.5 23H20v-5"/>'),
  dumbbell: svg('<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>', '0 0 24 24', 'stroke-width="2.4"'),
  run: svg('<circle cx="14.5" cy="4.5" r="2"/><path d="M7 21l3.5-6.5L14 17l1 4M10.5 14.5L12 9l-4 1.5L6.5 13M12 9l3.5 2 3-1"/>'),
  flag: svg('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  trash: svg('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>'),
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  bell: svg('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/>'),
  repeat: svg('<path d="M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5"/>'),
  coin: '<span aria-hidden="true">🪙</span>',
  inbox: svg('<path d="M3.5 13.5l2.5-8h12l2.5 8v5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M3.5 13.5h5l1 2.5h5l1-2.5h5"/>'),
  download: svg('<path d="M12 4v11M7 10.5l5 5 5-5M4.5 20h15"/>'),
  upload: svg('<path d="M12 16V5M7 9.5l5-5 5 5M4.5 20h15"/>'),
  moon: svg('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'),
  search: svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5l5 5"/>', '0 0 24 24', 'stroke-width="2.3"'),
  share: svg('<path d="M12 3.5v11M7.5 8L12 3.5 16.5 8"/><path d="M8 11H6.5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H16"/>'),
  list: svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor" stroke="none"/>'),
  copy: svg('<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>'),
  sparkle: svg('<path d="M12 3l2 5.5L19.5 10.5 14 12.5 12 18l-2-5.5L4.5 10.5 10 8.5z"/>'),
};

export const checkbox = (on, color, extra = '') =>
  `<span class="check ${on ? 'on' : ''} ${extra}" style="--c:${color || 'var(--blue)'}">${icon.check}</span>`;

export function ring(p, size = 74, stroke = 8, color = 'var(--green)', label = '') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return `<div class="ring" style="--c:${color};width:${size}px;height:${size}px">
    <svg viewBox="0 0 ${size} ${size}"><circle class="bg" cx="${size / 2}" cy="${size / 2}" r="${r}" style="stroke-width:${stroke}"/>
    <circle class="fg" cx="${size / 2}" cy="${size / 2}" r="${r}" style="stroke-width:${stroke}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, p))}" style="--full:${c};stroke-width:${stroke}"/></svg>
    <div class="val">${label}</div></div>`;
}

const segPrev = {};
export function segmented(options, value, name) {
  const i = Math.max(0, options.findIndex(o => o[0] === value));
  const from = segPrev[name] ?? i; segPrev[name] = i;
  if (from !== i) requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelectorAll(`[data-seg="${name}"] .thumb`).forEach(t => t.style.transform = `translateX(${i * 100}%)`);
  }));
  return `<div class="seg" data-seg="${name}">
    <span class="thumb" style="width:calc((100% - 6px) / ${options.length});transform:translateX(${from * 100}%)"></span>
    ${options.map(([v, l]) => `<button data-segval="${v}" class="${v === value ? 'on' : ''}">${l}</button>`).join('')}
  </div>`;
}

// ---------- Sheets ----------
const layer = () => document.getElementById('layer');
let openSheets = [];

/**
 * Open een bottom sheet.
 * opts: { title, left: 'Annuleer', right: 'Bewaar', onRight(el) => bool|void, body: html, full, onMount(el, close) }
 */
export function sheet(opts) {
  const bd = document.createElement('div');
  bd.className = 'backdrop';
  const el = document.createElement('div');
  el.className = 'sheet' + (opts.full ? ' full' : '');
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.innerHTML = `
    <div class="grab"><i></i></div>
    <div class="bar">
      <button class="l" data-sheet="left" aria-label="${esc(opts.left ?? 'Annuleer')}">${icon.x}</button>
      <h3>${esc(opts.title || '')}</h3>
      ${opts.right ? `<button class="r" data-sheet="right" aria-label="${esc(opts.right)}">${icon.check}</button>` : '<span></span>'}
    </div>
    <div class="body">${opts.body || ''}</div>`;
  layer().append(bd, el);
  requestAnimationFrame(() => requestAnimationFrame(() => { bd.classList.add('show'); el.classList.add('show'); }));

  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    document.activeElement?.blur?.();
    bd.classList.remove('show'); el.classList.remove('show');
    el.style.transform = '';
    setTimeout(() => { bd.remove(); el.remove(); }, 450);
    openSheets = openSheets.filter(s => s !== close);
    opts.onClose?.();
  };
  openSheets.push(close);
  bd.addEventListener('click', close);
  el.querySelector('[data-sheet=left]').addEventListener('click', close);
  el.querySelector('[data-sheet=right]')?.addEventListener('click', () => {
    if (opts.onRight?.(el) !== false) close();
  });

  // naar beneden vegen om te sluiten
  let y0 = null, dy = 0;
  const body = el.querySelector('.body');
  const start = e => {
    const fromBar = e.target.closest('.grab, .bar');
    if (!fromBar && body.scrollTop > 0) return;
    if (!fromBar && e.target.closest('input, textarea, select, .set-row, .energy, input[type=range]')) return;
    y0 = e.touches[0].clientY; dy = 0;
  };
  const move = e => {
    if (y0 === null) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    if (dy > 6) { el.classList.add('dragging'); el.style.transform = `translateY(${dy}px)`; if (e.cancelable) e.preventDefault(); }
  };
  const end = () => {
    if (y0 === null) return;
    el.classList.remove('dragging');
    if (dy > 110) close(); else el.style.transform = '';
    y0 = null;
  };
  el.addEventListener('touchstart', start, { passive: true });
  el.addEventListener('touchmove', move, { passive: false });
  el.addEventListener('touchend', end);

  opts.onMount?.(el, close);
  return { el, close };
}
export const closeAllSheets = () => [...openSheets].forEach(c => c());

// ---------- Toast ----------
let toastEl, toastT;
let toastAction = null;
// action: { label, run } geeft een knop (bijv. "Ongedaan maken")
export function toast(text, emoji = '✨', action = null) {
  if (!toastEl) {
    toastEl = document.createElement('div'); toastEl.className = 'toast glass'; toastEl.setAttribute('role', 'status'); document.body.append(toastEl);
    toastEl.addEventListener('click', e => {
      if (!e.target.closest('[data-tact]') || !toastAction) return;
      const run = toastAction; toastAction = null; toastEl.classList.remove('show'); run();
    });
  }
  // een beloning mag een undo-toast niet wegdrukken
  if (!action && toastAction && toastEl.classList.contains('show')) return;
  toastAction = action?.run || null;
  toastEl.classList.toggle('act', !!action);
  toastEl.innerHTML = `<span class="e">${emoji}</span><span class="tx">${esc(text)}</span>${action ? `<button class="tact" data-tact>${esc(action.label)}</button>` : ''}`;
  clearTimeout(toastT);
  requestAnimationFrame(() => toastEl.classList.add('show'));
  toastT = setTimeout(() => { toastEl.classList.remove('show'); toastAction = null; }, action ? 4500 : 2600);
}

// ---------- Confetti (voor een voltooide dag) ----------
export function confetti() {
  const c = document.createElement('canvas');
  c.className = 'confetti';
  const dpr = devicePixelRatio || 1;
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  document.body.append(c);
  const x = c.getContext('2d'); x.scale(dpr, dpr);
  const colors = ['#FF9500', '#5856D6', '#34C759', '#007AFF', '#FF2D55', '#FFCC00'];
  const P = Array.from({ length: 110 }, () => ({
    x: innerWidth / 2 + (Math.random() - .5) * 80, y: innerHeight * .35,
    vx: (Math.random() - .5) * 11, vy: -Math.random() * 12 - 4,
    r: Math.random() * 6 + 4, c: colors[(Math.random() * colors.length) | 0],
    a: Math.random() * 6, va: (Math.random() - .5) * .4,
  }));
  let t = 0;
  (function f() {
    x.clearRect(0, 0, innerWidth, innerHeight);
    P.forEach(p => {
      p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va;
      x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c;
      x.globalAlpha = Math.max(0, 1 - t / 140); x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore();
    });
    if (++t < 140) requestAnimationFrame(f); else c.remove();
  })();
}

export function confirmSheet(title, text, yes, onYes) {
  sheet({
    title, left: 'Annuleer',
    body: `<p class="muted center" style="margin:8px 8px 20px;font-size:calc(15 * var(--u))">${esc(text)}</p>
      <button class="pill-btn full" style="background:var(--red);color:#fff" data-yes>${esc(yes)}</button>
      <button class="pill-btn full confirm-no" data-no>Annuleer</button>`,
    onMount(el, close) { el.querySelector('[data-yes]').onclick = () => { close(); onYes(); }; el.querySelector('[data-no]').onclick = () => close(); },
  });
}
