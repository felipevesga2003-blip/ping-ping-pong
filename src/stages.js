// =============================================================
//  ESCENARIOS — 10 sedes elegibles antes de cada partido
//  Cada escenario define cielo, niebla, luces, suelo, pista, gradas
//  y una función build() que monta su decorado (y lo anima).
//  La mesa, la pista, las gradas con afición y las vallas son comunes
//  (arena.js); aquí solo vive lo que cambia de un sitio a otro.
// =============================================================
import * as THREE from 'three';
import { toon, box, sphere, cyl, outlineMat, GRAD } from './models.js';
import { G } from './game.js';   // el marcador del pabellón muestra el resultado en directo

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const WHITE = () => toon(0xffffff);

// ---------- utilidades ----------
function M(geom, mat, x = 0, y = 0, z = 0, parent = null) {
  const m = new THREE.Mesh(geom, mat); m.position.set(x, y, z);
  if (parent) parent.add(m);
  return m;
}
const ownToon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: GRAD, ...extra });
const glow = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, fog: true, ...extra });
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function skyTexture([top, mid, low]) {
  return canvasTex(4, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, top); gr.addColorStop(0.55, mid); gr.addColorStop(1, low);
    g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  });
}
// muchas piezas iguales en una sola llamada de dibujo (con contorno opcional)
const _o = new THREE.Object3D(), _c = new THREE.Color();
function inst(geom, mat, items, parent, { outline = 0, shadow = false } = {}) {
  const m = new THREE.InstancedMesh(geom, mat, items.length);
  const o = outline ? new THREE.InstancedMesh(geom, outlineMat, items.length) : null;
  items.forEach((it, i) => {
    _o.position.set(it.x, it.y, it.z); _o.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
    const sx = it.sx ?? it.s ?? 1, sy = it.sy ?? it.s ?? 1, sz = it.sz ?? it.s ?? 1;
    _o.scale.set(sx, sy, sz); _o.updateMatrix(); m.setMatrixAt(i, _o.matrix);
    if (it.c !== undefined) m.setColorAt(i, _c.set(it.c));
    if (o) { _o.scale.set(sx + outline * 2, sy + outline * 2, sz + outline * 2); _o.updateMatrix(); o.setMatrixAt(i, _o.matrix); }
  });
  m.receiveShadow = true; m.castShadow = shadow;
  parent.add(m); if (o) parent.add(o);
  return m;
}
const UNIT_BOX = () => new THREE.BoxGeometry(1, 1, 1);
// posición en anillo alrededor de la pista
const ring = (a, d, y = 0) => new THREE.Vector3(Math.sin(a) * d, y, Math.cos(a) * d);

function cloud(parent, x, y, z, s = 1, col = 0xffffff) {
  const cl = new THREE.Group();
  const n = 4 + Math.floor(Math.random() * 3);
  for (let j = 0; j < n; j++) {
    const b = sphere(0.9 + Math.random() * 0.7, col, 0.06, false);
    b.position.set(j * 1.0 - n * 0.5, Math.random() * 0.5, (Math.random() - 0.5) * 0.8); cl.add(b);
  }
  cl.position.set(x, y, z); cl.scale.setScalar(s); cl.lookAt(0, y, 0); parent.add(cl);
  return cl;
}
function palm(parent, x, z, h = 4, lean = 0.6, ry = 0) {
  const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = ry;
  const n = 6, bend = t => t * t * lean * h * 0.45;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const seg = cyl(0.17 - 0.06 * t, 0.2 - 0.06 * t, h / n + 0.06, i % 2 ? 0xb5814b : 0x9c6b3a, 0.02, false);
    seg.position.set(bend(t), t * h, 0); seg.rotation.z = -lean * 0.5 * t; p.add(seg);
  }
  const top = new THREE.Group(); top.position.set(bend(1), h, 0); p.add(top);
  for (let i = 0; i < 7; i++) {
    const lg = new THREE.Group(); lg.rotation.y = (i / 7) * TAU + 0.3; top.add(lg);
    const leaf = sphere(1, i % 2 ? 0x3fbf5a : 0x2fa84a, 0, false);
    leaf.scale.set(1.35, 0.08, 0.34); leaf.position.set(1.05, -0.28, 0); leaf.rotation.z = -0.42; lg.add(leaf);
  }
  for (let i = 0; i < 3; i++) { const c = sphere(0.13, 0x6b4423, 0.015, false); c.position.set(Math.cos(i * 2.1) * 0.18, -0.15, Math.sin(i * 2.1) * 0.18); top.add(c); }
  parent.add(p);
  return p;
}
function pine(parent, x, z, s = 1, snow = false) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(s);
  const tr = cyl(0.12, 0.16, 0.7, 0x7a4f2e, 0.02, false); tr.position.y = 0.35; t.add(tr);
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(1.0 - i * 0.24, 1.2, 20), toon(0x2f8f5b)); c.position.y = 1.0 + i * 0.62; t.add(c);
    if (snow) { const s2 = new THREE.Mesh(new THREE.ConeGeometry(0.62 - i * 0.16, 0.5, 20), toon(0xffffff)); s2.position.y = 1.38 + i * 0.62; t.add(s2); }
  }
  parent.add(t);
  return t;
}
// frijolito decorativo sencillo (diablillos, astronautas, DJ…)
function miniBean(color, s = 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.26, 6, 16), toon(color)); body.position.y = 0.35; body.castShadow = true; g.add(body);
  const out = new THREE.Mesh(new THREE.CapsuleGeometry(0.235, 0.26, 6, 16), outlineMat); out.position.y = 0.35; g.add(out);
  for (const ex of [-0.08, 0.08]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 16), toon(0xffffff)); e.position.set(ex, 0.5, 0.19); g.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.028, 20, 12), toon(0x24120f)); p.position.set(ex, 0.5, 0.235); g.add(p);
  }
  g.scale.setScalar(s);
  return g;
}

// =============================================================
//  1 · PABELLÓN PONGLÍMPICO — tenis de mesa olímpico de interior:
//  pabellón a oscuras, pista azul celeste bajo los focos, vallas rojas,
//  marcador electrónico en directo, tanteador de tarjetas, fotógrafos
//  con flashes y el techo lleno de focos.
// =============================================================
const HALL_FONT = '"PP Cifras", "Gasoek One", "Arial Black", sans-serif', HALL_JOST = '700 {s}px "Chakra Petch", "Futura", sans-serif';
// emblema propio: sol rojo con una pala y la bola (nada de logos reales)
function hallEmblem(g, cx, cy, r, ink = '#ffffff') {
  g.fillStyle = '#E8301F'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.save(); g.translate(cx - r * 0.12, cy + r * 0.05); g.rotate(-0.6);
  g.fillStyle = ink; g.beginPath(); g.ellipse(0, -r * 0.18, r * 0.36, r * 0.4, 0, 0, Math.PI * 2); g.fill();
  g.fillRect(-r * 0.07, r * 0.15, r * 0.14, r * 0.42); g.restore();
  g.fillStyle = '#FFC629'; g.beginPath(); g.arc(cx + r * 0.48, cy - r * 0.42, r * 0.14, 0, Math.PI * 2); g.fill();
}
function buildHall(g, ctx) {
  // ---- pared del fondo con el gran rótulo del torneo ----
  const wallTex = canvasTex(2048, 512, (c, w, h) => {
    c.fillStyle = '#0a0d1c'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(160,180,255,${Math.random() * 0.12})`; c.fillRect(Math.random() * w, h * 0.55 + Math.random() * h * 0.45, 3, 3); }
    hallEmblem(c, 330, 190, 120);
    c.fillStyle = '#c9d4f2'; let fs = 170; c.textBaseline = 'middle'; do { c.font = `400 ${fs}px ${HALL_FONT}`; fs -= 6; } while (c.measureText('PONGLÍMPICOS 2026').width > w - 560 && fs > 40); c.fillText('PONGLÍMPICOS 2026', 500, 200);
  });
  const wall = M(new THREE.PlaneGeometry(34, 8.5), glow(0xffffff, { map: wallTex }), 0, 6.2, -15.5, g);
  // ---- graderío alto a oscuras (siluetas) a los lados y al fondo ----
  const shadowFans = [];
  for (let i = 0; i < 260; i++) {
    const side = i % 3, row = Math.floor(Math.random() * 7);
    const x = side === 2 ? rnd(-12, 12) : (side ? 1 : -1) * (8.4 + row * 0.9), z = side === 2 ? -10.5 - row * 0.8 : rnd(-9, 9);
    shadowFans.push({ x, y: 1.6 + row * 0.55, z, s: rnd(0.8, 1.1), c: pick([0x2a3152, 0x232a48, 0x30385c, 0x1f2540]) });
  }
  inst(new THREE.CapsuleGeometry(0.2, 0.22, 6, 16), ownToon(0xffffff), shadowFans, g);
  for (const sx of [-1, 1]) { const stand = box(4.6, 4.8, 20, 0x161b30, 0, false); stand.position.set(sx * 10.2, 1.2, 0); stand.rotation.z = sx * 0.5; g.add(stand); }
  const backStand = box(26, 5, 4, 0x161b30, 0, false); backStand.position.set(0, 1.4, -12); backStand.rotation.x = -0.5; g.add(backStand);

  // ---- techo: dos cerchas con focos y conos de luz ----
  const trussCol = 0x3a4060;
  for (const sx of [-1, 1]) {
    const beam = box(0.16, 0.16, 12, trussCol, 0.02, false); beam.position.set(sx * 3.4, 6.6, -0.5); g.add(beam);
    const beam2 = box(0.16, 0.16, 12, trussCol, 0.02, false); beam2.position.set(sx * 3.4, 6.95, -0.5); g.add(beam2);
    for (let k = 0; k < 7; k++) { const d = box(0.05, 0.38, 0.05, trussCol, 0, false); d.position.set(sx * 3.4, 6.78, -6.2 + k * 1.9); d.rotation.x = k % 2 ? 0.7 : -0.7; g.add(d); }
  }
  for (const z of [-6.4, 5.4]) { const cross = box(7, 0.16, 0.16, trussCol, 0.02, false); cross.position.set(0, 6.6, z); g.add(cross); }
  const coneMat = new THREE.MeshBasicMaterial({ color: 0xcfe0ff, transparent: true, opacity: 0.03, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const lensMat = glow(0xfff6dc);
  const spots = [];
  for (const sx of [-1, 1]) for (const z of [-4.6, -1.6, 1.4, 4.2]) {
    const can = new THREE.Group(); can.position.set(sx * 3.4, 6.35, z);
    const body = cyl(0.17, 0.2, 0.36, 0x1c2036, 0.02, false); can.add(body);
    const lens = M(new THREE.CircleGeometry(0.16, 20), lensMat, 0, -0.185, 0, can); lens.rotation.x = Math.PI / 2;
    const tgt = new THREE.Vector3(sx * 0.6, 0, z * 0.55);
    can.lookAt(tgt); can.rotateX(Math.PI / 2);
    g.add(can);
    // cono de luz (aditivo, muy suave) desde el foco hasta la pista
    const from = can.position.clone(), len = from.distanceTo(tgt);
    const cone = M(new THREE.ConeGeometry(1.15, len, 24, 1, true), coneMat, 0, 0, 0, g);
    cone.position.copy(from).lerp(tgt, 0.5); cone.lookAt(tgt); cone.rotateX(-Math.PI / 2);
    spots.push(cone);
  }

  // ---- marcador electrónico en directo (esquina del fondo) ----
  const sbCanvas = document.createElement('canvas'); sbCanvas.width = 640; sbCanvas.height = 384;
  const sbTex = new THREE.CanvasTexture(sbCanvas); sbTex.colorSpace = THREE.SRGBColorSpace;
  const nm = (id, def) => { const el = typeof document !== 'undefined' && document.getElementById(id); return ((el && el.textContent) || def).split('·')[0].trim().toUpperCase().slice(0, 14); };
  function drawBoard(s0, s1, g0, g1, gameNo) {
    const c = sbCanvas.getContext('2d'), w = 640, h = 384;
    c.fillStyle = '#c8232b'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#05060a'; c.fillRect(22, 22, w - 44, h - 70);
    c.font = HALL_JOST.replace('{s}', 40); c.textBaseline = 'middle';
    c.fillStyle = '#ffb21e'; c.textAlign = 'left'; c.fillText(nm('name0', 'TÚ'), 44, 70);
    c.textAlign = 'right'; c.fillText(nm('name1', 'RIVAL'), w - 44, 70);
    c.fillStyle = '#e8301f'; c.fillRect(44, 104, 40, 40); c.fillRect(w - 84, 104, 40, 40);
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = HALL_JOST.replace('{s}', 32); c.fillText(g0, 64, 125); c.fillText(g1, w - 64, 125);
    c.fillStyle = '#ffc629'; c.font = `400 150px ${HALL_FONT}`; c.fillText(`${s0}-${s1}`, w / 2, 220);
    c.strokeStyle = '#ffb21e'; c.lineWidth = 4; c.strokeRect(140, 150, w - 280, 140);
    c.fillStyle = '#ff4a3a'; c.font = HALL_JOST.replace('{s}', 30); c.fillText(`JUEGO ${gameNo}`, w / 2, 318);
    c.fillStyle = '#ffffff'; c.font = HALL_JOST.replace('{s}', 26); c.fillText('PONGLÍMPICOS 2026', w / 2, h - 24);
    sbTex.needsUpdate = true;
  }
  drawBoard(0, 0, 0, 0, 1);
  const board = new THREE.Group(); board.position.set(-2.35, 0, -4.45); board.rotation.y = 0.45; g.add(board);
  const frame = box(1.7, 1.05, 0.12, 0xc8232b, 0.02); frame.position.y = 1.0; board.add(frame);
  M(new THREE.PlaneGeometry(1.62, 0.97), new THREE.MeshBasicMaterial({ map: sbTex }), 0, 1.0, 0.062, board);
  for (const x of [-0.6, 0.6]) { const leg = box(0.08, 0.5, 0.08, 0x1c2036, 0.01); leg.position.set(x, 0.25, 0); board.add(leg); }

  // ---- tanteador de tarjetas abatibles sobre pedestal rojo ----
  const flipCanvas = document.createElement('canvas'); flipCanvas.width = 512; flipCanvas.height = 160;
  const flipTex = new THREE.CanvasTexture(flipCanvas); flipTex.colorSpace = THREE.SRGBColorSpace;
  function drawFlip(vals) {
    const c = flipCanvas.getContext('2d');
    c.fillStyle = '#c8232b'; c.fillRect(0, 0, 512, 160);
    vals.forEach((v, i) => {
      const x = 14 + i * 124, big = i === 1 || i === 2;
      c.fillStyle = '#ffffff'; c.fillRect(x, big ? 10 : 34, 110, big ? 140 : 92);
      c.fillStyle = '#111111'; c.font = `400 ${big ? 110 : 64}px ${HALL_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(v), x + 55, big ? 84 : 84);
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, big ? 79 : 79, 110, 3);
    });
    flipTex.needsUpdate = true;
  }
  drawFlip([0, 0, 0, 0]);
  const ped = new THREE.Group(); ped.position.set(-2.4, 0, 0.35); ped.rotation.y = 1.1; g.add(ped);
  const base = cyl(0.32, 0.36, 0.78, 0xc8232b, 0.02); base.position.y = 0.39; ped.add(base);
  const band = cyl(0.365, 0.365, 0.06, 0xffffff, 0); band.position.y = 0.66; ped.add(band);
  const holder = box(0.78, 0.3, 0.12, 0xc8232b, 0.015); holder.position.set(0, 0.95, 0); holder.rotation.x = -0.25; ped.add(holder);
  const flipFace = M(new THREE.PlaneGeometry(0.74, 0.24), new THREE.MeshBasicMaterial({ map: flipTex }), 0, 0.95, 0.065, ped); flipFace.rotation.x = -0.25;

  // ---- fotógrafos con teleobjetivo tras el cartel del fondo ----
  const riser = box(6.6, 0.8, 1.0, 0x1a1f36, 0.02); riser.position.set(0, 0.4, -6.25); g.add(riser);
  const cams = [];
  for (let i = 0; i < 9; i++) {
    const x = -3 + i * 0.75 + rnd(-0.08, 0.08);
    const ph = miniBean(pick([0x8a8f98, 0x3b4a6b, 0x6b4a2b, 0xd8dde6, 0x2f6b4a]), rnd(0.95, 1.08)); ph.position.set(x, 0.8, -6.25); ph.lookAt(x * 0.3, 0.8, 0); g.add(ph);
    const cam = new THREE.Group(); cam.position.set(0, 0.5, 0.24); ph.add(cam);
    const camBody = box(0.17, 0.12, 0.1, 0x16161c, 0.01); cam.add(camBody);
    const lensC = cyl(0.045, 0.05, 0.2 + Math.random() * 0.12, 0xe9e6dc, 0.008); lensC.rotation.x = Math.PI / 2; lensC.position.set(0.02, -0.005, 0.14); cam.add(lensC);
    const hood = cyl(0.055, 0.05, 0.04, 0x16161c, 0); hood.rotation.x = Math.PI / 2; hood.position.set(0.02, -0.005, 0.27); cam.add(hood);
    cams.push(ph);
  }
  // flashes: destellos aditivos que saltan a ratos y en ráfaga con los puntos fuertes
  const flashTex = canvasTex(64, 64, (c) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(230,240,255,.8)'); gr.addColorStop(1, 'rgba(200,220,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); });
  const flashes = cams.map(ph => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); sp.scale.setScalar(0.9); ph.add(sp); sp.position.set(0.02, 0.62, 0.45); return { sp, t: 0 }; });
  let burst = 0;
  ctx.hype = s => { burst += Math.ceil(4 + s * 8); };

  // ---- papeleras para las toallas (blancas con franja azul) ----
  for (const [x, z] of [[2.7, -4.3], [-2.7, 4.3]]) {
    const bin = cyl(0.2, 0.17, 0.62, 0xf2f4f8, 0.015); bin.position.set(x, 0.31, z); g.add(bin);
    const stripe = cyl(0.205, 0.2, 0.08, 0x2f6bd0, 0); stripe.position.set(x, 0.42, z); g.add(stripe);
    const towel = box(0.3, 0.06, 0.2, 0xffffff, 0.006); towel.position.set(x, 0.64, z); towel.rotation.y = 0.4; g.add(towel);
  }
  // ---- vinilo bajo la mesa: emblema en el suelo de la pista ----
  const floorTex = canvasTex(256, 256, (c) => { c.clearRect(0, 0, 256, 256); hallEmblem(c, 128, 128, 110, '#5ec6ea'); });
  const floorDecal = M(new THREE.CircleGeometry(0.95, 40), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, opacity: 0.32, depthWrite: false }), -2.0, 0.012, 3.4, g);
  floorDecal.rotation.x = -Math.PI / 2;

  // ---- animación: marcador en directo, flashes y respiración de los focos ----
  let last = '', check = 0;
  return (t, dt) => {
    if ((check -= dt) <= 0) {
      check = 0.2;
      const key = [G.score[0], G.score[1], G.games[0], G.games[1], G.gameNo, nm('name0', ''), nm('name1', '')].join('|');
      if (key !== last) { last = key; drawBoard(G.score[0], G.score[1], G.games[0], G.games[1], G.gameNo); drawFlip([G.games[0], G.score[0], G.score[1], G.games[1]]); }
    }
    if (Math.random() < dt * 0.7) burst++;
    while (burst > 0) { burst--; const f = flashes[Math.floor(Math.random() * flashes.length)]; f.t = 0.12 + Math.random() * 0.05; }
    for (const f of flashes) { f.t -= dt; f.sp.material.opacity = Math.max(0, f.t / 0.15); }
    for (let i = 0; i < spots.length; i++) spots[i].material.opacity = 0.028 + Math.sin(t * 0.6 + i) * 0.006;
  };
}

