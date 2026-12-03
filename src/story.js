// =============================================================
//  MODO HISTORIA — «De la calle al oro»
//  Un chaval que juega con la vieja pala de su abuelo en el parque
//  sube, sede a sede, hasta la final de los Juegos Ponglímpicos.
//  Tres capítulos, 13 partidos (2 de dobles con su amigo Kai),
//  diálogos tipo cómic antes de cada partido y un final.
// =============================================================
import * as THREE from 'three';
import { OUTFITS, DEFAULT_LOOK, createCharacter } from './character.js';
import { STAGES } from './stages.js';
import { P, save } from './progress.js';

const outfit = id => (OUTFITS.find(o => o.id === id) || OUTFITS[0]).look;
const R = (name, look, color, extra = {}) => ({ ...DEFAULT_LOOK, ...outfit(look), name, cpu: true, paddleColor: color, accent: color, ...extra });

// ---------- reparto ----------
// el protagonista estrena equipación en cada capítulo (pala, piel y nombre son los del jugador)
const PROTA = [
  { shirt: 'tee', shirtColor: '#F2EADB', accent: '#E8301F', pants: 'shorts', pantsColor: '#2b2b33', hat: 'band', hatColor: '#E8301F', glasses: 'none', face: 'none', neck: 'none', back: 'none', shoes: '#E8301F', gloves: null },
  { shirt: 'track', shirtColor: '#E8301F', accent: '#FFC629', pants: 'long', pantsColor: '#111111', hat: 'band', hatColor: '#FFC629', glasses: 'none', face: 'none', neck: 'none', back: 'none', shoes: '#ffffff', gloves: null },
  { shirt: 'jersey', shirtColor: '#ffffff', accent: '#E8301F', pants: 'shorts', pantsColor: '#E8301F', hat: 'hachimaki', hatColor: '#E8301F', glasses: 'none', face: 'none', neck: 'none', back: 'none', shoes: '#ffffff', gloves: null },
];
export const protaLook = (base, chapter) => ({ ...base, ...PROTA[Math.max(0, Math.min(2, chapter))] });
const KAI = R('Kai', 'surfer', '#00a6c8');
const TONO = R('Toño', 'grove', '#2fbf71');

export const CHAPTERS = [
  { n: 'I', name: 'El barrio', kana: 'まち', from: 0, to: 3 },
  { n: 'II', name: 'El circuito', kana: 'たび', from: 4, to: 8 },
  { n: 'III', name: 'Los Juegos', kana: 'ゆめ', from: 9, to: 12 },
];
export const chapterOf = i => CHAPTERS.findIndex(c => i >= c.from && i <= c.to);

