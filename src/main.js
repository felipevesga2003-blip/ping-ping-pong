// =============================================================
//  PING PING PONG — punto de entrada: render, cámara, entrada, HUD
// =============================================================
import * as THREE from 'three';
import * as C from './config.js';
import * as P from './physics.js';
import { G, onEvent, newMatch, update, startCharge, releaseCharge, paddleZ, setControl, freeR, activatePower, POWERS, timeScale } from './game.js';
import { createTable, createBall } from './models.js';
import { STAGES, stageById, resolveStage } from './stages.js';
import { createGamepad, BTN } from './gamepad.js';
import { createCharacter, DEFAULT_LOOK, CPU_LOOKS, rivalColor, cpuLookFor, hueDist, randomCpuLook, fixCpuSkin } from './character.js';
import { applyRemoteHit, applyRemotePoint, applyMatchSync, matchSync, setRemoteState, localState, ballSnapshot, doEmote } from './game.js';
import { createOnline } from './online.js';
import { createArena } from './arena.js';
import { createReferee } from './referee.js';
import { createFX } from './fx.js';
import { initAudio, SFX, toggleMute, isMuted, setSfxEnabled, setMusicVolume, setSfxVolume, setAmbient, startCrowd, stopCrowd, setCrowdTension } from './audio.js';
import { createMenu, renderControls, CONTROLS, setPadHints, setThumbProvider, OUTFIT_THUMBS } from './ui.js';
import { P as PR, sanitizeLook, boosts, padStats, matchReward, recordMatch, setNamed, isOwned, save as saveProgress, charLevel } from './progress.js';
import { createWorkshop, coinHTML } from './workshop.js';
import { createLobby } from './lobby.js';
import { CUPS, ROUNDS, tour, trophies, newTour, matchSpec, reportMatch, createTourScreen } from './tour.js';
import { challenges, dailyEvent, msToReset, ALL_BONUS } from './daily.js';
import { createStory, playComic, castOf, protaLook, chapterOf, CHAPTERS, starsFor, recordStory, STORY, cleared as storyCleared, totalStars, nextStop as storyNext } from './story.js';

const $ = id => document.getElementById(id);
const DEBUG = new URLSearchParams(location.search).get('debug');

// ---------- Render ----------
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
catch (e) { throw new Error('WebGL no disponible: activa la aceleración por hardware del navegador'); }
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
// PCF con radio: borde de sombra suave de verdad (PCFSoft de three tiene un desenfoque fijo y pequeño que deja escalones)
renderer.shadowMap.type = THREE.PCFShadowMap;
$('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(C.PALETTE.fog, 24, 60);
const camera = new THREE.PerspectiveCamera(46, 1, 0.05, 150);

const hemi = new THREE.HemisphereLight(0xffffff, 0xb9a8ff, 1.5);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.0);
sun.position.set(3, 9, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.radius = 3.5;
Object.assign(sun.shadow.camera, { left: -7.5, right: 7.5, top: 7, bottom: -7, near: 1, far: 26 });
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02;   // sin acné de sombra en ropa y cuerpos curvos
scene.add(sun);

const table = createTable(); scene.add(table);
let onStageHook = null;   // el juez se viste según el escenario (se conecta al crearlo)
const arena = createArena(scene, { hemi, sun, table, onStage: id => onStageHook && onStageHook(id) });
const views = [null, null];   // se crean al cargar los ajustes (aspecto personalizado)
const ballView = createBall(); scene.add(ballView);
const referee = createReferee(scene, {
  onBubble: (text, pos) => { if (screen !== 'menu') pop3D(text, pos, 'ref'); },
  onSound: s => { if (screen !== 'menu' && SFX[s]) SFX[s](); },
});
onStageHook = id => referee.setStage(id); referee.setStage(arena.stage);
const fx = createFX(scene);

const overlay = $('overlay'), octx = overlay.getContext('2d');
let dpr = 1;
let camOff = null;   // desplazamiento de la imagen en el menú (ventana del 3D)
let charZoom = 0.5;  // zoom del vestidor con la rueda: 0 = cara · 1 = cuerpo entero
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  camOff = null;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  overlay.width = w * dpr; overlay.height = h * dpr;
  overlay.style.width = w + 'px'; overlay.style.height = h + 'px';
}
addEventListener('resize', resize); resize();

// ---------- Estado de presentación ----------
let screen = 'menu';
let storyRun = null;
let tourRun = null;    // partido de torneo en curso: { round, show }   // partido del modo historia en curso: { i, pts, goto }
let menuPane = 'play';
const posing = () => screen === 'menu' && menuPane === 'char';   // vestidor: demo en pausa, cámara cercana
let shake = 0, hitstop = 0, slow = 0, time = 0;
const ballPos = new THREE.Vector3();
const tmpV = new THREE.Vector3();

// ---------- Ajustes ----------
const settings = { replays: 1, diff: 1, target: 11, assist: 1, mode: '1v1', bestOf: 1, visibility: 'private', stage: 'hall', control: 'classic', realism: 'arcade', zoom: 0.55, music: 0.3, sfx: 0.8, quality: 'high', aids: 1, showControls: 1, fov: 66, dynFov: 1 };
// El modo realista obliga a jugar con mano libre (sin tocar la preferencia guardada del jugador)
let matchReal = false;
// Ayudas visuales: en Realista empiezan apagadas en cada partido (más inmersivo) y la V las enciende/apaga
let realAids = false;
const aidsOn = () => (matchReal ? realAids : !!+settings.aids);
try { Object.assign(settings, JSON.parse(localStorage.getItem('ppp-settings') || '{}')); } catch (e) { /* sin storage */ }
if (!CONTROLS[settings.control]) settings.control = 'classic';
settings.look = { ...DEFAULT_LOOK, ...(settings.look || {}) };
if (settings.stage !== 'random' && !STAGES.some(s => s.id === settings.stage && !s.story)) settings.stage = 'hall';   // el Parque ya no existe
arena.setStage(settings.stage === 'random' ? 'hall' : settings.stage);
// la pala activa del Taller manda sobre el aspecto de la raqueta
function syncPaddleLook() {
  const p = PR.paddles[PR.active];
  settings.look.paddleType = isOwned('paddle', p.type) ? p.type : 'balanced';
  settings.look.paddleColor = p.color;
  settings.look.paddleWood = p.wood; settings.look.paddleDesign = PR.active;   // cada pala tiene su diseño
}
syncPaddleLook();
const playLook = () => sanitizeLook(settings.look);   // lo que ven los demás y lo que se juega (sin prendas por comprar)

// ---------- Jugadores y personajes ----------
// roster: un jugador por índice local (0 yo · 1 rival · 2 compañero · 3 rival 2)
let roster = [], teamShirts = ['#ffc93c', '#3cb5ff'];
const lookOf = i => (i === 0 ? settings.look : roster[i].look);
function cpuRoster(mode) {
  // cada partido, rivales nuevos (y sin nombres repetidos entre ellos)
  const me = { look: settings.look, ctrl: 'human' }, used = [];
  const cpu = () => { const l = randomCpuLook(used); used.push(l.name); return { look: l, ctrl: 'ai', cpu: true }; };
  return mode !== '2v2' ? [me, cpu()] : [me, cpu(), cpu(), cpu()];
}
function demoRoster() {
  // en una sala 1v1, la escena del menú ya muestra a tu rival
  const others = online.S.active ? online.S.players.filter(p => p.slot !== online.S.slot) : [];
  const opp = others.length && online.S.cfg && online.S.cfg.mode !== '2v2' ? { ...DEFAULT_LOOK, ...others[0].look } : null;
  return [{ look: settings.look, ctrl: 'ai' }, opp ? { look: opp, ctrl: 'ai', remoteLook: true } : { look: randomCpuLook(), ctrl: 'ai', cpu: true }];
}
function teamColors() {
  const mine = settings.look.shirtColor, o = roster[1];
  const theirs = o && (o.ctrl === 'remote' || o.remoteLook) && o.look.shirtColor && hueDist(o.look.shirtColor, mine) >= 0.08 ? o.look.shirtColor : rivalColor(mine);
  return [mine, theirs];
}
// Cada equipo viste su color (en dobles, los compañeros van uniformados)
function buildViews() {
  views.forEach(v => v && v.dispose()); views.length = 0;
  teamShirts = teamColors();
  roster.forEach((p, i) => {
    const team = i % 2;
    let look;
    if (i === 0) look = screen === 'menu' ? settings.look : (p.storyLook || playLook());
    else if (p.story) look = p.look;
    else if (p.ctrl === 'remote' || p.remoteLook) look = { ...DEFAULT_LOOK, ...p.look, shirtColor: teamShirts[team] };
    else if (p.cpu) look = fixCpuSkin(p.look, teamShirts[team], settings.look.shirtColor);
    else {
      const ci = Math.max(0, CPU_LOOKS.indexOf(p.look));
      look = { ...cpuLookFor(ci, settings.look.shirtColor), shirtColor: teamShirts[team] };
    }
    const v = createCharacter(look, { rotationY: team === 0 ? Math.PI : 0 });
    scene.add(v.root); views[i] = v;
    v.topY = new THREE.Box3().setFromObject(v.root).max.y - v.root.position.y;   // para el marcador de turno
  });
  if (fpActive) views[0].setFirstPerson(true);
  arena.setTeams(teamShirts[0], teamShirts[1]);
  document.documentElement.style.setProperty('--team1', teamShirts[0]);
  document.documentElement.style.setProperty('--team2', teamShirts[1]);
  COLS[0] = COLS[2] = new THREE.Color(teamShirts[0]).getHex();
  COLS[1] = COLS[3] = new THREE.Color(teamShirts[1]).getHex();
}
const rebuildPlayer = () => buildViews();
const paddlesOf = () => roster.map((p, i) => (i === 0 ? settings.look.paddleType : p.look.paddleType) || 'balanced');
// mi pala con sus mejoras y mis habilidades; el resto juega con la base de su tipo
const padsOf = () => roster.map((p, i) => (i === 0 ? padStats() : C.PADDLES[p.look.paddleType] || C.PADDLES.balanced));
const boostsOf = () => roster.map((p, i) => (i === 0 ? boosts() : null));
function applySettings() {
  G.diff = +settings.diff; G.target = +settings.target; G.assist = !!+settings.assist; G.control = matchReal ? 'free' : settings.control;
  try { localStorage.setItem('ppp-settings', JSON.stringify(settings)); } catch (e) { /* sin storage */ }
}
applySettings();
const free = () => G.control === 'free';
const teamName = t => roster.map((p, i) => ({ p, i })).filter(x => x.i % 2 === t)
  .map(x => (x.i === 0 ? (settings.look.name || 'Tú') : x.p.look.name)).join(' & ');

// ---------- Pantallas ----------
function show(id, on) { $(id).classList.toggle('hidden', !on); }
const ctrlKey = () => (matchReal ? 'real' : settings.control);
function showRealTag() {
  if (!matchReal) return;
  const tag = $('camTag'); tag.textContent = 'Modo realista · sin ayudas (V)'; tag.classList.add('on'); camTagTimer = 2.6;
}
function enterGame() {
  initAudio(); SFX.select();
  screen = 'game'; setSfxEnabled(true);
  show('menu', false); show('over', false); show('pause', false); show('prelobby', false); show('hud', true);
  G.control = matchReal ? 'free' : settings.control; setControl(G.control);
  renderControls(ctrlKey());
  $('controls').classList.toggle('off', !+settings.showControls);
}
function startGame() {
  if (storyRun) return startStory(storyRun.i);
  if (tourRun) return startTourMatch();
  matchReal = settings.realism === 'real';
  enterGame(); show('netTag', false);
  roster = cpuRoster(settings.mode);
  arena.setStage(resolveStage(settings.stage, arena.stage)); setAmbient(arena.stage); crowdFor(arena.stage);
  buildViews();
  newMatch(false, { mode: settings.mode, bestOf: +settings.bestOf, target: +settings.target, ctrl: roster.map(p => p.ctrl), paddles: paddlesOf(), pads: padsOf(), boosts: boostsOf(), real: matchReal });
  realAids = false; showRealTag(); if (matchReal) camZoom = 0;   // el realista arranca en 1ª persona y sin ayudas
}
function toMenu(keepRoom = false) {
  const fromStory = storyRun; storyRun = null;
  const fromTour = tourRun; tourRun = null;
  const wasOnline = G.online;
  screen = 'menu'; setSfxEnabled(false); setAmbient(null); stopCrowd(); endReplay(); tvShot = null;
  matchReal = false; G.control = settings.control;
  show('menu', true); show('over', false); show('pause', false); show('hud', false); show('netTag', false);
  if (wasOnline && !keepRoom) { online.send({ t: 'bye' }); online.leave(); }
  else if (wasOnline) online.endMatch();
  newMatch(true);
  roster = demoRoster(); buildViews();
  menu.refresh(); refreshStoryPane();
  if (fromStory) story.open(fromStory.goto ?? fromStory.i);
  renderPlayTab();
  if (fromTour && fromTour.show) tourScreen.open();
}
function setPause(on) {
  if (screen === 'menu' || (G.phase === 'over' && on)) return;
  screen = on ? 'pause' : 'game';
  show('pause', on);
  show('restartBtn', !G.online); show('pauseOnline', G.online); show('pauseStyle', !matchReal); refreshPauseStyle();
  if (on) {
    releaseCharge(G.chars[0]);
    $('pS0').textContent = G.score[0]; $('pS1').textContent = G.score[1];
  }
}

// ---------- Prelobby: configurar el partido ----------
let plFor = 'cpu';
function openPrelobby(kind) {
  plFor = kind; initAudio(); SFX.blip();
  $('plTitle').textContent = kind === 'online' ? 'Crear sala' : 'Partido rápido';
  $('plKicker').textContent = kind === 'online' ? 'Configura la sala online' : 'Prepara el partido';
  $('plGoTxt').textContent = kind === 'online' ? 'Crear sala' : '¡A jugar!';
  $('plDiffLbl').textContent = kind === 'online' ? 'CPU de relleno' : 'Rival';
  $('plDiffDesc').textContent = kind === 'online' ? 'Nivel de la CPU si faltan jugadores' : 'Nivel de la CPU';
  show('plVisRow', kind === 'online');
  refreshPrelobby(); show('prelobby', true);
}
function refreshPrelobby() {
  document.querySelectorAll('#prelobby .seg2[data-k]').forEach(s => s.querySelectorAll('button').forEach(b => b.classList.toggle('on', String(settings[s.dataset.k]) === b.dataset.v)));
  $('plRealDesc').textContent = settings.realism === 'real'
    ? 'Más lento, física real · solo mano libre, con muñeca'
    : 'Rápido y exagerado · cualquier estilo de control';
  $('plModeDesc').textContent = settings.mode === '2v2'
    ? (plFor === 'online' ? 'Hasta 4 jugadores: dos equipos de dos' : 'Tú y un compañero CPU contra dos CPU')
    : (plFor === 'online' ? 'Tú contra otro jugador' : 'Tú contra la CPU');
  const pt = C.PADDLES[settings.look.paddleType] || C.PADDLES.balanced, pad = PR.paddles[PR.active];
  const ups = Object.values(pad.up).reduce((a, b) => a + b, 0);
  $('plPaddleDesc').textContent = `${pad.name} · ${pt.name}${ups ? ' · ' + ups + ' mejoras' : ''}`;
  renderStages();
  $('plPads').innerHTML = PR.paddles.map((p, i) => `<button data-i="${i}" class="${i === PR.active ? 'on' : ''}"><i class="pdot" style="background:${p.color}"></i>${p.name.replace(/[<>&"]/g, '')}</button>`).join('');
}
document.querySelectorAll('#prelobby .seg2[data-k]').forEach(s => s.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  settings[s.dataset.k] = b.dataset.v; applySettings(); SFX.blip(); refreshPrelobby(); menu.refresh();
}));
function renderStages() {
  const card = (id, name, bg, help = '') => `<button class="st-card${settings.stage === id ? ' on' : ''}" data-st="${id}" data-help="${help}"><i style="background:${bg}"></i><span>${name}</span></button>`;
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  $('plStages').innerHTML = STAGES.filter(s => !s.story).map(s => card(s.id, s.short || s.name, `url(assets/stages/${s.id}.jpg) center / cover, ${s.sky[1]}`, `${s.name} · ${s.desc}`)).join('')
    + card('random', 'Aleatorio', 'repeating-linear-gradient(135deg, #E8301F 0 10px, #FFC629 10px 20px)', 'Aleatorio · un escenario distinto en cada partido');
  const s = settings.stage === 'random' ? null : stageById(settings.stage);
  $('plStageDesc').textContent = s ? s.name + ' · ' + s.desc : 'Uno distinto cada partido';
}
$('plStages').addEventListener('click', e => {
  const b = e.target.closest('.st-card'); if (!b) return;
  settings.stage = b.dataset.st; applySettings(); SFX.blip();
  if (settings.stage !== 'random') arena.setStage(settings.stage);   // vista previa en directo detrás del menú
  renderStages();
});
const prelobbyOpen = () => !$('prelobby').classList.contains('hidden');
function prelobbyGo() { storyRun = null; tourRun = null; show('prelobby', false); if (plFor === 'online') online.host(); else startGame(); }
$('plGo').onclick = prelobbyGo;

