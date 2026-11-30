// De 3D-stad in New York-stijl: een strak stratengrid, glazen torens die met elk level hoger worden, en een klein park.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';

const C = {
  grass: 0x8FCB72, grass2: 0x86C46A, base: 0x5E6670, road: 0x3B4049, line: 0xF2F2F2, yellow: 0xF5C542,
  walk: 0xC9CED6, curb: 0xB4BAC3, water: 0x8DB6CF, white: 0xFFFFFF, trunk: 0x7A5A43, leaf: 0x5FAE58, leaf2: 0x4A9A56,
  glass: 0x5F86A8, glass2: 0x86A9C6, steel: 0xE6EAEF, lime: 0xE3DACB, brick: 0xB8735A, dark: 0x2B3038, taxi: 0xF7C531,
};
// ramen: één gedeeld materiaal, dat 's avonds (donkere modus) gaat gloeien
const winMat = new THREE.MeshLambertMaterial({ color: 0x9FC3E0, flatShading: true });
const winWarm = new THREE.MeshLambertMaterial({ color: 0xBFD3E3, flatShading: true });
let night = false;
function setNight(on) {
  night = on;
  winMat.color.set(on ? 0xFFD98A : 0x9FC3E0); winMat.emissive = new THREE.Color(on ? 0xB98A2E : 0x000000);
  winWarm.color.set(on ? 0xFFE6B0 : 0xBFD3E3); winWarm.emissive = new THREE.Color(on ? 0x8C6A2A : 0x000000);
  if (hemi) { hemi.intensity = on ? 0.55 : 1.2; hemi.color.set(on ? 0x9DB0D8 : 0xFFFFFF); }
  if (sunL) { sunL.intensity = on ? 0.55 : 1.8; sunL.color.set(on ? 0xA9B8E8 : 0xFFF3E0); }
}
let hemi = null, sunL = null;
const PLOTS = { office: [-4.25, -4.25], school: [4.25, -4.25], gym: [-4.25, 4.25] };
const PARK = [4.25, 4.25];
// 16 decoratieplekken: 9 in het park, 7 langs de wegen
const SLOTS = [
  [2.65, 2.65], [5.85, 2.65], [2.65, 5.85], [5.85, 5.85], [4.25, 4.25], [3.45, 2.65], [2.65, 3.45], [5.05, 5.85], [5.85, 5.05],
  [-1.35, -6.2], [1.35, -6.2], [-6.2, 1.35], [-6.2, -1.35], [6.2, -1.35], [1.35, 6.2], [-1.35, 6.2],
];

const mats = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!opts.unique && mats.has(key)) return mats.get(key);
  const m = new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts.p });
  if (!opts.unique) mats.set(key, m);
  return m;
}
function box(w, h, d, color, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), o.mat || mat(color));
  m.position.set(x, y + h / 2, z);
  m.castShadow = o.cast !== false; m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, color, x = 0, y = 0, z = 0, seg = 8, o = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), o.mat || mat(color));
  m.position.set(x, y + h / 2, z); m.castShadow = o.cast !== false; m.receiveShadow = true;
  return m;
}

let renderer, scene, camera, controls, raf = null, clock, host = null;
let groups = {}, decorGroup, animated = [], cars = [], clouds = [], selRing, onSelect = null, selected = null;
let lastLevels = {}, grow = [];

export function init(container, selectCb) {
  onSelect = selectCb;
  if (!renderer) {
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch (e) { return false; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 3));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(32, 1, 1, 400);
    camera.position.set(19, 19, 19);
    clock = new THREE.Clock();
    buildWorld();
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 13; controls.maxDistance = 42;
    controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.2;
    controls.rotateSpeed = 0.7; controls.zoomSpeed = 0.8;
    controls.autoRotate = true; controls.autoRotateSpeed = 0.35;
    controls.addEventListener('start', () => { controls.autoRotate = false; clearTimeout(controls._t); });
    controls.addEventListener('end', () => { clearTimeout(controls._t); controls._t = setTimeout(() => controls.autoRotate = true, 8000); });
    setupPicking();
  }
  host = container;
  container.prepend(renderer.domElement);
  resize();
  start();
  return true;
}

export function unmount() { stop(); host = null; }

