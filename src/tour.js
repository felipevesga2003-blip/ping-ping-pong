// =============================================================
//  TORNEOS — cuadro de 8 a eliminación directa (cuartos, semis y
//  final). Tres copas con dificultad creciente; los partidos entre
//  CPU se resuelven solos. El torneo en curso queda guardado.
// =============================================================
import { STAGES } from './stages.js';
import { randomCpuLook } from './character.js';
import { P, save } from './progress.js';

export const CUPS = {
  bronze: { name: 'Copa Bronce', kana: 'どう', color: '#c98a4b', diffs: [0, 1, 1], target: [7, 7, 11], bestOf: [1, 1, 1], prize: [2, 5, 10, 25] },
  silver: { name: 'Copa Plata', kana: 'ぎん', color: '#aab3bf', diffs: [1, 2, 2], target: [7, 11, 11], bestOf: [1, 1, 3], prize: [3, 8, 15, 40] },
  gold: { name: 'Copa Oro', kana: 'きん', color: '#e8b931', diffs: [2, 3, 3], target: [11, 11, 11], bestOf: [1, 3, 3], prize: [5, 12, 25, 70] },
};
export const ROUNDS = ['Cuartos', 'Semifinal', 'Final'];
const DIFF_NAMES = ['Fácil', 'Normal', 'Difícil', 'Pro'];

export const tour = () => (P.tour && !P.tour.done ? P.tour : null);
export const trophies = () => P.trophies || (P.trophies = { bronze: 0, silver: 0, gold: 0 });

// nuevo torneo: tú (índice 0) + 7 rivales; sede de la copa para cuartos y semis, final en el Pabellón
export function newTour(cup) {
  const names = [], players = [{ me: true }];
  for (let i = 0; i < 7; i++) { const l = randomCpuLook(names); names.push(l.name); players.push({ look: l }); }
  const venues = STAGES.filter(s => !s.story && s.id !== 'hall');
  const venue = venues[Math.floor(Math.random() * venues.length)].id;
  P.tour = { cup, players, venue, round: 0, done: false, result: null, matches: [[0, 1], [2, 3], [4, 5], [6, 7]].map(([a, b]) => ({ a, b, w: -1, sa: 0, sb: 0 })), r1: [], r2: [] };
  save();
  return P.tour;
}
export const stageFor = (t, round) => (round === 2 ? 'hall' : t.venue);
export function matchSpec(t) {
  const c = CUPS[t.cup], r = t.round, m = roundMatches(t, r)[0];
  return { round: r, opp: m.a === 0 ? m.b : m.a, diff: c.diffs[r], target: c.target[r], bestOf: c.bestOf[r], stage: stageFor(t, r) };
}
export const roundMatches = (t, r) => (r === 0 ? t.matches : r === 1 ? t.r1 : t.r2);
// marcador verosímil para un partido entre CPU
function fakeScore(target) { const lose = Math.floor(Math.random() * (target - 2)); return [Math.max(target, lose + 2), lose]; }
function simulate(t, r) {
  for (const m of roundMatches(t, r)) {
    if (m.w >= 0) continue;
    const [hi, lo] = fakeScore(CUPS[t.cup].target[r]);
    if (Math.random() < 0.5) Object.assign(m, { w: m.a, sa: hi, sb: lo }); else Object.assign(m, { w: m.b, sa: lo, sb: hi });
  }
}
function nextRound(t, r) {
  const prev = roundMatches(t, r), list = [];
  for (let i = 0; i < prev.length; i += 2) list.push({ a: prev[i].w, b: prev[i + 1].w, w: -1, sa: 0, sb: 0 });
  if (r === 0) t.r1 = list; else t.r2 = list;
}
// resultado de mi partido; devuelve { prize, champion, eliminated, roundName }
export function reportMatch(won, myScore, oppScore) {
  const t = tour(); if (!t) return null;
  const r = t.round, c = CUPS[t.cup], m = roundMatches(t, r)[0];
  const meA = m.a === 0;
  Object.assign(m, { w: won ? 0 : (meA ? m.b : m.a), sa: meA ? myScore : oppScore, sb: meA ? oppScore : myScore });
  simulate(t, r);
  const out = { roundName: ROUNDS[r], prize: 0, champion: false, eliminated: false };
  if (!won) { out.eliminated = true; out.prize = c.prize[r]; t.done = true; t.result = r; }
  else if (r === 2) { out.champion = true; out.prize = c.prize[3]; t.done = true; t.result = 3; trophies()[t.cup]++; }
  else { nextRound(t, r); t.round = r + 1; }
  if (t.done) { P.coins += out.prize; P.earned = (P.earned || 0) + out.prize; P.lastTour = JSON.parse(JSON.stringify(t)); }
  save();
  return out;
}
export function abandonTour() { if (P.tour) { P.tour.done = true; P.tour.result = -1; save(); } }