// =============================================================
//  2 · FAVELA (Río): morros llenos de casitas de colores, cometas
// =============================================================
function buildFavela(g) {
  const COLS = ['#ff6b6b', '#ffd166', '#06d6a0', '#4cc9f0', '#f78c6b', '#c77dff', '#f4f1de', '#90be6d', '#ff9f1c', '#e07a5f', '#8ecae6', '#ffafcc'];
  const houses = [], wins = [], roofs = [], tanks = [], doors = [];
  for (let k = 0; k < 8; k++) {
    const d = 13 + k * 2.7, base = k * 1.55 + Math.max(0, k - 4) * 0.6;
    const n = Math.floor((TAU * d) / 2.35);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + k * 0.37 + rnd(-0.02, 0.02);
      const w = rnd(1.7, 2.4), dep = rnd(1.8, 2.4), hh = base + rnd(1.2, 2.6);
      const p = ring(a, d + rnd(-0.3, 0.3));
      houses.push({ x: p.x, y: hh / 2, z: p.z, sx: w, sy: hh, sz: dep, ry: a, c: pick(COLS) });
      // ventanas y puerta en la fachada que mira a la pista
      const fx = -Math.sin(a), fz = -Math.cos(a), rx = Math.cos(a), rz = -Math.sin(a);
      const fy = hh - 0.75;
      for (const off of w > 2 ? [-0.45, 0.45] : [0]) wins.push({ x: p.x + fx * (dep / 2 + 0.01) + rx * off, y: fy, z: p.z + fz * (dep / 2 + 0.01) + rz * off, sx: 0.42, sy: 0.5, sz: 0.04, ry: a, c: pick(['#2a1512', '#2a1512', '#ffe08a']) });
      if (hh > 3.2) wins.push({ x: p.x + fx * (dep / 2 + 0.01), y: fy - 1.2, z: p.z + fz * (dep / 2 + 0.01), sx: 0.4, sy: 0.48, sz: 0.04, ry: a, c: '#2a1512' });
      if (k === 0) doors.push({ x: p.x + fx * (dep / 2 + 0.01) + rx * 0.5, y: 0.5, z: p.z + fz * (dep / 2 + 0.01) + rz * 0.5, sx: 0.5, sy: 1.0, sz: 0.04, ry: a, c: pick(['#6b4423', '#3b9bff', '#2a9d8f']) });
      roofs.push({ x: p.x, y: hh + 0.06, z: p.z, sx: w + 0.2, sy: 0.12, sz: dep + 0.2, ry: a, c: '#b9b2a8' });
      if (Math.random() < 0.3) tanks.push({ x: p.x + rx * 0.4, y: hh + 0.42, z: p.z + rz * 0.4, s: 1, c: '#3b6fd8' });
    }
  }
  const B = UNIT_BOX();
  inst(B, WHITE(), houses, g, { outline: 0.03 });
  inst(B, WHITE(), wins, g);
  inst(B, WHITE(), doors, g);
  inst(B, WHITE(), roofs, g);
  inst(new THREE.CylinderGeometry(0.3, 0.3, 0.6, 24), WHITE(), tanks, g, { outline: 0.02 });
  // montañas verdes al fondo y el gran peñón
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU, d = 62;
    const m = M(new THREE.SphereGeometry(1, 20, 12, 0, TAU, 0, Math.PI / 2), toon(i % 2 ? 0x3f9b5a : 0x4fb26a), Math.sin(a) * d, 0, Math.cos(a) * d, g);
    m.scale.set(rnd(14, 20), rnd(16, 26), rnd(10, 16));
  }
  const rock = M(new THREE.SphereGeometry(1, 20, 14), toon(0x6f8f6a), -28, 0, -70, g); rock.scale.set(9, 28, 9);
  // cuerdas con banderines entre las primeras casas (fiesta de barrio)
  const flagCols = [0xffc93c, 0x06d6a0, 0x3b9bff, 0xff6b6b];
  const fg = new THREE.ConeGeometry(0.12, 0.28, 3);
  for (let r = 0; r < 3; r++) {
    const z = -8.5 - r * 1.6, y0 = 3.4 + r * 0.6;
    for (let i = 0; i < 26; i++) {
      const x = -9 + i * 0.72;
      const f = M(fg, toon(flagCols[i % 4]), x, y0 - Math.sin((i / 25) * Math.PI) * 0.7, z, g); f.rotation.x = Math.PI;
    }
  }
  // cometas (pipas) volando sobre el barrio
  const kites = [];
  const kg = new THREE.PlaneGeometry(0.9, 0.9);
  for (let i = 0; i < 9; i++) {
    const a = rnd(-2.4, 2.4) + Math.PI, d = rnd(16, 26);
    const anchor = ring(a, d, 2 + (d - 13) * 0.55);
    const kite = M(kg, ownToon(pick([0xff3d6e, 0xffd166, 0x06d6a0, 0x8b6cff, 0xff8a3d]), { side: THREE.DoubleSide }), 0, 0, 0, g);
    kite.rotation.z = Math.PI / 4;
    const tail = M(new THREE.BoxGeometry(0.04, 0.9, 0.01), toon(0xffffff), 0, -0.9, 0); kite.add(tail);
    const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0x2a1512, transparent: true, opacity: 0.5 })); g.add(line);
    kites.push({ kite, line, anchor, ph: rnd(0, TAU), h: rnd(9, 15), a, d: d - rnd(2, 5) });
  }
  for (const [x, z] of [[-8.5, -7.5], [8.5, -7.5], [-9.5, 6], [9.5, 6]]) palm(g, x, z, rnd(3.6, 4.6), rnd(0.3, 0.8), rnd(0, TAU));
  const sun = M(new THREE.SphereGeometry(6, 24, 16), glow(0xffd08a, { fog: false }), 40, 16, -110, g);
  sun.renderOrder = -1;
  return (t) => {
    for (const k of kites) {
      const sway = Math.sin(t * 0.7 + k.ph);
      k.kite.position.set(Math.sin(k.a + sway * 0.06) * k.d, k.h + Math.sin(t * 1.3 + k.ph) * 0.8, Math.cos(k.a + sway * 0.06) * k.d);
      k.kite.lookAt(0, k.kite.position.y, 0); k.kite.rotateZ(Math.PI / 4 + sway * 0.25);
      const pos = k.line.geometry.attributes.position;
      pos.setXYZ(0, k.anchor.x, k.anchor.y, k.anchor.z); pos.setXYZ(1, k.kite.position.x, k.kite.position.y - 0.4, k.kite.position.z); pos.needsUpdate = true;
    }
  };
}

// =============================================================
//  3 · PLAYA: mar, palmeras, sombrillas, gaviotas y un cangrejo
// =============================================================
function buildBeach(g) {
  const sea = M(new THREE.PlaneGeometry(400, 200), toon(0x1fa5e0), 0, 0.02, -112, g); sea.rotation.x = -Math.PI / 2; sea.receiveShadow = true;
  const shallow = M(new THREE.PlaneGeometry(400, 6), toon(0x6fd6f0), 0, 0.025, -14.5, g); shallow.rotation.x = -Math.PI / 2;
  const foams = [];
  for (let i = 0; i < 3; i++) {
    const f = M(new THREE.BoxGeometry(400, 0.04, 0.35), toon(0xffffff), 0, 0.04, -12 - i * 1.6, g);
    foams.push({ f, z: -12 - i * 1.6, ph: i * 1.7 });
  }
  // brillos sobre el agua
  const glints = [];
  for (let i = 0; i < 40; i++) glints.push({ x: rnd(-60, 60), y: 0.05, z: rnd(-20, -70), sx: rnd(0.6, 1.6), sy: 0.02, sz: 0.12, c: '#ffffff' });
  inst(UNIT_BOX(), WHITE(), glints, g);
  for (const [x, z, h, l] of [[-9, -8, 4.6, 0.7], [-12, -3, 4, 0.5], [9.5, -8.5, 5, 0.8], [12, -2, 4.2, 0.4], [-10, 8, 4.4, 0.6], [11, 9, 4.8, 0.7], [-16, -9, 5.2, 0.9], [16, -10, 4.5, 0.6]]) palm(g, x, z, h, l, Math.atan2(-x, -z) + Math.PI / 2 + rnd(-0.4, 0.4));
  // sombrillas y toallas
  const stripes = canvasTex(256, 32, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#ff5a6e'; c.fillRect(i * w / 8, 0, w / 8, h); } });
  const stripes2 = canvasTex(256, 32, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffd166' : '#3b9bff'; c.fillRect(i * w / 8, 0, w / 8, h); } });
  const umbMats = [ownToon(0xffffff, { map: stripes }), ownToon(0xffffff, { map: stripes2 })];
  [[-9, 2], [-11, -6.5], [9.5, 3], [10.5, -5.5], [-8.5, 10], [8, 11]].forEach(([x, z], i) => {
    const u = new THREE.Group(); u.position.set(x, 0, z); u.rotation.z = rnd(-0.12, 0.12);
    const pole = cyl(0.04, 0.04, 2.2, 0xffffff, 0.015); pole.position.y = 1.1; u.add(pole);
    const top = M(new THREE.ConeGeometry(1.3, 0.55, 20, 1, true), umbMats[i % 2], 0, 2.2, 0, u); top.castShadow = true;
    top.material.side = THREE.DoubleSide;
    g.add(u);
    const towel = box(0.9, 0.03, 1.8, pick([0xff8fab, 0x7bdff2, 0xffd166, 0xb8f2a0]), 0.01, false); towel.position.set(x + 1.2, 0.02, z + 0.3); towel.rotation.y = rnd(-0.4, 0.4); g.add(towel);
  });
  // torre de socorrista
  const tw = new THREE.Group(); tw.position.set(-14, 0, -11); tw.rotation.y = 0.5;
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) { const l = cyl(0.06, 0.06, 2.2, 0xffffff, 0.015); l.position.set(x, 1.1, z); tw.add(l); }
  const hut = box(1.6, 1.1, 1.6, 0xff5a3d, 0.03); hut.position.y = 2.75; tw.add(hut);
  const hroof = box(1.9, 0.12, 1.9, 0xffffff, 0.02); hroof.position.y = 3.36; tw.add(hroof);
  const fl = M(new THREE.PlaneGeometry(0.7, 0.45), ownToon(0xff3d3d, { side: THREE.DoubleSide }), 0.35, 4.2, 0, tw);
  const fp = cyl(0.03, 0.03, 1.2, 0xffffff, 0.01); fp.position.y = 3.95; tw.add(fp);
  g.add(tw);
  // balones de playa
  const bTex = canvasTex(256, 128, (c, w, h) => { const cs = ['#ff5a6e', '#ffffff', '#3b9bff', '#ffd166', '#ffffff', '#06d6a0']; cs.forEach((col, i) => { c.fillStyle = col; c.fillRect(i * w / 6, 0, w / 6, h); }); });
  const balls = [];
  for (const [x, z, ph] of [[-8, 6, 0], [9, -1, 2], [-12, 1, 4]]) {
    const b = M(new THREE.SphereGeometry(0.32, 20, 14), ownToon(0xffffff, { map: bTex }), x, 0.32, z, g); b.castShadow = true;
    balls.push({ b, ph, y: 0.32 });
  }
  // barcos de vela en el horizonte
  const boats = [];
  for (let i = 0; i < 3; i++) {
    const bt = new THREE.Group();
    const hull = box(2.2, 0.5, 0.7, 0xffffff, 0.03, false); bt.add(hull);
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0, 2.2); sh.lineTo(1.3, 0); sh.lineTo(0, 0);
    const sail = M(new THREE.ShapeGeometry(sh), ownToon(i === 1 ? 0xff5a6e : 0xffffff, { side: THREE.DoubleSide }), -0.1, 0.3, 0, bt);
    bt.position.set(rnd(-60, 60), 0.2, -45 - i * 18); bt.scale.setScalar(1.4 + i * 0.4); g.add(bt);
    boats.push({ bt, v: rnd(0.6, 1.3) * (i % 2 ? 1 : -1) });
  }
  // gaviotas
  const gulls = [];
  for (let i = 0; i < 7; i++) {
    const gl = new THREE.Group();
    const wl = M(new THREE.BoxGeometry(0.5, 0.03, 0.14), toon(0xffffff), -0.24, 0, 0, gl);
    const wr = M(new THREE.BoxGeometry(0.5, 0.03, 0.14), toon(0xffffff), 0.24, 0, 0, gl);
    M(new THREE.SphereGeometry(0.08, 20, 12), toon(0xffffff), 0, 0, 0, gl);
    g.add(gl); gulls.push({ gl, wl, wr, r: rnd(10, 22), h: rnd(6, 11), a: rnd(0, TAU), v: rnd(0.15, 0.3) * (Math.random() < 0.5 ? 1 : -1) });
  }
  // cangrejo que pasea junto a la pista
  const crab = new THREE.Group();
  const cb = M(new THREE.SphereGeometry(0.22, 16, 10), toon(0xff4d3d), 0, 0.14, 0, crab); cb.scale.set(1.3, 0.6, 1); cb.castShadow = true;
  for (const s of [-1, 1]) {
    const claw = M(new THREE.SphereGeometry(0.09, 20, 16), toon(0xff4d3d), s * 0.36, 0.18, 0.12, crab);
    for (const ex of [-0.07, 0.07]) { const st = M(new THREE.SphereGeometry(0.04, 20, 12), toon(0xffffff), ex, 0.3, 0.12, crab); M(new THREE.SphereGeometry(0.02, 20, 12), toon(0x24120f), 0, 0, 0.03, st); }
    claw.userData.s = s;
  }
  crab.position.set(0, 0, 7.2); g.add(crab);
  const sun = M(new THREE.SphereGeometry(7, 24, 16), glow(0xfff1a8, { fog: false }), 30, 34, -120, g);
  for (let i = 0; i < 6; i++) cloud(g, rnd(-70, 70), rnd(14, 22), rnd(-60, -90), rnd(1.4, 2.2));
  return (t, dt) => {
    for (const f of foams) f.f.position.z = f.z + Math.sin(t * 0.8 + f.ph) * 0.7;
    for (const b of balls) { const k = Math.abs(Math.sin(t * 2.2 + b.ph)); b.b.position.y = b.y + k * 1.2; b.b.rotation.x += dt * 2; }
    for (const b of boats) { b.bt.position.x += b.v * dt; if (Math.abs(b.bt.position.x) > 80) b.bt.position.x *= -0.98; b.bt.rotation.z = Math.sin(t + b.v) * 0.05; }
    for (const s of gulls) {
      s.a += s.v * dt; s.gl.position.set(Math.sin(s.a) * s.r, s.h + Math.sin(t + s.r) * 0.5, Math.cos(s.a) * s.r - 6);
      s.gl.rotation.y = s.a + (s.v > 0 ? 0 : Math.PI); const f = Math.sin(t * 9 + s.r) * 0.5; s.wl.rotation.z = f; s.wr.rotation.z = -f;
    }
    crab.position.x = Math.sin(t * 0.35) * 8; crab.position.y = Math.abs(Math.sin(t * 12)) * 0.03;
  };
}

// =============================================================
//  4 · ESTADIO "PONGLÍMPICO": graderío gigante, la ola, pebetero
// =============================================================
function buildOlympic(g, ctx) {
  const track = M(new THREE.RingGeometry(8.6, 12.4, 72), toon(0xd9533b), 0, 0.004, 0, g); track.rotation.x = -Math.PI / 2; track.receiveShadow = true;
  for (let i = 0; i <= 5; i++) { const r = 8.6 + i * 0.76; const l = M(new THREE.RingGeometry(r - 0.025, r + 0.025, 96), toon(0xffffff), 0, 0.006, 0, g); l.rotation.x = -Math.PI / 2; }
  // graderío (torno escalonado)
  const pts = [new THREE.Vector2(14, 0)];
  for (let k = 0; k < 12; k++) { const r = 14 + k * 1.6, y = 1.2 + k * 1.15; pts.push(new THREE.Vector2(r, y)); pts.push(new THREE.Vector2(r + 1.6, y)); }
  pts.push(new THREE.Vector2(34, 15)); pts.push(new THREE.Vector2(34, 0));
  const bowl = M(new THREE.LatheGeometry(pts.reverse(), 96), ownToon(0xdfe6f2, { side: THREE.DoubleSide }), 0, 0, 0, g); bowl.receiveShadow = true;
  const rim = M(new THREE.TorusGeometry(34, 0.5, 8, 96), toon(0xffffff), 0, 15.2, 0, g); rim.rotation.x = Math.PI / 2;
  // público en el graderío (con "la ola")
  const crowd = [];
  const CC = ['#ff5a6e', '#ffd166', '#06d6a0', '#3b9bff', '#ffffff', '#c77dff', '#ff9f1c', '#f4a3c0', '#8ecae6'];
  for (let k = 0; k < 12; k++) {
    const r = 14.8 + k * 1.6, y = 1.2 + k * 1.15 + 0.35, n = Math.floor((TAU * r) / 0.75);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd(-0.01, 0.01); crowd.push({ a, r, y, x: Math.sin(a) * r, z: Math.cos(a) * r, c: pick(CC), s: rnd(0.3, 0.38) }); }
  }
  const crowdM = inst(new THREE.SphereGeometry(1, 20, 12), WHITE(), crowd, g);
  // torres de focos
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2, p = ring(a, 33);
    const tw = cyl(0.35, 0.5, 26, 0x9aa3b8, 0, false); tw.position.set(p.x, 13, p.z); g.add(tw);
    const panel = M(new THREE.BoxGeometry(5, 3, 0.4), glow(0xfff6d8), p.x * 0.97, 26.5, p.z * 0.97, g); panel.lookAt(0, 4, 0);
  }
  // pebetero con llama
  const torch = new THREE.Group(); torch.position.set(0, 15.2, -34);
  const ped = cyl(0.8, 1.4, 3, 0xe9c46a, 0.04, false); ped.position.y = 1.5; torch.add(ped);
  const cup = M(new THREE.CylinderGeometry(2.2, 0.9, 1.4, 20), toon(0xe9c46a), 0, 3.6, 0, torch);
  const flames = [];
  [[0xff4d1f, 2.0, 4.6], [0xff9f1c, 1.4, 3.6], [0xffe066, 0.8, 2.4]].forEach(([c, r, h], i) => {
    const f = M(new THREE.ConeGeometry(r, h, 20), glow(c), 0, 4.3 + h / 2, 0, torch); flames.push({ f, h, i });
  });
  g.add(torch);
  // banderas en el borde
  const flags = [];
  const fgeo = new THREE.PlaneGeometry(1.6, 1, 6, 1);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU + 0.13; if (Math.abs(((a + Math.PI) % TAU) - Math.PI) > 2.9) continue;
    const p = ring(a, 34.3);
    const pole = cyl(0.06, 0.06, 4, 0xffffff, 0, false); pole.position.set(p.x, 17, p.z); g.add(pole);
    const fl = M(fgeo, ownToon(pick([0xff3d6e, 0x3b9bff, 0xffd166, 0x06d6a0, 0xffffff, 0xff8a3d]), { side: THREE.DoubleSide }), p.x, 18.4, p.z, g);
    fl.rotation.y = a; flags.push({ fl, ph: i });
  }
  // videomarcador
  const scrTex = canvasTex(1024, 384, (c, w, h) => {
    c.fillStyle = '#10142e'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = 0; y < h; y += 6) c.fillRect(0, y, w, 2);
    c.font = '400 96px "PP Cifras", "Gasoek One", "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#ffd166'; c.fillText('JUEGOS', w / 2, h * 0.32); c.fillStyle = '#ffffff'; c.fillText('PONGLÍMPICOS', w / 2, h * 0.7);
  });
  const scr = M(new THREE.BoxGeometry(14, 5.2, 0.5), [toon(0x2a1512), toon(0x2a1512), toon(0x2a1512), toon(0x2a1512), glow(0xffffff, { map: scrTex }), toon(0x2a1512)], 22, 19, -26, g);
  scr.lookAt(0, 19, 0);
  // podio
  const pod = new THREE.Group(); pod.position.set(-9.5, 0, 6.8); pod.rotation.y = 0.9;
  [[0, 1.0, 0xffd166], [-1.1, 0.7, 0xdfe6f2], [1.1, 0.5, 0xe0a46b]].forEach(([x, h, c]) => { const b = box(1.1, h, 1.0, c, 0.03); b.position.set(x, h / 2, 0); pod.add(b); });
  g.add(pod);
  let waveBoost = 0;
  ctx.hype = s => { waveBoost = Math.max(waveBoost, 2.5 * s); };
  return (t, dt) => {
    waveBoost = Math.max(0, waveBoost - dt);
    const wa = t * 0.9;
    for (let i = 0; i < crowd.length; i++) {
      const c = crowd[i];
      let d = ((c.a - wa) % TAU + TAU) % TAU; d = Math.min(d, TAU - d);
      const up = Math.max(0, 1 - d * 2.2) * 0.9 + (waveBoost > 0 ? Math.abs(Math.sin(t * 8 + i)) * 0.35 : 0);
      _o.position.set(c.x, c.y + up, c.z); _o.rotation.set(0, 0, 0); _o.scale.set(c.s, c.s * (1 + up * 0.4), c.s); _o.updateMatrix();
      crowdM.setMatrixAt(i, _o.matrix);
    }
    crowdM.instanceMatrix.needsUpdate = true;
    for (const f of flames) { const k = 1 + Math.sin(t * (9 + f.i * 3) + f.i) * 0.12; f.f.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k)); f.f.rotation.y = t * (1 + f.i); }
    for (const f of flags) { f.fl.rotation.x = Math.sin(t * 3 + f.ph) * 0.15; }
  };
}