let fitDist = 0;
function resize() {
  if (!host) return;
  const w = host.clientWidth, h = host.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // afstand zo kiezen dat het hele eiland in beeld past, ook op een smal (staand) scherm
  const vf = THREE.MathUtils.degToRad(camera.fov) / 2;
  const hf = Math.atan(Math.tan(vf) * camera.aspect);
  const need = 10.9; // halve breedte van het eiland, diagonaal gezien
  const dist = Math.max(need / Math.tan(hf), 15 / Math.tan(vf));
  const first = Math.abs(fitDist - dist) > 0.5;
  fitDist = dist;
  controls.minDistance = dist * 0.42; controls.maxDistance = dist * 1.25;
  if (first) {
    const dir = camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(dir, dist);
  }
  // eiland iets omhoog schuiven: onderin ligt het paneel
  const panel = host.querySelector('.city-panel');
  const shift = panel ? (panel.offsetHeight + 90 - 110) / 2 : 0;
  camera.setViewOffset(w, h, 0, shift, w, h);
  camera.updateProjectionMatrix();
}
addEventListener('resize', () => renderer && resize());

function start() {
  if (raf) return;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    controls.update();
    cars.forEach(c => {
      c.p += dt * c.speed;
      if (c.p > 7.6) c.p = -7.6;
      const edge = Math.min(1, (7.6 - Math.abs(c.p)) / 0.8);
      c.mesh.scale.setScalar(Math.max(0.01, edge));
      if (c.axis === 'x') c.mesh.position.set(c.p, 0.12, c.lane); else c.mesh.position.set(c.lane, 0.12, c.p);
    });
    animated.forEach(a => a(t, dt));
    grow = grow.filter(g => {
      g.t += dt / 0.9;
      const k = Math.min(1, g.t), e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
      g.obj.scale.set(1, Math.max(0.01, e), 1);
      return k < 1;
    });
    if (selRing) { selRing.material.opacity = 0.45 + Math.sin(t * 3) * 0.25; }
    renderer.render(scene, camera);
  };
  clock.getDelta();
  loop();
}
function stop() { cancelAnimationFrame(raf); raf = null; }