// líneas: [quién, texto, pose?, onomatopeya?] · quién: p = tú, k = Kai, r / r2 = rivales, t = Toño, n = narrador
// diff: 0 Fácil · 1 Normal · 2 Difícil · 3 Pro · la mayoría de sedes son exclusivas de la historia
export const STORY = [
  // ---------- I · EL BARRIO ----------
  { id: 'park', stage: 'park', diff: 0, target: 5, bestOf: 1, reward: 10, rival: TONO,
    intro: [['n', 'Todas las tardes, en el parque del barrio, había una mesa de ping pong desconchada…'],
      ['r', '¿Esa pala? Parece del siglo pasado.', 'laugh'],
      ['p', 'Era de mi abuelo. Y todavía muerde.', 'taunt'],
      ['r', 'A 5 puntos. Si me ganas, te cuento dónde se juega de verdad.', 'idle']] },
  { id: 'warehouse', stage: 'warehouse', diff: 0, target: 7, bestOf: 1, reward: 12, rival: R('La Sombra', 'shinobi', '#5a6170'),
    intro: [['n', 'Toño cumplió: una bodega abandonada al final de las vías. Sin juez. Sin público.'],
      ['r', 'Aquí abajo nadie aplaude. Solo cuenta quién se queda de pie.', 'idle', 'ゴゴゴ'],
      ['p', 'Mejor. Así nadie te verá perder.', 'taunt']] },
  { id: 'gym', stage: 'gym', diff: 1, target: 7, bestOf: 1, reward: 13, rival: R('Leo Pupitre', 'scientist', '#2f6bd0'),
    intro: [['n', 'Torneo interescolar. Media clase en la grada. Y el profe de gimnasia de árbitro.'],
      ['r', 'He calculado tus ángulos. Tu revés tiene un 34 % de fallo.', 'idle'],
      ['p', '¿Y has calculado lo que pasa si te lo tiro al cuerpo?', 'taunt', 'ニヤ']] },
  { id: 'beach', stage: 'beach', diff: 1, target: 7, bestOf: 1, reward: 14, rival: KAI,
    intro: [['n', 'Primer torneo abierto: la Copa Playa. Con gradas de verdad. Con gente de fuera.'],
      ['r', '¡Eh, novato! Relaja los hombros, que se te nota el temblor.', 'laugh'],
      ['p', 'No tiemblo. Es… la brisa.', 'sad'],
      ['r', 'Ja. Me caes bien. Pero no te voy a regalar ni un punto.', 'happy']],
    outro: [['k', 'Nadie me había devuelto así el cortado. Nadie.', 'sad'],
      ['p', 'Tú tampoco juegas nada mal.', 'happy'],
      ['k', 'El mes que viene hay dobles en el morro. ¿Hacemos equipo, socio?', 'love', 'ドキ']] },
  // ---------- II · EL CIRCUITO ----------
  { id: 'favela', stage: 'favela', diff: 1, target: 7, bestOf: 1, reward: 16, doubles: true, rival: R('Rafa Morro', 'vice', '#f0a020'), rival2: R('Duda Morro', 'vice', '#ff5fb2'),
    intro: [['r', '¡Los hermanos Morro nunca han perdido en casa!', 'taunt'],
      ['k', 'Siempre hay una primera vez, ¿verdad, socio?', 'laugh'],
      ['p', 'Tú cubre la derecha. Yo me encargo del resto.', 'swing', 'ドン']] },
  { id: 'club', stage: 'club', diff: 1, target: 11, bestOf: 1, reward: 18, rival: R('Maestro Ramiro', 'wizard', '#1d3f7a'),
    intro: [['n', 'El Club Pong Ciudad. Sesenta años de trofeos. Para entrar en el equipo, hay que ganar al socio más viejo.'],
      ['r', 'Llevo cuarenta años en esta mesa, chaval. He visto mil palas como la tuya.', 'idle'],
      ['p', '¿Y alguna ganó aquí?', 'taunt'],
      ['r', 'Una. La de tu abuelo.', 'happy', 'ドキ']] },
  { id: 'subway', stage: 'subway', diff: 2, target: 11, bestOf: 1, reward: 20, rival: R('Kenji Exprés', 'ninja', '#E8301F'),
    intro: [['n', 'Torneo urbano en la estación cerrada. El metro sigue pasando cada pocos minutos.'],
      ['r', 'Cuando pase el tren no vas a oír ni la bola.', 'taunt', 'ゴォォ'],
      ['p', 'No me hace falta oírla. Solo verla.', 'idle']] },
  { id: 'neon', stage: 'neon', diff: 2, target: 11, bestOf: 1, reward: 22, doubles: true, rival: R('DJ Topspin', 'dj', '#d43bd1'), rival2: R('MC Slice', 'punk', '#7bdff2'),
    intro: [['n', 'Exhibición nocturna en la discoteca: el ganador entra en la lista de la selección.'],
      ['k', 'Si ganamos esta, nos llaman de la selección. ¡A los dos!', 'happy'],
      ['r', 'Subo el tempo hasta que perdáis el compás.', 'taunt', 'ズン'],
      ['p', 'Kai, ¿bailamos?', 'laugh']] },
  { id: 'rooftop', stage: 'rooftop', diff: 2, target: 11, bestOf: 1, reward: 24, rival: R('Agente 00-Pong', 'agent', '#5a6170'),
    intro: [['n', 'Última prueba de selección, en la azotea del patrocinador. Mira medio país.'],
      ['r', 'Llevo tres torneos estudiándote. Conozco todos tus golpes.', 'idle'],
      ['p', '¿Y el que todavía no he inventado?', 'taunt', 'ニヤ']] },
  // ---------- III · LOS JUEGOS ----------
  { id: 'training', stage: 'training', diff: 2, target: 11, bestOf: 3, reward: 30, rival: R('Bjorn Escarcha', 'viking', '#7fc4e8'),
    intro: [['n', 'Concentración de la selección. Solo hay una plaza para los individuales de los Juegos.'],
      ['r', 'Soy el capitán desde hace seis años. La plaza es mía.', 'angry'],
      ['p', 'Pues defiéndela en la mesa, capitán.', 'swing', 'ドン']] },
  { id: 'village', stage: 'village', diff: 3, target: 11, bestOf: 1, reward: 34, rival: R('Lucho Brasas', 'saiyan', '#d8261c'),
    intro: [['n', 'Villa Ponglímpica. Banderas de todo el mundo. Un partido de exhibición para abrir los Juegos.'],
      ['r', 'En mi país me llaman «el Volcán». Ahora verás por qué.', 'laugh'],
      ['p', 'En mi barrio me llamaban «el de la pala vieja».', 'happy']] },
  { id: 'hall', stage: 'hall', diff: 3, target: 11, bestOf: 3, reward: 44, rival: R('Mei Relámpago', 'karateka', '#2f6bd0'),
    intro: [['n', 'Juegos Ponglímpicos. Semifinal. El pabellón contiene la respiración.'],
      ['r', 'Nadie llega tan lejos con una pala tan vieja.', 'idle'],
      ['p', 'Ha ganado en un parque, en una bodega y en el metro.', 'taunt', 'キラ'],
      ['r', 'Entonces será un honor romperle la racha.', 'swing']] },
  { id: 'olympic', stage: 'olympic', diff: 3, target: 11, bestOf: 3, reward: 60, rival: R('El Rey del Ping', 'king', '#c9a227'),
    intro: [['n', 'La final. Ochenta mil personas en el Estadio Ponglímpico.'],
      ['r', 'Del parque a mi final. Conmovedor.', 'laugh'],
      ['p', 'Toño, la bodega, Kai… Todos vienen conmigo a esta mesa.', 'idle'],
      ['r', 'Pues que miren bien. Hoy verán a un campeón de verdad.', 'taunt', 'ゴゴゴ']],
    outro: [['k', '¡ORO! ¡Del parque al oro, socio!', 'happy', 'ワーッ'],
      ['t', '¡Yo le enseñé todo! …Bueno, casi nada.', 'laugh'],
      ['p', 'Mañana… ¿partido en el parque?', 'happy']], outroCast: { left: ['p', 'k'], right: ['t'] } },
];
const DIFF_NAMES = ['Fácil', 'Normal', 'Difícil', 'Pro'];
const stageOf = id => STAGES.find(s => s.id === id) || STAGES[0];
export const castOf = (s, playerLook, ch) => ({ p: protaLook(playerLook, ch), k: KAI, t: TONO, r: s.rival, r2: s.rival2 });

