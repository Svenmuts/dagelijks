// De 3D-stad: vaste template (eiland met kruising), drie gebouwen die groeien, een park met decoratie.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';

const C = {
  grass: 0x9ADB76, grass2: 0x8ACF67, dirt: 0xD7A574, dirtDark: 0xB98557, road: 0xA6AEB8, line: 0xFFFFFF,
  stone: 0xEDE7DA, water: 0xA6DDF7, white: 0xFFFFFF, trunk: 0x9C6B45, leaf: 0x6CC25A, leaf2: 0x4FAF5B,
};
const PLOTS = { office: [-3.8, -3.8], school: [3.8, -3.8], gym: [-3.8, 3.8] };
const PARK = [3.8, 3.8];
// 16 decoratieplekken: 9 in het park, 7 langs de wegen
const SLOTS = [
  [2.4, 2.4], [3.8, 2.4], [5.2, 2.4], [2.4, 3.8], [5.2, 3.8], [2.4, 5.2], [3.8, 5.2], [5.2, 5.2], [3.8, 3.8],
  [-1.3, -6.4], [1.3, -6.4], [-6.4, 1.3], [-6.4, -1.3], [6.4, -1.3], [1.3, 6.4], [-1.3, 6.4],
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
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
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
  const need = 9.6; // halve breedte van het eiland, diagonaal gezien
  const dist = Math.max(need / Math.tan(hf), 13.5 / Math.tan(vf));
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
    clouds.forEach(c => { c.position.x += dt * c.userData.s; if (c.position.x > 22) c.position.x = -22; });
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
  scene.add(new THREE.HemisphereLight(0xFFFFFF, 0xB7D3A8, 1.25));
  const sun = new THREE.DirectionalLight(0xFFF3E0, 1.9);
  sun.position.set(10, 18, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 });
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
  scene.add(sun);

  // water
  const water = new THREE.Mesh(new THREE.CircleGeometry(60, 48), mat(C.water));
  water.rotation.x = -Math.PI / 2; water.position.y = -1.3; water.receiveShadow = true;
  scene.add(water);
  // eiland
  scene.add(box(15.4, 1.0, 15.4, C.dirtDark, 0, -1.55, 0, { cast: false }));
  scene.add(box(15.2, 0.9, 15.2, C.dirt, 0, -0.85, 0, { cast: false }));
  scene.add(box(15.2, 0.25, 15.2, C.grass, 0, -0.25, 0, { cast: false }));
  // wegen
  scene.add(box(1.8, 0.06, 15.2, C.road, 0, 0, 0, { cast: false }));
  scene.add(box(15.2, 0.06, 1.8, C.road, 0, 0, 0, { cast: false }));
  for (let i = -7; i <= 7; i += 1.2) {
    if (Math.abs(i) < 1.1) continue;
    scene.add(box(0.08, 0.02, 0.5, C.line, 0, 0.06, i, { cast: false }));
    scene.add(box(0.5, 0.02, 0.08, C.line, i, 0.06, 0, { cast: false }));
  }
  // zebrapad op de kruising
  for (let i = -0.6; i <= 0.6; i += 0.3) scene.add(box(0.16, 0.02, 0.5, C.line, i, 0.06, 1.25, { cast: false }));
  // stoepen rond de kavels
  Object.values(PLOTS).forEach(([x, z]) => scene.add(box(5.2, 0.08, 5.2, C.stone, x, 0, z, { cast: false })));
  // park: iets donkerder gras met een pad
  scene.add(box(5.2, 0.05, 5.2, C.grass2, PARK[0], 0, PARK[1], { cast: false }));
  scene.add(box(0.5, 0.03, 5.2, 0xE4D3B0, PARK[0], 0.05, PARK[1], { cast: false }));
  scene.add(box(5.2, 0.03, 0.5, 0xE4D3B0, PARK[0], 0.05, PARK[1], { cast: false }));

  // vaste boompjes op de hoeken, zodat het nooit kaal is
  [[-7, -7], [7, -7], [-7, 7], [7, 7], [-7, 0.0 - 2.5], [7, 2.5]].forEach(([x, z], i) => scene.add(tree(x, z, i % 2 ? 'pine' : 'tree', 0.8)));

  // auto's
  [[0xFF6B6B, 'x', 0.45, 2.2], [0x4D96FF, 'z', -0.45, 1.7], [0xFFD93D, 'x', -0.45, 1.4]].forEach(([col, axis, lane, speed], i) => {
    const g = new THREE.Group();
    g.add(box(0.7, 0.22, 0.38, col, 0, 0, 0));
    g.add(box(0.38, 0.18, 0.32, C.white, -0.05, 0.22, 0));
    [[-0.22, 0.18], [0.22, 0.18], [-0.22, -0.18], [0.22, -0.18]].forEach(([wx, wz]) => {
      const w = cyl(0.08, 0.08, 0.06, 0x333333, wx, -0.02, wz, 8); w.rotation.x = Math.PI / 2; g.add(w);
    });
    if (axis === 'z') g.rotation.y = Math.PI / 2;
    if (axis === 'x' && lane < 0) g.rotation.y = 0;
    scene.add(g);
    cars.push({ mesh: g, axis, lane, speed: speed * (lane < 0 ? 1 : 1), p: -7 + i * 5 });
  });

  // wolken
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.85 });
    [[0, 0, 0, 1], [0.9, -0.1, 0.2, 0.75], [-0.9, -0.15, -0.1, 0.7], [0.3, 0.4, 0, 0.7]].forEach(([x, y, z, r]) => {
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), m); s.position.set(x, y, z); g.add(s);
    });
    g.position.set(-20 + i * 11, 10 + (i % 2) * 1.5, -8 + i * 3);
    g.userData.s = 0.4 + i * 0.12;
    scene.add(g); clouds.push(g);
  }

  // selectiering
  selRing = new THREE.Mesh(new THREE.RingGeometry(2.55, 2.75, 48), new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.6 }));
  selRing.rotation.x = -Math.PI / 2; selRing.position.y = 0.1; selRing.visible = false;
  scene.add(selRing);

  decorGroup = new THREE.Group(); scene.add(decorGroup);
  Object.keys(PLOTS).forEach(k => { groups[k] = new THREE.Group(); groups[k].position.set(PLOTS[k][0], 0.08, PLOTS[k][1]); groups[k].userData.key = k; scene.add(groups[k]); });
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
  g.position.set(x, 0.05, z);
  g.rotation.y = (x * 7 + z * 3) % 6;
  return g;
}
function decorMesh(kind, x, z) {
  if (kind === 'tree' || kind === 'pine') return tree(x, z, kind, 1);
  const g = new THREE.Group(); g.position.set(x, 0.06, z);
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

function windowsRow(g, w, d, y, color, every = 0.5, h = 0.32) {
  const nx = Math.max(1, Math.floor(w / every)), nz = Math.max(1, Math.floor(d / every));
  for (let i = 0; i < nx; i++) {
    const x = -w / 2 + (i + 0.5) * (w / nx);
    g.add(box(w / nx * 0.55, h, 0.04, color, x, y, d / 2 + 0.01, { cast: false }));
    g.add(box(w / nx * 0.55, h, 0.04, color, x, y, -d / 2 - 0.01, { cast: false }));
  }
  for (let i = 0; i < nz; i++) {
    const z = -d / 2 + (i + 0.5) * (d / nz);
    g.add(box(0.04, h, d / nz * 0.55, color, w / 2 + 0.01, y, z, { cast: false }));
    g.add(box(0.04, h, d / nz * 0.55, color, -w / 2 - 0.01, y, z, { cast: false }));
  }
}

function office(g, lv) {
  const floors = lv + 1, fh = 0.62, w = 2.3;
  const body = new THREE.Group(); g.add(body);
  body.add(box(w + 0.3, 0.15, w + 0.3, 0xDDE3EA, 0, 0, 0));
  for (let i = 0; i < floors; i++) {
    const y = 0.15 + i * fh;
    body.add(box(w, fh - 0.06, w, 0x7FB8F5, 0, y, 0));
    body.add(box(w + 0.08, 0.06, w + 0.08, 0xF4F7FA, 0, y + fh - 0.06, 0));
    windowsRow(body, w, w, y + 0.12, 0xCFE8FF, 0.45, 0.3);
  }
  const top = 0.15 + floors * fh;
  body.add(box(0.5, 0.5, 0.5, 0xF4F7FA, 0, 0.15, w / 2 + 0.15)); // entree
  if (lv >= 3) { body.add(box(0.5, 0.3, 0.4, 0xC4CCD6, -0.5, top, -0.4)); body.add(box(0.35, 0.25, 0.35, 0xC4CCD6, 0.55, top, -0.5)); }
  if (lv >= 4) { // bijgebouw
    const a = new THREE.Group(); a.position.set(1.65, 0, 1.2); body.add(a);
    a.add(box(1.0, 1.0, 1.2, 0x9CC9F7, 0, 0.15, 0)); a.add(box(1.08, 0.06, 1.28, 0xF4F7FA, 0, 1.15, 0));
    windowsRow(a, 1.0, 1.2, 0.5, 0xCFE8FF, 0.4, 0.3);
  }
  if (lv >= 5) { const h = cyl(0.5, 0.5, 0.04, 0x5B6573, 0.3, top, 0.4, 16, { cast: false }); body.add(h); body.add(box(0.5, 0.02, 0.08, 0xFFFFFF, 0.3, top + 0.04, 0.4, { cast: false })); }
  if (lv >= 6) {
    body.add(cyl(0.03, 0.05, 1.4, 0xDDDDDD, -0.5, top + 0.3, 0.5, 6));
    const tip = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), new THREE.MeshBasicMaterial({ color: 0xFF3B30 }));
    tip.position.set(-0.5, top + 1.75, 0.5); body.add(tip);
    animated.push(t => tip.visible = Math.sin(t * 4) > -0.2);
  }
  return body;
}

