// =============================================================
//  Audio (WebAudio): grabaciones reales + percusión japonesa en
//  assets/sfx (Freesound, CC0 / CC-BY, créditos en el README);
//  el sintetizado de antes queda solo como respaldo si no cargan.
// =============================================================
// Buses: efectos → sfx, música → music, ambos → master (el silencio actúa en master)
const AU = { ctx: null, master: null, sfx: null, music: null, muted: false, noise: null, enabled: true, sfxVol: 0.8, musicVol: 0.3 };

export function initAudio() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)();
    const m = A.createGain(); m.gain.value = AU.muted ? 0 : 0.5; m.connect(A.destination);
    const sfx = A.createGain(); sfx.gain.value = AU.sfxVol; sfx.connect(m);
    const music = A.createGain(); music.gain.value = AU.musicVol * 0.5; music.connect(m);
    const buf = A.createBuffer(1, A.sampleRate * 1.5, A.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    Object.assign(AU, { ctx: A, master: m, sfx, music, noise: buf });
    loadSamples(A);
    startMusic();
  } catch (e) { /* sin audio */ }
}
function applyMaster() { if (AU.master) AU.master.gain.setTargetAtTime(AU.muted ? 0 : 0.5, AU.ctx.currentTime, 0.05); }
export const toggleMute = () => { AU.muted = !AU.muted; applyMaster(); return AU.muted; };
export const isMuted = () => AU.muted;
export const setMuted = v => { AU.muted = !!v; applyMaster(); };
export const setSfxEnabled = v => { AU.enabled = v; };
export function setSfxVolume(v) { AU.sfxVol = v; if (AU.sfx) AU.sfx.gain.setTargetAtTime(v, AU.ctx.currentTime, 0.05); }
export function setMusicVolume(v) { AU.musicVol = v; if (AU.music) AU.music.gain.setTargetAtTime(v * 0.5, AU.ctx.currentTime, 0.3); }

function tone(f, dur, type = 'sine', vol = 0.2, f2 = 0, delay = 0) {
  const A = AU.ctx; if (!A || AU.muted) return;
  const t = A.currentTime + delay;
  const o = A.createOscillator(), g = A.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(AU.sfx); o.start(t); o.stop(t + dur + 0.02);
}

// ---------- Música generativa muy suave (lo-fi de parque) ----------
// Cmaj7 → Am7 → Fmaj7 → G6, pad lento + bajo + punteos dispersos. Todo con volumen bajo.
const BPM = 84, EIGHTH = 60 / BPM / 2;
const PROG = [[36, [60, 64, 67, 71]], [33, [57, 60, 64, 67]], [29, [57, 60, 65, 69]], [31, [55, 59, 62, 64]]];
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const MUS = { on: false, timer: 0, next: 0, step: 0 };
function mNote(midi, t, dur, { type = 'sine', vol = 0.02, attack = 0.02, cutoff = 0, detune = 0 } = {}) {
  const A = AU.ctx;
  const o = A.createOscillator(), g = A.createGain();
  o.type = type; o.frequency.value = mtof(midi); o.detune.value = detune;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o;
  if (cutoff) { const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); node = f; }
  node.connect(g); g.connect(AU.music);
  o.start(t); o.stop(t + dur + 0.05);
}
function scheduleStep(s, t) {
  const bar = Math.floor(s / 8) % PROG.length, pos = s % 8, [root, chord] = PROG[bar];
  if (pos === 0) {
    for (const n of chord) { mNote(n, t, EIGHTH * 8.4, { vol: 0.016, attack: 0.9 }); mNote(n, t, EIGHTH * 8.4, { type: 'triangle', vol: 0.008, attack: 1.1, detune: 7 }); }
    mNote(root, t, EIGHTH * 3.5, { type: 'triangle', vol: 0.05, attack: 0.03, cutoff: 500 });
  }
  if (pos === 4) mNote(root + 7, t, EIGHTH * 3, { type: 'triangle', vol: 0.035, attack: 0.03, cutoff: 500 });
  if ((pos === 2 || pos === 5 || pos === 7) && Math.random() < 0.55) {
    mNote(chord[Math.floor(Math.random() * chord.length)] + 12, t, 0.45, { type: 'triangle', vol: 0.022, attack: 0.01, cutoff: 2400 });
  }
}
function schedule() {
  const A = AU.ctx; if (!A || !MUS.on) return;
  if (MUS.next < A.currentTime) MUS.next = A.currentTime + 0.05;     // tras una pausa del navegador
  while (MUS.next < A.currentTime + 0.3) { scheduleStep(MUS.step++, MUS.next); MUS.next += EIGHTH; }
}
export function startMusic() {
  if (!AU.ctx || MUS.on) return;
  MUS.on = true; MUS.next = AU.ctx.currentTime + 0.2;
  MUS.timer = setInterval(schedule, 100);
}
function noise(dur, vol, freq, { delay = 0, attack = 0.002, q = 0.9, type = 'bandpass' } = {}) {
  const A = AU.ctx; if (!A || AU.muted) return;
  const t = A.currentTime + delay;
  const s = A.createBufferSource(); s.buffer = AU.noise;
  const f = A.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = A.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(AU.sfx);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}

