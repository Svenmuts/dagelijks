import * as S from '../store.js';
import { esc, sheet, toast, $ } from '../ui.js';

let city = null; // lazy geladen 3D-module
const ui = { sel: 'office', hinted: false };

function panel() {
  const st = S.get();
  const b = S.buildingState(ui.sel), info = S.BUILDINGS[ui.sel];
  const next = b.level < S.MAX_LEVEL ? S.LEVELS[b.level + 1] - b.xp : 0;
  return `
    <div class="bld">${Object.entries(S.BUILDINGS).map(([k, x]) => {
      const s = S.buildingState(k);
      return `<button class="${k === ui.sel ? 'sel' : ''}" data-b="${k}" style="--c:${x.color}">
        <div class="n"><span class="e">${x.emoji}</span> ${x.name}</div>
        <div class="l">${s.level ? `Level ${s.level}` : 'Bouwplaats'}${s.neglected ? ' · <span class="warn">vervalt</span>' : ''}</div>
        <div class="progress" style="--c:${s.neglected ? '#AEAEB2' : x.color}"><i style="width:${s.level >= S.MAX_LEVEL ? 100 : Math.round(s.progress * 100)}%"></i></div>
      </button>`;
    }).join('')}</div>
    <div class="city-info">
      <div>${b.neglected
        ? `<b>${info.name} vervalt</b> · al ${b.idle} dagen niks. ${info.fix} en hij knapt meteen weer op.`
        : b.level >= S.MAX_LEVEL ? `<b>Max level!</b> Houd hem bij met ${info.what}.`
        : `<b>Nog ${next} xp</b> tot level ${b.level + 1} · groeit door ${info.what}${b.daysLeft !== null && b.daysLeft <= 1 ? ` · <span class="warn">morgen actief zijn!</span>` : ''}`}</div>
      <button class="pill-btn blue" data-shop>Decoreer</button>
    </div>`;
}

export function render(root) {
  root.classList.add('flush');
  const st = S.get();
  root.innerHTML = `
    <div class="city-wrap" id="city">
      <div class="city-top"><h1>Stad</h1><div class="coins glass">🪙 ${st.city.coins}</div></div>
      ${!ui.hinted ? '<div class="city-hint glass">Sleep om te draaien · knijp om te zoomen</div>' : ''}
      <div class="city-panel glass">${panel()}</div>
    </div>`;
  const wrap = $('#city', root);
  const hint = $('.city-hint', root);
  if (hint) setTimeout(() => { hint.style.opacity = 0; ui.hinted = true; }, 3500);

  const draw3d = () => city.update(
    Object.fromEntries(Object.keys(S.BUILDINGS).map(k => { const s = S.buildingState(k); return [k, { level: s.level, neglected: s.neglected }]; })),
    st.city.decor,
  );
  const boot = async () => {
    try { city ??= await import('../city3d.js'); }
    catch (e) { wrap.insertAdjacentHTML('afterbegin', `<div class="no-webgl">De 3D-stad kon niet laden.</div>`); return; }
    if (!wrap.isConnected) return;
    const ok = city.init(wrap, k => { ui.sel = k; refreshPanel(); });
    if (!ok) { wrap.insertAdjacentHTML('afterbegin', `<div class="no-webgl">Je toestel ondersteunt geen 3D (WebGL).</div>`); return; }
    draw3d();
    city.select(ui.sel, false);
  };
  boot();

  const refreshPanel = () => { $('.city-panel', root).innerHTML = panel(); };
  root.onclick = e => {
    const b = e.target.closest('[data-b]');
    if (b) { ui.sel = b.dataset.b; city?.select(ui.sel, false); refreshPanel(); return; }
    if (e.target.closest('[data-shop]')) shop();
  };
}

export function unmount(root) {
  root.classList.remove('flush');
  city?.unmount();
}

function shop() {
  const st = S.get();
  const free = 16 - st.city.decor.length;
  sheet({
    title: 'Decoreren', left: 'Klaar',
    body: `
      <div class="card center" style="margin-bottom:14px"><div style="font-size:calc(28 * var(--u));font-weight:700">🪙 ${st.city.coins}</div>
      <div class="muted" style="font-size:calc(14 * var(--u));margin-top:4px">Munten verdien je met een voltooide dag (+3) en focussessies van 25+ min (+1).</div></div>
      <div class="shop">${S.DECOR.map(d => `<button data-buy="${d.kind}" ${st.city.coins < d.price || !free ? 'disabled' : ''}>
        <span class="e">${d.emoji}</span>${esc(d.name)}<span class="p">🪙 ${d.price}</span></button>`).join('')}</div>
      <p class="foot-note center mt">${free ? `Nog ${free} vrije plekken in je stad.` : 'Je stad zit vol. Wat een plaatje!'}</p>`,
    onMount(el, close) {
      el.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
        if (S.buyDecor(b.dataset.buy)) { close(); toast(`${S.DECOR.find(d => d.kind === b.dataset.buy).name} geplaatst!`, S.DECOR.find(d => d.kind === b.dataset.buy).emoji); }
      });
    },
  });
}