// =============================================================
//  5 · INFIERNO: lava, pinchos de roca, llamaradas, diablillos
// =============================================================
function lavaTexture() {
  const t = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#ff4a12'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 8 + Math.random() * 30;
      const gr = c.createRadialGradient(x, y, 0, x, y, r);
      const col = Math.random() < 0.5 ? '255,214,80' : '180,20,10';
      gr.addColorStop(0, `rgba(${col},0.9)`); gr.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = gr;
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { c.save(); c.translate(dx, dy); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore(); }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function buildHell(g, ctx) {
  const lt = lavaTexture(); lt.repeat.set(8, 1);
  const lavaMat = glow(0xffffff, { map: lt });
  const river = M(new THREE.RingGeometry(12.5, 16.5, 72, 1), lavaMat, 0, 0.01, 0, g); river.rotation.x = -Math.PI / 2;
  const lt2 = lavaTexture(); lt2.repeat.set(3, 3);
  const pools = [];
  for (const [x, z, r] of [[-9, -9, 2.2], [10, -8, 1.6], [-10, 8, 1.5], [9, 9, 2]]) {
    const p = M(new THREE.CircleGeometry(r, 28), glow(0xffffff, { map: lt2 }), x, 0.012, z, g); p.rotation.x = -Math.PI / 2; pools.push(p);
    const lip = M(new THREE.TorusGeometry(r, 0.18, 6, 28), toon(0x2a1818), x, 0.02, z, g); lip.rotation.x = -Math.PI / 2;
  }
  // pinchos de roca y volcanes
  const spikes = [];
  for (let i = 0; i < 70; i++) {
    const a = rnd(0, TAU), d = rnd(18, 42), h = rnd(3, 14) * (d / 30);
    const p = ring(a, d);
    spikes.push({ x: p.x, y: h / 2, z: p.z, sx: rnd(1, 2.4), sy: h, sz: rnd(1, 2.4), rx: rnd(-0.2, 0.2), rz: rnd(-0.2, 0.2), c: pick(['#2b1a1a', '#3d2222', '#4a2a24']) });
  }
  inst(new THREE.ConeGeometry(0.5, 1, 6), WHITE(), spikes, g, { outline: 0.02 });
  for (const [x, z, s] of [[-40, -60, 1], [35, -70, 1.3], [70, -20, 0.9]]) {
    const v = M(new THREE.CylinderGeometry(4 * s, 22 * s, 24 * s, 16, 1, true), toon(0x2b1414), x, 12 * s, z, g);
    const top = M(new THREE.CircleGeometry(4 * s, 16), glow(0xff7a1f), x, 24 * s - 0.2, z, g); top.rotation.x = -Math.PI / 2;
  }
  // monte calavera con ojos que brillan
  const sk = new THREE.Group(); sk.position.set(0, 0, -40);
  const head = M(new THREE.SphereGeometry(10, 24, 18), toon(0x3a2424), 0, 9, 0, sk); head.scale.set(1.2, 1, 0.8);
  const eyes = [];
  for (const ex of [-4, 4]) { const e = M(new THREE.SphereGeometry(2, 16, 12), glow(0xffd23f), ex, 11, 7.4, sk); eyes.push(e); }
  for (let i = -3; i <= 3; i++) M(new THREE.BoxGeometry(1.4, 2.2, 1), toon(0xe8dcc8), i * 1.6, 3.4, 7.6, sk);
  g.add(sk);
  // llamaradas alrededor
  const jets = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8, p = ring(a, 9.6);
    const grp = new THREE.Group(); grp.position.copy(p); g.add(grp);
    const base = cyl(0.45, 0.6, 0.5, 0x2a1818, 0.03, false); base.position.y = 0.25; grp.add(base);
    const f1 = M(new THREE.ConeGeometry(0.45, 1.8, 20), glow(0xff5a1f), 0, 1.3, 0, grp);
    const f2 = M(new THREE.ConeGeometry(0.25, 1.1, 20), glow(0xffd23f), 0, 1.0, 0, grp);
    jets.push({ grp, f1, f2, ph: i * 0.8, burst: 0 });
  }
  // brasas que suben
  const N = 500, pos = new Float32Array(N * 3), sp = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = rnd(-30, 30); pos[i * 3 + 1] = rnd(0, 18); pos[i * 3 + 2] = rnd(-30, 20); sp[i] = rnd(0.6, 2); }
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const embers = new THREE.Points(eg, new THREE.PointsMaterial({ color: 0xffa040, size: 3, sizeAttenuation: false, transparent: true, opacity: 0.85 }));
  g.add(embers);
  // diablillos saltando en las rocas
  const imps = [];
  for (const [x, z] of [[-8.5, -6], [8.5, -6.5], [-9, 4], [9.2, 3.5], [0, -8.5]]) {
    const b = miniBean(0xe0302a, 1.1);
    for (const s of [-1, 1]) { const h = M(new THREE.ConeGeometry(0.05, 0.16, 20), toon(0xfff1e0), s * 0.12, 0.64, 0.02, b); h.rotation.z = -s * 0.4; }
    const fork = new THREE.Group(); fork.position.set(0.3, 0.35, 0.05); b.add(fork);
    M(new THREE.CylinderGeometry(0.015, 0.015, 0.8, 6), toon(0x2a1512), 0, 0, 0, fork);
    for (const fx of [-0.06, 0, 0.06]) M(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 6), toon(0x2a1512), fx, 0.45, 0, fork);
    M(new THREE.BoxGeometry(0.15, 0.02, 0.02), toon(0x2a1512), 0, 0.38, 0, fork);
    const tail = M(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 6), toon(0xe0302a), 0, 0.2, -0.24, b); tail.rotation.x = 0.9;
    const rock = M(new THREE.DodecahedronGeometry(0.55), toon(0x3d2222), x, 0.3, z, g);
    b.position.set(x, 0.75, z); b.lookAt(0, 0.75, 0); g.add(b);
    imps.push({ b, ph: rnd(0, TAU), y: 0.75 });
  }
  let burst = 0;
  ctx.hype = s => { burst = Math.max(burst, 1.2 * s + 0.3); };
  return (t, dt) => {
    lt.offset.x = t * 0.02; lt.offset.y = t * 0.03; lt2.offset.x = -t * 0.015; lt2.offset.y = t * 0.02;
    burst = Math.max(0, burst - dt);
    for (const j of jets) {
      const k = 1 + Math.sin(t * 13 + j.ph) * 0.15 + Math.sin(t * 7.3 + j.ph * 2) * 0.1 + burst * 1.6;
      j.f1.scale.set(1, k, 1); j.f1.position.y = 0.5 + 0.9 * k; j.f2.scale.set(1, k, 1); j.f2.position.y = 0.5 + 0.55 * k;
    }
    const p = eg.attributes.position;
    for (let i = 0; i < N; i++) {
      let y = p.getY(i) + sp[i] * dt; if (y > 18) y = 0;
      p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t + i) * dt * 0.3);
    }
    p.needsUpdate = true;
    for (const im of imps) { im.b.position.y = im.y + Math.abs(Math.sin(t * 4 + im.ph)) * (0.25 + burst * 0.4); }
    const e = 0.85 + Math.sin(t * 2) * 0.15; eyes.forEach(m => m.scale.setScalar(e));
  };
}

// =============================================================
//  6 · AZOTEA DE UN RASCACIELOS: ciudad a tus pies, helicóptero
// =============================================================
function windowsTexture() {
  const t = canvasTex(128, 256, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    for (let y = 8; y < h; y += 20) for (let x = 8; x < w; x += 20) {
      c.fillStyle = Math.random() < 0.25 ? '#ffe9a8' : '#7d8db8'; c.fillRect(x, y, 12, 13);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 6);
  return t;
}
function buildRooftop(g) {
  const W = 15, D = 17;
  const wt = windowsTexture();
  const tower = M(new THREE.BoxGeometry(W, 90, D), [ownToon(0xc9d2e6, { map: wt }), ownToon(0xc9d2e6, { map: wt }), toon(0x8f97a8), toon(0x8f97a8), ownToon(0xc9d2e6, { map: wt }), ownToon(0xc9d2e6, { map: wt })], 0, -45.02, 0, g);
  const slab = M(new THREE.BoxGeometry(W, 0.1, D), toon(0x9aa0ad), 0, -0.05, 0, g); slab.receiveShadow = true;
  // pretil (murete del borde)
  for (const [x, z, w, d] of [[0, -D / 2, W, 0.3], [0, D / 2, W, 0.3], [-W / 2, 0, 0.3, D], [W / 2, 0, 0.3, D]]) { const b = box(w, 0.7, d, 0xb9c0cf, 0.02); b.position.set(x, 0.35, z); g.add(b); }
  // ciudad abajo
  const wt2 = windowsTexture(); wt2.repeat.set(1, 3);
  const bld = [];
  for (let i = 0; i < 420; i++) {
    const a = rnd(0, TAU), d = rnd(14, 135);
    const p = ring(a, d), w = rnd(5, 11), dd = rnd(5, 11);
    const top = -rnd(4, 50) + (d > 70 ? rnd(-10, 25) : 0);
    const h = top + 120;
    bld.push({ x: p.x, y: top - h / 2, z: p.z, sx: w, sy: h, sz: dd, ry: rnd(0, 0.3), c: pick(['#c9d2e6', '#e8d9c4', '#b8c6e0', '#f1e3f3', '#a9b8d6', '#d6e4f0']) });
  }
  inst(UNIT_BOX(), ownToon(0xffffff, { map: wt2 }), bld, g);
  // nubes por debajo y por encima
  const clouds = [];
  for (let i = 0; i < 14; i++) { const a = rnd(0, TAU), d = rnd(25, 70); clouds.push({ cl: cloud(g, Math.sin(a) * d, rnd(-22, -8), Math.cos(a) * d, rnd(2, 3.5)), a, d, v: rnd(0.004, 0.01) }); }
  for (let i = 0; i < 6; i++) { const a = rnd(0, TAU); clouds.push({ cl: cloud(g, Math.sin(a) * 60, rnd(14, 20), Math.cos(a) * 60, 2.4), a, d: 60, v: 0.006 }); }
  // antena con luz roja, depósito de agua y aires acondicionados
  const ant = cyl(0.12, 0.2, 9, 0xd0d6e2, 0.02, false); ant.position.set(-6.4, 4.5, -7.6); g.add(ant);
  for (let i = 1; i < 4; i++) { const r = cyl(0.03, 0.03, 1.4 - i * 0.3, 0xd0d6e2, 0, false); r.rotation.z = Math.PI / 2; r.position.set(-6.4, 2 + i * 2, -7.6); g.add(r); }
  const beacon = M(new THREE.SphereGeometry(0.22, 24, 16), glow(0xff2a2a), -6.4, 9.1, -7.6, g);
  const tank = new THREE.Group(); tank.position.set(6.2, 0, -7.2);
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) { const l = cyl(0.06, 0.06, 1.6, 0x6b4f3a, 0.015); l.position.set(x, 0.8, z); tank.add(l); }
  const tb = cyl(1.0, 1.0, 1.8, 0xa0704a, 0.03); tb.position.y = 2.5; tank.add(tb);
  const tr = M(new THREE.ConeGeometry(1.1, 0.7, 20), toon(0x6b4f3a), 0, 3.75, 0, tank);
  g.add(tank);
  const fans = [];
  for (const [x, z] of [[-6.3, 6.5], [6.2, 6.8], [-6.5, 2.2]]) {
    const ac = box(1.1, 0.8, 1.1, 0xe3e7ef, 0.02); ac.position.set(x, 0.4, z); g.add(ac);
    const fan = M(new THREE.BoxGeometry(0.85, 0.04, 0.12), toon(0x4a5368), x, 0.83, z, g); fans.push(fan);
  }
  // bandera al viento
  const fp = cyl(0.04, 0.04, 3, 0xffffff, 0.01); fp.position.set(6.6, 1.5, 7.6); g.add(fp);
  const flag = M(new THREE.PlaneGeometry(1.2, 0.7, 8, 1), ownToon(0x3ee0b0, { side: THREE.DoubleSide }), 7.2, 2.6, 7.6, g);
  const fbase = flag.geometry.attributes.position.array.slice();
  // helicóptero dando vueltas
  const heli = new THREE.Group();
  const hb = M(new THREE.SphereGeometry(1, 18, 12), toon(0xff5a3d), 0, 0, 0, heli); hb.scale.set(1.5, 0.9, 0.9); hb.castShadow = true;
  M(new THREE.SphereGeometry(0.62, 28, 20), ownToon(0x9fe0ff, { transparent: true, opacity: 0.8 }), 0.75, 0.15, 0, heli);
  const boom = M(new THREE.CylinderGeometry(0.12, 0.22, 2.4, 24), toon(0xff5a3d), -2.1, 0.2, 0, heli); boom.rotation.z = Math.PI / 2;
  const rotor = M(new THREE.BoxGeometry(5, 0.05, 0.25), toon(0x2a1512), 0, 1.0, 0, heli);
  const rotor2 = M(new THREE.BoxGeometry(0.25, 0.05, 5), toon(0x2a1512), 0, 1.0, 0, heli);
  const tailR = M(new THREE.BoxGeometry(0.06, 1.0, 0.15), toon(0x2a1512), -3.3, 0.3, 0.12, heli);
  for (const z of [-0.6, 0.6]) M(new THREE.BoxGeometry(2.2, 0.06, 0.08), toon(0x2a1512), 0, -0.95, z, heli);
  g.add(heli);
  // palomas en el pretil
  const birds = [];
  for (const [x, z] of [[-3, 8.5], [2.5, 8.5], [7.5, 3], [-7.5, -3]]) {
    const b = new THREE.Group(); b.position.set(x, 0.72, z);
    M(new THREE.SphereGeometry(0.13, 20, 16), toon(0x8a8fa8), 0, 0.1, 0, b).scale.set(1.3, 1, 1);
    const hd = M(new THREE.SphereGeometry(0.08, 20, 16), toon(0x6b7090), 0.13, 0.22, 0, b);
    g.add(b); birds.push({ b, hd, ph: rnd(0, TAU) });
  }
  return (t, dt) => {
    for (const c of clouds) { c.a += c.v * dt; c.cl.position.x = Math.sin(c.a) * c.d; c.cl.position.z = Math.cos(c.a) * c.d; }
    beacon.visible = (t % 1.4) < 0.7;
    for (const f of fans) f.rotation.y += dt * 12;
    const fa = flag.geometry.attributes.position;
    for (let i = 0; i < fa.count; i++) { const x = fbase[i * 3]; fa.setZ(i, Math.sin(t * 7 + x * 4) * 0.12 * (x + 0.6)); }
    fa.needsUpdate = true;
    const ha = t * 0.25;
    heli.position.set(Math.sin(ha) * 24, 7 + Math.sin(t * 0.7) * 1.2, Math.cos(ha) * 24 - 4);
    heli.rotation.y = ha + Math.PI; heli.rotation.z = 0.12;
    rotor.rotation.y = rotor2.rotation.y = t * 30; tailR.rotation.z = t * 40;
    for (const b of birds) b.hd.position.x = 0.13 + Math.max(0, Math.sin(t * 5 + b.ph)) * 0.05;
  };
}

// =============================================================
//  7 · BASE LUNAR: estrellas, la Tierra, cráteres, astronautas
// =============================================================
function earthTexture() {
  return canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#2f7df6'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#3fbf6a';
    for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(Math.random() * w, h * 0.15 + Math.random() * h * 0.7, 20 + Math.random() * 50, 12 + Math.random() * 30, Math.random() * 3, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 30; i++) { c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 15 + Math.random() * 40, 4 + Math.random() * 8, 0, 0, TAU); c.fill(); }
    c.fillRect(0, 0, w, 14); c.fillRect(0, h - 14, w, 14);
  });
}
function buildMoon(g) {
  // estrellas
  const N = 1600, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = Math.random() * TAU, v = Math.acos(rnd(-0.15, 1)), r = 130;
    pos[i * 3] = Math.sin(v) * Math.cos(u) * r; pos[i * 3 + 1] = Math.cos(v) * r; pos[i * 3 + 2] = Math.sin(v) * Math.sin(u) * r;
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false }));
  g.add(stars);
  const earth = M(new THREE.SphereGeometry(9, 40, 28), ownToon(0xffffff, { map: earthTexture(), fog: false }), -40, 34, -100, g);
  const halo = M(new THREE.SphereGeometry(9.8, 32, 20), glow(0x7bc8ff, { transparent: true, opacity: 0.25, side: THREE.BackSide, fog: false }), -40, 34, -100, g);
  // cráteres
  for (let i = 0; i < 28; i++) {
    const a = rnd(0, TAU), d = rnd(9, 38), r = rnd(0.8, 3.2), p = ring(a, d);
    const floor = M(new THREE.CircleGeometry(r, 24), toon(0x7d7d8c), p.x, 0.01, p.z, g); floor.rotation.x = -Math.PI / 2;
    const rim = M(new THREE.TorusGeometry(r, r * 0.16, 6, 28), toon(0xb1b1bf), p.x, 0.02, p.z, g); rim.rotation.x = -Math.PI / 2; rim.scale.z = 0.6;
  }
  const rocks = [];
  for (let i = 0; i < 60; i++) { const a = rnd(0, TAU), d = rnd(8, 40), p = ring(a, d), s = rnd(0.2, 1.1); rocks.push({ x: p.x, y: s * 0.4, z: p.z, s, rx: rnd(0, 3), ry: rnd(0, 3), c: pick(['#8f8f9e', '#a3a3b3', '#7a7a8a']) }); }
  inst(new THREE.DodecahedronGeometry(1), WHITE(), rocks, g, { outline: 0.02 });
  // módulo lunar
  const lm = new THREE.Group(); lm.position.set(-11, 0, -8); lm.rotation.y = 0.6;
  const lb = M(new THREE.CylinderGeometry(1.1, 1.1, 1.2, 24), toon(0xe0b24a), 0, 1.6, 0, lm); lb.castShadow = true;
  const lt = box(1.3, 0.9, 1.3, 0xdfe3ea, 0.03); lt.position.y = 2.65; lm.add(lt);
  M(new THREE.CircleGeometry(0.25, 16), toon(0x2a1512), 0, 2.75, 0.66, lm);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4; const l = cyl(0.05, 0.05, 1.8, 0xc9ccd6, 0.015); l.position.set(Math.sin(a) * 1.3, 0.8, Math.cos(a) * 1.3); l.rotation.set(Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4); lm.add(l); const f = cyl(0.25, 0.25, 0.06, 0xc9ccd6, 0.01); f.position.set(Math.sin(a) * 1.65, 0.03, Math.cos(a) * 1.65); lm.add(f); }
  g.add(lm);
  // cúpulas de la base
  for (const [x, z, r] of [[11, -9, 2.4], [14.5, -5, 1.6], [12.5, -13, 1.8]]) {
    M(new THREE.CylinderGeometry(r + 0.1, r + 0.1, 0.3, 24), toon(0xdfe3ea), x, 0.15, z, g);
    M(new THREE.SphereGeometry(r, 24, 14, 0, TAU, 0, Math.PI / 2), ownToon(0x9fe0ff, { transparent: true, opacity: 0.55 }), x, 0.3, z, g);
    M(new THREE.SphereGeometry(r * 0.35, 24, 20), toon(0x5fd36e), x, 0.5, z, g);
  }
  const dish = new THREE.Group(); dish.position.set(9.5, 0, 7);
  const dp = cyl(0.1, 0.14, 2, 0xdfe3ea, 0.02); dp.position.y = 1; dish.add(dp);
  const dd = M(new THREE.SphereGeometry(1.2, 20, 10, 0, TAU, 0, Math.PI / 3), ownToon(0xffffff, { side: THREE.DoubleSide }), 0, 2.4, 0, dish); dd.rotation.x = Math.PI * 0.75;
  g.add(dish);
  // rover dando vueltas
  const rover = new THREE.Group();
  const rb = box(1.4, 0.4, 0.8, 0xf2f4f8, 0.025); rb.position.y = 0.55; rover.add(rb);
  const rp = box(0.9, 0.04, 0.9, 0x3b6fd8, 0.01); rp.position.set(0, 0.95, 0); rover.add(rp);
  const wheels = [];
  for (const x of [-0.5, 0, 0.5]) for (const z of [-0.48, 0.48]) { const w = M(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 14), toon(0x2a1512), x, 0.22, z, rover); w.rotation.x = Math.PI / 2; wheels.push(w); }
  g.add(rover);
  // astronautas dando saltitos (gravedad lunar)
  const astros = [];
  for (const [x, z, ph] of [[-8.5, 5.5, 0], [8.8, -3, 1.6]]) {
    const b = miniBean(0xf2f4f8, 1.25);
    const visor = M(new THREE.SphereGeometry(0.17, 28, 20), ownToon(0xffc93c, { emissive: 0x442200 }), 0, 0.5, 0.1, b); visor.scale.set(1.1, 0.75, 0.8);
    const pack = box(0.3, 0.32, 0.14, 0xdfe3ea, 0.015); pack.position.set(0, 0.38, -0.24); b.add(pack);
    b.position.set(x, 0, z); b.lookAt(0, 0, 0); g.add(b); astros.push({ b, ph });
  }
  const fl = cyl(0.03, 0.03, 2.2, 0xdfe3ea, 0.01); fl.position.set(-7.6, 1.1, -8.4); g.add(fl);
  M(new THREE.PlaneGeometry(1, 0.6), ownToon(0xff5a6e, { side: THREE.DoubleSide }), -7.1, 1.9, -8.4, g);
  return (t, dt) => {
    earth.rotation.y += dt * 0.03;
    const ra = t * 0.12;
    rover.position.set(Math.sin(ra) * 13, 0, Math.cos(ra) * 13); rover.rotation.y = ra + Math.PI / 2;
    for (const w of wheels) w.rotation.y += dt * 4;
    for (const a of astros) { const k = (t * 0.45 + a.ph) % 1; a.b.position.y = Math.sin(k * Math.PI) * 1.4; a.b.rotation.z = Math.sin(t + a.ph) * 0.1; }
  };
}