// ---------- progreso ----------
function prog() { if (!P.saga || typeof P.saga !== 'object') P.saga = { stars: {} }; if (!P.saga.stars) P.saga.stars = {}; return P.saga; }
export const starsOf = i => prog().stars[STORY[i].id] || 0;
export const unlocked = i => i === 0 || starsOf(i - 1) > 0;
export const totalStars = () => STORY.reduce((a, _, i) => a + starsOf(i), 0);
export const cleared = () => STORY.filter((_, i) => starsOf(i) > 0).length;
export const nextStop = () => { const i = STORY.findIndex((_, k) => !starsOf(k)); return i < 0 ? STORY.length - 1 : i; };
// estrellas: ★ ganar · ★★ ganar por 4+ puntos en total · ★★★ por 8+ sin ceder un juego
export function starsFor(won, margin, lostGames) { return won ? 1 + (margin >= 4 ? 1 : 0) + (margin >= 8 && !lostGames ? 1 : 0) : 0; }
export function recordStory(i, stars) {
  const s = STORY[i], st = prog(), before = st.stars[s.id] || 0;
  if (!stars) return { coins: 0, first: false, newStars: 0, unlockedNext: false };
  const first = !before, newStars = Math.max(0, stars - before);
  st.stars[s.id] = Math.max(before, stars);
  const coins = (first ? s.reward : 3) + newStars * 3;
  save();
  return { coins, first, newStars, unlockedNext: first && i + 1 < STORY.length, champion: first && i === STORY.length - 1 };
}