function buildWorld() {
  hemi = new THREE.HemisphereLight(0xFFFFFF, 0x9AA6B5, 1.2);
  scene.add(hemi);
  sunL = new THREE.DirectionalLight(0xFFF3E0, 1.8);
  sunL.position.set(10, 20, 6);
  sunL.castShadow = true;
  sunL.shadow.mapSize.set(2048, 2048);
  Object.assign(sunL.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 });
  sunL.shadow.bias = -0.0008; sunL.shadow.normalBias = 0.02;
  scene.add(sunL);

  // rivier rondom
  const water = new THREE.Mesh(new THREE.CircleGeometry(80, 64), mat(C.water));
  water.rotation.x = -Math.PI / 2; water.position.y = -1.6; water.receiveShadow = true;
  scene.add(water);
  // eiland: strakke betonnen plaat met kademuur
  const S = 15.2, H = S / 2;
  scene.add(box(S, 1.5, S, C.base, 0, -1.6, 0, { cast: false }));
  scene.add(box(S + 0.12, 0.12, S + 0.12, 0x8A929C, 0, -0.2, 0, { cast: false }));
  scene.add(box(S, 0.1, S, C.walk, 0, -0.1, 0, { cast: false }));
  // asfalt met gele middenstreep en witte stippels
  scene.add(box(1.9, 0.04, S, C.road, 0, 0, 0, { cast: false }));
  scene.add(box(S, 0.04, 1.9, C.road, 0, 0, 0, { cast: false }));
  for (const sg of [-1, 1]) {
    scene.add(box(0.05, 0.01, H - 1.5, C.yellow, 0.045, 0.04, sg * (H / 2 + 0.75), { cast: false }));
    scene.add(box(0.05, 0.01, H - 1.5, C.yellow, -0.045, 0.04, sg * (H / 2 + 0.75), { cast: false }));
    scene.add(box(H - 1.5, 0.01, 0.05, C.yellow, sg * (H / 2 + 0.75), 0.04, 0.045, { cast: false }));
    scene.add(box(H - 1.5, 0.01, 0.05, C.yellow, sg * (H / 2 + 0.75), 0.04, -0.045, { cast: false }));
  }
  // zebrapaden
  for (let k = -0.7; k <= 0.71; k += 0.28) {
    scene.add(box(0.13, 0.01, 0.42, C.line, k, 0.04, 1.2, { cast: false }));
    scene.add(box(0.13, 0.01, 0.42, C.line, k, 0.04, -1.2, { cast: false }));
    scene.add(box(0.42, 0.01, 0.13, C.line, 1.2, 0.04, k, { cast: false }));
    scene.add(box(0.42, 0.01, 0.13, C.line, -1.2, 0.04, k, { cast: false }));
  }
  // vier blokken: stoep + kavel (gebouwen) of park
  const Q = (H - 0.95);
  const centers = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  centers.forEach(([sx, sz]) => {
    const cx = sx * (0.95 + Q / 2), cz = sz * (0.95 + Q / 2);
    const isPark = sx === 1 && sz === 1;
    scene.add(box(Q, 0.12, Q, C.curb, cx, 0, cz, { cast: false }));
    scene.add(box(Q - 0.25, 0.13, Q - 0.25, isPark ? C.grass2 : 0xD5D9DF, cx, 0, cz, { cast: false }));
    if (isPark) {
      scene.add(box(0.4, 0.005, Q - 0.25, 0xE3DCCB, cx, 0.13, cz, { cast: false }));
      scene.add(box(Q - 0.25, 0.005, 0.4, 0xE3DCCB, cx, 0.13, cz, { cast: false }));
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => scene.add(tree(cx + a * 2.75, cz + b * 2.75, 'tree', 0.65)));
    } else {
      // achtergrond-skyline: twee slanke torens op de buitenhoek van elk blok
      skyline(cx + sx * 2.45, cz + sz * 2.45, 2.2 + ((sx + 2) * (sz + 3)) % 3 * 0.7, (sx + sz) & 1);
      skyline(cx + sx * 2.5, cz - sz * 2.5, 1.3 + ((sx * 3 + sz) & 3) * 0.3, 2, 0.75);
    }
  });
  // lantaarnpalen langs de wegen
  for (const v of [-5.6, -3, 3, 5.6]) { scene.add(streetLamp(1.15, v)); scene.add(streetLamp(v, -1.15)); }

  // gele taxi's en een zwarte auto
  [[C.taxi, 'x', 0.45, 2.2, true], [C.taxi, 'z', -0.45, 1.7, true], [0x24272D, 'x', -0.45, 1.4, false], [C.taxi, 'z', 0.45, 1.9, true]].forEach(([col, axis, lane, speed, taxi], i) => {
    const g = new THREE.Group();
    g.add(box(0.72, 0.2, 0.36, col, 0, 0.02, 0));
    g.add(box(0.4, 0.16, 0.32, col, -0.04, 0.22, 0));
    g.add(box(0.42, 0.1, 0.33, 0x2E3B4A, -0.04, 0.24, 0, { cast: false }));
    if (taxi) g.add(box(0.16, 0.06, 0.1, 0xFFFFFF, -0.04, 0.38, 0, { cast: false }));
    [[-0.22, 0.17], [0.22, 0.17], [-0.22, -0.17], [0.22, -0.17]].forEach(([wx, wz]) => {
      const w = cyl(0.08, 0.08, 0.06, 0x1C1C1E, wx, -0.02, wz, 8); w.rotation.x = Math.PI / 2; g.add(w);
    });
    if (axis === 'z') g.rotation.y = Math.PI / 2;
    scene.add(g);
    cars.push({ mesh: g, axis, lane, speed, p: -7 + i * 3.7 });
  });

  // selectiering
  selRing = new THREE.Mesh(new THREE.RingGeometry(2.55, 2.75, 48), new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.6 }));
  selRing.rotation.x = -Math.PI / 2; selRing.position.y = 0.1; selRing.visible = false;
  scene.add(selRing);

  decorGroup = new THREE.Group(); scene.add(decorGroup);
  Object.keys(PLOTS).forEach(k => { groups[k] = new THREE.Group(); groups[k].position.set(PLOTS[k][0], 0.13, PLOTS[k][1]); groups[k].userData.key = k; scene.add(groups[k]); });
}

