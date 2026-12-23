// =============================================================
//  TALLER — árbol de habilidades del frijolito y de cada una de
//  las 3 palas (tipo, color, nombre y mejoras con Pongcoins)
// =============================================================
import { PADDLES } from './config.js';
import { PADDLE_COLORS, PADDLE_WOODS, PADDLE_DESIGNS } from './character.js';
import { P, PRICE, MAX_LV, SKILLS, PAD_SKILLS, MILESTONES, isOwned, buySkill, buyPadSkill, buyPadType, padStats, boosts, charLevel, save } from './progress.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ICON = { agi: 'i-bolt', str: 'i-fist', ref: 'i-eye', reach: 'i-reach', speed: 'i-bolt', spin: 'i-swirl', ctrl: 'i-target', smash: 'i-hammer' };
export const coinHTML = n => `<span class="coin"><svg><use href="#i-coin"/></svg>${n}</span>`;
const pct = v => `+${Math.round((v - 1) * 100)}%`;

// cb: { blip(), onPaddle(), onCoins(), deny(msg), buySound() }
export function createWorkshop(cb) {
  let tab = 'char';

  // lista de mejoras (como el Espejo de la Noche de Hades): icono, nombre, 5 rangos, valor y compra en una fila;
  // la descripción de la fila enfocada sale en la barra de ayuda de abajo
  function tree(defs, levels, kind) {
    return `<div class="up-list">${Object.entries(defs).map(([k, s]) => {
      const lv = levels[k], max = lv >= MAX_LV;
      const pips = Array.from({ length: MAX_LV }, (_, j) => `<i class="${j < lv ? 'on' : ''}${MILESTONES[j + 1] ? ' ms' : ''}"></i>`).join('');
      const next = max ? '' : ` · siguiente rango ${pct(1 + (lv + 1) * s.per)}${MILESTONES[lv + 1] ? ' (' + MILESTONES[lv + 1] + ')' : ''}`;
      return `<div class="up-row${max ? ' maxed' : ''}" data-k="${k}" data-help="${esc(s.desc)}${next}">
        <span class="up-ico"><svg><use href="#${ICON[k]}"/></svg></span>
        <b class="up-name">${s.name}</b>
        <span class="up-pips">${pips}</span>
        <u class="up-val">${lv ? pct(1 + lv * s.per) : '—'}</u>
        ${max ? '<span class="up-max">Máx.</span>' : `<button class="node next up-buy" data-kind="${kind}" data-k="${k}">${coinHTML(PRICE)}</button>`}
      </div>`;
    }).join('')}</div>`;
  }

  function charTab() {
    return tree(SKILLS, P.skills, 'char');
  }

  function padTab(i) {
    const p = P.paddles[i];
    const types = Object.entries(PADDLES).map(([id, t]) => {
      const own = isOwned('paddle', id), on = p.type === id;
      return `<button class="pt-tile${on ? ' on' : ''}${own ? '' : ' locked'}" data-type="${id}" data-help="${esc(t.name)}: ${esc(t.desc)}${own ? '' : ' · se desbloquea por ' + PRICE + ' Pongcoins'}">${own ? '' : '<svg class="pt-lock"><use href="#i-lock"/></svg>'}${t.name}</button>`;
    }).join('');
    return `<div class="pad-head">
        <i class="pad-swatch" style="--c:${esc(p.color)};--w:${esc(p.wood || '#e3b47a')}"></i>
        <label class="field grow"><span>Nombre de la pala</span><input id="padName" maxlength="14" spellcheck="false" autocomplete="off" value="${esc(p.name)}"></label>
        <button class="use-btn${P.active === i ? ' on' : ''}" id="padUse">${P.active === i ? 'En uso' : 'Usar esta'}</button>
      </div>
      <div class="swatch-row" data-help="Tipo de pala: cambia cómo sale la bola. Las bloqueadas se compran con Pongcoins"><span>Tipo</span><div class="pt-tiles">${types}</div></div>
      <div class="swatch-row" data-help="Color de la goma · diseño ${esc(PADDLE_DESIGNS[i])}"><span>Goma</span><div class="swatches" data-k="padColor">${PADDLE_COLORS.map(c => `<button class="sw${p.color === c ? ' on' : ''}" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div></div>
      <div class="swatch-row" data-help="Tono de la madera del mango y del canto"><span>Madera</span><div class="swatches" data-k="padWood">${PADDLE_WOODS.map(w => `<button class="sw${p.wood === w.c ? ' on' : ''}" data-c="${w.c}" style="background:${w.c}" title="${w.name}" aria-label="${w.name}"></button>`).join('')}</div></div>
      ${tree(PAD_SKILLS, p.up, 'pad')}`;
  }

  function render() {
    $('wsCoins').textContent = P.coins;
    $('wsTabs').innerHTML = [['char', 'Frijolito'], ...P.paddles.map((p, i) => ['p' + i, p.name])]
      .map(([id, name]) => `<button data-t="${id}" class="${id === tab ? 'on' : ''}">${id !== 'char' && P.active === +id[1] ? '<i class="dot"></i>' : ''}${esc(name)}</button>`).join('');
    $('wsContent').innerHTML = tab === 'char' ? charTab() : padTab(+tab[1]);
    // texto por defecto de la barra de ayuda (lo que no está enfocado)
    const card = $('wsContent').closest('[data-help-host]');
    if (card) { card.dataset.helpHost = tab === 'char' ? `Frijolito · nivel ${charLevel()} · cada mejora cuesta ${PRICE} Pongcoins · rango 3 Experto, rango 5 Maestro` : `${P.paddles[+tab[1]].name} · ${PADDLES[P.paddles[+tab[1]].type].name} · cada mejora cuesta ${PRICE} Pongcoins`; const ln = card.querySelector('.help-line'); if (ln) ln.textContent = card.dataset.helpHost; }
  }
  const slot = () => +tab[1];
  function deny() { cb.deny(`Te faltan ${PRICE - P.coins} Pongcoins · gana un partido`); }

  $('wsTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; render(); cb.blip(); });
  $('wsContent').addEventListener('click', e => {
    const node = e.target.closest('.node.next');
    if (node) {
      const ok = node.dataset.kind === 'char' ? buySkill(node.dataset.k) : buyPadSkill(slot(), node.dataset.k);
      if (!ok) return deny();
      cb.buySound(); render(); cb.onCoins(); if (node.dataset.kind === 'pad') cb.onPaddle();
      const fresh = $('wsContent').querySelector(`.up-row[data-k="${node.dataset.k}"]`); if (fresh) fresh.classList.add('pop');
      return;
    }
    const pt = e.target.closest('.pt-tile');
    if (pt) {
      const id = pt.dataset.type;
      if (!isOwned('paddle', id)) { if (!buyPadType(id)) return deny(); cb.buySound(); cb.onCoins(); }
      else cb.blip();
      P.paddles[slot()].type = id; save(); render(); cb.onPaddle();
      return;
    }
    const sw = e.target.closest('.sw');
    if (sw) { const k = sw.closest('.swatches').dataset.k === 'padWood' ? 'wood' : 'color'; P.paddles[slot()][k] = sw.dataset.c; save(); render(); cb.onPaddle(); cb.blip(); return; }
    if (e.target.closest('#padUse')) { P.active = slot(); save(); render(); cb.onPaddle(); cb.blip(); }
  });
  $('wsContent').addEventListener('input', e => {
    if (e.target.id !== 'padName') return;
    P.paddles[slot()].name = e.target.value.trim() || `Pala ${slot() + 1}`; save();
    const b = $('wsTabs').querySelector(`[data-t="${tab}"]`); if (b) b.lastChild.textContent = P.paddles[slot()].name;
    cb.onPaddle(true);
  });

  return { render, open: t => { tab = t; render(); } };
}