// ---------- retratos 3D para las viñetas ----------
// se renderiza cada personaje con su pose en un lienzo propio y se guarda como imagen
let pr = null;
const portraitCache = new Map();
function portrait(look, pose, face) {
  const key = JSON.stringify(look) + pose + face;
  if (portraitCache.has(key)) return portraitCache.get(key);
  if (!pr) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.setSize(420, 560, false); r.setClearColor(0, 0); r.outputColorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0xd9c9ad, 1.9));
    const dl = new THREE.DirectionalLight(0xffffff, 1.7); dl.position.set(2, 4, 5); sc.add(dl);
    const cam = new THREE.PerspectiveCamera(24, 420 / 560, 0.1, 30); cam.position.set(0, 0.95, 4.1); cam.lookAt(0, 0.68, 0);
    pr = { r, sc, cam };
  }
  const v = createCharacter(look, { rotationY: face * 0.55 });
  pr.sc.add(v.root);
  const c = { idx: 1, team: 1, sign: -1, hand: -1, x: 0, z: 0, vx: 0, vz: 0, swing: 0, swingType: 'top', charging: false, charge: 0, celebrate: 0, mood: 0, emote: null, focus: false, backhand: false };
  const E = { laugh: 'laugh', taunt: 'taunt', sad: 'cry', angry: 'angry', love: 'love', happy: 'dance' };
  if (pose === 'happy') { c.celebrate = 1.6; c.mood = 1; }
  if (pose === 'sad') c.mood = -1;
  if (E[pose]) c.emote = { id: E[pose], t: 1.2, dur: 1.6 };
  const tgt = new THREE.Vector3(face * -2, 1.0, 6);
  for (let k = 0; k < 24; k++) { if (pose === 'swing' && k === 18) { c.swing = 0.28; c.swingType = 'top'; } v.sync(c, 0.033, tgt, k * 0.033); }
  pr.r.render(pr.sc, pr.cam);
  const url = pr.r.domElement.toDataURL('image/png');
  pr.sc.remove(v.root); v.dispose();
  portraitCache.set(key, url);
  return url;
}

// ---------- viñetas (cómic antes / después del partido) ----------
const esc = t => String(t).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
export function playComic({ stage, kicker, lines, cast, left, right, onDone, blip }) {
  const root = document.getElementById('comic');
  const sides = { left, right };
  let k = -1, done = false;
  const figs = {};
  root.innerHTML = `<div class="cm-panel"><div class="cm-bg" style="background-image:url(assets/stages/${stage}.jpg)"></div>
      <div class="cm-rays"></div>
      <div class="cm-cast">${['left', 'right'].map(sd => sides[sd].map((who, j) => `<img class="cm-fig ${sd} n${j}" data-who="${who}" alt="">`).join('')).join('')}</div>
      <div class="cm-cap" id="cmCap"><b>${esc(kicker)}</b></div>
      <div class="cm-bub" id="cmBub"></div>
      <div class="cm-sfx" id="cmSfx"></div>
    </div>
    <div class="cm-foot"><span>Clic para continuar</span><i id="cmDots"></i><button class="cm-skip" id="cmSkip">Saltar <kbd>Esc</kbd></button></div>`;
  root.querySelectorAll('.cm-fig').forEach(img => { figs[img.dataset.who] = img; const sd = img.classList.contains('left') ? 1 : -1; img.src = portrait(cast[img.dataset.who], 'idle', sd); });
  root.classList.remove('hidden');
  const name = who => (who === 'p' ? cast.p.name : cast[who] ? cast[who].name : '');
  function next() {
    if (done) return;
    k++;
    if (k >= lines.length) return finish();
    blip && blip();
    const [who, text, pose = 'idle', sfx] = lines[k];
    root.querySelector('#cmDots').innerHTML = lines.map((_, j) => `<b class="${j <= k ? 'on' : ''}"></b>`).join('');
    const bub = root.querySelector('#cmBub'), sfxEl = root.querySelector('#cmSfx'), cap = root.querySelector('#cmCap');
    Object.entries(figs).forEach(([w, img]) => img.classList.toggle('talk', w === who));
    cap.classList.toggle('mini', who !== 'n');
    if (who === 'n') {
      cap.innerHTML = `<b>${esc(kicker)}</b><span>${esc(text)}</span>`; cap.classList.remove('cm-new'); void cap.offsetWidth; cap.classList.add('cm-new');
      bub.className = 'cm-bub';
    } else {
      const img = figs[who], sd = img && img.classList.contains('left') ? 1 : -1;
      if (img) img.src = portrait(cast[who], pose, sd);
      const leftSide = left.includes(who), slot = Math.max(0, (leftSide ? left : right).indexOf(who));
      bub.className = `cm-bub on ${leftSide ? 'l' : 'r'} s${slot}`;
      bub.innerHTML = `<em>${esc(name(who))}</em>${esc(text)}`;
      bub.style.animation = 'none'; void bub.offsetWidth; bub.style.animation = '';
    }
    sfxEl.textContent = sfx || ''; sfxEl.className = 'cm-sfx' + (sfx ? ' on ' + (left.includes(who) ? 'l' : 'r') : '');
  }
  function finish() {
    if (done) return; done = true;
    root.classList.add('hidden'); root.innerHTML = '';
    removeEventListener('keydown', onKey, true);
    onDone();
  }
  function onKey(e) {
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(); }
    else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); next(); }
  }
  addEventListener('keydown', onKey, true);
  root.onclick = e => { if (e.target.closest('#cmSkip')) finish(); else next(); };
  next();
  return { isOpen: () => !done, next, finish };
}