// vaste achtergrondtoren (geen gebouw van jou, alleen sfeer)
function skyline(x, z, h, kind, w = 1.0) {
  const g = new THREE.Group(); g.position.set(x, 0.13, z);
  const col = [0x9AA3AE, 0xCFC6B6, 0x7E8996][kind % 3];
  g.add(box(w, h, w, col, 0, 0, 0));
  const fl = Math.floor(h / 0.32);
  for (let i = 0; i < fl; i++) {
    const y = 0.14 + i * 0.32;
    g.add(box(w + 0.02, 0.1, w * 0.86, 0, 0, y, 0, { cast: false, mat: kind === 1 ? winWarm : winMat }));
    g.add(box(w * 0.86, 0.1, w + 0.02, 0, 0, y, 0, { cast: false, mat: kind === 1 ? winWarm : winMat }));
  }
  g.add(box(w + 0.06, 0.06, w + 0.06, 0xE9ECF0, 0, h, 0, { cast: false }));
  if (kind === 1) watertower(g, 0.15, h + 0.06, -0.1, 0.7);
  scene.add(g);
}
function watertower(g, x, y, z, s = 1) {
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => g.add(box(0.03 * s, 0.25 * s, 0.03 * s, 0x4A3F36, x + a * 0.13 * s, y, z + b * 0.13 * s, { cast: false })));
  g.add(cyl(0.2 * s, 0.2 * s, 0.32 * s, 0x8A6A4F, x, y + 0.25 * s, z, 10));
  g.add(cyl(0, 0.22 * s, 0.14 * s, 0x5B4636, x, y + 0.57 * s, z, 10));
}
function streetLamp(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0.13, z);
  g.add(cyl(0.025, 0.035, 0.85, 0x2B3038, 0, 0, 0, 6, { cast: false }));
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.1), winWarm); b.position.y = 0.88; g.add(b);
  return g;
}

// ---------- decoratie ----------
function tree(x, z, kind = 'tree', s = 1) {
  const g = new THREE.Group();
  g.add(cyl(0.08 * s, 0.11 * s, 0.5 * s, C.trunk, 0, 0, 0, 6));
  if (kind === 'pine') {
    [0, 1, 2].forEach(i => g.add(cyl(0, (0.55 - i * 0.13) * s, 0.6 * s, C.leaf2, 0, (0.35 + i * 0.32) * s, 0, 7)));
  } else {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5 * s, 0), mat(C.leaf)); c.position.y = 0.85 * s; c.castShadow = true; g.add(c);
    const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32 * s, 0), mat(0x7DD06A)); c2.position.set(0.25 * s, 1.15 * s, 0.1 * s); c2.castShadow = true; g.add(c2);
  }
  g.position.set(x, 0.13, z);
  g.rotation.y = 0;
  return g;
}
function decorMesh(kind, x, z) {
  if (kind === 'tree' || kind === 'pine') return tree(x, z, kind, 1);
  const g = new THREE.Group(); g.position.set(x, 0.13, z);
  if (kind === 'flowers') {
    g.add(cyl(0.42, 0.45, 0.08, 0x6DBE55, 0, 0, 0, 8));
    const cols = [0xFF6B9A, 0xFFD93D, 0xFFFFFF, 0xB18CFF, 0xFF8A5B];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2, r = i === 0 ? 0 : 0.26;
      g.add(cyl(0.015, 0.015, 0.2, 0x3E8E3E, Math.cos(a) * r, 0.08, Math.sin(a) * r, 4, { cast: false }));
      const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), mat(cols[i % cols.length])); f.position.set(Math.cos(a) * r, 0.3, Math.sin(a) * r); g.add(f);
    }
  } else if (kind === 'bench') {
    g.add(box(0.9, 0.06, 0.32, 0xB07A4F, 0, 0.25, 0));
    g.add(box(0.9, 0.28, 0.06, 0xB07A4F, 0, 0.3, -0.15));
    [[-0.38, 0.1], [0.38, 0.1], [-0.38, -0.12], [0.38, -0.12]].forEach(([a, b]) => g.add(box(0.05, 0.25, 0.05, 0x555555, a, 0, b)));
  } else if (kind === 'lamp') {
    g.add(cyl(0.04, 0.06, 1.3, 0x3D4451, 0, 0, 0, 6));
    const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), new THREE.MeshBasicMaterial({ color: 0xFFE9A8 }));
    bulb.position.y = 1.38; g.add(bulb);
    g.add(cyl(0.02, 0.18, 0.1, 0x3D4451, 0, 1.46, 0, 6));
  } else if (kind === 'fountain') {
    g.add(cyl(0.6, 0.65, 0.22, 0xD9D4C7, 0, 0, 0, 12));
    const w = cyl(0.52, 0.52, 0.04, 0x7CC7F0, 0, 0.2, 0, 12, { cast: false }); g.add(w);
    g.add(cyl(0.08, 0.1, 0.5, 0xD9D4C7, 0, 0.2, 0, 8));
    const jet = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), mat(0xA8E0FF, { p: { transparent: true, opacity: 0.85 } }));
    jet.position.y = 0.8; g.add(jet);
    animated.push(t => { jet.position.y = 0.78 + Math.sin(t * 4 + x) * 0.06; jet.scale.setScalar(1 + Math.sin(t * 4) * 0.12); });
  }
  return g;
}