// ---------- Modo historia: «Del parque al oro» ----------
const story = createStory({
  onPlay: i => storyGo(i, true),
  onClose: () => { SFX.blip(); refreshStoryPane(); },
  blip: () => { initAudio(); SFX.blip(); },
  playerColor: () => protaLook(settings.look, 0).shirtColor,
});
let comic = null;
const comicOpen = () => !!(comic && comic.isOpen());
function openStory(i) { initAudio(); SFX.select(); story.open(i); }
const storyCast = i => castOf(STORY[i], playLook(), chapterOf(i));
const storyKicker = i => { const ch = CHAPTERS[chapterOf(i)]; return `Capítulo ${ch.n} · ${ch.name} — Partido ${String(i + 1).padStart(2, '0')}`; };
// con viñetas de presentación (desde el mapa o «Siguiente»); al reintentar, directo al partido
function storyGo(i, intro) {
  const s = STORY[i];
  if (!intro) return startStory(i);
  initAudio(); arena.setStage(s.stage);
  comic = playComic({ stage: s.stage, kicker: storyKicker(i), lines: s.intro, cast: storyCast(i),
    left: s.doubles ? ['p', 'k'] : ['p'], right: s.doubles ? ['r', 'r2'] : ['r'], blip: () => SFX.blip(), onDone: () => startStory(i) });
}
// viñetas de después (Kai se hace tu amigo, el final) y luego lo que toque
function storyOutro(then) {
  if (!storyRun || !storyRun.outro) return then();
  const i = storyRun.i, s = STORY[i]; storyRun.outro = false;
  const oc = s.outroCast || { left: ['p'], right: ['k'] };
  show('over', false);
  comic = playComic({ stage: s.stage, kicker: storyKicker(i), lines: s.outro, cast: storyCast(i), left: oc.left, right: oc.right, blip: () => SFX.blip(), onDone: then });
}
function startStory(i) {
  const s = STORY[i], cast = storyCast(i);
  storyRun = { i, pts: [0, 0] };
  matchReal = settings.realism === 'real';
  enterGame(); show('netTag', false);
  const me = { look: settings.look, ctrl: 'human', storyLook: cast.p }, foe = l => ({ look: l, ctrl: 'ai', story: true });
  roster = s.doubles ? [me, foe(s.rival), foe(cast.k), foe(s.rival2)] : [me, foe(s.rival)];
  arena.setStage(s.stage); setAmbient(arena.stage); crowdFor(arena.stage);
  buildViews();
  G.diff = s.diff;
  newMatch(false, { mode: s.doubles ? '2v2' : '1v1', bestOf: s.bestOf, target: s.target, ctrl: roster.map(p => p.ctrl), paddles: paddlesOf(), pads: padsOf(), boosts: boostsOf(), real: matchReal });
  G.diff = s.diff;
  realAids = false; showRealTag(); if (matchReal) camZoom = 0;
  setTimeout(() => { if (storyRun && storyRun.i === i) banner(s.doubles ? `${s.rival.name} & ${s.rival2.name}` : s.rival.name, s.doubles ? 'Dobles · tú y Kai' : storyKicker(i), s.rival.accent); }, 350);
}
// fin de un partido de la historia: estrellas, monedas y qué viene después
function storyOver(won) {
  const { i, pts } = storyRun, s = STORY[i];
  const stars = starsFor(won, pts[0] - pts[1], G.games[1] > 0);
  const res = recordStory(i, stars);
  storyRun.won = won;
  storyRun.goto = won ? (i + 1 < STORY.length ? i + 1 : undefined) : i;
  storyRun.outro = won && res.first && !!s.outro;
  $('overKicker').textContent = `${storyKicker(i)} · contra ${s.doubles ? s.rival.name + ' & ' + s.rival2.name : s.rival.name}`;
  const st = [0, 1, 2].map(k => `<svg viewBox="0 0 24 24" class="${k < stars ? 'on' : ''}" style="animation-delay:${0.35 + k * 0.25}s"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg>`).join('');
  const msg = !won ? 'Sin estrellas: inténtalo otra vez'
    : res.champion ? '¡Oro en los Juegos Ponglímpicos!'
    : res.unlockedNext ? `Siguiente: ${stageById(STORY[i + 1].stage).name}`
    : res.newStars ? `+${res.newStars} estrella${res.newStars > 1 ? 's' : ''} nueva${res.newStars > 1 ? 's' : ''}` : 'Partido superado';
  if (won && res.coins) setTimeout(() => SFX.coin(), 600);
  const label = !won ? 'Reintentar' : storyRun.goto !== undefined ? 'Siguiente' : 'Continuar';
  return { coins: res.coins, label, html: `<div class="rw-stars">${st}</div>${res.coins ? `<span class="rw-plus">+${res.coins}</span><svg><use href="#i-coin"/></svg>` : ''}<div><b>${msg}</b><span>${storyCleared()}/${STORY.length} partidos · ${totalStars()}/${STORY.length * 3} estrellas · tienes ${PR.coins + (won ? res.coins : 0)} Pongcoins</span></div>` };
}
function storyAgain() {
  const r = storyRun;
  if (!r.won) return startStory(r.i);
  storyOutro(() => (r.goto !== undefined ? storyGo(r.goto, true) : toMenu()));
}
function refreshStoryPane() {
  const n = storyNext(), s = STORY[n], done = storyCleared();
  $('navStory').textContent = done >= STORY.length ? `Completa · ${totalStars()}/${STORY.length * 3} ★` : `Capítulo ${CHAPTERS[chapterOf(n)].n} · ${n + 1}/${STORY.length}`;
  $('spNext').innerHTML = `<i style="background-image:url(assets/stages/${s.stage}.jpg)"></i><div><span>${done >= STORY.length ? 'Historia completada · revancha' : 'Siguiente partido'}</span><b>${stageById(s.stage).name}</b><em>contra ${s.doubles ? s.rival.name + ' & ' + s.rival2.name + ' (con Kai)' : s.rival.name}</em></div>`;
  $('spBar').style.width = (done / STORY.length * 100) + '%';
}
$('spOpen').onclick = () => openStory();

