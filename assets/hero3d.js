/* vitaliAI — 3D hero: a living network of connected processes.
   Self-hosted Three.js (assets/vendor). Pauses off-screen, respects reduced motion. */
import * as THREE from './vendor/three.module.min.js';

const stage = document.querySelector('[data-hero3d]');
if (stage) init(stage);

function init(stage) {
  // Motion is on unless the visitor presses "Stop Animations" in the site's accessibility menu.
  const paused = () => document.body.classList.contains('a11y-no-animations');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (e) {
    return; // CSS fallback stays visible
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  stage.prepend(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  stage.classList.add('webgl');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 9.2);

  const world = new THREE.Group();
  world.rotation.set(0.35, -0.4, 0.12);
  scene.add(world);

  const BLUE = new THREE.Color('#2350e0');
  const TEAL = new THREE.Color('#0ea5a0');
  const VIOLET = new THREE.Color('#7c5cff');

  // ---- Nodes on a Fibonacci sphere (slightly jittered) ----
  const N = 170, R = 2.6;
  const pts = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    const j = 1 + (Math.sin(i * 12.9898) * 43758.5453 % 1) * 0.06;
    pts.push(new THREE.Vector3(Math.cos(th) * r * R * j, y * R * j, Math.sin(th) * r * R * j));
  }

  // Node colours: gradient along y, a few violet "AI" nodes
  const nodePos = new Float32Array(N * 3);
  const nodeCol = new Float32Array(N * 3);
  const tmp = new THREE.Color();
  pts.forEach((p, i) => {
    nodePos.set([p.x, p.y, p.z], i * 3);
    tmp.copy(BLUE).lerp(TEAL, (p.y / R + 1) / 2);
    if (i % 17 === 0) tmp.copy(VIOLET);
    nodeCol.set([tmp.r, tmp.g, tmp.b], i * 3);
  });
  const nodeGeo = new THREE.BufferGeometry();
  nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodePos, 3));
  nodeGeo.setAttribute('color', new THREE.BufferAttribute(nodeCol, 3));
  const dot = makeDotTexture();
  const nodes = new THREE.Points(nodeGeo, new THREE.PointsMaterial({
    size: 0.16, map: dot, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true
  }));
  world.add(nodes);

  // ---- Edges: each node to its 3 nearest neighbours ----
  const edges = [];
  const seen = new Set();
  for (let i = 0; i < N; i++) {
    const near = pts.map((q, k) => [k, pts[i].distanceToSquared(q)])
      .filter(([k]) => k !== i).sort((a, b) => a[1] - b[1]).slice(0, 3);
    for (const [k] of near) {
      const key = i < k ? i + '-' + k : k + '-' + i;
      if (!seen.has(key)) { seen.add(key); edges.push([i, k]); }
    }
  }
  const ePos = new Float32Array(edges.length * 6);
  const eCol = new Float32Array(edges.length * 6);
  edges.forEach(([a, b], e) => {
    ePos.set([pts[a].x, pts[a].y, pts[a].z, pts[b].x, pts[b].y, pts[b].z], e * 6);
    eCol.set([nodeCol[a * 3], nodeCol[a * 3 + 1], nodeCol[a * 3 + 2], nodeCol[b * 3], nodeCol[b * 3 + 1], nodeCol[b * 3 + 2]], e * 6);
  });
  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  edgeGeo.setAttribute('color', new THREE.BufferAttribute(eCol, 3));
  world.add(new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.38 })));

  // ---- Inner core: wireframe icosahedron + soft glow ----
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.15, 1),
    new THREE.MeshBasicMaterial({ color: 0x5b6cff, wireframe: true, transparent: true, opacity: 0.22 })
  );
  world.add(core);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture(), transparent: true, depthWrite: false, opacity: 0.85 }));
  glow.scale.set(4.2, 4.2, 1);
  world.add(glow);

  // ---- Orbit rings ----
  const rings = [];
  [[3.25, 0.9, 0.2, BLUE], [3.6, -0.5, 1.1, TEAL]].forEach(([rad, rx, rz, col]) => {
    const curve = new THREE.EllipseCurve(0, 0, rad, rad, 0, Math.PI * 2);
    const g = new THREE.BufferGeometry().setFromPoints(curve.getPoints(160).map(p => new THREE.Vector3(p.x, p.y, 0)));
    const ring = new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.25 }));
    ring.rotation.set(rx, 0, rz);
    const sat = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: col, transparent: true, depthWrite: false }));
    sat.scale.set(0.24, 0.24, 1);
    ring.add(sat);
    ring.userData = { sat, rad, speed: 0.25 + rings.length * 0.12, off: rings.length * 2 };
    world.add(ring);
    rings.push(ring);
  });

  // ---- Pulses travelling along edges (data moving through processes) ----
  const P = 28;
  const pulsePos = new Float32Array(P * 3);
  const pulseGeo = new THREE.BufferGeometry();
  pulseGeo.setAttribute('position', new THREE.BufferAttribute(pulsePos, 3));
  const pulses = new THREE.Points(pulseGeo, new THREE.PointsMaterial({
    size: 0.22, map: dot, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  const pulseTint = new THREE.Points(pulseGeo, new THREE.PointsMaterial({
    size: 0.42, map: dot, color: 0x3b63ff, transparent: true, opacity: 0.55, depthWrite: false
  }));
  world.add(pulseTint, pulses);
  const state = Array.from({ length: P }, () => newPulse());
  function newPulse(from) {
    let a = from;
    if (a === undefined) a = Math.floor(Math.random() * N);
    const options = edges.filter(([x, y]) => x === a || y === a);
    const [x, y] = options[Math.floor(Math.random() * options.length)] || edges[0];
    const b = x === a ? y : x;
    return { a, b, t: Math.random(), speed: 0.6 + Math.random() * 0.7 };
  }

  // ---- Interaction ----
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => {
    pointer.tx = (e.clientX / innerWidth - 0.5) * 2;
    pointer.ty = (e.clientY / innerHeight - 0.5) * 2;
  }, { passive: true });

  function resize() {
    const r = renderer.domElement.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w / h < 0.9 ? 11 : 9.2;
    camera.updateProjectionMatrix();
  }
  resize();
  new ResizeObserver(resize).observe(stage);

  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) loop(); }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });

  const clock = new THREE.Clock();
  let running = false;
  function frame(dt, t) {
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    const scroll = Math.min(1, scrollY / innerHeight);
    world.rotation.y = -0.4 + t * 0.22 + pointer.x * 0.45 + scroll * 0.9;
    world.rotation.x = 0.35 + Math.sin(t * 0.35) * 0.12 + pointer.y * 0.25 + scroll * 0.25;
    world.position.y = Math.sin(t * 0.8) * 0.08;
    core.rotation.x = t * 0.4;
    core.rotation.y = -t * 0.55;
    rings.forEach((ring, k) => { ring.rotation.z += dt * (k ? -0.15 : 0.2); });
    const breathe = 1 + Math.sin(t * 1.4) * 0.04;
    glow.scale.set(4.2 * breathe, 4.2 * breathe, 1);
    rings.forEach((ring) => {
      const { sat, rad, speed, off } = ring.userData;
      const a = t * speed + off;
      sat.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
    });
    for (let i = 0; i < P; i++) {
      const s = state[i];
      s.t += dt * s.speed;
      if (s.t >= 1) { state[i] = newPulse(s.b); state[i].t = 0; continue; }
      const A = pts[s.a], B = pts[s.b];
      pulsePos[i * 3] = A.x + (B.x - A.x) * s.t;
      pulsePos[i * 3 + 1] = A.y + (B.y - A.y) * s.t;
      pulsePos[i * 3 + 2] = A.z + (B.z - A.z) * s.t;
    }
    pulseGeo.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
  }
  let T = 0;
  function loop() {
    if (running) return;
    running = true;
    clock.getDelta();
    const tick = () => {
      if (!visible || document.hidden) { running = false; return; }
      const raw = Math.min(clock.getDelta(), 0.05);
      const dt = paused() ? 0 : raw;
      T += dt;
      frame(dt, T);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  loop();
}

function makeDotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.35)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(120,140,255,0.55)');
  grd.addColorStop(0.35, 'rgba(91,108,255,0.22)');
  grd.addColorStop(0.7, 'rgba(14,165,160,0.08)');
  grd.addColorStop(1, 'rgba(14,165,160,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