// ---------- gebouwen ----------
function construction(g) {
  g.add(box(3.2, 0.12, 3.2, 0xC9C3B6, 0, 0, 0));
  [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]].forEach(([x, z]) => {
    g.add(cyl(0, 0.13, 0.35, 0xFF8A3D, x, 0.12, z, 6));
    g.add(cyl(0.135, 0.135, 0.05, 0xFFFFFF, x, 0.24, z, 6, { cast: false }));
  });
  // kraantje
  g.add(box(0.18, 2.6, 0.18, 0xFFC93C, -0.9, 0.12, 0.9));
  g.add(box(2.2, 0.14, 0.14, 0xFFC93C, -0.1, 2.72, 0.9));
  g.add(box(0.02, 0.9, 0.02, 0x444444, 0.7, 1.9, 0.9, { cast: false }));
  g.add(box(0.3, 0.2, 0.3, 0x8C8C8C, 0.7, 1.7, 0.9));
  g.add(box(1, 0.3, 0.8, 0xB9B3A6, 0.6, 0.12, -0.4));
}

// glazen gevel: ramenbanden per verdieping met stalen lijsten
function facade(g, w, d, y0, floors, fh, opts = {}) {
  const wm = opts.warm ? winWarm : winMat;
  for (let i = 0; i < floors; i++) {
    const y = y0 + i * fh + fh * 0.18;
    g.add(box(w + 0.02, fh * 0.6, d * 0.9, 0, 0, y, 0, { cast: false, mat: wm }));
    g.add(box(w * 0.9, fh * 0.6, d + 0.02, 0, 0, y, 0, { cast: false, mat: wm }));
  }
  // verticale stijlen
  const n = opts.cols || Math.max(2, Math.round(w / 0.45));
  for (let i = 1; i < n; i++) {
    const x = -w / 2 + i * w / n, z = -d / 2 + i * d / n, h = floors * fh;
    g.add(box(0.04, h, 0.04, opts.mull || C.steel, x, y0, d / 2 + 0.02, { cast: false }));
    g.add(box(0.04, h, 0.04, opts.mull || C.steel, x, y0, -d / 2 - 0.02, { cast: false }));
    g.add(box(0.04, h, 0.04, opts.mull || C.steel, w / 2 + 0.02, y0, z, { cast: false }));
    g.add(box(0.04, h, 0.04, opts.mull || C.steel, -w / 2 - 0.02, y0, z, { cast: false }));
  }
}
function tower(body, w, d, y, floors, fh, col, opts = {}) {
  body.add(box(w, floors * fh, d, col, 0, y, 0));
  facade(body, w, d, y, floors, fh, opts);
  body.add(box(w + 0.08, 0.07, d + 0.08, opts.cap || C.steel, 0, y + floors * fh, 0));
  return y + floors * fh + 0.07;
}