// ---------- Jugar: pestañas Rápido · Torneo · Desafíos ----------
let playTab = 'quick', cupSel = 'bronze';
const DIFF_N = ['Fácil', 'Normal', 'Difícil', 'Pro'];
const trophySvg = col => `<svg class="cup-ico" viewBox="0 0 64 64" style="--cup:${col}"><path d="M18 8h28v10c0 10-6 17-14 17S18 28 18 18z"/><path d="M18 12H8c0 9 5 13 11 13M46 12h10c0 9-5 13-11 13" fill="none"/><path d="M28 35h8v9h-8zM20 52h24v6H20zM24 44h16v8H24z"/></svg>`;
function renderPlayTab() {
  document.querySelectorAll('#playTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === playTab));
  document.querySelectorAll('.play-body').forEach(b => b.classList.toggle('hidden', b.dataset.b !== playTab));
  $('playTitle').textContent = playTab === 'tour' ? 'Torneo' : playTab === 'daily' ? 'Desafíos del día' : 'Partido rápido';
  const ch = challenges();
  $('dailyDot').classList.toggle('on', ch.some(c => !c.done));
  if (playTab === 'tour') {
    const t = tour(), tr = trophies();
    if (t) {
      const sp = matchSpec(t), c = CUPS[t.cup];
      $('playTour').innerHTML = `<div class="tr-live">${trophySvg(c.color)}<div><span>Torneo en curso</span><b>${c.name} · ${ROUNDS[t.round]}</b><em>contra ${t.players[sp.opp].look.name} · ${DIFF_N[sp.diff]}</em></div></div>
        <button class="cta" id="tourCta"><span class="cta-txt">Ver el cuadro</span><kbd>Enter</kbd></button>`;
    } else {
      $('playTour').innerHTML = `<div class="up-list cup-list">${Object.entries(CUPS).map(([id, c]) => `<button class="up-row cup-row${cupSel === id ? ' sel' : ''}" data-cup="${id}" data-help="${c.name}: 8 jugadores · ${DIFF_N[c.diffs[0]]} en cuartos, ${DIFF_N[c.diffs[2]]} en la final · campeón +${c.prize[3]} Pongcoins">
          ${trophySvg(c.color)}<b class="up-name">${c.name}</b><span class="cup-diff">${DIFF_N[c.diffs[0]]} → ${DIFF_N[c.diffs[2]]}</span><u class="up-val">+${c.prize[3]}</u><span class="cup-count${tr[id] ? ' on' : ''}">×${tr[id]}</span></button>`).join('')}</div>
        <button class="cta" id="tourCta"><span class="cta-txt">Inscribirse</span><kbd>Enter</kbd></button>`;
    }
    $('tourCta').onclick = tourCta;
  }
  if (playTab === 'daily') {
    const ms = msToReset(), hh = Math.floor(ms / 3600000), mm = Math.floor(ms / 60000) % 60;
    $('playDaily').innerHTML = `<div class="up-list">${ch.map(c => `<div class="up-row dl-row${c.done ? ' done' : ''}">
        <span class="dl-check">${c.done ? '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : ''}</span>
        <b class="dl-text">${c.text}</b><span class="dl-bar"><i style="width:${(c.prog / c.n) * 100}%"></i></span><span class="dl-n">${c.prog}/${c.n}</span><span class="dl-coin">+${c.reward}</span></div>`).join('')}</div>
      <p class="dl-foot"><span>Nuevos desafíos en ${hh} h ${mm} min</span><span>Los tres: +${ALL_BONUS} extra</span></p>`;
  }
}
$('playTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; playTab = b.dataset.t; SFX.blip(); renderPlayTab(); });
$('playTour').addEventListener('click', e => { const r = e.target.closest('.cup-row'); if (r) { cupSel = r.dataset.cup; SFX.blip(); renderPlayTab(); } });
function tourCta() { initAudio(); SFX.select(); if (!tour()) newTour(cupSel); tourScreen.open(); }
const tourScreen = createTourScreen({
  onPlay: () => startTourMatch(),
  onClose: () => { SFX.blip(); renderPlayTab(); },
  blip: () => SFX.blip(),
  me: () => playLook(),
});
function startTourMatch() {
  const t = tour(); if (!t) return;
  const sp = matchSpec(t), opp = t.players[sp.opp].look;
  tourRun = { round: sp.round };
  matchReal = settings.realism === 'real';
  enterGame(); show('netTag', false);
  roster = [{ look: settings.look, ctrl: 'human' }, { look: opp, ctrl: 'ai', cpu: true }];
  arena.setStage(sp.stage); setAmbient(arena.stage); crowdFor(arena.stage);
  buildViews();
  G.diff = sp.diff;
  newMatch(false, { mode: '1v1', bestOf: sp.bestOf, target: sp.target, ctrl: roster.map(p => p.ctrl), paddles: paddlesOf(), pads: padsOf(), boosts: boostsOf(), real: matchReal });
  G.diff = sp.diff;
  realAids = false; showRealTag(); if (matchReal) camZoom = 0;
  setTimeout(() => { if (tourRun) banner(`${CUPS[t.cup].name} · ${ROUNDS[sp.round]}`, 'contra ' + opp.name, CUPS[t.cup].color); }, 350);
}
function tourOver(won) {
  const fin = G.bestOf > 1 ? G.games : G.score;
  const t = tour(), c = CUPS[t.cup], res = reportMatch(won, fin[0], fin[1]);
  $('overKicker').textContent = `${c.name} · ${res.roundName}`;
  const msg = res.champion ? `¡Campeón de la ${c.name}!` : res.eliminated ? `Fuera en ${res.roundName.toLowerCase()}` : `A ${ROUNDS[t.round].toLowerCase()}`;
  const sub = res.champion ? 'Trofeo para tu vitrina' : res.eliminated ? 'Premio por llegar hasta aquí' : 'Sigue en el cuadro';
  if (res.prize) setTimeout(() => SFX.coin(), 600);
  return { html: `${res.prize ? `<span class="rw-plus">+${res.prize}</span><svg><use href="#i-coin"/></svg>` : trophySvg(c.color)}<div><b>${msg}</b><span>${sub} · tienes ${PR.coins} Pongcoins</span></div>` };
}
// ---------- Desafíos: el partido avisa de lo que pasa ----------
function daily(ev, n = 1) {
  if (G.demo) return;
  for (const d of dailyEvent(ev, n)) { toast(d.bonus ? `¡Los tres desafíos del día! +${d.reward} Pongcoins` : `Desafío completado · ${d.text} · +${d.reward}`, 'ok'); SFX.coin(); refreshCoins(); }
}
renderPlayTab();
refreshStoryPane();
$('plBack').onclick = () => { show('prelobby', false); SFX.blip(); };
$('plPads').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  PR.active = +b.dataset.i; saveProgress(); paddleChanged(); SFX.blip(); refreshPrelobby();
});

// ---------- Online ----------
let rematch = { me: false, them: new Set() }, stTimer = 0;
const teamOfSlot = s => s % 2;
function localOf(s) {
  const g = online.S.slot;
  if (s === g) return 0;
  if (teamOfSlot(s) === teamOfSlot(g)) return 2;
  return s < 2 ? 1 : 3;
}
// Orden de saque en dobles según los huecos globales: equipo que empieza → su 1er jugador, 1º rival, su 2º, 2º rival
function onlineServeOrders() {
  const seqFor = gt => { const a = gt === 0 ? [0, 2] : [1, 3], b = gt === 0 ? [1, 3] : [0, 2]; return [a[0], b[0], a[1], b[1]].map(localOf); };
  return { 0: seqFor(myFrame()), 1: seqFor(1 - myFrame()) };   // clave = equipo LOCAL que empieza sacando
}
function globalOf(li) { for (let s = 0; s < 4; s++) if (localOf(s) === li) return s; return li; }
const myFrame = () => teamOfSlot(online.S.slot);
const online = createOnline({
  getLook: () => playLook(),
  toast: msg => toast(msg, 'bad'),
  getConfig: () => ({ mode: settings.mode, bestOf: +settings.bestOf, target: +settings.target, public: settings.visibility === 'public', stage: resolveStage(settings.stage, arena.stage), realism: settings.realism }),
  onRoomInfo: r => lobby.setRoom(r),
  botLook: () => randomCpuLook(),
  blip: () => { initAudio(); SFX.blip(); },
  openPrelobby,
  onRoster: players => {
    if (screen === 'menu') { roster = demoRoster(); buildViews(); if (online.S.cfg && online.S.cfg.stage) arena.setStage(stageById(online.S.cfg.stage).id); }
    menu.refresh();
    const need = +(new URLSearchParams(location.search).get('need') || 2);
    if (DEBUG === 'bot' && online.S.isHost && players.length >= need && !online.S.inMatch) setTimeout(() => { if (!online.S.inMatch) online.start(); }, 600);
  },
  onStart: m => startOnline(m),
  onMessage: m => handleNet(m),
  onPlayerLeft: (slot, name) => {
    if (!G.online) return;
    const li = localOf(slot), c = G.chars[li];
    if (G.chars.length === 2) { onlineClosed(`${name} abandonó el partido.`); return; }
    if (c) { c.remote = false; c.ai = true; roster[li].ctrl = 'ai'; }
    banner('Jugador fuera', `${name} se fue: le sustituye la CPU`, '#ff5a6e');
  },
  onClosed: reason => onlineClosed(reason),
  onLeft: () => { if (screen === 'menu') { roster = demoRoster(); buildViews(); } },
});
function startOnline(m) {
  enterGame(); show('netTag', true);
  rematch = { me: false, them: new Set() };
  $('againBtn').classList.remove('waiting');
  const cfg = m.cfg, n = cfg.mode === '2v2' ? 4 : 2, g = online.S.slot;
  matchReal = cfg.realism === 'real';
  G.control = matchReal ? 'free' : settings.control; setControl(G.control); renderControls(ctrlKey());
  arena.setStage(stageById(cfg.stage).id); setAmbient(arena.stage); crowdFor(arena.stage);
  roster = [];
  for (let li = 0; li < n; li++) {
    const s = globalOf(li), p = m.players.find(x => x.slot === s) || { look: CPU_LOOKS[0], bot: true };
    roster[li] = { look: { ...DEFAULT_LOOK, ...(s === g ? playLook() : p.look) }, ctrl: s === g ? 'human' : p.bot && online.S.isHost ? 'ai' : 'remote', slot: s, cpu: !!p.bot && s !== g };
  }
  buildViews();
  newMatch(false, {
    online: true, mode: cfg.mode, bestOf: cfg.bestOf, target: cfg.target,
    firstServer: m.firstServer === myFrame() ? 0 : 1, serveOrders: cfg.mode === '2v2' ? onlineServeOrders() : null, ctrl: roster.map(p => p.ctrl), paddles: paddlesOf(), pads: padsOf(), boosts: boostsOf(), real: matchReal,
  });
  realAids = false; showRealTag(); if (matchReal) camZoom = 0;
  if (DEBUG === 'bot') G.chars[0].ai = true;
  refreshHUD();
}
// Mensajes de juego: m.from = hueco del emisor · m.ft = equipo cuyo marco usa el mensaje
function handleNet(m) {
  if (!G.online || m.from === undefined) return;
  const li = localOf(m.from), rot = (m.ft ?? teamOfSlot(m.from)) !== myFrame();
  switch (m.t) {
    case 'st': setRemoteState(li, m, rot); break;
    case 'hit': applyRemoteHit(m, li, rot, (online.S.rtt / 2000) * timeScale()); break;
    case 'pt': applyRemotePoint(m, rot); break;
    case 'sync': if (!online.S.isHost && applyMatchSync(m, rot)) refreshHUD(); break;
    case 'emote': doEmote(li, m.id, true); break;
    case 'power': if (G.chars[li]) activatePower(G.chars[li].team, m.id); break;
    case 'rematch': rematch.them.add(m.from); tryRematch(); break;
    case 'botify': banner('Jugador fuera', 'Le sustituye la CPU', '#ff5a6e'); break;
    case 'bye': if (G.chars.length === 2) onlineClosed(`${roster[li] ? roster[li].look.name : 'Tu rival'} abandonó el partido.`); break;
    default: break;
  }
}
// el anfitrión reparte su marcador mientras se saca (corrige desajustes de quién saca)
let syncT = 0;
function hostSync(dt) {
  if (!G.online || !online.S.isHost || G.phase !== 'serve') { syncT = 0; return; }
  if ((syncT -= dt) > 0) return;
  syncT = 0.5; netSend({ t: 'sync', ...matchSync() });
}
function netSend(m, li = 0) { online.send({ ...m, from: globalOf(li), ft: myFrame() }); }
function onlineClosed(reason) {
  if (!G.online) return;
  banner('Desconectado', reason, '#ff5a6e');
  hint('');
  setTimeout(() => { if (G.online) { toMenu(); menu.go('online'); } }, 2200);
}
function tryRematch() {
  if (!rematch.me || !online.S.isHost) return;
  const humans = online.S.players.filter(p => !p.bot && p.slot !== 0).map(p => p.slot);
  if (humans.every(s => rematch.them.has(s))) { online.endMatch(); online.start(); }
}

// estado del giro en el vestidor (debe existir antes de crear el menú: onPane lo usa al iniciar)
const rot = { auto: true, yaw: 0, vel: 0, drag: false, lastX: 0 };
let menuApi = null;
// ---------- Miniaturas de outfits: el frijolito de verdad, fotografiado en un renderer aparte ----------
const thumbQ = [];
let thumbR = null, thumbScene = null, thumbBusy = false;
function thumbSetup() {
  thumbR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  thumbR.setPixelRatio(1); thumbR.setSize(220, 250, false); thumbR.setClearColor(0x000000, 0);
  thumbR.outputColorSpace = renderer.outputColorSpace; thumbR.toneMapping = renderer.toneMapping;
  thumbScene = new THREE.Scene();
  thumbScene.add(new THREE.HemisphereLight(0xffffff, 0xd9c9ad, 1.9));
  const k = new THREE.DirectionalLight(0xffffff, 1.7); k.position.set(1.4, 2.2, 2.6); thumbScene.add(k);
}
function thumbOne() {
  const job = thumbQ.shift(); if (!job) { thumbBusy = false; return; }
  const { o, L, key } = job;
  if (!thumbR) thumbSetup();
  const look = { ...DEFAULT_LOOK, skin: L.skin, eyes: L.eyes, ears: 'none', hat: 'none', glasses: 'none', face: 'none', neck: 'none', back: 'none', gloves: null, ...o.look, name: '', number: 0 };
  const v = createCharacter(look, { rotationY: 0.5 });
  thumbScene.add(v.root); v.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(v.root), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const h = Math.max(sz.y, sz.x * 1.05) * 1.08;
  const cam = new THREE.PerspectiveCamera(24, 220 / 250, 0.05, 30);
  const dist = h / 2 / Math.tan(THREE.MathUtils.degToRad(12));
  cam.position.set(c.x + dist * 0.12, c.y + h * 0.1, c.z + dist); cam.lookAt(c.x, c.y, c.z);
  thumbR.render(thumbScene, cam);
  const url = thumbR.domElement.toDataURL('image/png');
  thumbScene.remove(v.root); v.dispose();
  OUTFIT_THUMBS[o.id] = { key, url };
  document.querySelectorAll(`img[data-ot="${o.id}"]`).forEach(im => { im.src = url; im.classList.add('on'); });
  requestAnimationFrame(thumbOne);   // una por fotograma: el menú no se traba
}
setThumbProvider((o, L, key) => {
  if (thumbQ.some(j => j.o.id === o.id && j.key === key)) return;
  thumbQ.push({ o, L: { skin: L.skin, eyes: L.eyes }, key });
  if (!thumbBusy) { thumbBusy = true; requestAnimationFrame(thumbOne); }
});

const menu = createMenu({
  settings,
  onChange: applySettings,
  onPlay: () => (playTab === 'tour' ? tourCta() : openPrelobby('cpu')),
  onStory: () => openStory(),
  blip: () => { initAudio(); SFX.blip(); },
  onLook: nameOnly => {
    applySettings(); if (!nameOnly) rebuildPlayer();
    // en una sala, el rival ve tus cambios al momento (sin lo que aún no has comprado)
    online.sendLook(playLook());
    refreshCoins();
  },
  onBuy: () => { SFX.coin(); refreshCoins(); toast('¡Comprado! Ya es tuyo', 'ok'); },
  deny: msg => { SFX.deny(); toast(msg, 'bad'); },
  onPane: id => {
    // al salir del vestidor se quita lo que solo te estabas probando
    if (menuPane === 'char' && id !== 'char' && menuApi && menuApi.stripLocked()) { menuApi.renderChar(); applySettings(); rebuildPlayer(); online.sendLook(playLook()); }
    menuPane = id; rot.auto = true; rot.vel = 0; $('menu').classList.toggle('posing', id === 'char');
    if (!menuApi) return;                       // primera llamada: aún se está creando el menú
    if (id === 'shop') workshop.render();
    if (id === 'online') lobby.start(); else lobby.stop();
  },
});
menuApi = menu;

// ---------- Taller, monedas y avisos ----------
function paddleChanged(nameOnly) {
  syncPaddleLook(); applySettings();
  if (!nameOnly) rebuildPlayer();
  online.sendLook(playLook()); refreshCoins();
}
const workshop = createWorkshop({
  blip: () => { initAudio(); SFX.blip(); },
  buySound: () => { initAudio(); SFX.coin(); },
  onPaddle: paddleChanged,
  onCoins: refreshCoins,
  deny: msg => { initAudio(); SFX.deny(); toast(msg, 'bad'); },
});
function refreshCoins() {
  $('coinCount').textContent = PR.coins; $('wsCoins').textContent = PR.coins;
  $('profileName').textContent = settings.look.name || 'Tú';
  const pad = PR.paddles[PR.active];
  $('navShop').textContent = `Frijolito nv. ${charLevel()} · ${pad.name}`;
}
let toastT = 0;
function toast(msg, kind = '') {
  const t = $('toast'); t.innerHTML = msg; t.className = 'show ' + kind;
  clearTimeout(toastT); toastT = setTimeout(() => { t.className = kind; }, 2400);
}
$('coinChip').onclick = () => { SFX.blip(); menu.go('shop'); };

// ---------- Perfil ----------
let profileOpen = false, pendingJoin = null;
function openProfile(first) {
  profileOpen = true; show('profile', true);
  $('pfKicker').textContent = first ? 'Bienvenido al Torneo Ponglímpico' : 'Tu perfil';
  $('pfTitle').textContent = first ? '¿Cómo te llamas?' : 'Tu perfil';
  show('pfText', first); show('pfClose', !first); show('pfStats', !first);
  $('pfName').value = first && settings.look.name === 'Tú' ? '' : settings.look.name;
  const s = PR.stats;
  $('pfStats').innerHTML = `<div><b>${s.played}</b><span>Partidos</span></div><div><b>${s.wins}</b><span>Victorias</span></div>` +
    `<div><b>${PR.earned}</b><span>Pongcoins ganadas</span></div><div><b>${charLevel()}</b><span>Nivel</span></div>`;
  $('pfGo').querySelector('span').textContent = first ? '¡A jugar!' : 'Guardar';
  setTimeout(() => $('pfName').focus(), 80);
}
function saveProfile() {
  const v = $('pfName').value.trim().slice(0, 10);
  if (!v) { $('pfName').classList.remove('shake'); void $('pfName').offsetWidth; $('pfName').classList.add('shake'); $('pfName').focus(); return; }
  const first = !PR.named;
  settings.look.name = v; setNamed(v); applySettings();
  profileOpen = false; show('profile', false);
  menu.refresh(); menu.renderChar(); refreshCoins(); rebuildPlayer(); online.sendLook(playLook());
  initAudio(); SFX.select();
  if (first) toast(`¡Hola, ${v.replace(/[<>&"]/g, '')}! Te regalamos ${coinHTML(PR.coins)} para tu primera compra`, 'ok');
  if (pendingJoin) { const code = pendingJoin; pendingJoin = null; menu.go('online'); online.join(code); }
}
function closeProfile() { if (!PR.named) return; profileOpen = false; show('profile', false); }
$('pfGo').onclick = saveProfile;
$('pfClose').onclick = closeProfile;
$('profileBtn').onclick = () => { SFX.blip(); openProfile(false); };

// ---------- Salas públicas ----------
const lobby = createLobby({
  onList: rooms => { pubRooms = rooms; renderPub(); },
  onState: s => { pubState = s; renderPub(); },
});
let pubRooms = [], pubState = 'search';
function renderPub() {
  const mine = online.S.code;
  const list = pubRooms.filter(r => r.code !== mine);
  const open = list.filter(r => !r.playing && r.n < r.max).length;
  $('pubState').textContent = pubState === 'error' ? 'Sin conexión' : pubState === 'search' ? 'Buscando…' : open ? `${open} disponible${open > 1 ? 's' : ''}` : 'Ninguna abierta';
  $('pubState').className = 'pub-state ' + pubState;
  $('pubList').innerHTML = list.length ? list.map(r => {
    const full = r.n >= r.max, busy = r.playing;
    return `<div class="pub-row${busy || full ? ' off' : ''}"><svg class="bean"><use href="#i-bean"/></svg>
      <div class="pub-info"><b>Sala de ${r.name.replace(/[<>&"]/g, '')}</b><span>${r.mode === '2v2' ? '2 contra 2' : '1 contra 1'} · ${r.bestOf > 1 ? 'mejor de ' + r.bestOf : 'un juego'} · a ${r.target}</span></div>
      <i class="pub-n">${r.n}/${r.max}</i>
      <button class="pub-join" data-code="${r.code}" ${busy || full ? 'disabled' : ''}>${busy ? 'En juego' : full ? 'Llena' : 'Unirse'}</button></div>`;
  }).join('') : `<p class="pub-empty">${pubState === 'ok' ? 'No hay salas públicas ahora mismo. Crea una y márcala como <b>Pública</b>.' : pubState === 'error' ? 'No se pudo contactar con el tablón de salas.' : 'Buscando salas…'}</p>`;
}
$('pubList').addEventListener('click', e => { const b = e.target.closest('.pub-join'); if (b && !b.disabled) online.join(b.dataset.code); });

// ---------- Cambio de estilo durante el partido ----------
function refreshPauseStyle() { $('pauseStyleTxt').textContent = 'Cambiar a ' + CONTROLS[settings.control === 'free' ? 'classic' : 'free'].name; }
function toggleStyle() {
  if (matchReal) {
    const tag = $('camTag'); tag.textContent = 'Realista: solo mano libre'; tag.classList.add('on'); camTagTimer = 1.6;
    return;
  }
  settings.control = settings.control === 'free' ? 'classic' : 'free';
  applySettings(); setControl(settings.control);
  renderControls(settings.control); $('controls').classList.toggle('off', !+settings.showControls);
  menu.refresh(); refreshPauseStyle(); hint('');
  const tag = $('camTag'); tag.textContent = 'Estilo: ' + CONTROLS[settings.control].name; tag.classList.add('on'); camTagTimer = 1.6;
  initAudio(); SFX.select();
}
$('pauseStyle').onclick = toggleStyle;

// ---------- Vestidor: girar al frijolito arrastrando ----------
$('menu').addEventListener('pointerdown', e => {
  if (!posing() || e.button !== 0 || e.target.closest('.menu-panel, .menu-left, .menu-top, .prompts')) return;
  if (rot.auto) { rot.yaw = views[0].root.rotation.y - Math.PI; rot.auto = false; }
  rot.drag = true; rot.lastX = e.clientX; rot.vel = 0;
  $('menu').classList.add('dragging');
});
addEventListener('pointermove', e => {
  if (!rot.drag) return;
  const d = (e.clientX - rot.lastX) * 0.012;
  rot.yaw += d; rot.vel = d * 25; rot.lastX = e.clientX;
});
addEventListener('pointerup', () => { if (rot.drag) { rot.drag = false; $('menu').classList.remove('dragging'); } });

// ---------- Ajustes ----------
let settingsOpen = false;
function applyQuality() {
  const q = settings.quality;
  renderer.setPixelRatio(q === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : q === 'medium' ? 1 : 0.75);
  const sh = q !== 'low';
  if (renderer.shadowMap.enabled !== sh) {
    renderer.shadowMap.enabled = sh;
    scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
  }
  const size = q === 'high' ? 4096 : 2048;
  sun.shadow.radius = q === 'high' ? 3.5 : 2.5;
  if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  resize();
}
function applyAudioSettings() { setMusicVolume(+settings.music); setSfxVolume(+settings.sfx); }
function refreshSettingsUI() {
  $('setMusic').value = Math.round(settings.music * 100); $('setMusicV').textContent = Math.round(settings.music * 100);
  $('setSfx').value = Math.round(settings.sfx * 100); $('setSfxV').textContent = Math.round(settings.sfx * 100);
  $('setFov').value = +settings.fov; $('setFovV').textContent = (+settings.fov) + '°';
  document.querySelectorAll('#settings .seg2[data-k]').forEach(s => s.querySelectorAll('button').forEach(b => b.classList.toggle('on', String(settings[s.dataset.k]) === b.dataset.v)));
  $('fsBtn').textContent = document.fullscreenElement ? 'Salir' : 'Activar';
}
function openSettings(on) {
  settingsOpen = on; show('settings', on);
  if (on) { refreshSettingsUI(); initAudio(); }
}
$('setMusic').addEventListener('input', e => { settings.music = e.target.value / 100; applyAudioSettings(); applySettings(); refreshSettingsUI(); });
$('setSfx').addEventListener('input', e => { settings.sfx = e.target.value / 100; applyAudioSettings(); applySettings(); refreshSettingsUI(); });
$('setSfx').addEventListener('change', () => SFX.paddle(0.5));
$('setFov').addEventListener('input', e => { settings.fov = +e.target.value; applySettings(); refreshSettingsUI(); fovPreview(true); });
// ---------- Vista previa del FOV: diorama de cubitos con la cámara de 3ª y de 1ª persona ----------
let fovPv = null, fovPvHide = 0, fovPvOn = false;
function buildFovPreview() {
  const cv = $('fovPrevCv');
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false });
  r.setPixelRatio(1); r.setClearColor(0xf2eadb);
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xffffff, 0xcfc2a8, 1.5));
  const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(2.5, 5, 3); sc.add(dl);
  const INKC = 0x111111, edgeM = new THREE.LineBasicMaterial({ color: INKC });
  const cube = (w, h, d, col, x, y, z, edges = true) => {
    const g = new THREE.BoxGeometry(w, h, d), m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: col, flatShading: true }));
    m.position.set(x, y, z); sc.add(m);
    if (edges) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), edgeM));
    return m;
  };
  // suelo de papel con la pista dibujada
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshLambertMaterial({ color: 0xdccfb5 })); floor.rotation.x = -Math.PI / 2; sc.add(floor);
  const court = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 7.6), new THREE.MeshLambertMaterial({ color: 0xf2eadb })); court.rotation.x = -Math.PI / 2; court.position.y = 0.002; sc.add(court);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(1.9, 48), new THREE.MeshLambertMaterial({ color: 0xe8301f })); sun.rotation.x = -Math.PI / 2; sun.position.y = 0.003; sc.add(sun);   // el sol rojo del menú, bajo la mesa
  const courtLine = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(4.4, 7.6)), edgeM); courtLine.rotation.x = -Math.PI / 2; courtLine.position.y = 0.004; sc.add(courtLine);
  // mesa
  const top = cube(C.HALF_W * 2, 0.05, C.HALF_L * 2, 0x2f7df6, 0, C.TABLE_H - 0.025, 0);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cube(0.05, C.TABLE_H - 0.05, 0.05, 0x111111, x * (C.HALF_W - 0.12), (C.TABLE_H - 0.05) / 2, z * (C.HALF_L - 0.2), false);
  const line = (w, d, x, z) => cube(w, 0.004, d, 0xffffff, x, C.TABLE_H + 0.002, z, false);
  line(C.HALF_W * 2, 0.02, 0, C.HALF_L - 0.01); line(C.HALF_W * 2, 0.02, 0, -C.HALF_L + 0.01); line(0.01, C.HALF_L * 2, 0, 0);
  line(0.02, C.HALF_L * 2, C.HALF_W - 0.01, 0); line(0.02, C.HALF_L * 2, -C.HALF_W + 0.01, 0);
  cube(C.HALF_W * 2 + 0.3, C.NET_H, 0.012, 0xffffff, 0, C.TABLE_H + C.NET_H / 2, 0);
  // jugadores: cubito con «cabeza» y pala roja
  const player = (col, x, z, s) => {
    const g = new THREE.Group(); sc.add(g);
    const body = cube(0.46, 0.78, 0.4, col, 0, 0.39, 0); g.add(body);
    const head = cube(0.34, 0.3, 0.32, 0xffd166, 0, 0.93, 0); g.add(head);
    const pad = cube(0.18, 0.2, 0.025, 0xe8301f, -0.36 * s, 0.85, -0.25 * s); g.add(pad);
    g.position.set(x, 0, z); return g;
  };
  const me = player(0xffc629, 0.25, C.HALF_L + 0.55, 1), rival = player(0xe8301f, -0.25, -C.HALF_L - 0.6, -1);
  rival.rotation.y = Math.PI;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), new THREE.MeshLambertMaterial({ color: 0xffc629 })); sc.add(ball);
  const ballRing = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10), new THREE.MeshBasicMaterial({ color: INKC, side: THREE.BackSide })); ball.add(ballRing);
  const cam3 = new THREE.PerspectiveCamera(46, 600 / 350, 0.05, 60), cam1 = new THREE.PerspectiveCamera(66, 600 / 350, 0.05, 60);
  fovPv = { r, sc, cam3, cam1, me, top, ball, t: 0 };
}
function fovPreview(show) {
  if (show) {
    fovPvHide = 0;
    if (!fovPvOn) { fovPvOn = true; $('fovPrev').classList.add('on'); if (!fovPv) buildFovPreview(); requestAnimationFrame(fovPreviewFrame); }
  } else fovPvHide = performance.now() + 1600;   // se queda un momento al soltar
}
let fovPvLast = 0;
function fovPreviewFrame(now) {
  if (!fovPvOn) return;
  if ((fovPvHide && now > fovPvHide) || !settingsOpen) { fovPvOn = false; fovPvHide = 0; $('fovPrev').classList.remove('on'); return; }
  const dt = Math.min(0.05, (now - (fovPvLast || now)) / 1000); fovPvLast = now;
  const P = fovPv, f = Math.max(50, Math.min(90, +settings.fov || 66));
  $('fovPrevV').textContent = f + '°'; $('fovPrev3').textContent = (f - 20) + '°'; $('fovPrev1').textContent = f + '°';
  // mesa del color del escenario actual; jugador con tu camiseta
  const st = stageById(arena.stage); if (st && st.table) P.top.material.color.setHex(st.table[0]);
  P.me.children[0].material.color.set(settings.look.shirtColor || '#ffc629');
  // la bola va y viene en arco por encima de la red
  P.t += dt * 0.55; const k = (Math.sin(P.t * Math.PI) + 1) / 2;
  P.ball.position.set(-0.2 + k * 0.45, C.TABLE_H + 0.06 + Math.abs(Math.sin(P.t * Math.PI * 2)) * 0.32, (k - 0.5) * 2 * (C.HALF_L + 0.2));
  // 3ª persona: misma colocación que en el partido, con el zoom guardado
  const t = Math.max(0, Math.min(1, ((+settings.zoom || 0.55) - FP_ZOOM) / (1 - FP_ZOOM)));
  P.cam3.fov = f - 20; P.cam3.position.set(0.25 * (0.6 - t * 0.25) + 0.35, 1.75 + t * 1.95, C.HALF_L + 0.55 + 1.0 + t * 2.4); P.cam3.lookAt(0.03, 0.4 + (1 - t) * 0.2, -0.4 - t * 0.45); P.cam3.updateProjectionMatrix();
  // 1ª persona: ojos del jugador (su cubito no se ve, como en el juego)
  P.cam1.fov = f; P.cam1.position.set(0.25 + 0.24, 1.32, C.HALF_L + 0.55 + 0.95); P.cam1.lookAt(0.05, 0.36, -1.4); P.cam1.updateProjectionMatrix();
  const r = P.r; r.setScissorTest(true);
  P.me.visible = true; r.setViewport(0, 350, 600, 350); r.setScissor(0, 350, 600, 350); r.render(P.sc, P.cam3);
  P.me.children[0].visible = P.me.children[1].visible = false;
  r.setViewport(0, 0, 600, 350); r.setScissor(0, 0, 600, 350); r.render(P.sc, P.cam1);
  P.me.children[0].visible = P.me.children[1].visible = true;
  requestAnimationFrame(fovPreviewFrame);
}
$('setFov').addEventListener('pointerdown', () => fovPreview(true));
$('setFov').addEventListener('focus', () => fovPreview(true));
addEventListener('pointerup', () => { if (fovPvOn) fovPreview(false); });
$('setFov').addEventListener('blur', () => fovPreview(false));
document.querySelectorAll('#settings .seg2[data-k]').forEach(s => s.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  settings[s.dataset.k] = b.dataset.v; applySettings(); SFX.blip();
  if (s.dataset.k === 'quality') applyQuality();
  if (s.dataset.k === 'showControls') $('controls').classList.toggle('off', !+settings.showControls);
  refreshSettingsUI();
}));
$('fsBtn').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
  setTimeout(refreshSettingsUI, 300);
});
$('settingsBtn').onclick = () => { SFX.blip(); openSettings(true); };
$('pauseSettings').onclick = () => openSettings(true);
$('settingsClose').onclick = () => openSettings(false);
applyAudioSettings();
applyQuality();
function again() {
  if (tourRun) { tourRun.show = true; return toMenu(); }
  if (storyRun) return storyAgain();
  if (!G.online) return startGame();
  rematch.me = true; netSend({ t: 'rematch' });
  $('againBtn').classList.add('waiting');
  tryRematch();
}
$('againBtn').onclick = again;
$('menuBtn').onclick = () => (storyRun ? storyOutro(() => toMenu()) : toMenu());
$('resumeBtn').onclick = () => setPause(false);
$('restartBtn').onclick = startGame;
$('quitBtn').onclick = () => toMenu();
$('pauseBtn').onclick = () => setPause(true);
function refreshMute() { $('muteBtn').classList.toggle('off', isMuted()); $('muteLbl').textContent = isMuted() ? 'Silencio' : 'Sonido'; }
$('muteBtn').onclick = () => { initAudio(); toggleMute(); refreshMute(); };