function school(g, lv) {
  const body = new THREE.Group(); g.add(body);
  const floors = 1 + Math.floor(lv / 2), fh = 0.85, w = 3.2, d = 1.8;
  body.add(box(w + 0.3, 0.12, d + 0.3, 0xE7DFD2, 0, 0, 0));
  for (let i = 0; i < floors; i++) {
    const y = 0.12 + i * fh;
    body.add(box(w, fh, d, 0xF0A28A, 0, y, 0));
    windowsRow(body, w, d, y + 0.3, 0xFFFFFF, 0.55, 0.36);
    windowsRow(body, w - 0.02, d - 0.02, y + 0.33, 0x8EC5E8, 0.55, 0.26);
  }
  const top = 0.12 + floors * fh;
  // puntdak
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(d / 2 + 0.2, d / 2 + 0.2, w + 0.3, 3), mat(0xC0504D));
  roof.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  roof.scale.set(1, 1, 0.6);
  roof.position.set(0, top + (d / 2 + 0.2) / 2 * 0.6, 0);
  roof.castShadow = true; body.add(roof);
  // deur
  body.add(box(0.5, 0.6, 0.06, 0x7A4B33, 0, 0.12, d / 2 + 0.02));
  if (lv >= 2) { // portiek met zuiltjes
    body.add(box(1.3, 0.08, 0.6, 0xFFFFFF, 0, 0.86, d / 2 + 0.3));
    [-0.55, 0.55].forEach(x => body.add(cyl(0.06, 0.06, 0.74, 0xFFFFFF, x, 0.12, d / 2 + 0.52, 8)));
  }
  if (lv >= 3) { // klokkentoren
    body.add(box(0.7, 0.8, 0.7, 0xF5B7A1, 0, top + 0.3, 0));
    const clock = cyl(0.22, 0.22, 0.04, 0xFFFFFF, 0, 0, 0, 16, { cast: false });
    clock.rotation.x = Math.PI / 2; clock.position.set(0, top + 0.72, 0.37); body.add(clock);
    body.add(box(0.02, 0.15, 0.02, 0x333333, 0, top + 0.68, 0.4, { cast: false }));
    body.add(cyl(0, 0.55, 0.6, 0xC0504D, 0, top + 1.1, 0, 4));
  }
  if (lv >= 4) { // vleugels
    [-1, 1].forEach(s => {
      const wgr = new THREE.Group(); wgr.position.set(s * 2.05, 0, 0.6); body.add(wgr);
      wgr.add(box(0.9, 0.85, 1.4, 0xF0A28A, 0, 0.12, 0)); wgr.add(box(1.0, 0.08, 1.5, 0xC0504D, 0, 0.97, 0));
      windowsRow(wgr, 0.9, 1.4, 0.42, 0x8EC5E8, 0.5, 0.26);
    });
  }
  if (lv >= 5) { // vlag
    body.add(cyl(0.025, 0.025, 2.2, 0xDDDDDD, 1.9, 0.12, -1.6, 6));
    const flag = box(0.55, 0.32, 0.02, 0x5856D6, 2.18, 1.95, -1.6);
    body.add(flag);
    animated.push(t => { flag.rotation.y = Math.sin(t * 2.5) * 0.25; });
  }
  if (lv >= 6) { // schoolplein met boom
    body.add(tree(-1.8, -1.7, 'tree', 0.8));
    body.add(box(1.0, 0.02, 0.7, 0xE07A5F, -0.6, 0.05, -1.75, { cast: false }));
  }
  return body;
}