// ---------- Muestras grabadas ----------
// Partido real de tenis de mesa (botes y golpes recortados de un mismo peloteo), madera y percusión
// japonesa para el ritmo y la interfaz (mokugyo, taiko, tsuzumi, furin, llamada de kabuki, shakuhachi).
const SMP = {};
const SMP_LIST = ['table1', 'table2', 'table3', 'table4', 'paddle1', 'paddle2', 'paddle3', 'paddle4', 'smash', 'smashboom', 'net', 'floor', 'whoosh', 'perfect',
  'count', 'go', 'blip', 'select', 'coin', 'deny', 'win', 'win2', 'lose', 'fall', 'whistle', 'cheer', 'cheerbig', 'aww', 'boo', 'ooh1', 'ooh2', 'gasp', 'crowdbig', 'crowdsmall'];
function loadSamples(A) {
  const v = window.__BUILD ? '?v=' + window.__BUILD : '';
  for (const n of SMP_LIST) fetch('assets/sfx/' + n + '.mp3' + v).then(r => r.arrayBuffer()).then(b => A.decodeAudioData(b)).then(buf => { SMP[n] = buf; }).catch(() => {});
}
function play(name, { vol = 1, rate = 1, delay = 0, jitter = 0.03, lp = 0 } = {}) {
  const A = AU.ctx, b = SMP[name]; if (!A || !b) return false;
  if (AU.muted) return true;
  const t = A.currentTime + delay, src = A.createBufferSource(); src.buffer = b;
  src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jitter);
  const g = A.createGain(); g.gain.value = vol;
  let node = src;
  if (lp) { const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; src.connect(f); node = f; }
  node.connect(g); g.connect(AU.sfx); src.start(t);
  return true;
}
// variante distinta a la última (nunca dos botes idénticos seguidos)
const lastVar = {};
function vary(base, n) { let k; do k = 1 + Math.floor(Math.random() * n); while (n > 1 && k === lastVar[base]); lastVar[base] = k; return base + k; }
const BIG = ['olympic', 'hall', 'village', 'colosseum'];

// ---------- Público de fondo que sigue la tensión del partido ----------
// Murmullo en bucle (grabado); su volumen lo marca el partido: silencio antes del saque,
// crece con el peloteo y estalla al cerrar el punto. 'big' = pabellón/estadio · 'small' = sala o calle.
const CROWD = { src: null, gain: null, kind: null, level: 0 };
export function startCrowd(kind) {
  const A = AU.ctx;
  if (CROWD.kind === kind && CROWD.src) return;
  stopCrowd();
  if (!A || !kind) return;
  const buf = SMP[kind === 'big' ? 'crowdbig' : 'crowdsmall'];
  if (!buf) { setTimeout(() => { if (!CROWD.src && CROWD.want === kind) startCrowd(kind); }, 600); CROWD.want = kind; return; }
  const src = A.createBufferSource(); src.buffer = buf; src.loop = true;
  const g = A.createGain(); g.gain.value = 0.0001;
  src.connect(g); g.connect(AU.sfx); src.start();
  Object.assign(CROWD, { src, gain: g, kind, level: 0, want: kind });
}
export function stopCrowd() {
  CROWD.want = null;
  if (CROWD.src) { const { src, gain } = CROWD; gain.gain.setTargetAtTime(0.0001, AU.ctx.currentTime, 0.25); setTimeout(() => { try { src.stop(); } catch (e) { /* ya parado */ } }, 1200); }
  Object.assign(CROWD, { src: null, gain: null, kind: null });
}
// level 0..1 (0 = silencio de saque, 1 = estallido); se suaviza aquí
export function setCrowdTension(level) {
  if (!CROWD.gain || AU.muted) return;
  const v = (CROWD.kind === 'big' ? 0.55 : 0.4) * Math.max(0.05, Math.min(1, level));
  CROWD.gain.gain.setTargetAtTime(v, AU.ctx.currentTime, level > CROWD.level ? 0.18 : 0.6);
  CROWD.level = level;
}