// ---------- HUD ----------
// ---------- Rachas ----------
const powKey = () => (padActive ? 'B' : free() ? 'F' : 'F · Q · E');
function refreshStreak() {
  const on = !G.demo && G.streak && (screen === 'game' || screen === 'pause');
  const n = on ? G.streak[0] : 0, stash = on ? G.stash[0] : null;
  show('streak', !!on && (n >= 2 || !!stash));
  if (!on) { $('powTags').innerHTML = ''; return; }
  $('stN').textContent = n;
  $('streak').classList.toggle('hot', n >= 3);
  const p = stash && POWERS[stash];
  show('stPow', !!p);
  if (p) {
    $('stPow').style.setProperty('--pc', p.color);
    $('stName').textContent = p.name; $('stKey').textContent = powKey();
    $('stPow').classList.toggle('blocked', !!G.active[0]);
  }
  // poderes activos (de los dos equipos) con los puntos que les quedan
  $('powTags').innerHTML = [0, 1].map(t => {
    const a = G.active[t]; if (!a) return '';
    const P0 = POWERS[a.id];
    return `<div class="pow-tag ${t ? 'them' : 'me'}" style="--pc:${P0.color}"><b>${P0.name}</b><span>${t ? teamName(1) : (G.chars.length === 4 ? 'Tu equipo' : 'Tú')} · ${a.left} ${a.left === 1 ? 'punto' : 'puntos'}</span></div>`;
  }).join('');
}
function usePower() {
  if (screen !== 'game' || G.demo) return;
  const id = activatePower(0);
  if (!id) { if (G.stash[0] && G.active[0]) hint('Espera a que termine tu racha actual'); return; }
  if (G.online) netSend({ t: 'power', id });
}
$('stPow').addEventListener('pointerdown', e => { e.stopPropagation(); initAudio(); usePower(); });