// =============================================================
//  8 · POLO NORTE: iglús, pingüinos, auroras y nieve
// =============================================================
function buildPolar(g) {
  for (const [x, z, s] of [[-11, -8, 1.3], [11.5, -7, 1], [-12, 6, 1.1], [13, 7, 1.2], [0, -13, 1.5]]) {
    const ig = new THREE.Group(); ig.position.set(x, 0, z); ig.scale.setScalar(s); ig.lookAt(0, 0, 0);
    M(new THREE.SphereGeometry(1.6, 24, 14, 0, TAU, 0, Math.PI / 2), toon(0xf4f9ff), 0, 0, 0, ig).castShadow = true;
    const tn = M(new THREE.CylinderGeometry(0.7, 0.7, 1.2, 16, 1, false, 0, Math.PI), toon(0xeaf3ff), 0, 0, 1.4, ig); tn.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    M(new THREE.CircleGeometry(0.5, 16, 0, Math.PI), toon(0x2a1512), 0, 0, 2.01, ig);
    for (let k = 1; k < 4; k++) { const l = M(new THREE.TorusGeometry(1.6 * Math.cos(k * 0.38), 0.02, 4, 36), toon(0xc6d8f0), 0, 1.6 * Math.sin(k * 0.38), 0, ig); l.rotation.x = Math.PI / 2; }
    g.add(ig);
  }
  const bergs = [];
  for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), d = rnd(26, 50), p = ring(a, d), s = rnd(2, 7); bergs.push({ x: p.x, y: s * 0.3, z: p.z, sx: s, sy: s * rnd(0.8, 1.8), sz: s, ry: rnd(0, 3), c: pick(['#d8f0ff', '#bfe6ff', '#e8f6ff']) }); }
  inst(new THREE.IcosahedronGeometry(1, 0), WHITE(), bergs, g, { outline: 0.03 });
  for (let i = 0; i < 18; i++) { const a = rnd(0, TAU), d = rnd(15, 24), p = ring(a, d); pine(g, p.x, p.z, rnd(1, 1.8), true); }
  for (const [x, z] of [[-9, 2.5], [9.5, -1.5]]) {
    const sm = new THREE.Group(); sm.position.set(x, 0, z); sm.lookAt(0, 0, 0);
    [[0.55, 0.5], [0.4, 1.25], [0.28, 1.8]].forEach(([r, y]) => { const s = sphere(r, 0xffffff, 0.02); s.position.y = y; sm.add(s); });
    const nose = M(new THREE.ConeGeometry(0.06, 0.3, 20), toon(0xff8a3d), 0, 1.8, 0.4, sm); nose.rotation.x = Math.PI / 2;
    for (const ex of [-0.1, 0.1]) M(new THREE.SphereGeometry(0.035, 20, 12), toon(0x24120f), ex, 1.9, 0.25, sm);
    const scarf = M(new THREE.TorusGeometry(0.32, 0.07, 6, 18), toon(0xff5a6e), 0, 1.55, 0, sm); scarf.rotation.x = Math.PI / 2;
    g.add(sm);
  }
  // pingüinos
  const pens = [];
  for (let i = 0; i < 9; i++) {
    const p = new THREE.Group();
    const body = M(new THREE.CapsuleGeometry(0.2, 0.25, 6, 16), toon(0x1f2340), 0, 0.33, 0, p); body.castShadow = true;
    M(new THREE.CapsuleGeometry(0.21, 0.25, 6, 16), outlineMat, 0, 0.33, 0, p);
    const belly = M(new THREE.SphereGeometry(0.17, 28, 20), toon(0xffffff), 0, 0.3, 0.07, p); belly.scale.set(0.95, 1.4, 0.8);
    for (const ex of [-0.07, 0.07]) { M(new THREE.SphereGeometry(0.045, 20, 12), toon(0xffffff), ex, 0.52, 0.16, p); M(new THREE.SphereGeometry(0.022, 20, 12), toon(0x24120f), ex, 0.52, 0.2, p); }
    const beak = M(new THREE.ConeGeometry(0.05, 0.12, 20), toon(0xffa53d), 0, 0.45, 0.22, p); beak.rotation.x = Math.PI / 2;
    for (const fx of [-0.09, 0.09]) M(new THREE.BoxGeometry(0.1, 0.03, 0.14), toon(0xffa53d), fx, 0.02, 0.06, p);
    const wings = [-1, 1].map(s => { const w = M(new THREE.BoxGeometry(0.04, 0.26, 0.12), toon(0x1f2340), s * 0.21, 0.36, 0, p); return w; });
    p.scale.setScalar(rnd(0.9, 1.3)); g.add(p);
    const side = i % 2 ? 1 : -1;
    pens.push({ p, wings, side, ph: rnd(0, TAU), z0: rnd(-9, 9), x0: side * rnd(7.6, 10.5), v: rnd(0.5, 1) });
  }
  // nieve
  const N = 900, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = rnd(-25, 25); pos[i * 3 + 1] = rnd(0, 16); pos[i * 3 + 2] = rnd(-25, 15); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 3, sizeAttenuation: false, transparent: true, opacity: 0.9 }));
  g.add(snow);
  // auroras boreales
  const aTex = canvasTex(4, 128, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(120,255,200,0)'); gr.addColorStop(0.6, 'rgba(90,255,180,0.9)'); gr.addColorStop(1, 'rgba(160,120,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const auroras = [];
  for (let i = 0; i < 3; i++) {
    const ag = new THREE.PlaneGeometry(90, 14, 60, 1);
    const am = M(ag, new THREE.MeshBasicMaterial({ map: aTex, transparent: true, opacity: 0.55 - i * 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), 0, 26 + i * 5, -70 - i * 10, g);
    auroras.push({ am, base: ag.attributes.position.array.slice(), ph: i * 1.3 });
  }
  return (t, dt) => {
    for (const q of pens) {
      const z = q.z0 + Math.sin(t * 0.25 * q.v + q.ph) * 4;
      const dz = Math.cos(t * 0.25 * q.v + q.ph);
      q.p.position.set(q.x0, Math.abs(Math.sin(t * 7 + q.ph)) * 0.03, z);
      q.p.rotation.set(0, dz > 0 ? 0 : Math.PI, Math.sin(t * 7 + q.ph) * 0.15);
      q.wings[0].rotation.z = 0.3 + Math.sin(t * 7 + q.ph) * 0.25; q.wings[1].rotation.z = -q.wings[0].rotation.z;
    }
    const p = sg.attributes.position;
    for (let i = 0; i < N; i++) { let y = p.getY(i) - dt * (0.8 + (i % 5) * 0.15); if (y < 0) y = 16; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t * 0.8 + i) * dt * 0.25); }
    p.needsUpdate = true;
    for (const a of auroras) {
      const ap = a.am.geometry.attributes.position;
      for (let i = 0; i < ap.count; i++) { const x = a.base[i * 3]; ap.setZ(i, Math.sin(x * 0.08 + t * 0.4 + a.ph) * 6); ap.setY(i, a.base[i * 3 + 1] + Math.sin(x * 0.05 - t * 0.3) * 2); }
      ap.needsUpdate = true;
    }
  };
}

// =============================================================
//  9 · FONDO DEL MAR: algas, corales, peces, medusas, burbujas
// =============================================================
function buildSea(g) {
  // algas
  const weeds = [];
  for (let i = 0; i < 46; i++) {
    const a = rnd(0, TAU), d = rnd(8.5, 22), p = ring(a, d);
    const root = new THREE.Group(); root.position.copy(p); g.add(root);
    const segs = []; let parent = root;
    const n = 5 + Math.floor(Math.random() * 4), col = pick([0x2fa84a, 0x3fbf5a, 0x5fd36e, 0x7ac74f]);
    for (let k = 0; k < n; k++) {
      const s = new THREE.Group(); s.position.y = k === 0 ? 0 : 0.55; parent.add(s);
      const leaf = M(new THREE.CapsuleGeometry(0.09, 0.4, 6, 16), toon(col), 0, 0.27, 0, s); leaf.scale.z = 0.5;
      segs.push(s); parent = s;
    }
    weeds.push({ segs, ph: rnd(0, TAU) });
  }
  // corales
  const CC = [0xff6b9a, 0xff9f5a, 0xc77dff, 0xffd166, 0xff5a6e, 0x5fe0d0];
  for (let i = 0; i < 22; i++) {
    const a = rnd(0, TAU), d = rnd(8.5, 18), p = ring(a, d), col = pick(CC);
    const c = new THREE.Group(); c.position.copy(p); c.scale.setScalar(rnd(0.7, 1.4));
    if (i % 3 === 0) { const b = sphere(0.6, col, 0.03, false); b.position.y = 0.35; b.scale.y = 0.7; c.add(b); }
    else for (let k = 0; k < 5; k++) { const br = cyl(0.07, 0.11, rnd(0.6, 1.3), col, 0.02, false); br.position.set(rnd(-0.3, 0.3), 0.45, rnd(-0.3, 0.3)); br.rotation.set(rnd(-0.5, 0.5), 0, rnd(-0.5, 0.5)); c.add(br); const tip = sphere(0.1, col, 0.02, false); tip.position.copy(br.position).add(new THREE.Vector3(-Math.sin(br.rotation.z) * 0.5, 0.45, Math.sin(br.rotation.x) * 0.5)); c.add(tip); }
    g.add(c);
  }
  const rocks = [];
  for (let i = 0; i < 30; i++) { const a = rnd(0, TAU), d = rnd(10, 38), p = ring(a, d), s = rnd(0.6, 2.4); rocks.push({ x: p.x, y: s * 0.3, z: p.z, s, ry: rnd(0, 3), c: pick(['#6f7f9a', '#5d6b85', '#7d8ca8']) }); }
  inst(new THREE.DodecahedronGeometry(1), WHITE(), rocks, g, { outline: 0.02 });
  // barco hundido y cofre
  const ship = new THREE.Group(); ship.position.set(-15, 0, -16); ship.rotation.set(0.15, 0.7, 0.25);
  const hull = box(8, 2.2, 2.8, 0x7a4f2e, 0.05, false); hull.position.y = 0.8; ship.add(hull);
  const deck = box(7.6, 0.2, 2.6, 0x9c6b43, 0.03, false); deck.position.y = 1.95; ship.add(deck);
  const mast = cyl(0.12, 0.15, 6, 0x6b4423, 0.03, false); mast.position.set(0.5, 4.8, 0); mast.rotation.z = 0.3; ship.add(mast);
  const sail = M(new THREE.PlaneGeometry(2.4, 2), ownToon(0xe8dcc0, { side: THREE.DoubleSide, transparent: true, opacity: 0.85 }), 1.2, 5, 0.2, ship); sail.rotation.z = 0.3;
  g.add(ship);
  const chest = new THREE.Group(); chest.position.set(9, 0, -9); chest.rotation.y = -0.6;
  const cb = box(1.1, 0.6, 0.7, 0x8a5a2b, 0.03); cb.position.y = 0.3; chest.add(cb);
  const lid = box(1.1, 0.12, 0.7, 0x6b4423, 0.03); lid.position.set(0, 0.75, -0.25); lid.rotation.x = -0.8; chest.add(lid);
  for (let i = 0; i < 6; i++) { const c = M(new THREE.SphereGeometry(0.1, 20, 16), glow(0xffd23f), rnd(-0.4, 0.4), 0.62, rnd(-0.2, 0.2), chest); }
  g.add(chest);
  // bancos de peces
  const schools = [];
  for (let s = 0; s < 4; s++) {
    const col = pick([0xffa53d, 0xffd166, 0x5fc8ff, 0xff6b9a, 0x9b8cff]), fish = [];
    for (let i = 0; i < 12; i++) {
      const f = new THREE.Group();
      const body = M(new THREE.SphereGeometry(0.16, 24, 16), toon(col), 0, 0, 0, f); body.scale.set(1.6, 1, 0.6);
      const tail = M(new THREE.ConeGeometry(0.12, 0.2, 4), toon(col), -0.3, 0, 0, f); tail.rotation.z = Math.PI / 2;
      M(new THREE.SphereGeometry(0.035, 20, 12), toon(0x24120f), 0.17, 0.04, 0.07, f);
      g.add(f); fish.push({ f, tail, o: new THREE.Vector3(rnd(-1, 1), rnd(-0.5, 0.5), rnd(-1, 1)) });
    }
    schools.push({ fish, r: rnd(10, 17), h: rnd(2.5, 6), v: rnd(0.12, 0.25) * (s % 2 ? 1 : -1), a: rnd(0, TAU) });
  }
  // medusas
  const jellies = [];
  for (let i = 0; i < 7; i++) {
    const j = new THREE.Group();
    const col = pick([0xff9ad5, 0xc9a7ff, 0x9fe8ff]);
    M(new THREE.SphereGeometry(0.4, 18, 10, 0, TAU, 0, Math.PI / 2), ownToon(col, { transparent: true, opacity: 0.75 }), 0, 0, 0, j);
    for (let k = 0; k < 5; k++) { const tt = M(new THREE.CylinderGeometry(0.02, 0.01, 0.9, 5), ownToon(col, { transparent: true, opacity: 0.6 }), Math.cos(k * 1.26) * 0.22, -0.45, Math.sin(k * 1.26) * 0.22, j); }
    const a = rnd(0, TAU), d = rnd(9, 16);
    j.position.copy(ring(a, d, rnd(3, 7))); g.add(j); jellies.push({ j, y: j.position.y, ph: rnd(0, TAU) });
  }
  // burbujas
  const bubbles = [];
  const bm = ownToon(0xe8fbff, { transparent: true, opacity: 0.55 });
  for (let i = 0; i < 70; i++) { const a = rnd(0, TAU), d = rnd(7.5, 20); const b = M(new THREE.SphereGeometry(rnd(0.05, 0.14), 8, 6), bm, 0, 0, 0, g); bubbles.push({ b, x: Math.sin(a) * d, z: Math.cos(a) * d, y: rnd(0, 14), v: rnd(0.6, 1.4) }); }
  // rayos de luz desde la superficie
  const rays = [];
  for (let i = 0; i < 7; i++) {
    const r = M(new THREE.CylinderGeometry(0.6, 2.6, 30, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xcff6ff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), (Math.random() < 0.5 ? -1 : 1) * rnd(9.5, 22), 15, rnd(-25, 5), g);
    r.rotation.z = rnd(-0.25, 0.25); rays.push({ r, ph: rnd(0, TAU), x: r.position.x });
  }
  // ballena lejana
  const whale = new THREE.Group();
  const wb = M(new THREE.CapsuleGeometry(2.4, 6, 8, 16), toon(0x3a6fb0), 0, 0, 0, whale); wb.rotation.z = Math.PI / 2;
  const belly = M(new THREE.CapsuleGeometry(2.0, 5, 8, 16), toon(0xbfd6ee), 0, -0.9, 0, whale); belly.rotation.z = Math.PI / 2; belly.scale.z = 0.8;
  const tailW = M(new THREE.BoxGeometry(0.4, 0.3, 4.4), toon(0x3a6fb0), -6.4, 0.4, 0, whale);
  M(new THREE.SphereGeometry(0.25, 20, 12), toon(0x24120f), 3.6, 0.5, 1.6, whale);
  g.add(whale);
  return (t, dt) => {
    for (const w of weeds) w.segs.forEach((s, k) => { s.rotation.z = Math.sin(t * 1.2 + w.ph + k * 0.5) * 0.18; s.rotation.x = Math.cos(t * 0.9 + w.ph + k * 0.4) * 0.1; });
    for (const s of schools) {
      s.a += s.v * dt;
      const cx = Math.sin(s.a) * s.r, cz = Math.cos(s.a) * s.r - 2, dir = s.a + (s.v > 0 ? Math.PI / 2 : -Math.PI / 2);
      for (const f of s.fish) {
        f.f.position.set(cx + f.o.x + Math.sin(t * 2 + f.o.z * 3) * 0.2, s.h + f.o.y + Math.sin(t * 1.5 + f.o.x * 4) * 0.15, cz + f.o.z);
        f.f.rotation.y = dir - Math.PI / 2; f.tail.rotation.y = Math.sin(t * 14 + f.o.x * 5) * 0.5;
      }
    }
    for (const j of jellies) { const k = Math.sin(t * 1.6 + j.ph); j.j.position.y = j.y + k * 0.6; j.j.scale.set(1 - k * 0.08, 1 + k * 0.1, 1 - k * 0.08); }
    for (const b of bubbles) { b.y += b.v * dt; if (b.y > 14) b.y = 0; b.b.position.set(b.x + Math.sin(t * 2 + b.y) * 0.15, b.y, b.z); }
    for (const r of rays) { r.r.position.x = r.x + Math.sin(t * 0.3 + r.ph) * 1.5; r.r.material.opacity = 0.05 + Math.sin(t * 0.7 + r.ph) * 0.025; }
    const wa = t * 0.04;
    whale.position.set(Math.sin(wa) * 38, 9 + Math.sin(t * 0.3) * 1.5, Math.cos(wa) * 38);
    whale.rotation.y = wa + Math.PI; tailW.rotation.z = Math.sin(t * 1.4) * 0.3;
  };
}

