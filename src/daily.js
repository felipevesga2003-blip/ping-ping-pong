// =============================================================
//  DESAFÍOS DIARIOS — tres al día, elegidos por la fecha (los
//  mismos durante todo el día), con progreso guardado y premio.
//  Completar los tres da un extra.
// =============================================================
import { P, save } from './progress.js';

// ev = evento del partido que hace avanzar el desafío (ver main.js)
const POOL = [
  { id: 'win', ev: 'win', n: 1, text: 'Gana un partido', reward: 10 },
  { id: 'play3', ev: 'match', n: 3, text: 'Juega 3 partidos', reward: 10 },
  { id: 'points40', ev: 'pointWin', n: 40, text: 'Gana 40 puntos', reward: 15 },
  { id: 'smash5', ev: 'smash', n: 5, text: 'Remata 5 smashes', reward: 15 },
  { id: 'perfect8', ev: 'perfect', n: 8, text: 'Consigue 8 golpes perfectos', reward: 15 },
  { id: 'ace2', ev: 'ace', n: 2, text: 'Gana 2 puntos de saque directo', reward: 20 },
  { id: 'rally10', ev: 'rallyWin10', n: 1, text: 'Gana un punto tras un peloteo de 10 golpes', reward: 20 },
  { id: 'hard', ev: 'winHard', n: 1, text: 'Gana un partido en Difícil o Pro', reward: 25 },
  { id: 'doubles', ev: 'winDoubles', n: 1, text: 'Gana un partido de 2 contra 2', reward: 20 },
  { id: 'real', ev: 'winReal', n: 1, text: 'Gana un partido en modo Realista', reward: 25 },
  { id: 'story', ev: 'story', n: 1, text: 'Juega un partido de la historia', reward: 10 },
  { id: 'tour', ev: 'winTour', n: 1, text: 'Gana un partido de torneo', reward: 15 },
];
export const ALL_BONUS = 20;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// generador determinista a partir de la fecha: los tres desafíos del día no cambian al recargar
function seeded(str) { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }
function state() {
  const d = today();
  if (!P.daily || P.daily.date !== d) {
    const rnd = seeded(d), pool = POOL.slice(), ids = [];
    while (ids.length < 3) ids.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0].id);
    P.daily = { date: d, ids, prog: {}, done: {}, bonus: false };
    save();
  }
  return P.daily;
}
export function challenges() {
  const s = state();
  return s.ids.map(id => { const c = POOL.find(x => x.id === id); return { ...c, prog: Math.min(c.n, s.prog[id] || 0), done: !!s.done[id] }; });
}
// avanza los desafíos que dependen de ese evento; devuelve lo recién completado (para avisar y pagar)
export function dailyEvent(ev, amount = 1) {
  const s = state(), out = []; let changed = false;
  for (const id of s.ids) {
    const c = POOL.find(x => x.id === id);
    if (c.ev !== ev || s.done[id]) continue;
    s.prog[id] = (s.prog[id] || 0) + amount; changed = true;
    if (s.prog[id] >= c.n) { s.done[id] = true; P.coins += c.reward; P.earned = (P.earned || 0) + c.reward; out.push({ text: c.text, reward: c.reward }); }
  }
  if (out.length && !s.bonus && s.ids.every(id => s.done[id])) { s.bonus = true; P.coins += ALL_BONUS; out.push({ text: 'Los tres desafíos del día', reward: ALL_BONUS, bonus: true }); }
  if (changed) save();
  return out;
}
export function msToReset() { const n = new Date(); const m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1); return m - n; }