const on = () => AU.enabled;
export const SFX = {
  table(v = 1) { if (!on()) return; if (play(vary('table', 4), { vol: 0.85 * Math.min(1.2, v) })) return; tone(1150, 0.05, 'sine', 0.28 * v, 720); noise(0.025, 0.12 * v, 5200); },
  paddle(p = 0.5) { if (!on()) return; if (play(vary('paddle', 4), { vol: 0.55 + p * 0.5, rate: 1.06 - p * 0.12 })) return; tone(480 + p * 220, 0.06, 'triangle', 0.3, 280); noise(0.05, 0.3, 2600); },
  smash() { if (!on()) return; if (play('smash', { vol: 1, jitter: 0.02 })) { play('smashboom', { vol: 0.5 }); return; } tone(170, 0.32, 'sawtooth', 0.22, 50); noise(0.4, 0.5, 1300); tone(1300, 0.15, 'square', 0.05, 2400); },
  perfect() { if (!on()) return; if (play('perfect', { vol: 0.75 })) return; tone(1320, 0.12, 'sine', 0.12); tone(1760, 0.18, 'sine', 0.1, 0, 0.06); },
  net() { if (!on()) return; if (play('net', { vol: 0.85, lp: 2200 })) return; tone(140, 0.14, 'sine', 0.3, 80); noise(0.1, 0.2, 500); },
  floor(v = 1) { if (!on()) return; if (play('floor', { vol: 0.6 * Math.min(1.2, v), jitter: 0.06 })) return; tone(820, 0.07, 'sine', 0.16 * v, 520); },
  whoosh() { if (!on()) return; if (play('whoosh', { vol: 0.45, jitter: 0.08 })) return; noise(0.16, 0.16, 3200, { attack: 0.05, q: 0.6 }); },
  cheer() { if (!on()) return; if (play(BIG.includes(ambId) ? 'cheerbig' : 'cheer', { vol: 0.5, jitter: 0.02 })) return; noise(1.6, 0.22, 1100, { attack: 0.25, q: 0.4 }); noise(1.2, 0.12, 2400, { attack: 0.2, q: 0.6, delay: 0.1 }); },
  aww() { if (!on()) return; if (play('aww', { vol: 0.5 })) return; tone(420, 0.6, 'sine', 0.07, 250); noise(0.9, 0.08, 700, { attack: 0.2, q: 0.5 }); },
  whiff() { if (!on()) return; if (play('whoosh', { vol: 0.25, rate: 0.8 })) return; tone(300, 0.15, 'triangle', 0.08, 180); },
  // cuenta atrás: tres pitidos cortos y uno largo y agudo al «¡YA!»
  count(n) { if (!on()) return; if (n > 0 ? play('count', { vol: 0.7, jitter: 0 }) : play('go', { vol: 0.75, jitter: 0 })) return; n > 0 ? tone(660, 0.12, 'square', 0.07) : (tone(1320, 0.32, 'square', 0.08), tone(1980, 0.25, 'triangle', 0.04, 0, 0.03)); },
  emote(id) {
    if (!on()) return;
    const S = { dance: [[784, 0], [988, 0.1], [1175, 0.2], [988, 0.3]], laugh: [[700, 0], [620, 0.09], [700, 0.18], [620, 0.27]], taunt: [[300, 0], [200, 0.12]],
      cry: [[520, 0], [440, 0.18], [370, 0.36]], love: [[880, 0], [1320, 0.14]], angry: [[160, 0], [150, 0.1], [140, 0.2]] }[id] || [[600, 0]];
    for (const [f, d] of S) tone(f, 0.14, id === 'angry' || id === 'taunt' ? 'sawtooth' : 'triangle', 0.06, 0, d);
  },
  // juez: silbato, porrazo al caerse y abucheo del público
  whistle() { if (!on()) return; if (play('whistle', { vol: 0.45 })) return; for (const d of [0, 0.16]) { tone(2650, 0.13, 'square', 0.035, 2500, d); noise(0.13, 0.05, 3000, { delay: d }); } },
  fall() { if (!on()) return; if (SMP.fall) { tone(420, 0.35, 'triangle', 0.06, 90); play('fall', { vol: 0.8, delay: 0.3 }); return; } tone(420, 0.35, 'triangle', 0.1, 90); noise(0.18, 0.3, 300, { delay: 0.3 }); tone(80, 0.25, 'sine', 0.25, 40, 0.3); },
  // «¡ooooh!» del público en los peloteos largos · grito ahogado cuando la bola roza red o borde
  ooh() { if (!on()) return; play(vary('ooh', 2), { vol: 0.5, jitter: 0.04 }); },
  gasp() { if (!on()) return; play('gasp', { vol: 0.45, jitter: 0.05 }); },
  boo() { if (!on()) return; if (play('boo', { vol: 0.45 })) return; noise(1.1, 0.15, 400, { attack: 0.2, q: 0.6 }); tone(180, 0.9, 'sawtooth', 0.025, 140); },
  blip() { if (play('blip', { vol: 0.4, jitter: 0.08 })) return; tone(880, 0.035, 'triangle', 0.07, 1100); },
  // tienda: moneda al comprar / ganar y "no llega" al faltar Pongcoins
  coin() { if (play('coin', { vol: 0.5, jitter: 0.04 })) return; tone(1320, 0.07, 'square', 0.05); tone(1980, 0.22, 'square', 0.05, 0, 0.07); },
  deny() { if (play('deny', { vol: 0.6, rate: 0.85 })) return; tone(220, 0.09, 'square', 0.05); tone(180, 0.14, 'square', 0.05, 0, 0.1); },
  select() { if (play('select', { vol: 0.55, jitter: 0.05 })) return; tone(520, 0.08, 'triangle', 0.1, 780); tone(1040, 0.12, 'triangle', 0.07, 0, 0.06); },
  win() { if (play('win', { vol: 0.8, jitter: 0 })) { play('win2', { vol: 0.6, delay: 1.1, jitter: 0 }); return; } [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'square', 0.08, 0, i * 0.12)); },
  lose() { if (play('lose', { vol: 0.6, rate: 0.85, jitter: 0 })) return; [392, 330, 262].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, 0, i * 0.15)); },
};