// Kantoor: glazen wolkenkrabber die met elk level hoger wordt, met terrassen en een spits.
function office(g, lv) {
  const body = new THREE.Group(); g.add(body);
  const fh = 0.36;
  body.add(box(2.9, 0.12, 2.9, 0xBFC5CD, 0, 0, 0));
  body.add(box(2.5, 0.5, 2.5, C.dark, 0, 0.12, 0));                 // lobby
  body.add(box(0.9, 0.36, 0.06, 0xFFD27A, 0, 0.14, 1.27, { cast: false }));
  let y = tower(body, 2.3, 2.3, 0.62, 2 + lv * 2, fh, C.glass);
  if (lv >= 3) y = tower(body, 1.7, 1.7, y, 2 + lv, fh, C.glass);
  if (lv >= 5) y = tower(body, 1.1, 1.1, y, 3 + lv, fh, C.glass2);
  if (lv >= 2) { body.add(box(0.5, 0.25, 0.5, 0xA9B2BD, -0.3, y, 0.2)); body.add(box(0.3, 0.18, 0.4, 0xA9B2BD, 0.35, y, -0.25)); }
  if (lv >= 6) {
    body.add(cyl(0.05, 0.22, 0.6, C.steel, 0, y, 0, 8));
    body.add(cyl(0.015, 0.05, 1.3, 0xDDE2E8, 0, y + 0.6, 0, 6));
    const tip = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshBasicMaterial({ color: 0xFF3B30 }));
    tip.position.set(0, y + 1.95, 0); body.add(tip);
    animated.push(t => tip.visible = Math.sin(t * 4) > -0.2);
  }
  return body;
}

// School: art-deco universiteitsgebouw van natuursteen met een watertoren op het dak.
function school(g, lv) {
  const body = new THREE.Group(); g.add(body);
  const fh = 0.42, floors = 2 + lv;
  const w = 3.2, d = 2.0;
  body.add(box(w + 0.3, 0.12, d + 0.3, 0xCFC8BC, 0, 0, 0));
  // brede trap + entree met zuilen
  body.add(box(1.6, 0.1, 0.5, 0xE9E3D8, 0, 0.12, d / 2 + 0.2));
  [-0.6, -0.2, 0.2, 0.6].forEach(x => body.add(box(0.1, 0.7, 0.1, 0xF3EEE5, x, 0.22, d / 2 + 0.12)));
  body.add(box(1.5, 0.12, 0.34, 0xF3EEE5, 0, 0.92, d / 2 + 0.1));
  let y = tower(body, w, d, 0.12, Math.min(floors, 4), fh, C.lime, { warm: true, mull: 0xCDBFA8, cap: 0xCDBFA8, cols: 7 });
  if (floors > 4) y = tower(body, w - 0.8, d - 0.5, y, floors - 4, fh, C.lime, { warm: true, mull: 0xCDBFA8, cap: 0xCDBFA8, cols: 5 });
  if (lv >= 3) watertower(body, -0.8, y, -0.3, 1.4);
  if (lv >= 4) { // vleugels
    [-1, 1].forEach(s => {
      const wg = new THREE.Group(); wg.position.set(s * 2.1, 0, 0.5); body.add(wg);
      tower(wg, 1.0, 1.3, 0.12, 2, fh, C.lime, { warm: true, mull: 0xCDBFA8, cap: 0xCDBFA8, cols: 2 });
    });
  }
  if (lv >= 5) { // vlag
    body.add(cyl(0.02, 0.02, 1.2, 0xDDDDDD, 0.9, y, 0.2, 6));
    const flag = box(0.45, 0.26, 0.02, 0x5856D6, 1.13, y + 0.88, 0.2);
    body.add(flag);
    animated.push(t => { flag.rotation.y = Math.sin(t * 2.5) * 0.25; });
  }
  if (lv >= 6) { // verlichte klok op de gevel
    const clockFace = cyl(0.24, 0.24, 0.04, 0xFFFFFF, 0, 0, 0, 20, { cast: false });
    clockFace.material = winWarm;
    clockFace.rotation.x = Math.PI / 2; clockFace.position.set(0, 0.12 + 3.4 * fh, d / 2 + 0.03); body.add(clockFace);
  }
  return body;
}

