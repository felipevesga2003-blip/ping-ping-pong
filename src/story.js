// =============================================================
//  MODO HISTORIA — «La Gira Ponglímpica»: 11 sedes en un mapa,
//  cada una con su rival. Ganar desbloquea la siguiente; la
//  dificultad sube por etapas (Aficionado → Profesional → Leyenda).
// =============================================================
import { OUTFITS, DEFAULT_LOOK } from './character.js';
import { STAGES } from './stages.js';
import { P, save } from './progress.js';

const outfit = id => (OUTFITS.find(o => o.id === id) || OUTFITS[0]).look;
// diff: 0 Fácil · 1 Normal · 2 Difícil · 3 Pro
export const STORY = [
  { stage: 'hall',      diff: 0, target: 5,  bestOf: 1, reward: 10, rival: 'Nico Esquina',   look: 'grove',    color: '#2f6bd0', line: 'Aquí empieza todo. Te dejo sacar primero… por educación.' },
  { stage: 'beach',     diff: 0, target: 7,  bestOf: 1, reward: 12, rival: 'Kai Ola',        look: 'surfer',   color: '#00a6c8', line: 'Con esta brisa la bola hace cosas raras. A mí me encanta.' },
  { stage: 'favela',    diff: 1, target: 7,  bestOf: 1, reward: 14, rival: 'Rafa Morro',     look: 'vice',     color: '#f0a020', line: 'En el morro se juega con ritmo. ¿Bailas o miras?' },
  { stage: 'rooftop',   diff: 1, target: 11, bestOf: 1, reward: 16, rival: 'Agente 00-Pong', look: 'agent',    color: '#5a6170', line: 'Misión: borrarte de la mesa. Este mensaje se autodestruirá.' },
  { stage: 'polar',     diff: 1, target: 11, bestOf: 1, reward: 18, rival: 'Bjorn Escarcha', look: 'viking',   color: '#7fc4e8', line: 'A veinte bajo cero, el que duda se congela.' },
  { stage: 'sea',       diff: 2, target: 11, bestOf: 1, reward: 20, rival: 'Capitana Coral', look: 'pirate',   color: '#1f7a8c', line: 'Mi cortado te hundirá más hondo que un ancla.' },
  { stage: 'neon',      diff: 2, target: 11, bestOf: 1, reward: 22, rival: 'DJ Topspin',     look: 'dj',       color: '#d43bd1', line: 'Subo el tempo hasta que pierdas el compás.' },
  { stage: 'colosseum', diff: 2, target: 11, bestOf: 3, reward: 26, rival: 'Gran Tauro',     look: 'sumo',     color: '#b5432a', line: 'El César mira. Solo uno sale de la arena con la pala.' },
  { stage: 'moon',      diff: 3, target: 11, bestOf: 1, reward: 30, rival: 'Comandante Luna', look: 'ranger',  color: '#6b5bd6', line: 'Con un sexto de gravedad, mi liftado no baja nunca.' },
  { stage: 'hell',      diff: 3, target: 11, bestOf: 3, reward: 36, rival: 'Lucho Brasas',   look: 'punk',     color: '#d8261c', line: 'Aquí abajo hasta la red echa humo. ¿Sudas ya?' },
  { stage: 'olympic',   diff: 3, target: 11, bestOf: 3, reward: 60, rival: 'El Rey del Ping', look: 'king',    color: '#c9a227', line: 'Nadie me ha ganado en este estadio. Nadie.' },
];
export const TIERS = [
  { from: 0, to: 2, n: 'I', name: 'Aficionado', kana: 'しろうと' },
  { from: 3, to: 6, n: 'II', name: 'Profesional', kana: 'プロ' },
  { from: 7, to: 10, n: 'III', name: 'Leyenda', kana: 'でんせつ' },
];
const DIFF_NAMES = ['Fácil', 'Normal', 'Difícil', 'Pro'];
const stageOf = id => STAGES.find(s => s.id === id) || STAGES[0];
export const rivalLook = s => ({ ...DEFAULT_LOOK, ...outfit(s.look), name: s.rival, cpu: true, paddleColor: s.color, accent: s.color });

// ---------- progreso ----------
function prog() { if (!P.story || typeof P.story !== 'object') P.story = { stars: {} }; if (!P.story.stars) P.story.stars = {}; return P.story; }
export const starsOf = i => prog().stars[STORY[i].stage] || 0;
export const unlocked = i => i === 0 || starsOf(i - 1) > 0;
export const totalStars = () => STORY.reduce((a, _, i) => a + starsOf(i), 0);
export const cleared = () => STORY.filter((_, i) => starsOf(i) > 0).length;
export const nextStop = () => { const i = STORY.findIndex((_, k) => !starsOf(k)); return i < 0 ? STORY.length - 1 : i; };
// estrellas: ★ ganar · ★★ ganar por 4+ puntos en total · ★★★ por 8+ sin ceder un juego
export function starsFor(won, margin, lostGames) { return won ? 1 + (margin >= 4 ? 1 : 0) + (margin >= 8 && !lostGames ? 1 : 0) : 0; }
// guarda el resultado y devuelve las monedas ganadas y si es la primera vez
export function recordStory(i, stars) {
  const s = STORY[i], st = prog(), before = st.stars[s.stage] || 0;
  if (!stars) return { coins: 0, first: false, newStars: 0, unlockedNext: false };
  const first = !before, newStars = Math.max(0, stars - before);
  st.stars[s.stage] = Math.max(before, stars);
  const coins = (first ? s.reward : 3) + newStars * 3;
  save();
  return { coins, first, newStars, unlockedNext: first && i + 1 < STORY.length, champion: first && i === STORY.length - 1 };
}