// =============================================================
//  10 · DISCOTECA NEÓN: pista de baile, bola de espejos, láseres, DJ
// =============================================================
function buildNeon(g, ctx) {
  const tiles = [];
  for (let i = -13; i <= 13; i++) for (let j = -13; j <= 13; j++) { if (Math.hypot(i, j) > 14 || (Math.abs(i) < 3.9 && Math.abs(j) < 5.9)) continue; tiles.push({ x: i, y: 0.001, z: j, sx: 0.94, sy: 0.002, sz: 0.94, i, j, c: '#ffffff' }); }
  const tileM = inst(UNIT_BOX(), new THREE.MeshBasicMaterial({ color: 0xffffff }), tiles, g);
  const NC = [new THREE.Color(0xff3df2), new THREE.Color(0x3df2ff), new THREE.Color(0xffe23d), new THREE.Color(0x7a3dff), new THREE.Color(0x3dff8a)];
  const DIM = new THREE.Color(0x1a0f33);
  // bola de espejos
  const ball = M(new THREE.IcosahedronGeometry(1.1, 2), new THREE.MeshToonMaterial({ color: 0xdfe6ff, gradientMap: GRAD, flatShading: true, emissive: 0x332a55 }), 0, 7.2, -1.5, g);
  const chain = cyl(0.02, 0.02, 4, 0xbfc6dd, 0, false); chain.position.set(0, 9.9, -1.5); g.add(chain);
  // arcos de neón
  const arcs = [];
  [[0xff3df2, 7.5], [0x3df2ff, 8.3], [0xffe23d, 9.1]].forEach(([c, r], i) => {
    const a = M(new THREE.TorusGeometry(r, 0.09, 8, 72, Math.PI), glow(c), 0, 0, -9 - i * 0.6, g); arcs.push(a);
  });
  for (const z of [-3, 3]) for (const sx of [-1, 1]) { const tube = M(new THREE.TorusGeometry(2.2, 0.06, 6, 40), glow(sx > 0 ? 0x3df2ff : 0xff3df2), sx * 9.5, 3.2, z, g); tube.rotation.y = Math.PI / 2; arcs.push(tube); }
  // rótulo
  const sTex = canvasTex(1024, 256, (c, w, h) => {
    c.font = '400 130px "PP Cifras", "Gasoek One", "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = '#ff3df2'; c.shadowBlur = 30; c.lineWidth = 10; c.strokeStyle = '#ff7af6'; c.strokeText('PONG CLUB', w / 2, h / 2);
    c.shadowBlur = 0; c.fillStyle = '#ffe6fd'; c.fillText('PONG CLUB', w / 2, h / 2);
  });
  const sign = M(new THREE.PlaneGeometry(14, 3.5), new THREE.MeshBasicMaterial({ map: sTex, transparent: true, depthWrite: false }), 0, 8.5, -16, g);
  const wall = M(new THREE.BoxGeometry(60, 20, 1), toon(0x1c1036), 0, 10, -17, g);
  // altavoces que bombean
  const speakers = [];
  for (const sx of [-1, 1]) for (const k of [0, 1]) {
    const sp = new THREE.Group(); sp.position.set(sx * (8.2 + k * 1.6), 0, -8 + k * 0.5); g.add(sp);
    const cab = box(1.5, 2.6, 1.2, 0x1b1530, 0.03); cab.position.y = 1.3; sp.add(cab);
    for (const y of [0.75, 1.85]) { const cone = M(new THREE.CylinderGeometry(0.45 - (y > 1 ? 0.15 : 0), 0.45 - (y > 1 ? 0.15 : 0), 0.08, 20), toon(0x3a2f5c), 0, y, 0.62, sp); cone.rotation.x = Math.PI / 2; speakers.push(cone); }
  }
  // cabina del DJ con su frijolito
  const booth = box(3.2, 1.1, 1.2, 0x2a1f4a, 0.03); booth.position.set(0, 0.55, -8.3); g.add(booth);
  const deckL = M(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 20), toon(0x111111), -0.8, 1.13, -8.3, g);
  const deckR = M(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 20), toon(0x111111), 0.8, 1.13, -8.3, g);
  const strip = M(new THREE.BoxGeometry(3.22, 0.08, 0.02), glow(0x3df2ff), 0, 0.85, -7.69, g);
  const dj = miniBean(0xffc93c, 1.5); dj.position.set(0, 0.6, -8.9); g.add(dj);
  const phones = M(new THREE.TorusGeometry(0.25, 0.04, 6, 20, Math.PI), toon(0x2a1512), 0, 0.68, 0, dj);
  for (const s of [-1, 1]) M(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 24), toon(0xff3df2), s * 0.25, 0.62, 0, dj).rotation.z = Math.PI / 2;
  // láseres
  const lasers = [];
  for (let i = 0; i < 6; i++) {
    const lg = new THREE.Group(); lg.position.set(i < 3 ? -10 : 10, 6, -12); g.add(lg);
    const beam = M(new THREE.CylinderGeometry(0.02, 0.02, 30, 4), new THREE.MeshBasicMaterial({ color: NC[i % 5], transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 15, 0, lg);
    lasers.push({ lg, ph: i * 1.1, s: i < 3 ? 1 : -1 });
  }
  // puntos de luz que reflejan la bola de espejos
  const N = 260, pos = new Float32Array(N * 3), ang = [];
  for (let i = 0; i < N; i++) { const u = rnd(0, TAU), v = rnd(0.2, 1.4), r = rnd(14, 20); ang.push([u, v, r]); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dots = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffffff, size: 3, sizeAttenuation: false, transparent: true, opacity: 0.8 }));
  g.add(dots);
  let flash = 0, lastBeat = -1;
  ctx.hype = s => { flash = Math.max(flash, 0.6 + s); };
  return (t, dt) => {
    const beat = t * 2.1, bi = Math.floor(beat), bf = beat - bi;
    flash = Math.max(0, flash - dt);
    if (bi !== lastBeat || flash > 0) {
      lastBeat = bi;
      tiles.forEach((tl, n) => {
        const pat = (bi >> 3) % 3;
        const k = pat === 0 ? (tl.i + tl.j + bi) : pat === 1 ? (Math.floor(Math.hypot(tl.i, tl.j)) - bi) : ((tl.i * 7 + tl.j * 13) ^ bi);
        const on = flash > 0 || ((k % 3) + 3) % 3 === 0;
        tileM.setColorAt(n, on ? NC[((k % 5) + 5) % 5] : DIM);
      });
      tileM.instanceColor.needsUpdate = true;
    }
    const pump = 1 + Math.max(0, 1 - bf * 4) * 0.12;
    for (const s of speakers) s.scale.set(pump, 1, pump);
    ball.rotation.y = t * 0.6;
    dj.position.y = 0.6 + Math.abs(Math.sin(beat * Math.PI)) * 0.08; dj.rotation.y = Math.sin(t * 1.3) * 0.3;
    deckL.rotation.y = t * 5; deckR.rotation.y = -t * 5;
    for (const l of lasers) { l.lg.rotation.z = l.s * (0.4 + Math.sin(t * 0.9 + l.ph) * 0.5); l.lg.rotation.x = Math.sin(t * 0.7 + l.ph) * 0.4 + 0.5; }
    arcs.forEach((a, i) => { a.visible = flash > 0 ? Math.floor(t * 12) % 2 === 0 : ((bi + i) % 4) !== 0; });
    const p = dg.attributes.position;
    for (let i = 0; i < N; i++) { const [u, v, r] = ang[i]; const uu = u + t * 0.6; p.setXYZ(i, Math.sin(uu) * Math.cos(v) * r, 7.2 + Math.sin(v) * r * 0.5 - 2, Math.cos(uu) * Math.cos(v) * r - 1.5); }
    p.needsUpdate = true;
  };
}

// =============================================================
//  11 · COLISEO ROMANO: anillo elíptico de arcos con su tramo
//  derrumbado, graderío lleno, velario, palco imperial, braseros,
//  estandartes, estatuas de mármol y la puerta de los gladiadores
// =============================================================
function arcadeTexture(rows, { stone = '#d9c7a2', w = 512, h = 256, attic = false } = {}) {
  return canvasTex(w, h, (c, W, Hh) => {
    c.fillStyle = stone; c.fillRect(0, 0, W, Hh);
    // vetas de travertino
    c.globalAlpha = 0.18; c.strokeStyle = '#8a7652';
    for (let y = 6; y < Hh; y += 9) { c.beginPath(); c.moveTo(0, y + Math.random() * 3); c.lineTo(W, y + Math.random() * 3); c.stroke(); }
    c.globalAlpha = 1;
    const rh = Hh / rows, n = 4;
    for (let r = 0; r < rows; r++) {
      const y0 = r * rh;
      c.fillStyle = 'rgba(80,60,35,.35)'; c.fillRect(0, y0 + rh - 7, W, 7);             // cornisa
      c.fillStyle = 'rgba(255,245,220,.5)'; c.fillRect(0, y0 + rh - 9, W, 2);
      for (let k = 0; k < n; k++) {
        const cx = (k + 0.5) * (W / n), aw = (W / n) * 0.56;
        if (attic && r === 0) {                                                          // ático: ventanas cuadradas
          c.fillStyle = '#3a2a1c'; c.fillRect(cx - aw * 0.18, y0 + rh * 0.35, aw * 0.36, rh * 0.3); continue;
        }
        // medias columnas con capitel
        const px = k * (W / n);
        c.fillStyle = 'rgba(255,248,228,.55)'; c.fillRect(px - 7, y0 + 8, 14, rh - 16);
        c.fillStyle = 'rgba(90,70,45,.35)'; c.fillRect(px + 4, y0 + 8, 3, rh - 16);
        c.fillStyle = 'rgba(255,248,228,.7)'; c.fillRect(px - 11, y0 + 8, 22, 6);
        // arco
        const top = y0 + rh * 0.22, bot = y0 + rh - 9;
        c.fillStyle = '#2e2116';
        c.beginPath(); c.moveTo(cx - aw / 2, bot); c.lineTo(cx - aw / 2, top + aw / 2); c.arc(cx, top + aw / 2, aw / 2, Math.PI, 0); c.lineTo(cx + aw / 2, bot); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(255,245,220,.55)'; c.lineWidth = 3; c.beginPath(); c.arc(cx, top + aw / 2, aw / 2 + 3, Math.PI, 0); c.stroke();
        c.fillStyle = 'rgba(255,190,110,.10)'; c.fillRect(cx - aw / 2 + 4, top + aw / 2, aw * 0.3, bot - top - aw / 2);
      }
    }
  });
}
function buildColosseum(g, ctx) {
  const ring = new THREE.Group(); ring.scale.x = 1.22; g.add(ring);         // planta elíptica
  // ---- graderío escalonado (cavea) ----
  const pts = [new THREE.Vector2(14, 2.6)];
  const RISE = 0.82, T0 = 2.6 + 11 * RISE;             // altura de la última grada (base del muro exterior)
  for (let k = 0; k < 11; k++) { const r = 14 + k * 1.55, y = 2.6 + k * RISE; pts.push(new THREE.Vector2(r, y)); pts.push(new THREE.Vector2(r + 1.55, y)); }
  pts.push(new THREE.Vector2(31, T0)); pts.push(new THREE.Vector2(31, 0));
  const cavea = M(new THREE.LatheGeometry(pts.reverse(), 120), ownToon(0xd7c6a2, { side: THREE.DoubleSide }), 0, 0, 0, ring); cavea.receiveShadow = true;
  // ---- podio con nichos y la puerta de los gladiadores ----
  const podTex = arcadeTexture(1, { stone: '#cdb98f' }); podTex.wrapS = THREE.RepeatWrapping; podTex.repeat.set(26, 1);
  M(new THREE.CylinderGeometry(14, 14, 2.6, 120, 1, true), ownToon(0xffffff, { map: podTex, side: THREE.DoubleSide }), 0, 1.3, 0, ring);
  M(new THREE.TorusGeometry(14, 0.12, 6, 120), toon(0xeee2c4), 0, 2.62, 0, ring).rotation.x = Math.PI / 2;
  const gate = new THREE.Group(); gate.position.set(0, 0, -13.85); g.add(gate);
  const gShape = new THREE.Shape(); gShape.moveTo(-1.3, 0); gShape.lineTo(-1.3, 1.6); gShape.absarc(0, 1.6, 1.3, Math.PI, 0, true); gShape.lineTo(1.3, 0); gShape.lineTo(-1.3, 0);
  M(new THREE.ShapeGeometry(gShape), toon(0x2a1c12), 0, 0, 0.02, gate);
  for (let k = -3; k <= 3; k++) M(new THREE.BoxGeometry(0.3, 2.4, 0.06), toon(k % 2 ? 0x6b4423 : 0x7a5030), k * 0.34, 1.2, 0.06, gate);
  for (const y of [0.5, 1.6]) M(new THREE.BoxGeometry(2.3, 0.1, 0.08), toon(0x3a3a46), 0, y, 0.1, gate);
  M(new THREE.TorusGeometry(1.42, 0.13, 8, 24, Math.PI), toon(0xeee2c4), 0, 1.6, 0.05, gate);
  // ---- muro exterior: tres pisos de arcos + ático, con el tramo derrumbado ----
  const wallTex = arcadeTexture(3, { stone: '#d9c7a2', h: 384 }); wallTex.wrapS = THREE.RepeatWrapping; wallTex.repeat.set(30, 1);
  const atticTex = arcadeTexture(1, { stone: '#d2bf98', h: 128, attic: true }); atticTex.wrapS = THREE.RepeatWrapping; atticTex.repeat.set(30, 1);
  const gap0 = Math.PI + 0.15, gapL = 0.85;                 // hueco del derrumbe (al fondo, a la izquierda)
  const wallMat = ownToon(0xffffff, { map: wallTex, side: THREE.DoubleSide }), atticMat = ownToon(0xffffff, { map: atticTex, side: THREE.DoubleSide });
  M(new THREE.CylinderGeometry(31.2, 31.2, 13, 140, 1, true, gap0 + gapL, TAU - gapL), wallMat, 0, T0 + 6.5, 0, ring);
  M(new THREE.CylinderGeometry(31.2, 31.2, 4, 140, 1, true, gap0 + gapL, TAU - gapL), atticMat, 0, T0 + 15, 0, ring);
  M(new THREE.TorusGeometry(31.25, 0.25, 6, 140, TAU - gapL), toon(0xeee2c4), 0, T0 + 17.1, 0, ring).rotation.set(Math.PI / 2, 0, -(gap0 + gapL) + Math.PI / 2);
  // derrumbe: escalones de muro cada vez más bajos, con bloques caídos
  const steps = [11, 8.5, 6, 3.5, 2, 4.5, 7.5];
  steps.forEach((hh, k) => {
    const t0 = gap0 + (k / steps.length) * gapL;
    const seg = M(new THREE.CylinderGeometry(31.2, 31.2, hh, 24, 1, true, t0, gapL / steps.length + 0.004), wallMat, 0, T0 + hh / 2, 0, ring);
    seg.material = wallMat;
  });
  const rubble = [];
  for (let i = 0; i < 26; i++) { const a = gap0 + Math.random() * gapL, d = rnd(27, 31), s = rnd(0.5, 1.4); rubble.push({ x: Math.sin(a) * d, y: T0 + s * 0.4, z: Math.cos(a) * d, sx: s * 1.4, sy: s, sz: s, ry: rnd(0, 3), rx: rnd(-0.3, 0.3), c: pick(['#d9c7a2', '#cbb68e', '#e3d3b0']) }); }
  inst(UNIT_BOX(), WHITE(), rubble, ring, { outline: 0.02 });
  // ---- velario: mástiles en lo alto y el toldo sobre la mitad del fondo ----
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * TAU; if (a > gap0 && a < gap0 + gapL) continue;
    M(new THREE.CylinderGeometry(0.08, 0.1, 4.5, 6), toon(0x7a5030), Math.sin(a) * 31.3, T0 + 19.3, Math.cos(a) * 31.3, ring);
  }
  const velTex = canvasTex(512, 64, (c, W, Hh) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#f3e6c8' : '#c8402c'; c.fillRect(i * W / 16, 0, W / 16, Hh); } c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(0, Hh - 8, W, 8); });
  velTex.wrapS = THREE.RepeatWrapping; velTex.repeat.set(3, 1);
  const vel = M(new THREE.CylinderGeometry(31, 17, 6, 80, 1, true, Math.PI * 0.45, Math.PI * 1.1), ownToon(0xffffff, { map: velTex, side: THREE.DoubleSide }), 0, T0 + 17.5, 0, ring);
  const ropes = [];
  for (let k = 0; k < 22; k++) {
    const a = Math.PI * 0.45 + (k / 21) * Math.PI * 1.1;
    const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Math.sin(a) * 31.3, T0 + 21.5, Math.cos(a) * 31.3), new THREE.Vector3(Math.sin(a) * 17, T0 + 14.5, Math.cos(a) * 17)]);
    ring.add(new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0x5a4020 })));
  }
  // ---- público con togas en el graderío (con su ola) ----
  const crowd = [];
  const CC = ['#f4efe3', '#efe3c6', '#f4efe3', '#c94a3a', '#7a3b8c', '#d9a03a', '#ffffff', '#b8442e', '#e8d9b5'];
  for (let k = 0; k < 11; k++) {
    const r = 14.8 + k * 1.55, y = 2.6 + k * RISE + 0.35, n = Math.floor((TAU * r) / 0.78);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd(-0.01, 0.01); if (Math.random() < 0.08) continue; crowd.push({ a, y, x: Math.sin(a) * r * 1.22, z: Math.cos(a) * r, c: pick(CC), s: rnd(0.3, 0.37) }); }
  }
  const crowdM = inst(new THREE.SphereGeometry(1, 20, 12), WHITE(), crowd, g);
  // ---- palco imperial (pulvinar) ----
  const pul = new THREE.Group(); pul.position.set(0, 2.6 + 2 * RISE + 0.2, -17.2); g.add(pul);
  const plat = box(6, 0.4, 3, 0xe9dcbc, 0.03); pul.add(plat);
  for (const x of [-2.6, -1.3, 0, 1.3, 2.6]) { const col = cyl(0.17, 0.2, 3, 0xf3ead2, 0.02); col.position.set(x, 1.7, 1.2); pul.add(col); const cap = box(0.5, 0.15, 0.5, 0xe9dcbc, 0.01); cap.position.set(x, 3.25, 1.2); pul.add(cap); }
  const archi = box(6.4, 0.4, 3.2, 0xe9dcbc, 0.03); archi.position.y = 3.5; pul.add(archi);
  const ped = new THREE.Shape(); ped.moveTo(-3.3, 0); ped.lineTo(0, 1.2); ped.lineTo(3.3, 0); ped.lineTo(-3.3, 0);
  M(new THREE.ShapeGeometry(ped), toon(0xf3ead2), 0, 3.7, 1.62, pul);
  const drape = M(new THREE.PlaneGeometry(5.6, 1.6, 12, 1), ownToon(0x6b2a8c, { side: THREE.DoubleSide }), 0, -0.6, 1.52, pul);
  const drapeBase = drape.geometry.attributes.position.array.slice();
  M(new THREE.BoxGeometry(5.6, 0.12, 0.05), toon(0xf2b632), 0, 0.15, 1.53, pul);
  // águila dorada
  const eagle = new THREE.Group(); eagle.position.set(0, 5.25, 1.6); pul.add(eagle);
  M(new THREE.SphereGeometry(0.28, 24, 16), toon(0xf2b632), 0, 0, 0, eagle).scale.set(0.8, 1, 0.8);
  for (const s of [-1, 1]) { const w = M(new THREE.BoxGeometry(0.9, 0.35, 0.06), toon(0xf2b632), s * 0.5, 0.15, 0, eagle); w.rotation.z = s * 0.45; }
  M(new THREE.ConeGeometry(0.08, 0.2, 6), toon(0xe08a1a), 0, 0.25, 0.25, eagle).rotation.x = Math.PI / 2;
  // ---- arena: braseros, estandartes, estatuas y escudos ----
  const flames = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6, p = ring2(a);
    const br = new THREE.Group(); br.position.copy(p); g.add(br);
    for (let k = 0; k < 3; k++) { const l = cyl(0.03, 0.03, 1.2, 0x3a2a1c, 0.01, false); const la = k * TAU / 3; l.position.set(Math.sin(la) * 0.22, 0.55, Math.cos(la) * 0.22); l.rotation.set(Math.cos(la) * 0.25, 0, -Math.sin(la) * 0.25); br.add(l); }
    const bowl = M(new THREE.CylinderGeometry(0.42, 0.22, 0.28, 14), toon(0xb07a2a), 0, 1.2, 0, br);
    const f1 = M(new THREE.ConeGeometry(0.32, 0.9, 20), glow(0xff6a1f), 0, 1.75, 0, br);
    const f2 = M(new THREE.ConeGeometry(0.18, 0.6, 20), glow(0xffd23f), 0, 1.6, 0, br);
    flames.push({ f1, f2, ph: i });
  }
  const banTex = canvasTex(128, 256, (c, W, Hh) => {
    c.fillStyle = '#b8261c'; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#f2b632'; c.lineWidth = 8; c.strokeRect(8, 8, W - 16, Hh - 40);
    c.fillStyle = '#f2b632'; c.font = '700 34px Georgia, serif'; c.textAlign = 'center'; c.fillText('SPQR', W / 2, Hh * 0.45);
    c.beginPath(); c.arc(W / 2, Hh * 0.65, 18, 0, TAU); c.fill();
    for (let x = 6; x < W; x += 14) { c.fillRect(x, Hh - 30, 6, 26); }
  });
  const banners = [];
  for (const [x, z] of [[-9.5, -9], [9.5, -9], [-11, 0.5], [11, 0.5], [-9.5, 9], [9.5, 9]]) {
    const pole = cyl(0.05, 0.05, 4.6, 0x6b4423, 0.012); pole.position.set(x, 2.3, z); g.add(pole);
    const bar = cyl(0.03, 0.03, 1.3, 0x6b4423, 0.008); bar.rotation.z = Math.PI / 2; bar.position.set(x, 4.3, z); g.add(bar);
    const tip = sphere(0.12, 0xf2b632, 0.01); tip.position.set(x, 4.7, z); g.add(tip);
    const b = M(new THREE.PlaneGeometry(1.15, 2.1), ownToon(0xffffff, { map: banTex, side: THREE.DoubleSide }), x, 3.2, z, g);
    b.lookAt(0, 3.2, z * 0.2); banners.push({ b, ph: x + z });
  }
  // estatuas de mármol (frijolitos con toga) en pedestales
  for (const [x, z, ry] of [[-8.5, -11.5, 0.5], [8.5, -11.5, -0.5], [-12.5, -5, 1.2], [12.5, -5, -1.2]]) {
    const ped2 = box(1, 1.3, 1, 0xe6dccb, 0.02); ped2.position.set(x, 0.65, z); g.add(ped2);
    const st = miniBean(0xf2efe8, 2.2); st.position.set(x, 1.3, z); st.rotation.y = ry; g.add(st);
    const toga = M(new THREE.TorusGeometry(0.24, 0.05, 6, 18), toon(0xe9e4da), 0, 0.42, 0, st); toga.rotation.set(Math.PI / 2, 0.6, 0);
    const lau = M(new THREE.TorusGeometry(0.17, 0.03, 6, 18), toon(0xd9cfbd), 0, 0.62, 0, st); lau.rotation.x = Math.PI / 2;
  }
  // escudos apoyados en el podio
  for (let i = 0; i < 8; i++) {
    const a = rnd(0, TAU), p = new THREE.Vector3(Math.sin(a) * 16.6, 0, Math.cos(a) * 13.6);
    if (Math.abs(p.x) < 8 && p.z > -6) continue;
    const sh = new THREE.Group(); sh.position.set(p.x, 0.55, p.z); sh.lookAt(0, 0.55, 0); sh.rotateX(-0.25); g.add(sh);
    M(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 20), toon(i % 2 ? 0xb8261c : 0xc9a24a), 0, 0, 0, sh).rotation.x = Math.PI / 2;
    M(new THREE.SphereGeometry(0.14, 20, 16), toon(0xf2b632), 0, 0, 0.06, sh).scale.z = 0.5;
  }
  let waveBoost = 0;
  ctx.hype = s => { waveBoost = Math.max(waveBoost, 2.5 * s); };
  return (t, dt) => {
    waveBoost = Math.max(0, waveBoost - dt);
    const wa = t * 0.8;
    for (let i = 0; i < crowd.length; i++) {
      const c = crowd[i];
      let d = ((c.a - wa) % TAU + TAU) % TAU; d = Math.min(d, TAU - d);
      const up = Math.max(0, 1 - d * 2.4) * 0.8 + (waveBoost > 0 ? Math.abs(Math.sin(t * 8 + i)) * 0.35 : 0);
      _o.position.set(c.x, c.y + up, c.z); _o.rotation.set(0, 0, 0); _o.scale.set(c.s, c.s * (1 + up * 0.4), c.s); _o.updateMatrix();
      crowdM.setMatrixAt(i, _o.matrix);
    }
    crowdM.instanceMatrix.needsUpdate = true;
    for (const f of flames) { const k = 1 + Math.sin(t * 11 + f.ph) * 0.15 + Math.sin(t * 6.3 + f.ph * 2) * 0.1 + waveBoost * 0.2; f.f1.scale.set(1, k, 1); f.f1.position.y = 1.35 + 0.45 * k; f.f2.scale.set(1, k, 1); f.f2.position.y = 1.35 + 0.3 * k; }
    for (const b of banners) b.b.rotation.z = Math.sin(t * 1.4 + b.ph) * 0.04;
    const pa = drape.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) { const x = drapeBase[i * 3]; pa.setZ(i, Math.sin(x * 2 + t * 1.6) * 0.06); }
    pa.needsUpdate = true;
    vel.rotation.y = Math.sin(t * 0.3) * 0.004;
  };
}
// posición sobre la elipse interior de la arena (para braseros)
function ring2(a) { return new THREE.Vector3(Math.sin(a) * 12.2, 0, Math.cos(a) * 10.5); }