// ---------- Ambiente de cada escenario (muy bajito, solo durante el partido) ----------
// Cada sede programa pequeños sonidos sintetizados: olas, viento, ritmo, burbujas…
let ambT = null, ambId = null;
const rnd = (a, b) => a + Math.random() * (b - a);
const AMB = {
  // pabellón: murmullo grave del público y obturadores de cámara a ráfagas
  hall: () => { noise(2.2, 0.022, 420, { attack: 0.8, q: 0.4, type: 'lowpass' }); if (Math.random() < 0.55) { const n = 1 + Math.floor(Math.random() * 3); for (let k = 0; k < n; k++) noise(0.03, 0.035, 3800, { delay: k * 0.11 }); } return rnd(1.4, 2.6); },
  favela: () => { tone(70, 0.22, 'sine', 0.07, 50); tone(70, 0.18, 'sine', 0.05, 50, 0.36); noise(0.04, 0.02, 5200, { delay: 0.18 }); noise(0.04, 0.02, 5200, { delay: 0.27 }); return 0.72; },
  beach: () => { noise(3.2, 0.045, 520, { attack: 1.3, q: 0.3, type: 'lowpass' }); if (Math.random() < 0.25) tone(1700, 0.25, 'triangle', 0.015, 1300, 1.2); return rnd(4.5, 6); },
  olympic: () => { noise(2.8, 0.022, 900, { attack: 0.8, q: 0.4 }); return 2.2; },
  hell: () => { tone(42, 2.6, 'sawtooth', 0.02, 38); for (let k = 0; k < 4; k++) noise(0.03, 0.03, 3000, { delay: rnd(0, 2) }); return 2.4; },
  rooftop: () => { noise(4, 0.03, 380, { attack: 1.6, q: 0.5, type: 'lowpass' }); if (Math.random() < 0.15) tone(330, 0.5, 'square', 0.008, 0, 1); return rnd(3, 4.5); },
  moon: () => { tone(58, 3, 'sine', 0.025); if (Math.random() < 0.4) tone(1250, 0.06, 'square', 0.01, 0, rnd(0.5, 2.5)); return 2.8; },
  polar: () => { noise(3.6, 0.035, rnd(600, 1100), { attack: 1.4, q: 1.4 }); return rnd(2.6, 3.6); },
  sea: () => { for (let k = 0; k < 3; k++) { const d = rnd(0, 1.2), f = rnd(280, 520); tone(f, 0.09, 'sine', 0.025, f * 2.4, d); } noise(2.5, 0.02, 300, { attack: 1, type: 'lowpass' }); return rnd(1.6, 2.4); },
  colosseum: () => { noise(3, 0.03, 850, { attack: 0.9, q: 0.4 }); if (Math.random() < 0.3) { [262, 330, 392, 523].forEach((f, k) => tone(f, 0.32, 'sawtooth', 0.016, 0, 0.6 + k * 0.22)); } return rnd(2.6, 3.6); },
  neon: () => { const b = 60 / 124; for (let k = 0; k < 4; k++) { tone(110, 0.16, 'sine', 0.09, 40, k * b); noise(0.03, 0.025, 8000, { delay: k * b + b / 2 }); } return b * 4; },
};
export function setAmbient(id) {
  clearTimeout(ambT); ambId = id;
  if (!id || !AMB[id]) return;
  const step = () => { if (ambId !== id) return; const next = on() ? AMB[id]() : 1; ambT = setTimeout(step, next * 1000); };
  ambT = setTimeout(step, 600);
}