function refreshHUD() {
  refreshStreak();
  $('s0').textContent = G.score[0]; $('s1').textContent = G.score[1];
  $('name0').textContent = teamName(0) || 'Tú';
  $('name1').textContent = teamName(1) + (G.online ? '' : roster.length === 2 ? ' · ' + C.DIFFS[G.diff].name : '');
  $('target').textContent = G.bestOf > 1 ? `${G.games[0]}–${G.games[1]} · J${G.gameNo} · A ${G.target}` : 'A ' + G.target;
  const st = G.chars[G.server] ? G.chars[G.server].team : -1;
  $('srv0').classList.toggle('on', st === 0 && G.phase !== 'over');
  $('srv1').classList.toggle('on', st === 1 && G.phase !== 'over');
}
function bump(id) { const e = $(id); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
function hint(html) {
  if (html && !aidsOn() && /anillo/.test(html)) html = '';   // sin ayudas no hay anillo del que hablar
  $('hint').innerHTML = html; $('hint').classList.toggle('on', !!html);
}
// rojizos (rival, fallos, fuego) → rojo; todo lo demás → amarillo
function palAcc(hex) {
  const c = new THREE.Color(hex), hsl = {}; c.getHSL(hsl);
  const red = hsl.s > 0.3 && (hsl.h > 0.88 || hsl.h < 0.06);
  return red ? '--acc:var(--red);--acc-ink:var(--paper)' : '--acc:var(--yellow);--acc-ink:var(--ink)';
}
function banner(text, sub = '', acc = '#ffc93c') {
  const b = $('banner');
  b.innerHTML = `<div class="big" style="${palAcc(acc)};--rot:${(Math.random() * 6 - 4).toFixed(1)}deg"><span>${text}</span></div>${sub ? `<div class="sub"><span>${sub}</span></div>` : ''}`;
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}
function toScreen(v) {
  tmpV.copy(v).project(camera);
  return { x: (tmpV.x + 1) / 2 * innerWidth, y: (1 - tmpV.y) / 2 * innerHeight, front: tmpV.z < 1 };
}
function pop3D(text, pos, cls = '') {
  const s = toScreen(pos); if (!s.front) return;
  const d = document.createElement('div');
  d.className = 'pop ' + cls; d.textContent = text;
  d.style.left = s.x + 'px'; d.style.top = s.y + 'px';
  $('pops').appendChild(d);
  setTimeout(() => d.remove(), 1100);
}

// ---------- Cuenta atrás y emotes ----------
function showCount(n) {
  const el = $('count');
  el.textContent = n > 0 ? n : '¡YA!';
  el.className = 'show' + (n === 0 ? ' go' : '');
  void el.offsetWidth; el.classList.add('anim');
  SFX.count(n);
}
const EMOTE_ICON = { dance: '♪ ♫', laugh: 'JA JA', taunt: '¡BAH!', cry: 'BUAA', love: '♥', angry: '#@%!' };
const bubbles = [];
function showEmote(i, id) {
  const el = document.createElement('div');
  el.className = 'emote-bubble e-' + id;
  el.textContent = EMOTE_ICON[id] || '!';
  $('pops').appendChild(el);
  bubbles.push({ i, el, t: 2.1 });
  SFX.emote(id);
}
function updateBubbles(dt) {
  for (let k = bubbles.length - 1; k >= 0; k--) {
    const b = bubbles[k]; b.t -= dt;
    const c = G.chars[b.i];
    if (b.t <= 0 || !c) { b.el.remove(); bubbles.splice(k, 1); continue; }
    const h = views[b.i] ? 1.55 * (views[b.i].look.height || 1) : 1.55;
    const s = toScreen(tmpV.set(c.x, h, c.z));
    b.el.style.left = s.x + 'px'; b.el.style.top = s.y + 'px';
    b.el.style.opacity = Math.min(1, b.t * 3);
  }
}

// ---------- Eventos del juego ----------
const COLS = [C.PALETTE.player, C.PALETTE.cpu];
let tutorialHits = 0;
onEvent((type, d) => {
  if (type === 'match') { table.scale.set(C.TABLE_SCALE, 1, C.TABLE_SCALE); fx.clearTrail(); refreshHUD(); tutorialHits = 0; return; }
  if (type === 'streak') {
    if (G.demo) return;
    const p = POWERS[d.id], mine = d.team === 0;
    // después del cartel del punto
    setTimeout(() => {
      if (mine) { banner(`¡Racha de ${d.n}!`, `${p.name} · pulsa ${powKey()} cuando quieras`, p.color); SFX.select(); setTimeout(() => SFX.coin(), 120); }
      else banner(`¡${teamName(1)} va en racha!`, `${d.n} puntos seguidos · cuidado`, '#ff6b8b');
      refreshStreak();
    }, 1000);
    refreshStreak();
    return;
  }
  if (type === 'power') {
    const p = POWERS[d.id], mine = d.team === 0;
    banner(p.name, mine ? p.desc : `${teamName(1)}: ${p.desc.toLowerCase()}`, p.color);
    SFX.smash(); setTimeout(() => SFX.select(), 150);
    arena.hype(0.8); shake = Math.max(shake, 0.12);
    // destello sobre quien recibe el efecto
    const targets = G.chars.filter(c => (['dizzy', 'freeze'].includes(d.id) ? c.team !== d.team : c.team === d.team));
    for (const c of targets) { fx.ring(tmpV.set(c.x, 1.0, c.z), p.color, 0.9, false, 0.6); fx.star(tmpV.set(c.x, 1.3, c.z), new THREE.Color(p.color).getHex(), 0.45); }
    refreshStreak();
    return;
  }
  if (type === 'powerEnd') { refreshStreak(); return; }
  if (type === 'count') {
    if (G.demo) return;
    showCount(d.n);
    return;
  }
  if (type === 'game') {
    refreshHUD();
    if (!G.demo) banner(d.winner === 0 ? '¡Juego para ti!' : '¡Juego para ' + teamName(1) + '!', `Juegos ${d.games[0]}–${d.games[1]}`, d.winner === 0 ? '#4da8ff' : '#ff6b8b');
    return;
  }
  if (type === 'newgame') { refreshHUD(); if (!G.demo) setTimeout(() => banner(`Juego ${d.gameNo}`, `Juegos ${d.games[0]}–${d.games[1]}`, '#ffc93c'), 50); return; }
  if (type === 'emote') {
    showEmote(d.c, d.id);
    if (G.online && !d.net && G.chars[d.c] && !G.chars[d.c].remote) netSend({ t: 'emote', id: d.id }, d.c);
    return;
  }
  if (type === 'serve') {
    refreshHUD(); REC.length = 0; lastHitSmash = false;
    if (G.demo) { hint(''); return; }
    const kp = keyPoint(), scr = G.score, deuce = scr[0] === scr[1] && scr[0] >= G.target - 1;
    if (kp || deuce) setTimeout(() => {
      if (kp) banner(kp.match ? 'Punto de partido' : 'Punto de juego', kp.team === 0 ? (G.chars.length === 4 ? 'Para tu equipo' : 'Para ti') : 'Para ' + teamName(1), '#ffc93c');
      else banner('Iguales', 'Hay que ganar por dos', '#ffc93c');
    }, 30);
    if ((kp || deuce) && waveGame !== G.gameNo && !stageById(arena.stage).bare) { waveGame = G.gameNo; arena.wave(); }
    if (kp && tvAllowed()) { tvShot = { who: G.server, t: 1.15 }; camSnap = true; }
    const sc = G.chars[G.server];
    if (G.server === 0) {
      banner('Tu saque', free() ? 'Golpea la bola con la pala' : 'Haz clic para sacar', '#4da8ff');
      hint(free() ? 'Mueve la pala contra la bola con un <b>swing hacia arriba</b>'
        : 'Apunta en la mesa rival y <b>haz clic</b> para sacar');
    } else {
      const sn = G.server === 2 ? 'tu compañero' : (roster[G.server] ? roster[G.server].look.name : 'la CPU');
      banner(`Saca ${sn}`, sc.team === 0 ? 'Tu equipo saca' : 'Prepárate', sc.team === 0 ? '#4da8ff' : '#ff6b8b');
      hint(tutorialHits < 3 ? (free() ? 'Pon la pala en el <b>anillo</b> y haz swing al llegar la bola'
        : '<b>Haz clic</b> cuando el anillo se cierre sobre la bola') : '');
    }
    return;
  }
  if (type === 'swing') { SFX.whoosh(); return; }
  if (type === 'whiff') {
    SFX.whiff();
    const c = G.chars[0];
    pop3D(d.msg, tmpV.set(c.x, 1.5, c.z), 'weak');
    return;
  }
  if (type === 'hit') {
    lastHitSmash = !!d.smash;
    if (d.c === 0 && d.smash) daily('smash');
    if (d.c === 0 && d.grade === 'perfect') daily('perfect');
    if (!G.demo && G.rally >= 8 && G.rally % 4 === 0 && G.rally % 10 !== 0) { SFX.ooh(); arena.hype(0.15); }
    // Online: mi golpe lo decido yo y se lo envío al rival (estado exacto de la bola)
    if (G.online && !d.remote && G.chars[d.c] && !G.chars[d.c].remote) {
      netSend({ t: 'hit', b: ballSnapshot(), kind: G.ball.kind, rally: G.rally,
        meta: { type: d.type, smash: d.smash, power: d.power, q: d.q, grade: d.grade, serve: d.serve, side: d.side, bh: G.chars[d.c].backhand } }, d.c);
    }
    referee.onRally(G.rally);
    if (!G.demo && d.c === 0) tutorialHits++;
    if (!G.demo && d.team === 1 && tutorialHits < 3) hint(free() ? 'Lleva la pala al <b>anillo</b>: se pone verde cuando estás bien colocado'
      : '<b>Ahora:</b> haz clic cuando el anillo amarillo se cierre sobre la bola');
    else hint('');
    const pos = new THREE.Vector3(d.x, d.y, d.z);
    if (d.smash) {
      SFX.smash();
      fx.star(pos, 0xffd166, 0.7); fx.ring(pos, 0xff6b3d, 0.9);
      shake = 0.13; hitstop = 0.07; slow = 0.35; if (!G.demo) camPunch = 1.6;
      pop3D('¡SMASH!', pos, 'smash');
      arena.hype(0.4);
    } else {
      SFX.paddle(d.power);
      fx.star(pos, 0xffffff, 0.22 + d.power * 0.15);
      fx.ring(pos, COLS[d.c], 0.35);
      shake = Math.max(shake, 0.015 + 0.02 * d.power);
      if (!G.demo) camPunch = Math.max(camPunch, 0.35 + 0.5 * d.power);
    }
    if (d.grade === 'perfect') {
      SFX.perfect();
      const hb = G.ball, om = Math.hypot(hb.wx, hb.wy, hb.wz);
      const human = roster[d.c] && roster[d.c].ctrl !== 'ai';
      if (human && !d.serve && !d.smash && om > 80) { aura = { id: hb.hitId, k: Math.min(1, (om - 60) / 80), color: Math.abs(hb.wy) > 55 ? 0x5dffb0 : d.type === 'back' ? 0x7fd8ff : 0xffc44d }; fx.ring(pos, aura.color, 0.32); }
      if (d.c === 0 && !G.demo) { pop3D('¡PERFECTO!', pos.clone().add(tmpV.set(0, 0.25, 0)), 'perfect'); hitstop = Math.max(hitstop, 0.05); }
    } else if (d.grade === 'weak' && d.c === 0 && !G.demo) pop3D('flojo…', pos, 'weak');
    if (Math.abs(d.side) > 50 && !G.demo) pop3D('¡CURVA!', pos.clone().add(tmpV.set(0, -0.2, 0)), 'curve');
    if (!G.demo && G.rally >= 10 && G.rally % 10 === 0) { banner(`¡RALLY ${G.rally}!`, '', '#7bdff2'); arena.hype(0.5); SFX.cheer(); }
    return;
  }
  if (type === 'bounce') {
    if (d.type === P.EV_TABLE) { SFX.table(d.v); fx.ring(tmpV.set(d.x, C.TABLE_H + 0.004, d.z), 0xffffff, 0.22, true, 0.4); }
    else if (d.type === P.EV_NET) { SFX.net(); if (!G.demo && G.phase === 'rally' && G.rally > 0) SFX.gasp(); }
    if (d.type === P.EV_TABLE && !G.demo && G.phase === 'rally' && (Math.abs(d.x) > C.HALF_W - 0.04 || Math.abs(d.z) > C.HALF_L - 0.05)) SFX.gasp();
    else SFX.floor(d.v);
    return;
  }
  if (type === 'point') {
    if (!G.demo) camPoint = 1;   // leve acercamiento al cerrar el punto
    // cierre de juego o de partido: plano corto del ganador; jugada destacada: repetición (no online)
    const closing = d.gameWon !== undefined || G.winner >= 0;
    if (closing && tvAllowed()) { tvShot = { who: d.winner === 0 ? 0 : 1, t: 1.3 }; camSnap = true; }
    if (!G.demo && !G.online && +settings.replays && (G.rally >= 8 || (lastHitSmash && G.rally >= 3) || (closing && G.rally >= 4))) pendingReplay = time + (closing ? 1.45 : 1.0);
    referee.onPoint(d.winner, G.rally);
    if (storyRun) storyRun.pts[d.winner]++;
    if (d.winner === 0) { daily('pointWin'); if (G.rally >= 10) daily('rallyWin10'); if (d.reason === '¡ACE!' && G.server === 0) daily('ace'); }
    if (G.online && d.auth) netSend({ t: 'pt', w: d.winner, reason: d.reason, score: d.score, games: d.games });
    refreshHUD(); bump('s' + d.winner);
    const w = G.chars[d.winner === 0 ? 0 : 1];
    fx.confetti(tmpV.set(w.x, 1.4, w.z), d.winner === 0 ? 70 : 35);
    if (!G.demo) {
      const sub = d.winner === 0 ? (G.chars.length === 4 ? 'Punto para tu equipo' : 'Punto para ti') : `Punto para ${teamName(1)}`;
      banner(d.reason, sub, d.winner === 0 ? '#4da8ff' : '#ff6b8b');
      if (d.winner === 0) SFX.cheer(); else SFX.aww();
      arena.cheer(d.winner, 1);
    } else arena.cheer(d.winner, 0.6);
    return;
  }
  if (type === 'over') {
    refreshHUD();
    const won = d.winner === 0;
    won ? SFX.win() : SFX.lose();
    hint('');
    $('overKicker').textContent = `Final · ${G.online ? 'Online' : 'CPU ' + C.DIFFS[G.diff].name} · ${G.chars.length === 4 ? '2 contra 2' : '1 contra 1'}${G.bestOf > 1 ? ' · juegos ' + G.games[0] + '–' + G.games[1] : ''}`;
    $('overTitle').textContent = won ? 'Victoria' : 'Derrota';
    $('overTitle').className = 'sheet-title ' + (won ? 'win' : 'lose');
    const fin = G.bestOf > 1 ? G.games : G.score;
    $('oS0').textContent = fin[0]; $('oS1').textContent = fin[1];
    $('overStats').innerHTML =
      `<div><b>${G.stats.longest}</b><span>Rally máx.</span></div>` +
      `<div><b>${G.stats.perfect[0]}</b><span>Perfectos</span></div>` +
      `<div><b>${G.stats.smash[0]}</b><span>Smashes</span></div>` +
      `<div><b>${G.stats.aces[0]}</b><span>Aces</span></div>`;
    // desafíos del día
    daily('match'); if (storyRun) daily('story');
    if (won) { daily('win'); if (!G.online && G.diff >= 2) daily('winHard'); if (G.chars.length === 4) daily('winDoubles'); if (matchReal) daily('winReal'); if (tourRun) daily('winTour'); }
    // Pongcoins: solo para el ganador
    const sr = storyRun ? storyOver(won) : null, tr = tourRun ? tourOver(won) : null;
    const reward = sr ? sr.coins : tr ? 0 : won ? matchReward({ online: G.online, diff: G.diff, target: G.target, bestOf: G.bestOf }) : 0;
    recordMatch(won, reward); refreshCoins();
    $('againBtn').querySelector('span').textContent = sr ? sr.label : tr ? 'Ver el cuadro' : 'Revancha';
    $('menuBtn').querySelector('span').textContent = sr ? 'Mapa' : 'Menú principal';
    const rw = $('overReward'); rw.classList.remove('hidden');
    rw.className = 'reward ' + (won ? 'won' : 'lost') + (sr ? ' story' : '');
    if (tr) rw.className = 'reward ' + (won ? 'won' : 'lost') + ' tour';
    rw.innerHTML = sr ? sr.html : tr ? tr.html : won
      ? `<span class="rw-plus">+${reward}</span><svg><use href="#i-coin"/></svg><div><b>Pongcoins</b><span>Total: ${PR.coins} · gástalas en el vestidor y el Taller</span></div>`
      : `<svg><use href="#i-coin"/></svg><div><b>Sin Pongcoins esta vez</b><span>Solo gana monedas quien gana el partido · tienes ${PR.coins}</span></div>`;
    if (won) setTimeout(() => SFX.coin(), 600);
    show('over', true);
    if (won) fx.confetti(tmpV.set(0, 2, 0), 120);
  }
});

// ---------- Entrada ----------
const keys = new Set();
const mouse = { x: innerWidth / 2, y: innerHeight * 0.45, vx: 0, t: 0, has: false };
const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
const tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -C.TABLE_H);
const hitP = new THREE.Vector3();

const handPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
function updateAim() {
  if (!mouse.has || padActive) return;
  ndc.set(mouse.x / innerWidth * 2 - 1, -(mouse.y / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  if (free() && screen === 'game') {
    // Mano libre: el ratón se proyecta sobre el plano vertical de la pala
    if (G.real && G.chars[0]) {
      // Realista: la altura del cursor en pantalla también es profundidad (abajo = pegada al cuerpo, arriba = adelantada)
      const c = G.chars[0], u = Math.max(0, Math.min(1, (0.9 - mouse.y / innerHeight) / 0.75));
      G.hand.tdepth = 0.04 + 0.62 * u * u * (3 - 2 * u);
      handPlane.constant = -(c.z - c.sign * (0.08 + G.hand.tdepth));
    } else handPlane.constant = -G.hand.z;
    if (raycaster.ray.intersectPlane(handPlane, hitP)) { G.hand.tx = hitP.x; G.hand.ty = hitP.y; }
    return;
  }
  if (raycaster.ray.intersectPlane(tablePlane, hitP)) {
    G.aim.x = Math.max(-C.HALF_W + 0.08, Math.min(C.HALF_W - 0.08, hitP.x));
    G.aim.z = Math.max(-C.HALF_L + 0.1, Math.min(-0.22, hitP.z));
  }
}
addEventListener('pointermove', e => {
  const now = performance.now();
  const dtm = Math.max(1, now - mouse.t);
  const vx = (e.clientX - mouse.x) / dtm * 1000;
  mouse.vx = mouse.vx * 0.5 + vx * 0.5;
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = now; mouse.has = true;
  if (padActive && Math.abs(vx) > 60) setPadActive(false);
});
const app = $('app');
app.addEventListener('pointerdown', e => {
  initAudio();
  if (replay) { endReplay(); return; }
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.has = true;
  if (screen !== 'game' || e.pointerType === 'touch') return;
  if (free()) { G.hand.rollTarget = e.button === 2 ? 1 : -1; return; }
  startCharge(G.chars[0], e.button === 2 ? 'back' : 'top');
});
addEventListener('pointerup', e => {
  if (!free()) return;
  if (e.buttons & 1) G.hand.rollTarget = -1; else if (e.buttons & 2) G.hand.rollTarget = 1; else G.hand.rollTarget = 0;
});
function doRelease() {
  const c = G.chars[0];
  if (screen !== 'game' || !c || c.ai || !c.charging) return;
  G.flick = -(mouse.vx / innerWidth) * 70;
  releaseCharge(c);
}
addEventListener('pointerup', e => { if (e.pointerType !== 'touch') doRelease(); });
addEventListener('contextmenu', e => e.preventDefault());

for (const [id, type] of [['tTop', 'top'], ['tBack', 'back']]) {
  const b = $(id);
  b.addEventListener('pointerdown', e => { e.stopPropagation(); initAudio(); if (screen === 'game') startCharge(G.chars[0], type); });
  b.addEventListener('pointerup', e => { e.stopPropagation(); mouse.vx = 0; doRelease(); });
  b.addEventListener('pointerleave', () => { mouse.vx = 0; doRelease(); });
}
if (matchMedia('(pointer: coarse)').matches) { $('touch').classList.remove('hidden'); $('controls').classList.add('hidden'); }

const ACT_TOP = ['Space', 'KeyJ'], ACT_BACK = ['KeyK', 'ShiftLeft', 'ShiftRight'];
addEventListener('keydown', e => {
  initAudio();
  if (replay) { e.preventDefault(); endReplay(); return; }
  if (profileOpen) { if (e.code === 'Enter') { e.preventDefault(); saveProfile(); } else if (e.code === 'Escape') closeProfile(); return; }
  if (settingsOpen) { if (e.code === 'Escape' || e.code === 'Enter') { e.preventDefault(); openSettings(false); } return; }
  if (e.target && e.target.tagName === 'INPUT') { if (e.code === 'Enter' || e.code === 'Escape') e.target.blur(); return; }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyM') { toggleMute(); refreshMute(); return; }
  // P (o H) oculta / muestra el panel de controles durante el partido
  if (e.code === 'KeyP' || e.code === 'KeyH') { $('controls').classList.toggle('off'); return; }
  // V: ayudas visuales (en Realista solo para este partido; en Arcade cambia el ajuste)
  if (e.code === 'KeyV' && screen === 'game' && !G.demo) {
    if (matchReal) realAids = !realAids; else { settings.aids = +settings.aids ? 0 : 1; applySettings(); }
    if (!aidsOn()) hint('');
    const tag = $('camTag'); tag.textContent = 'Ayudas visuales: ' + (aidsOn() ? 'sí' : 'no'); tag.classList.add('on'); camTagTimer = 1.4;
    SFX.blip(); return;
  }
  if (comicOpen()) return;
  if (tourScreen.isOpen()) { tourScreen.key(e.code); return; }
  if (story.isOpen()) { story.key(e.code); return; }
  if (prelobbyOpen()) {
    if (e.code === 'Enter') prelobbyGo(); else if (e.code === 'Escape') show('prelobby', false);
    return;
  }
  if (screen === 'menu') {
    if (menuPane === 'online' && (e.code === 'Enter' || e.code === 'Space')) { if (online.S.active) online.start(); return; }
    menu.key(e.code); return;
  }
  if (e.code === 'Tab') { e.preventDefault(); if (G.phase !== 'over') toggleStyle(); return; }
  if (e.code === 'Escape') { if (screen === 'game') setPause(true); else if (screen === 'pause') setPause(false); return; }
  if (screen !== 'game') return;
  if (G.phase === 'over') { if (e.code === 'Enter') again(); else if (e.code === 'Escape') toMenu(); return; }
  if (e.code === 'KeyF' || (!free() && (e.code === 'KeyQ' || e.code === 'KeyE'))) { usePower(); return; }
  // Emotes: teclas 1–6
  const em = /^Digit([1-6])$/.exec(e.code);
  if (em) { doEmote(0, C.EMOTES[+em[1] - 1].id); return; }
  if (free()) {
    if (e.code === 'KeyQ') G.hand.rollTarget = -1;
    else if (e.code === 'KeyE') G.hand.rollTarget = 1;
    return;
  }
  if (ACT_TOP.includes(e.code)) startCharge(G.chars[0], 'top');
  else if (ACT_BACK.includes(e.code)) startCharge(G.chars[0], 'back');
});
addEventListener('keyup', e => {
  keys.delete(e.code);
  if ((e.code === 'KeyQ' || e.code === 'KeyE') && free()) G.hand.rollTarget = keys.has('KeyQ') ? -1 : keys.has('KeyE') ? 1 : 0;
  if (ACT_TOP.includes(e.code) || ACT_BACK.includes(e.code)) { mouse.vx = 0; doRelease(); }
});
addEventListener('blur', () => { keys.clear(); if (G.chars[0]) releaseCharge(G.chars[0]); });
function keyAxes() {
  const k = c => keys.has(c);
  return {
    x: (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0),
    z: (k('KeyS') || k('ArrowDown') ? 1 : 0) - (k('KeyW') || k('ArrowUp') ? 1 : 0),
  };
}

// ---------- Mando ----------
const pad = createGamepad(on => { toast(on ? 'Mando conectado · pulsa <b>A</b> para elegir' : 'Mando desconectado', on ? 'ok' : 'bad'); if (!on) setPadActive(false); });
let padActive = false, padWake = false, padCharge = false, padArmed = '', gpEl = null, navT = 0, navKey = '', lastLayer = null;
function setPadActive(on) {
  if (padActive === on) return;
  padActive = on; setPadHints(on);
  renderControls(ctrlKey());
  if (!on) { setGp(null); $('gpTag').classList.remove('on'); }
}
function fakeKey(code) {
  dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true }));
  dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true }));
}
// capa de interfaz que tiene el foco ahora mismo (null = jugando)
function uiLayer() {
  if (profileOpen) return $('profile');
  if (settingsOpen) return $('settings');
  if (prelobbyOpen()) return $('prelobby');
  if (comicOpen()) return $('comic');
  if (tourScreen.isOpen()) return $('tour');
  if (story.isOpen()) return $('story');
  if (screen === 'pause') return $('pause');
  if (!$('over').classList.contains('hidden')) return $('over');
  if (screen === 'menu') return $('menu');
  return null;
}
function focusables(layer) {
  return [...layer.querySelectorAll('button, .nav-item, input, [data-gp]')].filter(el => {
    if (el.disabled) return false;
    const r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden';
  });
}
function setGp(el) {
  if (gpEl) gpEl.classList.remove('gp-focus');
  gpEl = el;
  if (!el) return;
  el.classList.add('gp-focus');
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  // en el menú, pasar por una sección la abre (como en las consolas)
  if (el.classList.contains('nav-item') && el.dataset.id !== 'play' && !el.classList.contains('active')) el.click();
}
function gpDefault(layer, els) {
  return els.find(e => e.classList.contains('nav-item') && e.classList.contains('active'))
    || els.find(e => e.classList.contains('primary')) || els[0];
}
function gpMove(dx, dy) {
  const layer = uiLayer(); if (!layer) return;
  const els = focusables(layer); if (!els.length) return;
  if (!gpEl || !els.includes(gpEl)) { setGp(gpDefault(layer, els)); return; }
  if (gpEl.type === 'range' && dx) { gpEl.value = +gpEl.value + dx * (+gpEl.step || 1); gpEl.dispatchEvent(new Event('input')); gpEl.dispatchEvent(new Event('change')); return; }
  const a = gpEl.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bs = Infinity;
  for (const el of els) {
    if (el === gpEl) continue;
    const r = el.getBoundingClientRect();
    // distancia desde el borde en la dirección pedida + desvío lateral penalizado
    const along = dx > 0 ? r.left - a.right : dx < 0 ? a.left - r.right : dy > 0 ? r.top - a.bottom : a.top - r.bottom;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if ((dx && (cx - ax) * dx <= 2) || (dy && (cy - ay) * dy <= 2)) continue;
    if (along < -r.width) continue;
    const perp = dx ? Math.abs(cy - ay) : Math.abs(cx - ax);
    const s = Math.max(0, along) + perp * 2.2;
    if (s < bs) { bs = s; best = el; }
  }
  if (best) { setGp(best); SFX.blip(); }
}
function gpActivate() {
  const layer = uiLayer(); if (!layer) return;
  if (layer === $('comic')) { comic.next(); return; }
  const els = focusables(layer);
  if (!gpEl || !els.includes(gpEl)) { setGp(gpDefault(layer, els)); return; }
  if (gpEl.tagName === 'INPUT' && gpEl.type !== 'range') { gpEl.focus(); return; }
  gpEl.click();
}
function padUI(dt) {
  const [lx, ly, rx, ry] = pad.axes;
  // dirección con repetición (cruceta o stick izquierdo)
  const dir = pad.held(BTN.UP) || ly < -0.6 ? 'u' : pad.held(BTN.DOWN) || ly > 0.6 ? 'd' : pad.held(BTN.LEFT) || lx < -0.6 ? 'l' : pad.held(BTN.RIGHT) || lx > 0.6 ? 'r' : '';
  const go = () => gpMove(dir === 'l' ? -1 : dir === 'r' ? 1 : 0, dir === 'u' ? -1 : dir === 'd' ? 1 : 0);
  if (dir !== navKey) { navKey = dir; navT = 0.38; if (dir) go(); }
  else if (dir && (navT -= dt) <= 0) { navT = 0.11; go(); }
  if (pad.down(BTN.A)) gpActivate();
  const layer = uiLayer();
  if (pad.down(BTN.B)) {
    if (layer === $('menu')) { const nav = document.querySelector('.nav-item.active'); if (nav && gpEl !== nav) setGp(nav); }
    else fakeKey('Escape');
  }
  if (pad.down(BTN.START)) {
    if (layer === $('prelobby')) prelobbyGo();
    else if (layer === $('story')) story.key('Enter');
    else if (layer === $('tour')) tourScreen.key('Enter');
    else if (layer === $('comic')) comic.next();
    else if (layer === $('pause')) setPause(false);
    else if (layer === $('over')) again();
    else if (layer === $('menu')) { if (menuPane === 'online' && online.S.active) online.start(); else menu.key('Enter'); }
    else fakeKey('Escape');
  }
  if (layer === $('menu') && (pad.down(BTN.LB) || pad.down(BTN.RB))) {
    menu.key(pad.down(BTN.LB) ? 'ArrowUp' : 'ArrowDown');
    setGp(document.querySelector('.nav-item.active'));
  }
  // stick derecho: girar al frijolito en el vestidor o desplazar el panel
  if (posing() && rx) { rot.auto = false; rot.yaw += rx * dt * 3.2; }
  else if (ry && gpEl) {
    let p = gpEl.parentElement;
    while (p && p !== document.body && !(p.scrollHeight > p.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement;
    if (p && p !== document.body) p.scrollTop += ry * dt * 700;
  }
}
const ZOOMS = [0.05, 0.3, 0.55, 0.85];
function padGame(dt) {
  const c = G.chars[0]; if (!c || c.ai) return;
  const [lx, ly, rx, ry] = pad.axes;
  if (pad.down(BTN.START)) { setPause(true); return; }
  if (G.phase === 'over') return;
  if (pad.down(BTN.BACK)) { toggleStyle(); return; }
  if (pad.down(BTN.B)) usePower();
  if (pad.down(BTN.Y)) {
    const z = ZOOMS.find(v => v > camZoom + 0.02) ?? ZOOMS[0];
    camZoom = z; settings.zoom = z.toFixed(2); applySettings();
    const tag = $('camTag'); tag.textContent = camZoom < FP_ZOOM ? 'Cámara: 1ª persona' : `Cámara: ${Math.round(camZoom * 100)}%`; tag.classList.add('on'); camTagTimer = 1.2;
  }
  // emotes: cruceta y clic de los sticks
  [BTN.UP, BTN.RIGHT, BTN.DOWN, BTN.LEFT, BTN.L3, BTN.R3].forEach((b, i) => { if (pad.down(b)) fakeKey('Digit' + (i + 1)); });
  // movimiento manual con el stick izquierdo
  if (!G.assist && (lx || ly)) c.keys = { x: Math.max(-1, Math.min(1, c.keys.x + lx)), z: Math.max(-1, Math.min(1, c.keys.z + ly)) };
  const useR = Math.hypot(rx, ry) > 0.02 || !G.assist;
  const sx = useR ? rx : lx, sy = useR ? ry : ly;
  if (free()) {
    // la pala va donde apunta el stick (posición absoluta): moverlo rápido = swing
    const reach = C.FREE_REACH * c.boost.reach;
    G.hand.tx = c.x + c.hand * 0.35 + sx * reach;
    G.hand.ty = 1.0 - sy * reach * 0.85;
    G.hand.tdepth = 0.04 + 0.62 * Math.max(0, Math.min(1, 0.5 - sy * 0.6));   // stick arriba = pala adelantada
    G.hand.rollTarget = pad.held(BTN.RB) || pad.held(BTN.RT) ? 1 : pad.held(BTN.LB) || pad.held(BTN.LT) ? -1 : 0;
    return;
  }
  // Clásico: el stick coloca la diana en la mesa rival (suelto = centro)
  const mid = (-C.HALF_L + 0.1 - 0.22) / 2, half = (C.HALF_L - 0.32) / 2;
  const tx = sx * (C.HALF_W - 0.1), tz = mid + sy * half, k = Math.min(1, dt * 12);
  G.aim.x += (tx - G.aim.x) * k; G.aim.z += (tz - G.aim.z) * k;
  // la pulsación queda "armada" mientras se mantiene: si llega en la cuenta atrás, carga en cuanto se pueda
  if (pad.down(BTN.RT) || pad.down(BTN.A)) padArmed = 'top';
  else if (pad.down(BTN.LT) || pad.down(BTN.X)) padArmed = 'back';
  if (padArmed && !c.charging) { startCharge(c, padArmed); if (c.charging) { padArmed = ''; padCharge = true; } }
  if (![BTN.RT, BTN.A, BTN.LT, BTN.X].some(pad.held)) padArmed = '';
  if (padCharge && !padArmed && ![BTN.RT, BTN.A, BTN.LT, BTN.X].some(pad.held)) {
    padCharge = false;
    if (c.charging) { G.flick = ((pad.held(BTN.LB) ? 1 : 0) - (pad.held(BTN.RB) ? 1 : 0)) * 60; releaseCharge(c); }
  }
}
function padFrame(dt) {
  if (!pad.poll()) return;
  // el primer toque solo despierta el mando (no pulsa nada)
  if (pad.touched() && !padActive) { setPadActive(true); initAudio(); lastLayer = null; padWake = true; }
  if (padWake) { if (!pad.touched() && !pad.axes.some(Boolean) && ![0, 1, 2, 3, 4, 5, 6, 7, 8, 9].some(pad.held)) padWake = false; else { const l = uiLayer(); if (l !== lastLayer) { lastLayer = l; if (l) setGp(gpDefault(l, focusables(l))); } return; } }
  if (!padActive) return;
  if (replay && (pad.down(BTN.A) || pad.down(BTN.B) || pad.down(BTN.START))) { endReplay(); return; }
  const layer = uiLayer();
  $('gpTag').classList.toggle('on', !!layer && !profileOpen);
  if (layer !== lastLayer) {
    // al abrirse una pantalla, el foco salta a su opción principal
    lastLayer = layer;
    if (layer) { const els = focusables(layer); if (!gpEl || !els.includes(gpEl)) setGp(gpDefault(layer, els) || null); }
  }
  if (layer) { padCharge = false; padArmed = ''; padUI(dt); return; }
  setGp(null);
  if (screen === 'game') padGame(dt);
}

// ---------- Cámara ----------
// Zoom con la rueda: 0 = primera persona … 1 = lejos
const FP_ZOOM = 0.12;
let camZoom = Math.max(0, Math.min(1, +settings.zoom || 0.55));
let fpActive = false;
let camTagTimer = 0;
function setFP(on) {
  if (fpActive === on) return;
  fpActive = on;
  views[0].setFirstPerson(on);
}
addEventListener('wheel', e => {
  // vestidor: la rueda acerca o aleja la cámara del frijolito (con límites)
  if (posing() && !e.target.closest('.menu-panel')) { e.preventDefault(); charZoom = Math.max(0, Math.min(1, charZoom + Math.sign(e.deltaY) * 0.08)); return; }
  if (screen !== 'game') return;
  e.preventDefault();
  camZoom = Math.max(0, Math.min(1, camZoom + Math.sign(e.deltaY) * 0.07));
  settings.zoom = camZoom.toFixed(2);
  try { localStorage.setItem('ppp-settings', JSON.stringify(settings)); } catch (err) { /* sin storage */ }
  const tag = $('camTag');
  tag.textContent = camZoom < FP_ZOOM ? 'Cámara: 1ª persona' : `Cámara: ${Math.round(camZoom * 100)}%`;
  tag.classList.add('on'); camTagTimer = 1.2;
}, { passive: false });

// =============================================================
//  RETRANSMISIÓN — repeticiones, planos de TV y público que sigue la tensión
// =============================================================
// Se graba cada fotograma del punto (bola + estado de cada personaje). En los puntos que lo merecen
// (peloteo largo, smash ganador, cierre de juego) se repite a cámara lenta con dos planos de TV.
const REC = [];
let replay = null, tvShot = null, camSnap = false, pendingReplay = null, lastHitSmash = false, waveGame = -1, crowdLvl = -1;
function crowdFor(id) {
  if (id === 'park' || id === 'warehouse') return stopCrowd();
  startCrowd(stageById(id).bare ? 'small' : 'big');
}
function recFrame() {
  if (G.demo || screen !== 'game' || replay || (G.phase !== 'rally' && G.phase !== 'point')) return;
  const b = G.ball;
  REC.push({ t: time, bx: b.x, by: b.y, bz: b.z, vis: !!b.live, sp: Math.hypot(b.vx, b.vy, b.vz),
    c: G.chars.map(c => ({ x: c.x, z: c.z, vx: c.vx, vz: c.vz, swing: c.swing, swingType: c.swingType, backhand: c.backhand, charging: c.charging, charge: c.charge,
      chargeType: c.chargeType, mood: c.mood, celebrate: c.celebrate, focus: c.focus, emote: c.emote ? { ...c.emote } : null, fh: c.freeHand ? { ...c.freeHand } : null })) });
  if (REC.length > 900) REC.shift();
}
function startReplay() {
  pendingReplay = null;
  if (REC.length < 30) return;
  const end = REC[REC.length - 1].t, i0 = Math.max(0, REC.findIndex(f => f.t >= end - 4.4));
  const frames = REC.slice(i0);
  replay = { frames, t: frames[0].t, t0: frames[0].t, t1: frames[frames.length - 1].t, speed: 0.5, i: 0, cut: -1, vis: true, sp: 0, proxies: G.chars.map(c => Object.create(c)) };
  tvShot = null; camSnap = true;
  document.body.classList.add('replaying'); hint('');
  fx.clearTrail();
}
function endReplay() {
  if (!replay) return;
  replay = null; camSnap = true; REC.length = 0;
  document.body.classList.remove('replaying');
  fx.clearTrail();
}
function applyReplay(dt) {
  const r = replay; r.t += dt * r.speed;
  if (r.t >= r.t1) { endReplay(); return false; }
  while (r.i < r.frames.length - 2 && r.frames[r.i + 1].t <= r.t) r.i++;
  const a = r.frames[r.i], n = r.frames[r.i + 1] || a, k = n.t > a.t ? Math.min(1, Math.max(0, (r.t - a.t) / (n.t - a.t))) : 0;
  ballPos.set(a.bx + (n.bx - a.bx) * k, a.by + (n.by - a.by) * k, a.bz + (n.bz - a.bz) * k);
  r.vis = a.vis; r.sp = a.sp;
  a.c.forEach((st, j) => {
    const p = r.proxies[j], nx = n.c[j] || st; if (!p) return;
    Object.assign(p, st); p.x = st.x + (nx.x - st.x) * k; p.z = st.z + (nx.z - st.z) * k; p.freeHand = st.fh;
  });
  return true;
}
// ¿alguien tiene punto de juego / de partido en el saque que empieza?
function keyPoint() {
  if (G.demo) return null;
  const tg = G.target, sc = G.score, need = Math.floor((G.bestOf || 1) / 2);
  for (const t of [0, 1]) if (sc[t] + 1 >= tg && sc[t] + 1 - sc[1 - t] >= 2) return { team: t, match: G.games[t] === need };
  return null;
}
const tvAllowed = () => !G.demo && screen === 'game' && camZoom >= FP_ZOOM && !replay;
// tensión del público: silencio en el saque, crece con el peloteo, estalla en el punto
function crowdTension() {
  if (screen !== 'game' || G.demo) return;
  const lvl = replay ? 0.45 : G.phase === 'serve' ? (G.count > 0 ? 0.28 : 0.1) : G.phase === 'rally' ? 0.3 + Math.min(0.55, G.rally * 0.045) : G.phase === 'point' ? 0.85 : 0.3;
  if (Math.abs(lvl - crowdLvl) > 0.02) { crowdLvl = lvl; setCrowdTension(lvl); }
}

const camPos = new THREE.Vector3(5, 3, 5), camLook = new THREE.Vector3(0, 0.8, 0);
const camTarget = new THREE.Vector3(), lookTarget = new THREE.Vector3();
// Dinamismo de cámara: pequeño «punch» en cada golpe, acercamiento lento durante el peloteo y al ganar el punto
let camPunch = 0, camPoint = 0, camRally = 0, fovDyn = 0;
function updateCamera(dt) {
  setFP(screen !== 'menu' && !G.demo && camZoom < FP_ZOOM && !replay && !tvShot);
  if (camTagTimer > 0 && (camTagTimer -= dt) <= 0) $('camTag').classList.remove('on');
  const aspect = innerWidth / innerHeight;
  const far = aspect < 1.3 ? 1.3 / aspect : 1;
  if (replay) {
    // Repetición: plano lateral de TV y, en la segunda mitad, a ras de mesa desde el poste de la red
    const r = replay, u = (r.t - r.t0) / Math.max(0.01, r.t1 - r.t0), cut = u < 0.55 ? 0 : 1;
    if (cut === 0) { camTarget.set(-3.3, 2.0, ballPos.z * 0.3); lookTarget.set(ballPos.x * 0.4, 0.8, ballPos.z * 0.75); }   // lado contrario a la silla del juez
    else { camTarget.set(1.6, 1.05, 0.7); lookTarget.set(ballPos.x, Math.max(0.6, ballPos.y), ballPos.z); }
    if (cut !== r.cut) { r.cut = cut; camSnap = true; }
  } else if (tvShot) {
    // Plano corto de TV: de frente al jugador, a la altura de la cara
    const c = G.chars[tvShot.who] || G.chars[0], sg = c.sign || 1;
    // contraplano desde el otro lado de la mesa, en diagonal y con tele: de cintura para arriba
    camTarget.set(c.x + 1.5, 1.32, c.z - sg * 3.6); lookTarget.set(c.x, 0.88, c.z);
  } else if (posing()) {
    // Vestidor: plano cercano del personaje, ligeramente desplazado para dejar sitio al panel
    // charZoom: 0 = primer plano de la cara · 1 = cuerpo entero con aire
    const p = G.chars[0], hs = settings.look.height, z = charZoom;
    camTarget.set(p.x - 0.1, 0.72 + hs * (0.62 - z * 0.24), p.z - (1.15 + z * 2.6) * far);
    lookTarget.set(p.x - 0.1, 0.42 + hs * (0.55 - z * 0.3), p.z);
  } else if (screen === 'menu') {
    // Plano "hero": de frente al jugador mientras juega la demo
    const p = G.chars[0];
    const a = 0.3 + Math.sin(time * 0.17) * 0.12, r = 3.3 * far;
    camTarget.set(p.x + Math.sin(a) * r, 1.45 + Math.sin(time * 0.23) * 0.08, p.z - Math.cos(a) * r);
    lookTarget.set(p.x + 0.42, 0.9, p.z - 0.6);
  } else if (fpActive) {
    // Primera persona: ojos del jugador, un poco detrás y a la derecha para ver la pala
    const p = G.chars[0];
    camTarget.set(p.x + 0.24, 1.32, p.z + 0.95);
    // la cabeza gira hacia la mesa: mira al centro (y un poco a la bola) aunque el jugador se vaya a un lado
    const bx = Number.isFinite(G.ball.x) ? Math.max(-1.2, Math.min(1.2, G.ball.x)) : 0;
    lookTarget.set(p.x * 0.12 + bx * 0.22 + 0.05, 0.36, -1.4);
  } else {
    // Tercera persona: zoom 0 (cerca) → 1 (lejos)
    const p = G.chars[0];
    const t = Math.max(0, Math.min(1, (camZoom - FP_ZOOM) / (1 - FP_ZOOM)));
    const back = 1.0 + t * 2.4, h = 1.75 + t * 1.95;
    // el peloteo largo acerca la cámara poco a poco; la bola tira un poco del encuadre
    camRally += ((G.phase === 'rally' ? Math.min(1, G.rally / 10) : 0) - camRally) * Math.min(1, dt * 1.2);
    const bz = Number.isFinite(G.ball.z) ? G.ball.z : 0, sway = Math.sin(time * 0.45) * 0.03;
    const dolly = camRally * 0.28 + camPoint * 0.3 + camPunch * 0.06;
    camTarget.set(p.x * (0.6 - t * 0.25) + G.ball.x * 0.14 + 0.35 + sway, h + (far - 1) * 1.4 - dolly * 0.35, C.HALF_L + 0.55 + back + (far - 1) * 2.6 - dolly);
    lookTarget.set(p.x * 0.05 + G.ball.x * 0.11 + 0.02, 0.4 + (1 - t) * 0.2 + camPunch * 0.03, -0.4 - t * 0.45 + Math.max(-0.35, Math.min(0.2, bz * 0.12)));
  }
  const k = 1 - Math.exp(-(replay ? 7 : tvShot ? 6 : posing() ? 5 : screen === 'menu' ? 1.5 : fpActive ? 10 : 4) * dt);
  if (camSnap) { camPos.copy(camTarget); camLook.copy(lookTarget); camSnap = false; }   // corte de TV: sin travelling
  camPos.lerp(camTarget, k); camLook.lerp(lookTarget, k);
  camPunch *= Math.exp(-7 * dt); camPoint *= Math.exp(-1.4 * dt);
  // FOV base del ajuste (1ª persona; la cámara normal usa 20° menos)
  const fovBase = replay ? 40 : tvShot ? 28 : screen === 'menu' || posing() ? (fpActive ? 66 : 46) : Math.max(50, Math.min(90, +settings.fov || 66)) - (fpActive ? 0 : 20);
  // FOV dinámico: se abre cuando la bola viene hacia mí y se cierra cuando está en el otro campo
  let dyn = 0;
  const playing = screen === 'game' && !G.demo && !posing();
  if (playing && +settings.dynFov) {
    const b = G.ball, live = G.phase === 'rally' && Number.isFinite(b.z);
    const near = live ? Math.max(0, Math.min(1, (b.z + C.HALF_L) / (2 * C.HALF_L + 0.5))) : 0.45;   // 0 = fondo rival · 1 = en mi pala
    const coming = live && b.lastHitter === 1 ? 1 : 0.55;
    dyn = (-3 + near * 8 * coming) * (fpActive ? 1 : 0.45);
    if (!fpActive) dyn -= camPunch * 1.8 + camPoint * 2.2 + camRally * 1.2;
  }
  fovDyn += (dyn - fovDyn) * Math.min(1, dt * 3.5);
  const fov = fovBase + fovDyn;
  if (Math.abs(camera.fov - fov) > 0.02) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 8); camera.updateProjectionMatrix(); }
  camera.position.copy(camPos);
  if (shake > 0.001) {
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake;
  }
  camera.lookAt(camLook);
  shake *= Math.exp(-8 * dt);
  const wantOff = screen === 'menu' && innerWidth > 1100 ? Math.round(-innerWidth * 0.0) : 0;
  if (wantOff !== camOff) { camOff = wantOff; if (wantOff) camera.setViewOffset(innerWidth, innerHeight, wantOff, 0, innerWidth, innerHeight); else camera.clearViewOffset(); }
}