// ---------- cuadro (pantalla completa) ----------
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function createTourScreen({ onPlay, onClose, blip, me }) {
  const root = document.getElementById('tour');
  let open = false;
  const pName = (t, i) => (i < 0 ? '—' : i === 0 ? me().name || 'Tú' : t.players[i].look.name);
  const pCol = (t, i) => (i < 0 ? '#d8cfbf' : i === 0 ? me().shirtColor : t.players[i].look.shirtColor || '#999');
  function row(t, m, side) {
    const i = side === 'a' ? m.a : m.b, sc = side === 'a' ? m.sa : m.sb, played = m.w >= 0;
    const cls = [i === 0 ? 'me' : '', played && m.w === i ? 'win' : '', played && m.w !== i ? 'out' : ''].join(' ');
    return `<div class="bk-p ${cls}"><svg class="bean" viewBox="0 0 120 150" style="color:${pCol(t, i)}"><use href="#i-bean"/></svg><span>${esc(pName(t, i))}</span><b>${played ? sc : ''}</b></div>`;
  }
  const box = (t, m) => (m ? `<div class="bk-m${m.a === 0 || m.b === 0 ? ' mine' : ''}">${row(t, m, 'a')}${row(t, m, 'b')}</div>` : `<div class="bk-m empty"><div class="bk-p"><span>—</span></div><div class="bk-p"><span>—</span></div></div>`);
  function render() {
    const t = P.tour; if (!t) return;
    const c = CUPS[t.cup], last = t.done;
    const champ = t.r2[0] && t.r2[0].w >= 0 ? t.r2[0].w : -1;
    const spec = !last ? matchSpec(t) : null;
    const stName = id => (STAGES.find(s => s.id === id) || {}).name || id;
    const status = last ? (t.result === 3 ? '¡Campeón!' : t.result === -1 ? 'Abandonado' : 'Eliminado en ' + ROUNDS[t.result].toLowerCase()) : ROUNDS[t.round];
    root.innerHTML = `
      <div class="tr-board">
        <div class="tr-head"><h2 class="sheet-title">${c.name}</h2><span class="tr-kana" style="color:${c.color}">${c.kana}</span><div class="tr-status">${status}</div></div>
        <div class="bk">
          <div class="bk-col"><em>Cuartos</em><div class="bk-pair">${box(t, t.matches[0])}${box(t, t.matches[1])}</div><div class="bk-pair">${box(t, t.matches[2])}${box(t, t.matches[3])}</div></div>
          <div class="bk-col"><em>Semifinal</em><div class="bk-pair full">${box(t, t.r1[0])}${box(t, t.r1[1])}</div></div>
          <div class="bk-col"><em>Final</em><div class="bk-single">${box(t, t.r2[0])}</div></div>
          <div class="bk-col champ"><em>Campeón</em><div class="bk-trophy${champ >= 0 ? ' on' : ''}" style="--cup:${c.color}">
            <svg viewBox="0 0 64 64"><path d="M18 8h28v10c0 10-6 17-14 17S18 28 18 18z"/><path d="M18 12H8c0 9 5 13 11 13M46 12h10c0 9-5 13-11 13" fill="none"/><path d="M28 35h8v9h-8zM20 52h24v6H20zM24 44h16v8H24z"/></svg>
            <b>${champ >= 0 ? esc(pName(t, champ)) : '?'}</b></div></div>
        </div>
      </div>
      <aside class="tr-card">
        ${spec ? `<div class="sm-c-top"><span>${ROUNDS[spec.round]}</span><span>${DIFF_NAMES[spec.diff]}</span></div>
          <div class="sm-c-img" style="background-image:url(assets/stages/${spec.stage}.jpg)"><b>${esc(stName(spec.stage))}</b></div>
          <div class="sm-rival"><span class="sm-beans"><svg class="bean" viewBox="0 0 120 150" style="color:${pCol(t, spec.opp)}"><use href="#i-bean"/></svg></span><div><span>Rival</span><b>${esc(pName(t, spec.opp))}</b></div></div>
          <div class="facts sm-facts"><div><span>Formato</span><b>${spec.bestOf > 1 ? 'Mejor de ' + spec.bestOf : 'Un juego'} · a ${spec.target}</b></div><div><span>Si ganas</span><b>${spec.round === 2 ? 'Trofeo + ' + c.prize[3] : ROUNDS[spec.round + 1]}</b></div><div><span>Si pierdes</span><b>+${c.prize[spec.round]} Pongcoins</b></div></div>
          <div class="btn-stack"><button class="mbtn primary" id="trGo"><span>¡A jugar!</span><kbd>Enter</kbd></button><button class="mbtn" id="trBack"><span>Volver</span><kbd>Esc</kbd></button><button class="tr-quit" id="trQuit">Abandonar torneo</button></div>`
        : `<div class="sm-c-top"><span>${c.name}</span><span>Final</span></div>
          <div class="tr-end">${t.result === 3 ? `<b>¡${c.name} para ti!</b><span>+${c.prize[3]} Pongcoins y un trofeo en tu vitrina</span>` : t.result === -1 ? '<b>Torneo abandonado</b><span>Sin premio</span>' : `<b>Fuera en ${ROUNDS[t.result].toLowerCase()}</b><span>+${c.prize[t.result]} Pongcoins por llegar hasta aquí</span>`}</div>
          <div class="btn-stack"><button class="mbtn primary" id="trBack"><span>Volver</span><kbd>Esc</kbd></button></div>`}
      </aside>`;
    const go = document.getElementById('trGo'); if (go) go.onclick = () => { close(true); onPlay(); };
    document.getElementById('trBack').onclick = () => close();
    const q = document.getElementById('trQuit'); if (q) q.onclick = () => { if (q.dataset.sure) { abandonTour(); render(); blip(); } else { q.dataset.sure = 1; q.textContent = '¿Seguro? Pulsa otra vez'; } };
  }
  function close(silent) { if (!open) return; open = false; root.classList.add('hidden'); if (silent !== true) onClose(); }
  return {
    open() { open = true; render(); root.classList.remove('hidden'); },
    close, isOpen: () => open,
    key(code) { if (code === 'Escape') close(); else if (code === 'Enter') { const g = document.getElementById('trGo'); if (g) g.click(); else close(); } },
  };
}