// =============================================================
//  CATÁLOGO
//  sky [arriba, medio, horizonte] · fog [color, cerca, lejos] · hemi [cielo, suelo, int.]
//  sun [color, int.] · ground (null = sin suelo) · court [borde, pista] · tiers (gradas)
// =============================================================
// ---------- PARQUE DEL BARRIO (historia, cap. I): sin gradas, sin juez ----------
// mesa de hormigón sobre una losa, árboles, bancos, farola, valla y bloques de pisos al fondo
function buildPark(g) {
  // losa de cemento bajo la mesa
  const slab = box(4.4, 0.06, 7.2, 0xb9b2a3, 0.012, false); slab.position.set(0, 0.03, 0); g.add(slab);
  for (let i = 0; i < 9; i++) { const crack = box(rnd(0.3, 0.9), 0.005, 0.02, 0x8f887a, 0, false); crack.position.set(rnd(-1.9, 1.9), 0.064, rnd(-3.3, 3.3)); crack.rotation.y = rnd(0, TAU); g.add(crack); }
  // árboles redondos alrededor
  const trunks = [], crowns = [];
  const spots = [[-4.6, -3.5], [-5.4, 1.2], [-4.2, 5.2], [4.8, -4.4], [5.6, 0.6], [4.4, 4.8], [-7.5, -7], [7.8, -7.5], [-2.2, -8.6], [2.8, -9.2], [-8.6, 3.5], [8.8, 3.2]];
  for (const [x, z] of spots) {
    const h = rnd(1.6, 2.4), s = rnd(1.1, 1.6);
    trunks.push({ x, y: h / 2, z, sx: 0.22, sy: h, sz: 0.22, c: 0x7a5232 });
    crowns.push({ x, y: h + s * 0.55, z, s, c: pick([0x4f9a3a, 0x5fae45, 0x478a34, 0x6cbc4f]) });
    crowns.push({ x: x + rnd(-0.5, 0.5), y: h + s * 0.95, z: z + rnd(-0.4, 0.4), s: s * 0.7, c: pick([0x5fae45, 0x74c455]) });
  }
  inst(new THREE.CylinderGeometry(0.5, 0.6, 1, 24), ownToon(0xffffff), trunks, g, { outline: 0.06 });
  inst(new THREE.IcosahedronGeometry(0.9, 2), ownToon(0xffffff), crowns, g, { outline: 0.03, shadow: true });
  // arbustos bajos
  const bushes = [];
  for (let i = 0; i < 16; i++) { const a = rnd(0, TAU), d = rnd(6.5, 9); bushes.push({ x: Math.sin(a) * d * 0.8, y: 0.25, z: Math.cos(a) * d, s: rnd(0.4, 0.7), c: pick([0x3f8a32, 0x4f9a3a]) }); }
  inst(new THREE.IcosahedronGeometry(0.8, 2), ownToon(0xffffff), bushes, g, { outline: 0.04 });
  // bancos de madera
  for (const [x, z, ry] of [[-3.2, -1.4, Math.PI / 2], [3.3, 1.8, -Math.PI / 2]]) {
    const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = ry;
    for (const k of [0, 1, 2]) { const sl = box(1.6, 0.05, 0.12, 0xb0703a, 0.01); sl.position.set(0, 0.45, -0.14 + k * 0.14); b.add(sl); }
    const back = box(1.6, 0.3, 0.05, 0xb0703a, 0.01); back.position.set(0, 0.7, -0.24); back.rotation.x = -0.15; b.add(back);
    for (const sx of [-0.65, 0.65]) { const leg = box(0.06, 0.45, 0.4, 0x2b2b33, 0.01); leg.position.set(sx, 0.22, -0.05); b.add(leg); }
    g.add(b);
  }
  // farola
  const lamp = new THREE.Group(); lamp.position.set(-2.6, 0, 4.4);
  const post = cyl(0.05, 0.07, 3.4, 0x2b2b33, 0.012); post.position.y = 1.7; lamp.add(post);
  const arm = box(0.5, 0.05, 0.05, 0x2b2b33, 0.01); arm.position.set(0.22, 3.35, 0); lamp.add(arm);
  const head = cyl(0.16, 0.08, 0.16, 0x2b2b33, 0.01); head.position.set(0.45, 3.28, 0); lamp.add(head);
  M(new THREE.SphereGeometry(0.07, 20, 16), glow(0xfff1c2), 0.45, 3.18, 0, lamp);
  g.add(lamp);
  // papelera y una pelota perdida
  const bin = cyl(0.2, 0.17, 0.55, 0x2f8f5b, 0.012); bin.position.set(2.5, 0.28, -3.6); g.add(bin);
  const ball = sphere(0.11, 0xe0352b, 0.01); ball.position.set(-1.9, 0.11, -4.4); g.add(ball);
  // valla metálica al fondo (textura de rombos con transparencia)
  const fenceTex = canvasTex(256, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(70,74,84,.9)'; c.lineWidth = 2;
    for (let x = -h; x < w + h; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + h, h); c.stroke(); c.beginPath(); c.moveTo(x + h, 0); c.lineTo(x, h); c.stroke(); }
  });
  fenceTex.wrapS = THREE.RepeatWrapping; fenceTex.repeat.x = 8;
  const fence = M(new THREE.PlaneGeometry(18, 1.8), new THREE.MeshBasicMaterial({ map: fenceTex, transparent: true, side: THREE.DoubleSide, fog: true }), 0, 0.9, -7.2, g);
  for (let x = -9; x <= 9; x += 3) { const p = cyl(0.04, 0.04, 1.9, 0x464a54, 0.01); p.position.set(x, 0.95, -7.2); g.add(p); }
  // bloques de pisos al fondo con ventanas
  const winTex = canvasTex(128, 256, (c, w, h) => {
    c.fillStyle = '#e8d7bd'; c.fillRect(0, 0, w, h);
    for (let y = 12; y < h - 10; y += 26) for (let x = 10; x < w - 10; x += 28) { c.fillStyle = Math.random() < 0.25 ? '#ffe7a8' : '#7d93ad'; c.fillRect(x, y, 16, 15); }
  });
  for (let i = 0; i < 7; i++) {
    const w = rnd(3, 5), h = rnd(5, 11), x = -15 + i * 5 + rnd(-0.6, 0.6);
    const mat = ownToon(pick([0xe8d7bd, 0xf0c9a8, 0xd9cbb8, 0xf2dfc4]), { map: winTex });
    const b = M(new THREE.BoxGeometry(w, h, 2.5), mat, x, h / 2, -18 - rnd(0, 3), g);
  }
  for (let i = 0; i < 4; i++) cloud(g, rnd(-20, 20), rnd(11, 15), rnd(-30, -22), rnd(1.2, 2));
  // palomas que picotean y se espantan
  const birds = [];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Group(); b.position.set(rnd(-2.6, 2.6), 0, rnd(5.4, 6.6));
    const body = sphere(0.09, 0x9aa0ad, 0.008); body.scale.set(1, 0.85, 1.3); body.position.y = 0.09; b.add(body);
    const hd = sphere(0.05, 0x7d8494, 0.006); hd.position.set(0, 0.17, 0.09); b.add(hd);
    g.add(b); birds.push({ b, hd, ph: rnd(0, TAU), fly: 0 });
  }
  return (t, dt) => {
    for (const p of birds) {
      p.hd.position.y = 0.17 - Math.max(0, Math.sin(t * 5 + p.ph)) * 0.07;
      if (p.fly > 0) { p.fly -= dt; p.b.position.y += dt * 2.2; p.b.position.x += dt * 1.5; if (p.fly <= 0) { p.b.position.set(rnd(-2.6, 2.6), 0, rnd(5.4, 6.6)); } }
      else if (Math.random() < dt * 0.02) p.fly = 3;
    }
  };
}

// ---------- BODEGA ABANDONADA (historia, cap. I): sin gradas, sin juez ----------
// ladrillo, grafitis, cajas y palés, tragaluz roto con haces de luz y una bombilla que se mece
function buildWarehouse(g) {
  const brick = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#3a2a24'; c.fillRect(0, 0, w, h);
    for (let y = 0, r = 0; y < h; y += 16, r++) for (let x = (r % 2) * -16; x < w; x += 32) {
      c.fillStyle = pick(['#7a3d2c', '#6e3628', '#84452f', '#5f3024', '#8a4a34']); c.fillRect(x + 1, y + 1, 30, 14);
    }
    for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(0,0,0,${rnd(0.05, 0.25)})`; c.beginPath(); c.arc(rnd(0, w), rnd(0, h), rnd(10, 50), 0, TAU); c.fill(); }
  });
  brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
  const wallMat = r => { const t = brick.clone(); t.needsUpdate = true; t.repeat.set(r, 3); return ownToon(0xffffff, { map: t }); };
  M(new THREE.BoxGeometry(18, 7, 0.4), wallMat(6), 0, 3.5, -9.2, g);
  for (const sx of [-1, 1]) M(new THREE.BoxGeometry(0.4, 7, 20), wallMat(7), sx * 8.6, 3.5, 0, g);
  M(new THREE.BoxGeometry(18, 7, 0.4), wallMat(6), 0, 3.5, 10, g);
  // grafiti en la pared del fondo
  const graf = canvasTex(1024, 384, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.font = `400 170px "PP Cifras", "Gasoek One", "Arial Black", sans-serif`;
    c.save(); c.translate(w * 0.5, h * 0.52); c.rotate(-0.08);
    c.lineWidth = 26; c.strokeStyle = '#111'; c.strokeText('PONG', 0, 0);
    c.fillStyle = '#ffc629'; c.fillText('PONG', 0, 0);
    c.lineWidth = 6; c.strokeStyle = '#E8301F'; c.strokeText('PONG', 0, 0); c.restore();
    c.font = `400 44px "PP Cifras", "Gasoek One", sans-serif`; c.fillStyle = '#5ec6ea'; c.save(); c.translate(w * 0.82, h * 0.18); c.rotate(0.12); c.fillText('LA BODEGA', 0, 0); c.restore();
    c.strokeStyle = '#ff5fb2'; c.lineWidth = 9; c.beginPath(); c.arc(w * 0.13, h * 0.6, 60, 0, TAU); c.stroke();
    c.fillStyle = '#E8301F'; c.beginPath(); c.arc(w * 0.13, h * 0.6, 34, 0, TAU); c.fill();
  });
  M(new THREE.PlaneGeometry(9, 3.4), new THREE.MeshBasicMaterial({ map: graf, transparent: true, fog: true }), 0, 3.1, -8.98, g);
  // techo con cerchas y un tragaluz roto
  for (let z = -8; z <= 8; z += 4) { const tr = box(17, 0.22, 0.22, 0x2a2622, 0.015, false); tr.position.set(0, 6.6, z); g.add(tr); }
  const roofL = box(18, 0.2, 7.5, 0x1d1a17, 0, false); roofL.position.set(0, 7.05, -6.3); g.add(roofL);
  const roofR = box(18, 0.2, 9, 0x1d1a17, 0, false); roofR.position.set(0, 7.05, 5.6); g.add(roofR);
  const roofS = box(6, 0.2, 2.6, 0x1d1a17, 0, false); roofS.position.set(-6, 7.05, -1.2); g.add(roofS);
  const roofS2 = box(6, 0.2, 2.6, 0x1d1a17, 0, false); roofS2.position.set(6, 7.05, -1.2); g.add(roofS2);
  // haces de luz que entran por el hueco
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff0cc, transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const beams = [];
  for (let i = 0; i < 3; i++) {
    const b = M(new THREE.CylinderGeometry(0.9 + i * 0.3, 1.6 + i * 0.4, 7.2, 20, 1, true), beamMat, -0.8 + i * 1.2, 3.5, -1.4 + i * 0.15, g);
    b.rotation.z = 0.22 + i * 0.03; beams.push(b);
  }
  // cajas, palés, bidones, neumáticos y un sofá viejo
  const crates = [];
  for (const [x, z, n] of [[-6.4, -7.4, 3], [-4.8, -7.8, 2], [6.6, -6.8, 2], [6.8, 5.6, 3], [-6.6, 6.4, 1], [5.2, -7.9, 1]]) {
    for (let k = 0; k < n; k++) crates.push({ x: x + rnd(-0.1, 0.1), y: 0.5 + k * 1.0, z: z + rnd(-0.1, 0.1), ry: rnd(-0.2, 0.2), s: 0.98, c: pick([0xa77a45, 0x9a6d3c, 0xb88a52]) });
  }
  inst(UNIT_BOX(), ownToon(0xffffff), crates, g, { outline: 0.02, shadow: true });
  const pallets = [];
  for (const [x, z] of [[-3.8, -8.2], [4.2, 7.8], [-7.3, 1.5]]) for (let k = 0; k < 4; k++) pallets.push({ x, y: 0.07 + k * 0.15, z, sx: 1.2, sy: 0.13, sz: 1.0, ry: rnd(-0.1, 0.1), c: 0xc79a5e });
  inst(UNIT_BOX(), ownToon(0xffffff), pallets, g, { outline: 0.01 });
  for (const [x, z, c] of [[7.2, -2.4, 0x2f6bd0], [7.5, -1.4, 0xE8301F], [-7.4, -3.6, 0x3e7b3a], [7.3, 2.6, 0x2f6bd0]]) {
    const d = cyl(0.32, 0.32, 0.95, c, 0.015); d.position.set(x, 0.48, z); g.add(d);
    const r1 = cyl(0.33, 0.33, 0.05, 0x222222, 0, false); r1.position.set(x, 0.3, z); g.add(r1);
  }
  for (const [x, z, y] of [[-5.6, 3.2, 0.1], [-5.5, 3.3, 0.3]]) { const tire = M(new THREE.TorusGeometry(0.34, 0.13, 8, 18), ownToon(0x1c1c1c), x, y, z, g); tire.rotation.x = Math.PI / 2; }
  const sofa = new THREE.Group(); sofa.position.set(5.6, 0, 1.6); sofa.rotation.y = -Math.PI / 2;
  const seat = box(2, 0.45, 0.9, 0x6b3a5a, 0.015); seat.position.y = 0.28; sofa.add(seat);
  const sback = box(2, 0.7, 0.25, 0x6b3a5a, 0.015); sback.position.set(0, 0.7, -0.35); sofa.add(sback);
  for (const sx of [-1, 1]) { const a = box(0.25, 0.6, 0.9, 0x5a2f4b, 0.012); a.position.set(sx * 0.95, 0.45, 0); sofa.add(a); }
  g.add(sofa);
  // bombilla colgante sobre la mesa (se mece)
  const swing = new THREE.Group(); swing.position.set(0, 6.6, 0); g.add(swing);
  M(new THREE.CylinderGeometry(0.008, 0.008, 3.4, 4), ownToon(0x111111), 0, -1.7, 0, swing);
  const shade = cyl(0.08, 0.36, 0.26, 0x3c4a3c, 0.012); shade.position.y = -3.45; swing.add(shade);
  M(new THREE.SphereGeometry(0.09, 24, 20), glow(0xfff1c2), 0, -3.6, 0, swing);
  const bulb = new THREE.PointLight(0xffd89a, 6, 9, 1.6); bulb.position.y = -3.7; swing.add(bulb);
  // polvo flotando en el aire
  const dustGeo = new THREE.BufferGeometry(), N = 160, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = rnd(-5, 5); pos[i * 3 + 1] = rnd(0.5, 6); pos[i * 3 + 2] = rnd(-6, 6); }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xffe6b0, size: 0.04, transparent: true, opacity: 0.55, depthWrite: false }));
  g.add(dust);
  return (t, dt) => {
    swing.rotation.z = Math.sin(t * 0.9) * 0.05; swing.rotation.x = Math.sin(t * 0.63) * 0.03;
    bulb.intensity = 6 + (Math.random() < 0.01 ? -4 : 0);
    beams.forEach((b, i) => { b.material.opacity = 0.05 + Math.sin(t * 0.4 + i) * 0.012; });
    dust.rotation.y = t * 0.02; dust.position.y = Math.sin(t * 0.3) * 0.15;
  };
}

// =============================================================
//  ESCENARIOS EXCLUSIVOS DE LA HISTORIA (realistas)
//  gimnasio del instituto · club de barrio · estación de metro ·
//  centro de alto rendimiento · Villa Ponglímpica
// =============================================================
// público pequeño: frijolitos sueltos que miran la mesa y se balancean
function watchers(g, spots, colors) {
  const list = spots.map(([x, y, z, s = 1]) => {
    const b = miniBean(pick(colors), s); b.position.set(x, y, z); b.lookAt(0, y, z * 0.3); g.add(b);
    return { b, y, ph: rnd(0, TAU), sp: rnd(1.5, 3) };
  });
  return t => { for (const w of list) w.b.position.y = w.y + Math.max(0, Math.sin(t * w.sp + w.ph)) * 0.035; };
}
const FANCOLS = [0xffc629, 0x5ec6ea, 0xff6b8b, 0x8bd17c, 0xb48cff, 0xff9f45, 0xf2eadb, 0x4da8ff];
// cartel pintado en un lienzo y colgado como plano
function poster(g, w, h, x, y, z, ry, draw, px = 512) {
  const t = canvasTex(px, Math.round(px * h / w), (c, W, H) => draw(c, W, H));
  const m = M(new THREE.PlaneGeometry(w, h), glow(0xffffff, { map: t }), x, y, z, g); m.rotation.y = ry; return m;
}
const FONT = '"PP Cifras", "Gasoek One", "Arial Black", sans-serif';
function walls(g, W, D, H, mat, back = true) {
  M(new THREE.BoxGeometry(W, H, 0.3), mat, 0, H / 2, -D / 2, g);
  if (back) M(new THREE.BoxGeometry(W, H, 0.3), mat, 0, H / 2, D / 2, g);
  for (const sx of [-1, 1]) M(new THREE.BoxGeometry(0.3, H, D), mat, sx * W / 2, H / 2, 0, g);
  M(new THREE.BoxGeometry(W, 0.3, D), ownToon(0x2a2a30), 0, H, 0, g);
}
function floor(g, W, D, draw, rep = 1) {
  const t = canvasTex(1024, 1024, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  const f = M(new THREE.PlaneGeometry(W, D), ownToon(0xffffff, { map: t }), 0, 0.002, 0, g); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; return f;
}
function tubeLights(g, rows, y, color = 0xf4fbff) {
  const mat = glow(color);
  for (const [x, z, len, ry = 0] of rows) { const l = M(new THREE.BoxGeometry(len, 0.08, 0.22), mat, x, y, z, g); l.rotation.y = ry; }
}
function miniTable(g, x, z, ry, top = 0x2f6bd0) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.rotation.y = ry;
  const tp = box(1.4, 0.05, 2.6, top, 0.012); tp.position.y = 0.76; t.add(tp);
  const ln = box(0.02, 0.052, 2.6, 0xffffff, 0, false); ln.position.y = 0.763; t.add(ln);
  const net = box(1.5, 0.15, 0.02, 0xf2f2f2, 0.006); net.position.y = 0.86; t.add(net);
  for (const sx of [-0.55, 0.55]) for (const sz of [-1, 1]) { const l = box(0.05, 0.74, 0.05, 0x22252c, 0.006); l.position.set(sx, 0.37, sz); t.add(l); }
  g.add(t); return t;
}

// ---------- GIMNASIO DEL INSTITUTO (cap. I) ----------
function buildGym(g) {
  floor(g, 30, 30, (c, w, h) => {
    for (let x = 0; x < w; x += 32) { c.fillStyle = pick(['#d9a066', '#d29a5e', '#dfa86e', '#cf955a']); c.fillRect(x, 0, 32, h); c.fillStyle = 'rgba(80,40,10,.25)'; c.fillRect(x, 0, 2, h); for (let y = rnd(0, 200); y < h; y += rnd(160, 300)) c.fillRect(x, y, 32, 2); }
    c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.strokeRect(80, 120, w - 160, h - 240);
    c.beginPath(); c.moveTo(80, h / 2); c.lineTo(w - 80, h / 2); c.stroke(); c.beginPath(); c.arc(w / 2, h / 2, 90, 0, TAU); c.stroke();
    c.strokeStyle = '#e0352b'; for (const y of [120, h - 120]) { c.beginPath(); c.arc(w / 2, y, 180, y < h / 2 ? 0 : Math.PI, y < h / 2 ? Math.PI : TAU); c.stroke(); }
  });
  const wallT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#e9e4c9'; c.fillRect(0, 0, w, h); c.fillStyle = '#4f8a6a'; c.fillRect(0, h * 0.62, w, h * 0.38); c.fillStyle = '#E8301F'; c.fillRect(0, h * 0.6, w, 6); });
  walls(g, 22, 26, 8, ownToon(0xffffff, { map: wallT }));
  // ventanales altos con luz de tarde
  for (const sx of [-1, 1]) for (let z = -10; z <= 10; z += 4) { const w = M(new THREE.PlaneGeometry(3, 1.6), glow(0xfff1cf), sx * 10.84, 6.2, z, g); w.rotation.y = -sx * Math.PI / 2; }
  tubeLights(g, [[-4, -6, 6], [4, -6, 6], [-4, 2, 6], [4, 2, 6], [-4, 9, 6], [4, 9, 6]], 7.8);
  // canastas a los dos extremos
  for (const sz of [-1, 1]) {
    const h = new THREE.Group(); h.position.set(0, 0, sz * 12.4); h.rotation.y = sz > 0 ? Math.PI : 0;
    const board = box(1.8, 1.1, 0.06, 0xffffff, 0.012); board.position.set(0, 3.4, 0.4); h.add(board);
    const sq = box(0.6, 0.45, 0.065, 0xE8301F, 0, false); sq.position.set(0, 3.2, 0.41); h.add(sq);
    const rim = M(new THREE.TorusGeometry(0.23, 0.02, 6, 20), ownToon(0xff7a1a), 0, 3.05, 0.72, h); rim.rotation.x = Math.PI / 2;
    const net = M(new THREE.CylinderGeometry(0.23, 0.15, 0.4, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true }), 0, 2.84, 0.72, h);
    const arm = box(0.1, 0.1, 0.9, 0x2b2b33, 0.01); arm.position.set(0, 3.6, -0.1); h.add(arm);
    g.add(h);
  }
  // grada plegable con alumnos, espalderas y colchonetas
  for (let r = 0; r < 4; r++) { const st = box(1.1, 0.45, 11, 0xc9955c, 0.012); st.position.set(-9.6 + r * 0.0 - r * 0.0 - (3 - r) * 0, 0.22 + r * 0.45, 0); st.position.x = -7.2 - r * 0.9; g.add(st); }
  const spots = [];
  for (let i = 0; i < 14; i++) { const r = Math.floor(rnd(0, 4)); spots.push([-7.2 - r * 0.9, 0.45 + r * 0.45, rnd(-5, 5), 0.95]); }
  const bob = watchers(g, spots, FANCOLS);
  for (let k = 0; k < 9; k++) { const bar = box(0.06, 3.2, 0.06, 0xc9955c, 0.008); bar.position.set(10.7, 1.6, -8 + k * 0.45); g.add(bar); }
  for (let k = 0; k < 8; k++) { const rung = box(0.05, 0.05, 3.7, 0xc9955c, 0.006); rung.position.set(10.66, 0.3 + k * 0.4, -6.2); g.add(rung); }
  for (let k = 0; k < 3; k++) { const mat = box(2, 0.18, 1.2, 0x2f6bd0, 0.012); mat.position.set(8.6, 0.09 + k * 0.18, 6 + k * 0.05); g.add(mat); }
  const ropes = [];
  for (const z of [-2, -0.8, 0.4]) { const rp = M(new THREE.CylinderGeometry(0.03, 0.03, 5, 6), ownToon(0xd6b98a), 0, -2.5, 0, null); const pv = new THREE.Group(); pv.position.set(9.2, 7.8, z); pv.add(rp); g.add(pv); ropes.push(pv); }
  // pancarta del torneo escolar hecha a mano
  poster(g, 7, 1.4, 0, 5.6, -12.84, 0, (c, w, h) => {
    c.fillStyle = '#f7f3e6'; c.fillRect(0, 0, w, h); c.fillStyle = '#E8301F'; c.font = `400 ${h * 0.42}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('TORNEO INTERESCOLAR', w / 2, h * 0.42, w * 0.92); c.fillStyle = '#2f6bd0'; c.font = `700 ${h * 0.2}px sans-serif`; c.fillText('¡ÁNIMO, CAMPEONES! · 2º B', w / 2, h * 0.8, w * 0.92);
  });
  const cart = box(1, 0.6, 0.6, 0x9aa0ad, 0.01); cart.position.set(7.6, 0.4, -7.5); g.add(cart);
  for (let k = 0; k < 6; k++) { const b = sphere(0.14, pick([0xff7a1a, 0xffffff, 0xE8301F]), 0.008); b.position.set(7.3 + (k % 3) * 0.3, 0.78, -7.6 + Math.floor(k / 3) * 0.25); g.add(b); }
  return t => { bob(t); ropes.forEach((r, i) => { r.rotation.x = Math.sin(t * 0.6 + i) * 0.03; }); };
}