// Sportschool: donker modern gebouw met oranje accent, dakbaan en glazen box.
function gym(g, lv) {
  const body = new THREE.Group(); g.add(body);
  const floors = 1 + Math.ceil(lv / 1.5), fh = 0.5, w = lv >= 2 ? 2.8 : 2.3, d = 2.0;
  body.add(box(w + 0.3, 0.12, d + 0.3, 0xC6CBD2, 0, 0, 0));
  const y = tower(body, w, d, 0.12, floors, fh, 0x3A3F47, { mull: 0x23272D, cap: 0xFF9500, cols: 5 });
  body.add(box(w + 0.04, 0.1, d + 0.04, 0xFF9500, 0, 0.12 + fh - 0.05, 0, { cast: false }));
  body.add(box(0.8, 0.45, 0.06, 0x1C1C1E, 0, 0.12, d / 2 + 0.03));
  if (lv >= 2) { // halter op het dak
    const dg = new THREE.Group(); dg.position.set(0, y + 0.4, 0); body.add(dg);
    const bar = cyl(0.04, 0.04, 1.4, 0x8E8E93, 0, -0.7, 0, 8); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0, 0); dg.add(bar);
    [-0.6, 0.6].forEach(x => { const p = cyl(0.26, 0.26, 0.16, 0xFF9500, 0, -0.08, 0, 14); p.rotation.z = Math.PI / 2; p.position.set(x, 0, 0); dg.add(p); });
    animated.push(t => { dg.rotation.y = t * 0.6; dg.position.y = y + 0.4 + Math.sin(t * 2) * 0.05; });
  }
  if (lv >= 4) { // hardloopbaan om het gebouw
    const track = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.3, 40), mat(0xD9654B));
    track.rotation.x = -Math.PI / 2; track.position.y = 0.02; track.scale.set(1.05, 1, 1); track.receiveShadow = true;
    body.add(track);
    const r = new THREE.Group(); r.add(box(0.1, 0.26, 0.1, 0xFF9500, 0, 0, 0)); const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), mat(0xF5C9A8)); head.position.y = 0.33; r.add(head);
    body.add(r);
    animated.push(t => { const a = t * 0.9; r.position.set(Math.cos(a) * 2.1 * 1.05, 0.03, Math.sin(a) * 2.1); r.rotation.y = -a; });
  }
  if (lv >= 6) { // glazen box op het dak
    const gb = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.5, 0.9), mat(0xBFE6FF, { p: { transparent: true, opacity: 0.75 } }));
    gb.position.set(-0.7, y + 0.25, -0.3); body.add(gb);
  }
  return body;
}

function neglect(group) {
  const grey = new THREE.Color(0xA9A9A9);
  group.traverse(o => {
    if (o.isMesh && o.material && o.material.color) {
      o.material = o.material.clone();
      o.material.color.lerp(grey, 0.55);
      if (o.material.emissive) o.material.emissive.setRGB(0, 0, 0);
    }
  });
  // onkruid
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9, r = 1.6 + (i % 3) * 0.3;
    group.add(cyl(0, 0.09, 0.28, 0x6B8E3D, Math.cos(a) * r, 0, Math.sin(a) * r, 4));
  }
}

const BUILDERS = { office, school, gym };
let animCount = 0;

/** buildings: {office:{level, neglected}, ...}, decor: [{slot, kind}] */
export function update(buildings, decor) {
  if (!scene) return;
  // dynamische animaties opnieuw opbouwen (alleen die van gebouwen/decor)
  animated.length = 0;
  setNight(document.documentElement.classList.contains('dark'));
  for (const [k, b] of Object.entries(buildings)) {
    const g = groups[k];
    while (g.children.length) g.remove(g.children[0]);
    let body;
    if (b.level === 0) { construction(g); body = null; }
    else body = BUILDERS[k](g, b.level);
    if (b.neglected) neglect(g);
    if (body && lastLevels[k] !== undefined && b.level > lastLevels[k]) grow.push({ obj: body, t: 0 });
    lastLevels[k] = b.level;
  }
  while (decorGroup.children.length) decorGroup.remove(decorGroup.children[0]);
  decor.forEach(d => { const s = SLOTS[d.slot]; if (s) decorGroup.add(decorMesh(d.kind, s[0], s[1])); });
  if (selected) select(selected, false);
}

export function select(key, notify = true) {
  selected = key;
  if (!key) { selRing.visible = false; return; }
  const [x, z] = PLOTS[key];
  selRing.position.set(x, 0.15, z); selRing.visible = true;
  if (notify) onSelect?.(key);
}

function setupPicking() {
  const ray = new THREE.Raycaster(), v = new THREE.Vector2();
  let down = null;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  el.addEventListener('pointerup', e => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]); down = null;
    if (moved > 8) return;
    const r = el.getBoundingClientRect();
    v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v, camera);
    const hits = ray.intersectObjects(Object.values(groups), true);
    if (hits.length) {
      let o = hits[0].object; while (o && !o.userData.key) o = o.parent;
      if (o) select(o.userData.key);
    }
  });
}