// ---------- Capa 2D: anillo de timing y carga ----------
function label(s, text, color) {
  octx.font = '400 22px "PP Cifras", "Gasoek One", sans-serif'; octx.textAlign = 'center';
  octx.lineJoin = 'round'; octx.lineWidth = 7; octx.strokeStyle = '#22100F';
  octx.strokeText(text.toUpperCase(), s.x, s.y - 32);
  octx.fillStyle = color; octx.fillText(text.toUpperCase(), s.x, s.y - 32);
}
function drawOverlay() {
  octx.setTransform(dpr, 0, 0, dpr, 0, 0);
  octx.clearRect(0, 0, innerWidth, innerHeight);
  if (screen !== 'game' || G.demo) return;
  const c = G.chars[0], b = G.ball;
  const ring = (s, radius, color, w) => {
    octx.beginPath(); octx.arc(s.x, s.y, radius, 0, Math.PI * 2);
    octx.strokeStyle = '#22100F'; octx.lineWidth = w + 4; octx.stroke();
    octx.strokeStyle = color; octx.lineWidth = w; octx.stroke();
  };
  if (free() && aidsOn()) {
    // Mano libre: dónde cruzará la bola el plano de la pala
    const h = G.hand;
    if (G.phase === 'rally' && b.lastHitter === 1 && myHitTurn()) {
      const r = P.simToPlane(b, h.z, c.sign, 0, b.count === 1, 1.2);
      if (r && r.ok && r.t < 1.1) {
        const s = toScreen(tmpV.set(r.x, r.y, r.z));
        const R = freeR(c);
        const rpx = Math.abs(toScreen(tmpV.set(r.x + R, r.y, r.z)).x - s.x);
        const d = Math.hypot(r.x - h.x, r.y - h.y);
        const good = d < R * 0.55, ok = d < R;
        octx.setLineDash([6, 6]);
        ring(s, rpx, 'rgba(255,255,255,0.55)', 2);
        octx.setLineDash([]);
        ring(s, 8 + r.t * 60, good ? '#3ee0b0' : ok ? '#ffc93c' : '#ffffff', good ? 5 : 3);
        if (r.y > C.TABLE_H + C.SMASH_H) label(s, '¡Smash!', '#ffc93c');
      }
    }
    return;
  }
  if (aidsOn() && G.phase === 'rally' && b.lastHitter === 1 && myHitTurn() && c.swing <= 0 && !c.pending) {
    const r = P.simToPlane(b, paddleZ(c), c.sign, 0, b.count === 1, 1.2);
    if (r && r.ok && r.t < 1.1) {
      const s = toScreen(tmpV.set(r.x, r.y, r.z));
      const reach = Math.abs(r.x - c.x) <= C.REACH * c.boost.reach;
      const now = r.t < C.WIN_T * 0.3;
      const rad = 15 + r.t * 180;
      octx.lineCap = 'round';
      ring(s, 15, 'rgba(255,255,255,0.9)', 3);
      ring(s, rad, !reach ? '#ff6b6b' : now ? '#ffc93c' : '#ffffff', now ? 6 : 4);
      if (r.y > C.TABLE_H + C.SMASH_H) label(s, '¡Smash!', '#ffc93c');
    }
  }
  if (c.charging) {
    const at = padActive ? toScreen(tmpV.set(G.aim.x, C.TABLE_H, G.aim.z)) : mouse;
    const x = at.x, y = at.y;
    octx.beginPath(); octx.arc(x, y, 26, 0, Math.PI * 2);
    octx.strokeStyle = 'rgba(42,33,64,0.5)'; octx.lineWidth = 9; octx.stroke();
    octx.beginPath(); octx.arc(x, y, 26, -Math.PI / 2, -Math.PI / 2 + c.charge * Math.PI * 2);
    octx.strokeStyle = c.charge >= 1 ? '#ff6b3d' : c.chargeType === 'back' ? '#6bc8ff' : '#ffd166';
    octx.lineWidth = 6; octx.stroke();
  }
}