// ---------- CLUB DE TENIS DE MESA DEL BARRIO (cap. II) ----------
function buildClub(g) {
  floor(g, 30, 30, (c, w, h) => { c.fillStyle = '#9b3b33'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2200; i++) { c.fillStyle = `rgba(0,0,0,${rnd(0.02, 0.07)})`; c.fillRect(rnd(0, w), rnd(0, h), 3, 3); } });
  const wallT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#dfe6ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d3f7a'; c.fillRect(0, h * 0.7, w, h * 0.3); });
  walls(g, 24, 28, 6.5, ownToon(0xffffff, { map: wallT }));
  tubeLights(g, [[-6, -8, 4], [0, -8, 4], [6, -8, 4], [-6, 0, 4], [0, 0, 4], [6, 0, 4], [-6, 8, 4], [6, 8, 4]], 6.3);
  // separadores azules de club alrededor de la pista
  const sepT = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#1d3f7a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.font = `400 ${h * 0.42}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CLUB PONG CIUDAD', w / 2, h / 2, w * 0.92); });
  for (const [x, z, ry] of [[-3.75, -2.4, Math.PI / 2], [-3.75, 2.4, Math.PI / 2], [3.75, -2.4, -Math.PI / 2], [3.75, 2.4, -Math.PI / 2], [-1.4, -6.3, 0], [1.4, -6.3, 0]]) {
    const s = M(new THREE.BoxGeometry(2.6, 0.7, 0.04), ownToon(0xffffff, { map: sepT }), x, 0.35, z, g); s.rotation.y = ry;
  }
  // otras mesas con socios entrenando (pelotas que van y vienen)
  const rallies = [];
  for (const [x, z] of [[-8.2, -6], [8.2, -6], [-8.2, 4], [8.2, 4]]) {
    miniTable(g, x, z, 0, pick([0x2f6bd0, 0x2f8f5b]));
    const a = miniBean(pick(FANCOLS), 0.95), b = miniBean(pick(FANCOLS), 0.95);
    a.position.set(x, 0, z + 1.9); a.lookAt(x, 0, z - 5); b.position.set(x, 0, z - 1.9); b.lookAt(x, 0, z + 5); g.add(a, b);
    const ball = sphere(0.035, 0xffb020, 0, false); g.add(ball); rallies.push({ x, z, ball, a, b, ph: rnd(0, 1) });
  }
  // vitrina de trofeos, corcho con carteles, reloj y fila de sillas con socios mirando
  const cab = box(3.2, 1.8, 0.5, 0x6b4a2b, 0.015); cab.position.set(-6, 1.3, -13.6); g.add(cab);
  const glass = M(new THREE.BoxGeometry(3, 1.6, 0.05), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.25 }), -6, 1.3, -13.33, g);
  for (let k = 0; k < 7; k++) { const cup = cyl(0.12, 0.05, 0.32, pick([0xe8b931, 0xc0c4cc, 0xc98a4b]), 0.008); cup.position.set(-7.3 + k * 0.42, k % 2 ? 1.6 : 0.85, -13.45); g.add(cup); }
  poster(g, 2.6, 1.8, 4.8, 2.2, -13.83, 0, (c, w, h) => {
    c.fillStyle = '#c9965f'; c.fillRect(0, 0, w, h);
    const cols = ['#ffffff', '#ffe9a8', '#bfe6ff', '#ffd0d0'];
    for (let i = 0; i < 6; i++) { c.save(); c.translate(60 + (i % 3) * 150, 60 + Math.floor(i / 3) * 160); c.rotate(rnd(-0.1, 0.1)); c.fillStyle = cols[i % 4]; c.fillRect(0, 0, 120, 140); c.fillStyle = '#333'; for (let l = 0; l < 6; l++) c.fillRect(12, 20 + l * 18, rnd(50, 96), 6); c.fillStyle = '#E8301F'; c.beginPath(); c.arc(60, 6, 7, 0, TAU); c.fill(); c.restore(); }
  });
  poster(g, 9, 1.2, 0, 5.2, -13.83, 0, (c, w, h) => { c.fillStyle = '#1d3f7a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffc629'; c.font = `400 ${h * 0.5}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CLUB PONG CIUDAD · DESDE 1962', w / 2, h * 0.55, w * 0.92); });
  const clock = new THREE.Group(); clock.position.set(0, 4.2, -13.8);
  const face = cyl(0.42, 0.42, 0.06, 0xffffff, 0.015); face.rotation.x = Math.PI / 2; clock.add(face);
  const hh = box(0.04, 0.22, 0.02, 0x111111, 0, false), mh = box(0.03, 0.34, 0.02, 0x111111, 0, false);
  const hp = new THREE.Group(), mp = new THREE.Group(); hh.position.y = 0.11; mh.position.y = 0.17; hp.add(hh); mp.add(mh); hp.position.z = mp.position.z = 0.05; clock.add(hp, mp); g.add(clock);
  const chairs = [];
  for (let k = 0; k < 8; k++) chairs.push({ x: -5.6, y: 0.22, z: -4 + k * 1.1, sx: 0.5, sy: 0.44, sz: 0.5, c: 0xE8301F });
  inst(UNIT_BOX(), ownToon(0xffffff), chairs, g, { outline: 0.02 });
  const bob = watchers(g, [[-5.6, 0.36, -2.9, 0.9], [-5.6, 0.36, -0.7, 0.9], [-5.6, 0.36, 1.5, 0.9], [-5.6, 0.36, 2.6, 0.9]], FANCOLS);
  const vend = box(1, 2, 0.8, 0xE8301F, 0.015); vend.position.set(10.8, 1, -11); g.add(vend);
  M(new THREE.PlaneGeometry(0.7, 1.2), glow(0xcfefff), 10.29, 1.2, -11, g).rotation.y = -Math.PI / 2;
  return t => {
    bob(t);
    for (const r of rallies) {
      const k = (t * 0.9 + r.ph) % 2, f = k < 1 ? k : 2 - k;
      r.ball.position.set(r.x + Math.sin(t * 1.3 + r.ph * 6) * 0.3, 0.95 + Math.sin(f * Math.PI) * 0.35, r.z + 1.6 - f * 3.2);
      r.a.rotation.z = Math.sin(t * 3 + r.ph) * 0.05; r.b.rotation.z = Math.sin(t * 3 + r.ph + 1) * 0.05;
    }
    mp.rotation.z = -t * 0.1; hp.rotation.z = -t * 0.1 / 12;
  };
}

// ---------- ESTACIÓN DE METRO CERRADA (cap. II): torneo urbano, sin juez ----------
function buildSubway(g) {
  floor(g, 30, 40, (c, w, h) => { c.fillStyle = '#9a9a96'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 3; for (let x = 0; x < w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }, 1);
  // borde del andén y vías (a la derecha, más bajas)
  const edge = box(0.5, 0.03, 40, 0xffc629, 0, false); edge.position.set(5.6, 0.015, 0); g.add(edge);
  const pit = box(6, 1.2, 40, 0x2a2622, 0, false); pit.position.set(8.9, -0.6, 0); g.add(pit);
  const pitWall = box(0.2, 1.2, 40, 0x6b6b66, 0, false); pitWall.position.set(5.9, -0.6, 0); g.add(pitWall);
  for (const x of [7.9, 9.4]) { const rail = box(0.08, 0.1, 40, 0xb0b4bc, 0, false); rail.position.set(x, -1.12, 0); g.add(rail); }
  // azulejos blancos y el nombre de la estación
  const tiles = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#f3f1ea'; c.fillRect(0, 0, w, h); c.strokeStyle = '#cfcbc0'; c.lineWidth = 2; for (let y = 0; y < h; y += 16) for (let x = (y / 16 % 2) * 16; x < w; x += 32) c.strokeRect(x, y, 32, 16); c.fillStyle = '#2f6bd0'; c.fillRect(0, h * 0.55, w, 18); });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(6, 2);
  M(new THREE.BoxGeometry(0.3, 6, 40), ownToon(0xffffff, { map: tiles }), -6.5, 3, 0, g);
  M(new THREE.BoxGeometry(0.3, 6, 40), ownToon(0xffffff, { map: tiles }), 12.2, 3, 0, g);
  M(new THREE.BoxGeometry(19, 0.3, 40), ownToon(0x3a3a3f), 2.85, 6, 0, g);
  for (const z of [-9, 9]) poster(g, 5, 0.9, -6.33, 3.6, z, Math.PI / 2, (c, w, h) => { c.fillStyle = '#1d3f7a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = `400 ${h * 0.5}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PLAZA DEL PONG', w / 2, h * 0.55, w * 0.92); });
  poster(g, 2, 2.8, -6.33, 1.9, 4, Math.PI / 2, (c, w, h) => { c.fillStyle = '#E8301F'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffc629'; c.beginPath(); c.arc(w / 2, h * 0.38, w * 0.3, 0, TAU); c.fill(); c.fillStyle = '#111'; c.font = `400 ${w * 0.15}px ${FONT}`; c.textAlign = 'center'; c.fillText('TORNEO', w / 2, h * 0.76, w * 0.92); c.fillText('URBANO', w / 2, h * 0.9, w * 0.92); });
  // columnas, bancos, papelera y luces de techo
  for (const z of [-12, -6, 6, 12]) { const col = box(0.6, 6, 0.6, 0xe4e0d4, 0.015); col.position.set(4.2, 3, z); g.add(col); }
  for (const z of [-8, 8]) { const bn = box(2, 0.45, 0.5, 0x5a6170, 0.012); bn.position.set(-5.6, 0.22, z); g.add(bn); }
  for (let z = -16; z <= 16; z += 4) M(new THREE.BoxGeometry(0.22, 0.08, 3), glow(0xf4fbff), 1, 5.8, z, g);
  // curiosos que se han quedado a mirar
  const bob = watchers(g, [[-4.6, 0, -5], [-4.9, 0, -3.8], [-4.4, 0, 3.6], [-4.8, 0, 5.2], [3.6, 0, -6.6], [3.2, 0, 6.8], [-3.2, 0, -7.2]], [0x5a6170, 0x8a8f98, 0xE8301F, 0x2f6bd0, 0xf2eadb, 0x3e7b3a]);
  // el metro pasa de vez en cuando por la vía
  const train = new THREE.Group(); train.position.set(8.6, -1.1, -60); g.add(train);
  const winT = canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#d9dde3'; c.fillRect(0, 0, w, h); for (let x = 12; x < w; x += 48) { c.fillStyle = '#fff3c4'; c.fillRect(x, 12, 34, 26); } c.fillStyle = '#E8301F'; c.fillRect(0, h - 14, w, 8); });
  for (let k = 0; k < 3; k++) { const car = M(new THREE.BoxGeometry(2.6, 2.8, 11), [ownToon(0xffffff, { map: winT }), ownToon(0xffffff, { map: winT }), ownToon(0x9aa0ad), ownToon(0x9aa0ad), ownToon(0xd9dde3), ownToon(0xd9dde3)], 0, 1.5, k * 11.4, train); }
  let tt = 4;
  return (t, dt) => {
    bob(t);
    tt -= dt;
    if (tt < 0) { train.position.z += dt * 34; if (train.position.z > 50) { train.position.z = -60; tt = rnd(12, 20); } }
  };
}

// ---------- CENTRO DE ALTO RENDIMIENTO (cap. III): concentración de la selección ----------
function buildTraining(g) {
  floor(g, 30, 30, (c, w, h) => { c.fillStyle = '#d6d9de'; c.fillRect(0, 0, w, h); c.fillStyle = '#2f6bd0'; c.fillRect(w * 0.3, h * 0.25, w * 0.4, h * 0.5); });
  walls(g, 24, 28, 7, ownToon(0xf4f4f6));
  tubeLights(g, [[-5, -6, 8], [5, -6, 8], [-5, 4, 8], [5, 4, 8]], 6.8);
  // gran bandera de la selección (sol rojo) y lema
  poster(g, 10, 4.2, 0, 4.2, -13.83, 0, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#E8301F'; c.beginPath(); c.arc(w * 0.28, h / 2, h * 0.32, 0, TAU); c.fill(); c.fillStyle = '#111'; c.font = `400 ${h * 0.2}px ${FONT}`; c.textBaseline = 'middle'; c.fillText('OBJETIVO:', w * 0.5, h * 0.38, w * 0.46); c.fillStyle = '#c9a227'; c.font = `400 ${h * 0.3}px ${FONT}`; c.fillText('ORO', w * 0.5, h * 0.66, w * 0.46); });
  // pared de espejo, pizarra de tácticas y zona de pesas
  const mirror = M(new THREE.PlaneGeometry(10, 2.6), new THREE.MeshBasicMaterial({ color: 0xbcd7ea }), -11.84, 1.6, 0, g); mirror.rotation.y = Math.PI / 2;
  poster(g, 3.2, 2, 11.84, 1.8, -4, -Math.PI / 2, (c, w, h) => { c.fillStyle = '#fafafa'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1d3f7a'; c.lineWidth = 6; c.strokeRect(w * 0.2, h * 0.15, w * 0.6, h * 0.7); c.beginPath(); c.moveTo(w * 0.2, h / 2); c.lineTo(w * 0.8, h / 2); c.stroke(); c.strokeStyle = '#E8301F'; c.setLineDash([14, 10]); c.beginPath(); c.moveTo(w * 0.35, h * 0.78); c.quadraticCurveTo(w * 0.9, h * 0.5, w * 0.62, h * 0.24); c.stroke(); c.setLineDash([]); c.fillStyle = '#E8301F'; c.font = `700 ${h * 0.1}px sans-serif`; c.fillText('¡REVÉS CRUZADO!', w * 0.22, h * 0.1, w * 0.74); });
  const rack = box(3, 1.2, 0.5, 0x2b2b33, 0.015); rack.position.set(9.6, 0.6, 8); g.add(rack);
  for (let k = 0; k < 5; k++) { const d = cyl(0.12 + k * 0.02, 0.12 + k * 0.02, 0.3, 0x111111, 0.01); d.rotation.z = Math.PI / 2; d.position.set(8.5 + k * 0.55, 1.3, 8); g.add(d); }
  for (const z of [3, 5]) { const tm = box(0.9, 0.3, 2, 0x3a3f4a, 0.012); tm.position.set(10, 0.15, z); g.add(tm); const bar = box(0.9, 1.1, 0.08, 0x3a3f4a, 0.01); bar.position.set(10, 0.85, z - 0.95); g.add(bar); }
  // mesas de entrenamiento: robot lanzapelotas y compañeros de selección
  miniTable(g, -8, -7, 0); miniTable(g, 8, -7, 0);
  const robot = new THREE.Group(); robot.position.set(-8, 0.8, -8.5);
  const rb = cyl(0.25, 0.3, 0.4, 0x111111, 0.012); rb.position.y = 0.2; robot.add(rb);
  const head = sphere(0.18, 0xE8301F, 0.012); head.position.y = 0.5; robot.add(head);
  g.add(robot);
  const shots = [0, 1, 2, 3].map(k => { const b = sphere(0.035, 0xffffff, 0, false); g.add(b); return { b, ph: k * 0.25 }; });
  const mate = miniBean(0xE8301F, 1); mate.position.set(-8, 0, -5); mate.lookAt(-8, 0, -12); g.add(mate);
  const p1 = miniBean(0xffffff, 1), p2 = miniBean(0xE8301F, 1); p1.position.set(8, 0, -5); p1.lookAt(8, 0, -12); p2.position.set(8, 0, -9); p2.lookAt(8, 0, 0); g.add(p1, p2);
  const ball2 = sphere(0.035, 0xffb020, 0, false); g.add(ball2);
  const bob = watchers(g, [[-6, 0, 7.5], [-5.2, 0, 8.4], [6.8, 0, 2.5]], [0xE8301F, 0xffffff]);
  // entrenador con su carpeta, en la banda
  const coach = miniBean(0x1b2a6b, 1.05); coach.position.set(-3.9, 0, 3.6); coach.lookAt(0, 0, 0); g.add(coach);
  const clip = box(0.22, 0.3, 0.02, 0xc79a5e, 0.006); clip.position.set(0.2, 0.42, 0.22); coach.add(clip);
  return t => {
    bob(t);
    for (const s of shots) { const k = (t * 1.4 + s.ph) % 1; s.b.position.set(-8 + Math.sin(k * 9) * 0.1, 1.35 + Math.sin(k * Math.PI) * 0.3 - k * 0.3, -8.4 + k * 3.6); }
    mate.rotation.z = Math.sin(t * 5.6) * 0.08; robot.rotation.y = Math.sin(t * 1.2) * 0.35;
    const k = (t * 0.85) % 2, f = k < 1 ? k : 2 - k; ball2.position.set(8 + Math.sin(t) * 0.25, 0.95 + Math.sin(f * Math.PI) * 0.35, -5.4 - f * 3.2);
  };
}

// ---------- VILLA PONGLÍMPICA (cap. III): plaza al anochecer con banderas ----------
function buildVillage(g) {
  floor(g, 40, 40, (c, w, h) => { c.fillStyle = '#c8b8a2'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(80,60,40,.25)'; c.lineWidth = 3; for (let y = 0; y < h; y += 48) for (let x = (y / 48 % 2) * 48; x < w; x += 96) c.strokeRect(x, y, 96, 48); }, 2);
  // residencias de atletas con ventanas encendidas
  const winT = windowsTexture();
  for (const [x, z, w, h, ry] of [[-14, -10, 6, 12, 0.3], [-5, -17, 7, 15, 0], [5, -17, 7, 13, 0], [14, -10, 6, 11, -0.3], [-17, 3, 5, 10, Math.PI / 2], [17, 3, 5, 10, -Math.PI / 2]]) {
    const b = M(new THREE.BoxGeometry(w, h, 4), ownToon(0xf2eadb, { map: winT }), x, h / 2, z, g); b.rotation.y = ry;
  }
  // mástiles con banderas de muchos países (inventadas: franjas y soles)
  const flags = [];
  const flagTex = () => canvasTex(96, 64, (c, w, h) => {
    const cols = ['#E8301F', '#ffffff', '#1b2a6b', '#ffc629', '#2f8f5b', '#111111', '#5ec6ea', '#ff9f45'];
    const kind = Math.floor(rnd(0, 3));
    if (kind === 0) for (let i = 0; i < 3; i++) { c.fillStyle = pick(cols); c.fillRect(0, i * h / 3, w, h / 3 + 1); }
    else if (kind === 1) for (let i = 0; i < 3; i++) { c.fillStyle = pick(cols); c.fillRect(i * w / 3, 0, w / 3 + 1, h); }
    else { c.fillStyle = pick(cols); c.fillRect(0, 0, w, h); c.fillStyle = pick(cols); c.beginPath(); c.arc(w / 2, h / 2, h * 0.28, 0, TAU); c.fill(); }
  });
  for (let i = 0; i < 16; i++) {
    const a = -1.25 + (i / 15) * 2.5, x = Math.sin(a) * 11, z = -Math.cos(a) * 9.5;
    const pole = cyl(0.04, 0.05, 5, 0xdcdcdc, 0.01); pole.position.set(x, 2.5, z); g.add(pole);
    const f = M(new THREE.PlaneGeometry(1.2, 0.8, 6, 1), new THREE.MeshToonMaterial({ map: flagTex(), gradientMap: GRAD, side: THREE.DoubleSide }), x + 0.62, 4.5, z, g);
    flags.push({ f, base: f.geometry.attributes.position.array.slice(), ph: rnd(0, TAU) });
  }
  // gran emblema de los Juegos y guirnaldas de luces
  poster(g, 5, 5, 0, 7.5, -14.9, 0, (c, w, h) => { c.fillStyle = '#1b2a6b'; c.fillRect(0, 0, w, h); hallEmblem(c, w / 2, h * 0.42, w * 0.28); c.fillStyle = '#fff'; c.font = `400 ${h * 0.1}px ${FONT}`; c.textAlign = 'center'; c.fillText('VILLA PONGLÍMPICA', w / 2, h * 0.88, w * 0.92); });
  const bulbs = [];
  for (let k = 0; k < 4; k++) {
    const a0 = -1.1 + k * 0.55, a1 = a0 + 0.55;
    for (let j = 0; j <= 10; j++) {
      const u = j / 10, a = a0 + (a1 - a0) * u, x = Math.sin(a) * 9, z = -Math.cos(a) * 7.8, y = 4.2 - Math.sin(u * Math.PI) * 0.7;
      bulbs.push(M(new THREE.SphereGeometry(0.06, 20, 12), glow(pick([0xffe9a8, 0xffc629, 0xff9f45])), x, y, z, g));
    }
  }
  // atletas paseando en chándal y algunos mirando
  const walkers = [];
  for (let i = 0; i < 7; i++) { const b = miniBean(pick([0xE8301F, 0x1b2a6b, 0x2f8f5b, 0xffc629, 0xffffff, 0x5ec6ea]), 1); g.add(b); walkers.push({ b, r: rnd(7.6, 8.4), sp: rnd(0.05, 0.1) * (i % 2 ? 1 : -1), a: rnd(0, TAU) }); }
  const bob = watchers(g, [[-4.2, 0, -5.5], [-3.6, 0, -6.2], [4, 0, -5.8], [4.6, 0, 5.6], [-4.4, 0, 6]], [0xE8301F, 0x1b2a6b, 0xffc629, 0x2f8f5b, 0xffffff]);
  return t => {
    bob(t);
    for (const w of walkers) { w.a += w.sp * 0.016; const x = Math.sin(w.a) * w.r, z = Math.cos(w.a) * w.r * 0.9; w.b.position.set(x, Math.abs(Math.sin(t * 7 + w.r)) * 0.04, z); w.b.rotation.y = w.a + (w.sp > 0 ? Math.PI / 2 : -Math.PI / 2); }
    for (const fl of flags) { const p = fl.f.geometry.attributes.position; for (let v = 0; v < p.count; v++) { const x0 = fl.base[v * 3]; p.array[v * 3 + 2] = Math.sin(t * 3 + fl.ph + x0 * 4) * 0.08 * (x0 + 0.6); } p.needsUpdate = true; }
    bulbs.forEach((b, i) => { b.visible = Math.sin(t * 2 + i * 0.7) > -0.85; });
  };
}

export const STAGES = [
  { id: 'hall', name: 'Pabellón Ponglímpico', short: 'Pabellón', desc: 'Tenis de mesa olímpico: focos, flashes y silencio antes de cada saque', table: [0x2b5fb3, 0x1c3f80], banner: ['PONGLÍMPICOS 2026', '#c8232b', '#ffffff'],
    sky: ['#04050b', '#0a0e20', '#141a34'], fog: [0x0b0f20, 20, 52], hemi: [0xe4ecff, 0x1a2140, 1.15], sun: [0xffffff, 2.5],
    ground: 0x1a2040, court: [0x2f6bd0, 0x5ec6ea], tiers: [0x232a48, 0x1f2540, 0x1b2038, 0x171c30], build: buildHall },
  { id: 'favela', name: 'Favela', desc: 'Partido en el morro, con cometas al atardecer', table: [0xffc629, 0xd99a00], banner: ['COPA DO MORRO', '#06d6a0', '#ffffff'],
    sky: ['#4f86e8', '#ffb38a', '#ffe0b0'], fog: [0xffd2a8, 30, 80], hemi: [0xfff0e0, 0xc08a6a, 1.4], sun: [0xffe0b8, 2.1],
    ground: 0xc9b39a, court: [0xffd166, 0x2bb673], tiers: [0xf4f1de, 0xffd166, 0x8ecae6, 0xff9f1c], build: buildFavela },
  { id: 'beach', name: 'Playa', desc: 'Arena, olas, palmeras y un cangrejo curioso', table: [0x1fb5b0, 0x15827f], banner: ['COPA PLAYA', '#1fa5e0', '#ffffff'],
    sky: ['#3fb6ff', '#a8e4ff', '#fff6d6'], fog: [0xdff4ff, 40, 120], hemi: [0xffffff, 0xf2d79a, 1.6], sun: [0xfff4d8, 2.2],
    ground: 0xf6dfa3, court: [0xffffff, 0xf0c27a], tiers: [0xffffff, 0xffe3a3, 0xffd0a8, 0xb8ecff], build: buildBeach },
  { id: 'olympic', name: 'Estadio Ponglímpico', short: 'Estadio', desc: 'Graderío gigante, la ola y el pebetero encendido', table: [0x1f4fb8, 0x153a8a], banner: ['JUEGOS PONGLÍMPICOS', '#1b2a6b', '#ffd166'],
    sky: ['#1b2a6b', '#5d5fc9', '#ffb38a'], fog: [0x8a7fc9, 50, 140], hemi: [0xe8ecff, 0x6a5aa8, 1.4], sun: [0xfff6e8, 2.2],
    ground: 0x4cbf6a, court: [0xffffff, 0xd0503f], tiers: [0xffffff, 0xdfe6f2, 0xc9d2e6, 0xb3bfdc], build: buildOlympic },
  { id: 'hell', name: 'El Infierno', desc: 'Ríos de lava, llamaradas y diablillos animando', table: [0xc8231a, 0x861510], banner: ['INFIERNO OPEN', '#2a0a0a', '#ff7a2f'],
    sky: ['#0d0203', '#5a0b0b', '#ff6a2a'], fog: [0x5a140a, 22, 75], hemi: [0xff8a5a, 0x330800, 1.2], sun: [0xff9a6a, 1.8],
    ground: 0x3b2424, court: [0xff6a2a, 0x2a1414], courtGlow: true, tiers: [0x4a2a24, 0x3d2222, 0x33201c, 0x2b1a1a], build: buildHell },
  { id: 'rooftop', name: 'Azotea', desc: 'En lo alto de un rascacielos, con la ciudad a tus pies', table: [0x3a3f4a, 0x22252c], banner: ['DUELO EN LAS ALTURAS', '#2d4fb8', '#ffffff'],
    sky: ['#2d4fb8', '#ff8fb1', '#ffd29a'], fog: [0xffc2b0, 45, 145], hemi: [0xffe8f0, 0x8a7aa8, 1.4], sun: [0xffe2c8, 2.2],
    ground: null, court: [0xffc93c, 0x3b4a6b], tiers: [0xdfe3ea, 0xc9ced8, 0xb3b9c6, 0x9da4b4], build: buildRooftop },
  { id: 'moon', name: 'Base Lunar', desc: 'Con la Tierra en el cielo y astronautas saltando', table: [0x2b3350, 0x1a2036], banner: ['COPA LUNAR', '#141436', '#7bdff2'],
    sky: ['#000003', '#03031a', '#121236'], fog: [0x08081c, 70, 150], hemi: [0x9aa8ff, 0x1a1a2e, 0.8], sun: [0xffffff, 2.6],
    ground: 0xa3a3b2, court: [0x7bdff2, 0x3a3f5c], tiers: [0xf2f4f8, 0xdfe3ea, 0xc9ced8, 0xb3b9c6], build: buildMoon },
  { id: 'polar', name: 'Polo Norte', desc: 'Iglús, pingüinos, nieve y auroras boreales', table: [0x6fc8ec, 0x3f9fc8], banner: ['COPA GLACIAR', '#3a4f9a', '#ffffff'],
    sky: ['#14204a', '#3a4f9a', '#c9b3ec'], fog: [0xb8b8e8, 30, 90], hemi: [0xe3eeff, 0x8aa0d0, 1.5], sun: [0xffeef6, 1.8],
    ground: 0xf2f7ff, court: [0xffffff, 0xbfe6ff], tiers: [0xffffff, 0xeaf3ff, 0xd8e8ff, 0xc6dcfa], build: buildPolar },
  { id: 'sea', name: 'Fondo del Mar', short: 'Bajo el mar', desc: 'Entre corales, medusas, peces y un barco hundido', table: [0x0fa38a, 0x0b7865], banner: ['LIGA SUBMARINA', '#0f5f9a', '#9fe8ff'],
    sky: ['#03224a', '#0f5f9a', '#36b3d6'], fog: [0x1a6fa0, 14, 52], hemi: [0x9fe8ff, 0x1a4060, 1.4], sun: [0xc8f4ff, 1.7],
    ground: 0xe9d7a0, court: [0xffffff, 0xff8f7a], tiers: [0xffd0c4, 0xffb3a3, 0xff9a8a, 0xf08070], build: buildSea },
  { id: 'neon', name: 'Discoteca Neón', short: 'Discoteca', desc: 'Pista de baile que se ilumina, láseres y DJ', table: [0xd81b9a, 0x8a0f63], banner: ['PONG CLUB', '#14052a', '#ff3df2'],
    sky: ['#07010f', '#1c0738', '#3a0d5c'], fog: [0x1a0835, 20, 60], hemi: [0xb09bff, 0x220033, 1.1], sun: [0xe0c8ff, 1.5],
    ground: 0x150c28, court: [0xff3df2, 0x241040], courtGlow: true, tiers: [0x3a2a5c, 0x33244f, 0x2b1f44, 0x241a3a], build: buildNeon },
  { id: 'colosseum', name: 'Coliseo Romano', short: 'Coliseo', table: [0x5a2a7a, 0x3a1a52], desc: 'Juegos en la arena ante el César y cincuenta mil romanos', banner: ['LVDI PONGLIANI', '#7a1f16', '#f2b632'],
    sky: ['#4f8fdc', '#f3d39c', '#ffe7c0'], fog: [0xf2d8ac, 55, 150], hemi: [0xfff1dc, 0xb08a5a, 1.45], sun: [0xffe3b8, 2.2],
    ground: 0xe1c28a, court: [0xefe6d2, 0xc9a266], tiers: [0xe6d9bc, 0xd9cba9, 0xcdbd98, 0xc0b088], build: buildColosseum },
  { id: 'park', name: 'Parque del barrio', short: 'Parque', bare: true, story: true, desc: 'Una mesa de cemento entre árboles: sin juez y sin público', table: [0x2f8f5b, 0x1f6b42], banner: ['PARQUE', '#2f8f5b', '#ffffff'],
    sky: ['#4fa6f0', '#a9dcff', '#fff1d0'], fog: [0xd8ecff, 30, 90], hemi: [0xffffff, 0x7ab060, 1.5], sun: [0xfff2dc, 2.2],
    ground: 0x7cc457, court: null, tiers: [0, 0, 0, 0], build: buildPark },
  { id: 'warehouse', name: 'Bodega abandonada', short: 'Bodega', bare: true, story: true, desc: 'Ladrillo, grafitis y una bombilla que se mece: partidos clandestinos', table: [0x3c6b4a, 0x274a32], banner: ['BODEGA', '#3a2a24', '#ffc629'],
    sky: ['#0b0a09', '#16120f', '#211a15'], fog: [0x1a1511, 12, 30], hemi: [0xffe2b8, 0x2a1e16, 0.75], sun: [0xfff0cc, 1.5],
    ground: 0x55504a, court: null, tiers: [0, 0, 0, 0], build: buildWarehouse },
  { id: 'gym', name: 'Gimnasio del instituto', short: 'Gimnasio', bare: true, story: true, desc: 'Torneo interescolar: parqué, canastas y la clase animando', table: [0x2f6bd0, 0x1c3f80], banner: ['', '#000', '#fff'],
    sky: ['#e9dcc0', '#e9dcc0', '#e9dcc0'], fog: [0xe9dcc0, 25, 60], hemi: [0xfff4e0, 0x9a7a5a, 1.4], sun: [0xfff1d8, 1.8], ground: 0xd29a5e, court: null, tiers: [0, 0, 0, 0], build: buildGym },
  { id: 'club', name: 'Club Pong Ciudad', short: 'Club', bare: true, story: true, desc: 'El club del barrio: socios entrenando, trofeos y separadores azules', table: [0x2f6bd0, 0x1c3f80], banner: ['', '#000', '#fff'],
    sky: ['#dfe6ee', '#dfe6ee', '#dfe6ee'], fog: [0xdfe6ee, 25, 60], hemi: [0xffffff, 0x8a8f98, 1.35], sun: [0xffffff, 1.6], ground: 0x9b3b33, court: null, tiers: [0, 0, 0, 0], build: buildClub },
  { id: 'subway', name: 'Estación Plaza del Pong', short: 'Metro', bare: true, story: true, desc: 'Torneo urbano en el andén: azulejos, curiosos y el metro que pasa', table: [0x2f8f5b, 0x1f6b42], banner: ['', '#000', '#fff'],
    sky: ['#9a9a96', '#9a9a96', '#9a9a96'], fog: [0x8f8f8a, 20, 55], hemi: [0xf0f4ff, 0x55504a, 1.2], sun: [0xf4fbff, 1.4], ground: 0x9a9a96, court: null, tiers: [0, 0, 0, 0], build: buildSubway },
  { id: 'training', name: 'Centro de Alto Rendimiento', short: 'C. A. R.', bare: true, story: true, desc: 'Concentración de la selección: robot lanzapelotas, espejos y pizarra', table: [0x1f4fb8, 0x153a8a], banner: ['', '#000', '#fff'],
    sky: ['#f4f4f6', '#f4f4f6', '#f4f4f6'], fog: [0xf4f4f6, 25, 60], hemi: [0xffffff, 0xa0a4ad, 1.5], sun: [0xffffff, 1.8], ground: 0xd6d9de, court: null, tiers: [0, 0, 0, 0], build: buildTraining },
  { id: 'village', name: 'Villa Ponglímpica', short: 'Villa', bare: true, story: true, desc: 'La plaza de los atletas al anochecer, con banderas de todo el mundo', table: [0x1f4fb8, 0x153a8a], banner: ['', '#000', '#fff'],
    sky: ['#1b2a6b', '#6a4fa8', '#ff9f6a'], fog: [0x6a4fa8, 30, 90], hemi: [0xffe8d8, 0x4a3a6a, 1.25], sun: [0xffd2a8, 1.7], ground: 0xc8b8a2, court: null, tiers: [0, 0, 0, 0], build: buildVillage },
];
export const stageById = id => STAGES.find(s => s.id === id) || STAGES[0];
// 'random' → uno al azar (distinto del actual si se puede)
export function resolveStage(id, current) {
  if (id !== 'random') return stageById(id).id;
  const pool = STAGES.filter(s => s.id !== current && !s.story);
  return pick(pool).id;
}
// Libera geometrías/materiales/texturas propios del escenario (los compartidos llevan userData.keep)
export function disposeTree(root) {
  root.traverse(o => {
    if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) { if (m.userData.keep) continue; if (m.map) m.map.dispose(); m.dispose(); }
  });
}
