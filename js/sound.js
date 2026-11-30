// Focusgeluiden, zelf gemaakt met Web Audio (geen bestanden nodig).
let ctx = null, nodes = [], current = null;
export const SOUNDS = [['off', '🔇', 'Stil'], ['rain', '🌧️', 'Regen'], ['waves', '🌊', 'Golven'], ['brown', '🟤', 'Ruis']];

function noise(kind) {
  const len = ctx.sampleRate * 4, buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let last = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      else { b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.12; }
    }
  }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; return src;
}

export function play(kind) {
  stop();
  current = kind;
  if (!kind || kind === 'off') return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume?.();
    const out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
    out.gain.linearRampToValueAtTime(kind === 'brown' ? 0.5 : 0.45, ctx.currentTime + 1.5);
    nodes.push(out);
    if (kind === 'brown') { const s = noise('brown'); s.connect(out); s.start(); nodes.push(s); }
    if (kind === 'rain') {
      const s = noise('pink'), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 400; lp.type = 'lowpass'; lp.frequency.value = 6000;
      s.connect(hp); hp.connect(lp); lp.connect(out); s.start(); nodes.push(s, hp, lp);
    }
    if (kind === 'waves') {
      const s = noise('brown'), g = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
      g.gain.value = 0.55; lfo.frequency.value = 0.09; depth.gain.value = 0.45;
      lfo.connect(depth); depth.connect(g.gain); s.connect(g); g.connect(out); s.start(); lfo.start(); nodes.push(s, g, lfo, depth);
    }
  } catch (e) { console.warn('sound', e); }
}
export function stop() {
  nodes.forEach(n => { try { n.stop?.(); } catch { } try { n.disconnect(); } catch { } });
  nodes = []; current = null;
}
export const playing = () => current;