// ---------- mapa ----------
// nodos sobre un tablero de 1100 × 760, en serpiente: → ← →
const POS = [[150, 150], [400, 120], [650, 160], [900, 130], [940, 380], [690, 410], [440, 370], [180, 410], [250, 640], [540, 660], [860, 620]];
function catmull(pts) {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return d;
}
// curvas de vuelta en los extremos
const WAY = [POS[0], POS[1], POS[2], POS[3], [1045, 250], POS[4], POS[5], POS[6], POS[7], [70, 530], POS[8], POS[9], POS[10]];
const segUntil = k => WAY.slice(0, WAY.indexOf(POS[k]) + 1);

const esc = t => String(t).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const starSvg = on => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg>`;

export function createStory({ onPlay, onClose, blip, playerColor }) {
  const root = document.getElementById('story');
  let sel = 0, open = false;

  function render() {
    const cur = nextStop(), last = cleared();
    const nodes = STORY.map((s, i) => {
      const st = stageOf(s.stage), lock = !unlocked(i), n = starsOf(i), [x, y] = POS[i], fin = i === STORY.length - 1;
      return `<button class="sm-node${lock ? ' lock' : ''}${n ? ' done' : ''}${i === cur && !n ? ' cur' : ''}${fin ? ' final' : ''}${i === sel ? ' sel' : ''}" data-i="${i}" style="left:${x / 11}%;top:${y / 7.6}%">
        <span class="sm-disc"><i style="background-image:url(assets/stages/${s.stage}.jpg)"></i>${lock ? '<svg class="sm-lock" viewBox="0 0 24 24"><path d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="5" y="11" width="14" height="10" rx="1.5"/></svg>' : ''}</span>
        <span class="sm-no">${fin ? 'FINAL' : String(i + 1).padStart(2, '0')}</span>
        <span class="sm-name">${esc(st.short || st.name)}</span>
        <span class="sm-stars">${[0, 1, 2].map(k => starSvg(k < n)).join('')}</span>
      </button>`;
    }).join('');
    const tiers = TIERS.map(t => { const [x, y] = POS[t.from]; return `<div class="sm-tier" style="left:${(x + 10) / 11}%;top:${(y - 132) / 7.6}%"><b>${t.n}</b><span>${t.name}</span><i>${t.kana}</i></div>`; }).join('');
    const [bx, by] = POS[Math.min(cur, STORY.length - 1)];
    root.innerHTML = `
      <div class="sm-board">
        <div class="sm-head"><span class="sheet-kicker">Modo historia · たび</span><h2 class="sheet-title">La Gira<br>Ponglímpica</h2>
          <div class="sm-tally"><b>${last}<small>/${STORY.length}</small></b><span>sedes</span><b>${totalStars()}<small>/${STORY.length * 3}</small></b><span>estrellas</span></div></div>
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
    const tier = TIERS.find(t => sel >= t.from && sel <= t.to);
    const fmt = `${s.bestOf > 1 ? 'Mejor de ' + s.bestOf : 'Un juego'} · a ${s.target}`;
    document.getElementById('smCard').innerHTML = `
      <div class="sm-c-top"><span>Sede ${String(sel + 1).padStart(2, '0')} / ${STORY.length}</span><span>${tier.n} · ${tier.name}</span></div>
      <div class="sm-c-img" style="background-image:url(assets/stages/${s.stage}.jpg)"><b>${esc(st.name)}</b></div>
      <div class="sm-rival">
        <svg class="bean" viewBox="0 0 120 150" style="color:${s.color}"><use href="#i-bean"/></svg>
        <div><span>Rival</span><b>${esc(s.rival)}</b></div>
      </div>
      <p class="sm-quote">${lock ? 'Gana la sede anterior para conocer a este rival.' : '«' + esc(s.line) + '»'}</p>
      <div class="facts sm-facts">
        <div><span>Nivel</span><b>${DIFF_NAMES[s.diff]} <i class="meter">${[0, 1, 2, 3].map(k => `<i class="${k <= s.diff ? 'on' : ''}"></i>`).join('')}</i></b></div>
        <div><span>Formato</span><b>${fmt}</b></div>
        <div><span>Premio</span><b>${n ? '+3 · +3 por estrella nueva' : '+' + s.reward + ' la primera vez'}</b></div>
      </div>
      <div class="sm-goal">${[1, 2, 3].map(k => `<span class="${k <= n ? 'on' : ''}">${starSvg(k <= n)}${['Ganar', 'Por 4+ puntos', 'Por 8+ sin ceder juego'][k - 1]}</span>`).join('')}</div>
      <div class="btn-stack">
        <button class="mbtn primary" id="smGo" ${lock ? 'disabled' : ''}><span>${lock ? 'Bloqueada' : n ? 'Volver a jugar' : '¡A jugar!'}</span><kbd>Enter</kbd></button>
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
  function go() { if (!unlocked(sel)) return; close(true); onPlay(sel, STORY[sel]); }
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