// ---------- mapa ----------
// 13 paradas sobre un tablero de 1100 × 760, en serpiente: → ← →
const POS = [[110, 150], [320, 120], [530, 160], [740, 125], [950, 165], [900, 400], [660, 425], [420, 385], [170, 420], [200, 650], [440, 675], [680, 640], [920, 620]];
function catmull(pts) {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return d;
}
const WAY = [...POS.slice(0, 5), [1060, 290], ...POS.slice(5, 9), [60, 540], ...POS.slice(9)];
const segUntil = k => WAY.slice(0, WAY.indexOf(POS[k]) + 1);
const starSvg = on => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg>`;
const bean = col => `<svg class="bean" viewBox="0 0 120 150" style="color:${col}"><use href="#i-bean"/></svg>`;

export function createStory({ onPlay, onClose, blip, playerColor }) {
  const root = document.getElementById('story');
  let sel = 0, open = false;

  function render() {
    const cur = nextStop(), last = cleared();
    const nodes = STORY.map((s, i) => {
      const st = stageOf(s.stage), lock = !unlocked(i), n = starsOf(i), [x, y] = POS[i], fin = i === STORY.length - 1;
      return `<button class="sm-node${lock ? ' lock' : ''}${n ? ' done' : ''}${i === cur && !n ? ' cur' : ''}${fin ? ' final' : ''}${i === sel ? ' sel' : ''}${s.doubles ? ' duo' : ''}" data-i="${i}" style="left:${x / 11}%;top:${y / 7.6}%">
        <span class="sm-disc"><i style="background-image:url(assets/stages/${s.stage}.jpg)"></i>${lock ? '<svg class="sm-lock" viewBox="0 0 24 24"><path d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="5" y="11" width="14" height="10" rx="1.5"/></svg>' : ''}</span>
        <span class="sm-no">${fin ? 'FINAL' : String(i + 1).padStart(2, '0')}</span>
        ${s.doubles ? '<span class="sm-duo">2 × 2</span>' : ''}
        <span class="sm-name">${esc(st.short || st.name)}</span>
        <span class="sm-stars">${[0, 1, 2].map(k => starSvg(k < n)).join('')}</span>
      </button>`;
    }).join('');
    const tiers = CHAPTERS.map(t => { const [x, y] = POS[t.from]; return `<div class="sm-tier" style="left:${(x + 30) / 11}%;top:${(y - 128) / 7.6}%"><b>${t.n}</b><span>${t.name}</span><i>${t.kana}</i></div>`; }).join('');
    const [bx, by] = POS[Math.min(cur, STORY.length - 1)];
    root.innerHTML = `
      <div class="sm-board">
        <div class="sm-head"><span class="sheet-kicker">Modo historia · ものがたり</span><h2 class="sheet-title">Del parque<br>al oro</h2>
          <div class="sm-tally"><b>${last}<small>/${STORY.length}</small></b><span>partidos</span><b>${totalStars()}<small>/${STORY.length * 3}</small></b><span>estrellas</span></div></div>
        <div class="sm-map">
          <svg class="sm-path" viewBox="0 0 1100 760" preserveAspectRatio="none">
            <path d="${catmull(WAY)}" class="sm-road"/>
            <path d="${catmull(WAY)}" class="sm-dash"/>
            ${last ? `<path d="${catmull(segUntil(Math.min(last, STORY.length - 1)))}" class="sm-done"/>` : ''}
          </svg>
          ${tiers}${nodes}
          <svg class="sm-me" viewBox="0 0 120 150" style="left:${bx / 11}%;top:${by / 7.6}%;color:${playerColor()}"><use href="#i-bean"/></svg>
        </div>
      </div>
      <aside class="sm-card" id="smCard"></aside>`;
    card();
  }
  function card() {
    const s = STORY[sel], st = stageOf(s.stage), lock = !unlocked(sel), n = starsOf(sel);
    const ch = CHAPTERS[chapterOf(sel)];
    const fmt = `${s.bestOf > 1 ? 'Mejor de ' + s.bestOf : 'Un juego'} · a ${s.target}`;
    const rivals = s.doubles ? `${esc(s.rival.name)} <small>y</small> ${esc(s.rival2.name)}` : esc(s.rival.name);
    const line = (s.intro.find(l => l[0] === 'r') || s.intro[0])[1];
    document.getElementById('smCard').innerHTML = `
      <div class="sm-c-top"><span>Partido ${String(sel + 1).padStart(2, '0')} / ${STORY.length}</span><span>Cap. ${ch.n} · ${ch.name}</span></div>
      <div class="sm-c-img" style="background-image:url(assets/stages/${s.stage}.jpg)"><b>${esc(st.name)}</b>${s.doubles ? '<em>Dobles · con Kai</em>' : ''}</div>
      <div class="sm-rival">
        <span class="sm-beans">${bean(s.rival.shirtColor || s.rival.accent)}${s.doubles ? bean(s.rival2.shirtColor || s.rival2.accent) : ''}</span>
        <div><span>${s.doubles ? 'Rivales' : 'Rival'}</span><b>${lock ? '???' : rivals}</b></div>
      </div>
      <p class="sm-quote">${lock ? 'Gana el partido anterior para seguir la historia.' : '«' + esc(line) + '»'}</p>
      <div class="facts sm-facts">
        <div><span>Nivel</span><b>${DIFF_NAMES[s.diff]} <i class="meter">${[0, 1, 2, 3].map(k => `<i class="${k <= s.diff ? 'on' : ''}"></i>`).join('')}</i></b></div>
        <div><span>Formato</span><b>${fmt}</b></div>
        <div><span>Premio</span><b>${n ? '+3 · +3 por estrella nueva' : '+' + s.reward + ' la primera vez'}</b></div>
      </div>
      <div class="sm-goal">${[1, 2, 3].map(k => `<span class="${k <= n ? 'on' : ''}">${starSvg(k <= n)}${['Ganar', 'Por 4+ puntos', 'Por 8+ sin ceder juego'][k - 1]}</span>`).join('')}</div>
      <div class="btn-stack">
        <button class="mbtn primary" id="smGo" ${lock ? 'disabled' : ''}><span>${lock ? 'Bloqueado' : n ? 'Volver a jugar' : '¡A jugar!'}</span><kbd>Enter</kbd></button>
        <button class="mbtn" id="smBack"><span>Volver</span><kbd>Esc</kbd></button>
      </div>`;
    document.getElementById('smGo').onclick = go;
    document.getElementById('smBack').onclick = close;
  }
  function pick(i) {
    if (i < 0 || i >= STORY.length || i === sel) return;
    sel = i; blip();
    root.querySelectorAll('.sm-node').forEach(b => b.classList.toggle('sel', +b.dataset.i === sel));
    card();
  }
  function go() { if (!unlocked(sel)) return; close(true); onPlay(sel); }
  function close(silent) { if (!open) return; open = false; root.classList.add('hidden'); if (silent !== true) onClose(); }
  root.addEventListener('click', e => {
    const b = e.target.closest('.sm-node'); if (!b) return;
    const i = +b.dataset.i;
    if (i === sel && unlocked(i) && e.detail >= 2) go(); else pick(i);
  });
  return {
    open(i) { sel = i ?? nextStop(); open = true; render(); root.classList.remove('hidden'); },
    close,
    isOpen: () => open,
    key(code) {
      if (code === 'ArrowRight' || code === 'KeyD' || code === 'ArrowDown' || code === 'KeyS') pick(sel + 1);
      else if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowUp' || code === 'KeyW') pick(sel - 1);
      else if (code === 'Enter' || code === 'Space') go();
      else if (code === 'Escape') close();
    },
  };
}