function gym(g, lv) {
  const body = new THREE.Group(); g.add(body);
  const floors = lv <= 2 ? 1 : lv <= 4 ? 2 : 3, fh = 0.8, w = lv >= 2 ? 2.8 : 2.2, d = 1.9;
  body.add(box(w + 0.3, 0.12, d + 0.3, 0xE5E5EA, 0, 0, 0));
  for (let i = 0; i < floors; i++) {
    const y = 0.12 + i * fh;
    body.add(box(w, fh, d, 0xFFFFFF, 0, y, 0));
    body.add(box(w + 0.04, 0.14, d + 0.04, 0xFF9500, 0, y + fh - 0.2, 0));
    windowsRow(body, w, d, y + 0.18, 0x5A6B80, 0.6, 0.34);
  }
  const top = 0.12 + floors * fh;
  body.add(box(w + 0.1, 0.08, d + 0.1, 0x3A3A3C, 0, top, 0));
  body.add(box(0.7, 0.55, 0.06, 0x2C2C2E, 0, 0.12, d / 2 + 0.02));
  if (lv >= 2) { // halter op het dak
    const dg = new THREE.Group(); dg.position.set(0, top + 0.45, 0); body.add(dg);
    const bar = cyl(0.05, 0.05, 1.6, 0x8E8E93, 0, -0.8, 0, 8); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0, 0); dg.add(bar);
    [-0.7, 0.7].forEach(x => { const p = cyl(0.3, 0.3, 0.18, 0x1C1C1E, 0, -0.09, 0, 12); p.rotation.z = Math.PI / 2; p.position.set(x, 0, 0); dg.add(p); });
    animated.push(t => { dg.rotation.y = t * 0.6; dg.position.y = top + 0.45 + Math.sin(t * 2) * 0.05; });
  }
  if (lv >= 4) { // atletiekbaan
    const track = new THREE.Mesh(new THREE.RingGeometry(1.85, 2.3, 40), mat(0xE0735A));
    track.rotation.x = -Math.PI / 2; track.position.y = 0.02; track.scale.set(1, 1.05, 1); track.receiveShadow = true;
    body.add(track);
    const lane = new THREE.Mesh(new THREE.RingGeometry(2.06, 2.09, 40), new THREE.MeshBasicMaterial({ color: 0xFFFFFF }));
    lane.rotation.x = -Math.PI / 2; lane.position.y = 0.03; lane.scale.set(1, 1.05, 1); body.add(lane);
    // loper
    const r = new THREE.Group(); r.add(box(0.12, 0.28, 0.12, 0x5856D6, 0, 0, 0)); const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), mat(0xF5C9A8)); head.position.y = 0.36; r.add(head);
    body.add(r);
    animated.push(t => { const a = t * 0.9; r.position.set(Math.cos(a) * 2.07, 0.03, Math.sin(a) * 2.07 * 1.05); r.rotation.y = -a; });
  }
  if (lv >= 6) { // glazen koepel
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xBFE6FF, { p: { transparent: true, opacity: 0.8 } }));
    dome.position.set(-0.8, top + 0.08, -0.3); body.add(dome);
  }
  return body;
}

function neglect(group) {
  const grey = new THREE.Color(0xA9A9A9);
  group.traverse(o => {
    if (o.isMesh && o.material && o.material.color) {
      o.material = o.material.clone();
      o.material.color.lerp(grey, 0.55);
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
  selRing.position.set(x, 0.13, z); selRing.visible = true;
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