// ---------- Marcador de turno (dobles) ----------
// Dos marcadores: el PRINCIPAL (triángulo relleno del color del equipo) sobre quien debe golpear ahora y el
// SECUNDARIO (hueco, más pequeño) sobre quien responderá después — medio turno de antelación para que nadie
// se pierda. Siempre de cara a la cámara, flotan, se deslizan al cambiar el turno (con «pop») y se desvanecen
// entre puntos. En 1ª persona, si eres tú, aparece arriba en pantalla («Tu turno» / «Sigues tú»).
function makeTurnMark(hollow) {
  const tri = (w, h, r) => { const sh = new THREE.Shape(); sh.moveTo(-w + r, h); sh.lineTo(w - r, h); sh.quadraticCurveTo(w, h, w - r * 0.6, h - r); sh.lineTo(r * 0.5, -h + r * 0.6); sh.quadraticCurveTo(0, -h, -r * 0.5, -h + r * 0.6); sh.lineTo(-w + r * 0.6, h - r); sh.quadraticCurveTo(-w, h, -w + r, h); return new THREE.ShapeGeometry(sh, 6); };
  const g = new THREE.Group();
  const mk = (geo, col, z, op = 1) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false })); m.position.z = z; m.renderOrder = 20; m.userData.op = op; g.add(m); return m; };
  const layers = [mk(tri(0.105, 0.085, 0.022), 0x111111, -0.002)];
  const team = mk(tri(0.078, 0.062, 0.016), 0xffc629, 0);
  layers.push(team);
  if (hollow) layers.push(mk(tri(0.046, 0.035, 0.01), 0xf2eadb, 0.001));                     // centro de papel = «hueco»
  else { const gl = mk(tri(0.034, 0.02, 0.008), 0xffffff, 0.001, 0.45); gl.position.set(-0.022, 0.038, 0.001); layers.push(gl); }
  g.visible = false; scene.add(g);
  return { g, team, layers, alpha: 0, idx: -1, pop: 0, own: 0, bob: 0, base: hollow ? 0.72 : 1, maxOp: hollow ? 0.88 : 1, tgt: new THREE.Vector3() };
}
const turnMarks = [makeTurnMark(false), makeTurnMark(true)];
function stepTurnMark(M, idx, show, dt, phase) {
  const c = idx >= 0 ? G.chars[idx] : null, v = idx >= 0 ? views[idx] : null;
  if (c && v) {
    M.tgt.set(c.x, (v.topY || 1.3) + 0.2, c.z);
    if (idx !== M.idx) {
      if (M.idx < 0 || M.alpha < 0.05) M.g.position.copy(M.tgt);   // aparece directamente encima
      M.pop = 1; M.idx = idx;
      M.team.material.color.setHex(COLS[idx % 2]);
    }
    M.g.position.lerp(M.tgt, 1 - Math.exp(-13 * dt));
  } else if (idx < 0) M.idx = -1;
  M.alpha += ((show && c ? 1 : 0) - M.alpha) * Math.min(1, dt * 9);
  M.pop *= Math.exp(-6 * dt);
  M.g.visible = M.alpha > 0.01;
  if (!M.g.visible) { M.bob = 0; return; }
  M.g.quaternion.copy(camera.quaternion);
  const bob = Math.sin(time * 3.2 + phase) * 0.022;
  M.g.position.y += bob - M.bob; M.bob = bob;
  // sobre ti mismo la cámara está muy cerca: más pequeño y algo translúcido para no tapar la mesa
  M.own += ((M.idx === 0 ? 1 : 0) - M.own) * Math.min(1, dt * 8);
  const sc = M.base * (0.75 + 0.25 * M.alpha) * (1 + 0.35 * Math.sin(M.pop * Math.PI)) * (1 - 0.3 * M.own)
    * Math.max(0.8, Math.min(2.3, camera.position.distanceTo(M.g.position) / 2.2));   // tamaño en pantalla parecido cerca o lejos
  M.g.scale.setScalar(sc);
  const op = M.alpha * M.maxOp * (1 - 0.25 * M.own);
  for (const L of M.layers) L.material.opacity = op * L.userData.op;
}
function updateTurnMark(dt) {
  let now = -1, next = -1;
  if (screen !== 'menu' && !G.demo && G.chars.length === 4) {
    if (G.phase === 'serve') { now = G.server; next = G.turn[1 - G.chars[G.server].team]; }          // quién saca y quién recibe
    else if (G.phase === 'rally' && G.ball.lastHitter >= 0) { now = G.turn[1 - G.ball.lastHitter]; next = G.turn[G.ball.lastHitter]; }
  }
  stepTurnMark(turnMarks[0], now, now >= 0 && !(fpActive && now === 0), dt, 0);
  stepTurnMark(turnMarks[1], next, next >= 0 && next !== now && !(fpActive && next === 0), dt, 1.6);
  const tm = $('turnMark'), mine = screen === 'game' && fpActive && now === 0, soon = screen === 'game' && fpActive && next === 0 && now !== 0;
  tm.classList.toggle('on', mine || soon); tm.classList.toggle('next', soon && !mine);
  const lbl = mine ? 'Tu turno' : 'Sigues tú';
  if (tm.lastChild.textContent !== lbl && (mine || soon)) tm.lastChild.textContent = lbl;
}
// en dobles, ¿me toca golpear a mí? (si no, fuera anillos y diana: solo confundirían)
const myHitTurn = () => G.chars.length !== 4 || G.turn[0] === 0;

// ---------- Bucle ----------
const fadeO = [1, 1, 1, 1];
let aura = null;   // { id: golpe, k: intensidad, color }
let ghostBlink = -1;
const spinQ = new THREE.Quaternion(), spinAxis = new THREE.Vector3();
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  time += dt;
  if (G.chars[0] && !G.chars[0].ai) G.chars[0].keys = keyAxes();
  padFrame(dt);
  mouse.vx *= Math.exp(-10 * dt);

  let gdt = 0;
  const pose = posing();
  if (tvShot && (tvShot.t -= dt) <= 0) { tvShot = null; camSnap = true; }
  document.body.classList.toggle('tvshot', !!tvShot);
  if (pendingReplay !== null && time >= pendingReplay && G.phase === 'point' && !replay) startReplay();
  if ((screen !== 'pause' || G.online) && !pose && !replay) {
    let ts = timeScale();
    if (hitstop > 0) { hitstop -= dt; ts = 0; }
    else if (slow > 0) { slow -= dt; ts *= 0.35; }
    gdt = dt * ts;
    if (gdt > 0) update(gdt);
  }

  const b = G.ball;
  ballPos.set(b.x, b.y, b.z);
  const playingReplay = replay ? applyReplay(dt) : false;
  if (!playingReplay) recFrame();
  crowdTension();
  for (const c of G.chars) c.focus = G.phase === 'rally' && b.live && b.lastHitter === 1 - c.team;
  if (pose) {
    // vestidor: el frijolito se coloca y gira como en una vitrina
    const p = G.chars[0];
    p.x += (1.95 - p.x) * Math.min(1, dt * 5); p.z += (2.3 - p.z) * Math.min(1, dt * 5);
    p.vx = p.vz = 0; p.swing = 0; p.charging = false; p.celebrate = 0; p.mood = 0;
    views[0].sync(p, dt, tmpV.set(p.x, 1.0, p.z - 2), time);
    if (rot.auto) views[0].root.rotation.y = Math.PI + Math.sin(time * 0.6) * 0.95;
    else {
      if (!rot.drag) { rot.yaw += rot.vel * dt; rot.vel *= Math.exp(-6 * dt); }   // inercia suave al soltar
      views[0].root.rotation.y = Math.PI + rot.yaw;
    }
    views.forEach((v, i) => { if (i > 0 && v && G.chars[i]) v.sync(G.chars[i], 0, ballPos, time); });
  } else if (playingReplay) views.forEach((v, i) => { if (v && replay.proxies[i]) v.sync(replay.proxies[i], dt * replay.speed, ballPos, time); });
  else views.forEach((v, i) => { if (v && G.chars[i]) v.sync(G.chars[i], gdt, ballPos, time); });
  updateBubbles(dt);
  // Bola loca: zigzag visual (máximo sobre la red, nulo en los extremos: los golpes siguen siendo justos)
  if (b.power === 'crazy' && G.phase === 'rally' && b.count === 0 && b.lastHitter >= 0) {
    const env = Math.max(0, 1 - Math.pow(Math.abs(b.z) / C.HALF_L, 2));
    ballPos.x += Math.sin(b.sinceHit * 17) * 0.2 * env; ballPos.y += Math.cos(b.sinceHit * 23) * 0.05 * env;
  }
  ballView.position.copy(ballPos);
  const om = Math.hypot(b.wx, b.wy, b.wz);
  if (om > 0.5 && gdt > 0) {
    spinAxis.set(b.wx / om, b.wy / om, b.wz / om);
    spinQ.setFromAxisAngle(spinAxis, om * gdt * 0.2);
    ballView.quaternion.premultiply(spinQ);
  }
  const visible = playingReplay ? replay.vis : (b.live || G.phase === 'serve') && !pose;
  // Bola fantasma: desaparece a medio vuelo y reaparece al botar en tu campo (con algún destello de pista)
  const ghost = visible && b.power === 'ghost' && G.phase === 'rally' && b.count === 0 && b.sinceHit > 0.14;
  if (ghost && Math.floor(b.sinceHit * 6) !== ghostBlink) { ghostBlink = Math.floor(b.sinceHit * 6); fx.ring(ballPos, 0xcfe8ff, 0.09, false, 0.25); }
  ballView.visible = visible && !ghost;
  const flying = visible && !ghost && (playingReplay ? replay.sp > 1.5 : G.phase !== 'serve' && Math.hypot(b.vx, b.vy, b.vz) > 1.5);
  fx.trail(ballPos, aura && aura.id === b.hitId ? aura.color : b.power === 'fire' ? 0xff4d1f : b.power === 'crazy' ? 0x3ee0b0 : b.kind === 'smash' ? 0xff5a3d : b.kind === 'back' ? 0x6bc8ff : 0xffb020, flying);
  fx.ballShadow(ballPos);
  // aura del tiro perfecto: dura mientras la bola conserva el efecto (hasta el siguiente golpe)
  if (aura && (aura.id !== b.hitId || !visible)) aura = null;
  const om2 = Math.hypot(b.wx, b.wy, b.wz);
  fx.spinAura(ballPos, { x: b.wx, y: b.wy, z: b.wz }, aura ? aura.k * Math.min(1, om2 / 70) : 0, aura ? aura.color : 0xffffff);

  updateCamera(dt);
  updateTurnMark(dt);
  updateAim();
  const human = screen !== 'menu' && !G.demo;
  fx.reticle.visible = human && !free() && ((G.phase === 'rally' && (b.lastHitter !== 1 || myHitTurn())) || (G.phase === 'serve' && G.server === 0));
  fx.reticle.position.set(G.aim.x, C.TABLE_H + 0.002, G.aim.z);
  let landOn = false;
  if (human && aidsOn() && G.phase === 'rally' && b.lastHitter === 1 && b.count === 0) {
    const lb = P.predictBounce(b);
    if (lb && lb.z > 0) { fx.land.position.set(lb.x, C.TABLE_H + 0.003, lb.z); landOn = true; }
  }
  fx.land.visible = landOn;
  // Semitransparencia: tu frijolito (y tu compañero) se vuelven translúcidos si la bola pasa cerca o detrás
  for (const i of [0, 2]) {
    const v = views[i], c = G.chars[i];
    if (!v || !c || screen === 'menu') { if (v) v.setOpacity(1); continue; }
    let o = 1;
    if (b.live && G.phase !== 'serve') {
      const d3 = Math.hypot(b.x - c.x, b.y - 0.8, b.z - c.z);
      const behind = (b.z - c.z) * c.sign < 0.2 && Math.abs(b.x - c.x) < 0.75 && b.z * c.sign > 0;
      if (d3 < 1.25 || behind) o = 0.32;
    }
    fadeO[i] += (o - fadeO[i]) * Math.min(1, dt * 10);
    v.setOpacity(Math.round(fadeO[i] * 20) / 20);
  }
  fx.update(dt, camera, time);
  arena.update(time, dt, ballPos);
  referee.update(gdt || (screen === 'menu' ? dt : 0), time, ballPos);

  // Online: mi estado al rival 20 veces por segundo + indicador de ping
  if (G.online && screen !== 'menu') {
    hostSync(dt);
    stTimer -= dt;
    if (stTimer <= 0) {
      stTimer = 0.05;
      // envío el estado de los jugadores que controla esta máquina (yo y, si soy anfitrión, los bots)
      G.chars.forEach((c, i) => { if (!c.remote && (i === 0 || c.ai)) netSend(localState(i), i); });
      const ms = Math.round(online.S.rtt);
      $('netPing').textContent = ms ? ms + ' ms' : '— ms';
      $('netTag').className = ms > 160 ? 'bad' : ms > 90 ? 'slow' : '';
    }
  }
  // Mano libre: el ratón es la pala, así que el cursor se oculta durante el partido
  const noCursor = screen === 'game' && free() && G.phase !== 'over' && !settingsOpen;
  if (noCursor !== document.body.classList.contains('nocursor')) document.body.classList.toggle('nocursor', noCursor);
  renderer.render(scene, camera);
  drawOverlay();
  if (DEBUG) document.title = `t=${G.time.toFixed(1)} ${G.phase} ${G.score} r=${G.rally}`;
  requestAnimationFrame(frame);
}

// El juego nunca debe desplazarse (el navegador lo intenta al enfocar botones fuera de vista)
document.addEventListener('scroll', e => { const t = e.target; if (t === document) { if (scrollX || scrollY) scrollTo(0, 0); } else if (t.id === 'menu' && t.scrollTop) t.scrollTop = 0; }, true);
window.addEventListener('error', e => { const el = $('err'); el.textContent = 'Error: ' + e.message; el.classList.remove('hidden'); });
setSfxEnabled(false);
roster = demoRoster(); buildViews();
newMatch(true);
updateCamera(1);
requestAnimationFrame(frame);
// Fin de la pantalla de carga: tras el primer frame, con las fuentes listas y un mínimo para lucir la animación
(async () => {
  try { await document.fonts.ready; } catch (e) { /* sin API de fuentes */ }
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  clearInterval(window.__pppProg);
  const fill = document.getElementById('ldFill'); if (fill) fill.style.width = '100%';
  const wait = Math.max(400, 2200 - (Date.now() - (window.__pppT0 || 0)));
  setTimeout(() => {
    const ld = document.getElementById('loader'); if (!ld) return;
    ld.classList.add('done'); clearInterval(window.__pppTips);
    setTimeout(() => ld.remove(), 800);
    if (!PR.named && !DEBUG) openProfile(true);
  }, wait);
})();
// Hook de depuración/pruebas:  ?debug=play  → partida con la CPU controlando al jugador
// las fuentes de los rótulos 3D (letras y cifras) se piden ya, y al llegar se repintan las texturas
if (document.fonts) Promise.all(['400 40px "Gasoek One"', '400 40px "PP Cifras"', '700 20px "Chakra Petch"'].map(f => document.fonts.load(f, 'A0').catch(() => {}))).then(() => document.fonts.ready).then(() => arena.redrawText());
window.__ppp = { G, scene, camera, views, THREE, startGame, toMenu, online, referee, PR, lobby, toggleStyle, settings, update, arena, renderer, openPrelobby, refreshStreak, usePower, ballView, table };
refreshCoins();
// Enlace de invitación: ?sala=CÓDIGO entra directamente en la sala
const salaParam = new URLSearchParams(location.search).get('sala');
if (salaParam) { if (PR.named || DEBUG) { menu.go('online'); online.join(salaParam); } else pendingJoin = salaParam; }
if (DEBUG === 'bot' && new URLSearchParams(location.search).get('host')) { const pm = new URLSearchParams(location.search).get('mode'); if (pm) settings.mode = pm; menu.go('online'); online.host(); }
if (DEBUG === 'play') {
  startGame(); G.chars[0].ai = true;
  const zq = new URLSearchParams(location.search).get('zoom');
  if (zq !== null) { camZoom = +zq; for (let i = 0; i < 40; i++) updateCamera(0.1); }
  const ff = +new URLSearchParams(location.search).get('ff') || 0;   // avance rápido (s)
  for (let i = 0; i < ff * 60; i++) update(C.TIME_SCALE / 60);
  // para captura: espera a que la bola esté en vuelo
  for (let i = 0; ff && i < 600 && !(G.phase === 'rally' && G.ball.lastHitter === 1 && G.ball.z > -0.3); i++) update(C.TIME_SCALE / 60);
}
