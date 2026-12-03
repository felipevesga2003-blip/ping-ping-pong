// =============================================================
//  JUEZ DE SILLA — señala cada punto, pita, y a veces la lía:
//  le saca el dedo al perdedor (censurado), se cae de la silla
//  al intentar pitar o se queda dormido en los rallies largos.
// =============================================================
import * as THREE from 'three';
import { box, cyl, sphere, capsule, toon, outlineMat } from './models.js';
import { createCharacter } from './character.js';
import { HALF_W } from './config.js';

const SEAT_Y = 1.12;

export function createReferee(scene, { onBubble, onSound }) {
  // ---- Silla alta junto a la red ----
  const chair = new THREE.Group(); chair.position.set(HALF_W + 1.45, 0, -0.85); chair.scale.setScalar(0.78); scene.add(chair);
  const NAVY = 0x2c3a66, WOOD = 0xd9a066;
  const legs = [], rungs = [];
  for (const [x, z] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) {
    const leg = box(0.05, SEAT_Y, 0.05, NAVY, 0.01); leg.position.set(x, SEAT_Y / 2, z); chair.add(leg); legs.push(leg);
  }
  const seat = box(0.56, 0.06, 0.56, WOOD, 0.012); seat.position.y = SEAT_Y; chair.add(seat);
  const backrest = box(0.06, 0.45, 0.56, NAVY, 0.012); backrest.position.set(0.28, SEAT_Y + 0.25, 0); chair.add(backrest);
  for (let k = 1; k <= 3; k++) { const rung = box(0.06, 0.035, 0.5, WOOD, 0.008); rung.position.set(-0.24, (SEAT_Y / 4) * k, 0); chair.add(rung); rungs.push(rung); }
  const step = box(0.3, 0.04, 0.5, WOOD, 0.008); step.position.set(-0.36, SEAT_Y * 0.45, 0); chair.add(step);
  const sign = box(0.02, 0.22, 0.42, 0xffc93c, 0.01); sign.position.set(-0.29, SEAT_Y - 0.2, 0); chair.add(sign);
  const pole = cyl(0.015, 0.015, 1.1, NAVY, 0.006); pole.position.set(0.28, SEAT_Y + 0.98, 0.25); chair.add(pole);
  const umbrella = cyl(0.02, 0.38, 0.14, 0xff5a6e, 0.012); umbrella.position.set(0.28, SEAT_Y + 1.56, 0.25); chair.add(umbrella);

  // ---- El juez (frijolito con camiseta de rayas) ----
  const holder = new THREE.Group(); holder.position.set(0, SEAT_Y + 0.03, 0); holder.rotation.y = -Math.PI / 2; chair.add(holder);
  // ---- Un juez distinto para cada escenario, con su silla y sus frases ----
  const BASE = { height: 0.95, width: 1.12, number: 0, ears: 'none', glasses: 'none', face: 'none', neck: 'none', back: 'none', gloves: null, hat: 'none' };
  const LOOKS = {
    base: { ...BASE, name: 'Juez', skin: '#f4c6a5', eyes: 'normal', shirt: 'stripes', shirtColor: '#1c1c24', pants: 'long', pantsColor: '#1c1c24', hat: 'cap', hatColor: '#1c1c24', face: 'mustache', hairColor: '#7a7a7a', glasses: 'round' },
    // Pabellón: árbitro internacional — americana azul marino, corbata, gafas y acreditación
    umpire: { ...BASE, name: 'Árbitro', skin: '#f4c6a5', eyes: 'normal', shirt: 'suit', shirtColor: '#1b2a6b', accent: '#ffffff', pants: 'long', pantsColor: '#2b2b33', neck: 'tie', glasses: 'round', face: 'mustache', hat: 'slick', hairColor: '#5a5a5a', shoes: '#1c1c24' },
    caesar: { ...BASE, name: 'César', skin: '#f4c6a5', eyes: 'sleepy', shirt: 'toga', shirtColor: '#f4efe3', accent: '#6b2a8c', pants: 'hakama', pantsColor: '#f4efe3', hat: 'laurel', back: 'cape', shoes: '#8a5a2b', hairColor: '#3a2a22' },
    // Infierno: el Diablo — piel roja, cuernos, perilla, capa negra forrada de rojo, tridente y cola con punta de flecha
    devil: { ...BASE, name: 'El Diablo', skin: '#e0301f', width: 1.18, eyes: 'angry', shirt: 'suit', shirtColor: '#5a0f16', accent: '#ffb020', pants: 'long', pantsColor: '#3a0a10', face: 'goatee', hairColor: '#160808', back: 'cape', shoes: '#1c1014' },
    // Bajo el mar: Poseidón — piel aguamarina, barba blanca espumosa, corona dorada, toga verde mar, collar de perlas y tridente de oro
    poseidon: { ...BASE, name: 'Poseidón', skin: '#7fd0dc', width: 1.2, height: 1.02, eyes: 'normal', shirt: 'toga', shirtColor: '#1f9e8a', accent: '#f2b632', pants: 'hakama', pantsColor: '#16796a', hat: 'crown', face: 'mustache', hairColor: '#eef7fb', shoes: '#f2b632' },
    // Estadio: Zeus — toga blanca y oro, laurel, barba blanca y rayo
    zeus: { ...BASE, name: 'Zeus', skin: '#f4c6a5', height: 1.02, eyes: 'angry', shirt: 'toga', shirtColor: '#f7f3ea', accent: '#d9a92e', pants: 'hakama', pantsColor: '#f7f3ea', hat: 'laurel', face: 'mustache', hairColor: '#f4f4f4', shoes: '#d9a92e' },
    // Favela: Rey del carnaval — camisa estampada, gafas, penacho de plumas y maraca
    samba: { ...BASE, name: 'Rei Momo', skin: '#8a5a3c', width: 1.28, eyes: 'happy', shirt: 'hawaii', shirtColor: '#2fbf71', accent: '#ffc629', pants: 'long', pantsColor: '#ffffff', glasses: 'star', neck: 'chain', hairColor: '#1c1208', shoes: '#ffffff' },
    // Playa: socorrista — tirantes rojos, gafas de sol, silbato y flotador
    lifeguard: { ...BASE, name: 'Socorrista', skin: '#ff9f6b', eyes: 'normal', shirt: 'tank', shirtColor: '#e0352b', pants: 'shorts', pantsColor: '#e0352b', glasses: 'sun', neck: 'whistle', hat: 'buzz', hairColor: '#e8b931', shoes: '#ffc629' },
    // Azotea: el vigilante enmascarado de la ciudad
    hero: { ...BASE, name: 'El Vigilante', skin: '#f4c6a5', eyes: 'angry', shirt: 'hero', shirtColor: '#2d2366', accent: '#ffc629', pants: 'long', pantsColor: '#2d2366', face: 'mask', back: 'cape', hat: 'slick', hairColor: '#1c1c24', gloves: '#ffc629', shoes: '#ffc629' },
    // Luna: alienígena cíclope con traje plateado y pistola de rayos
    alien: { ...BASE, name: 'Zorg', skin: '#8bd450', eyes: 'cyclops', ears: 'antenna', shirt: 'spacesuit', shirtColor: '#d8dde6', accent: '#3ee0b0', pants: 'long', pantsColor: '#d8dde6', shoes: '#8b6cff' },
    // Polo norte: Papá Noel — traje rojo con ribete blanco, cinturón, barba y gorro
    santa: { ...BASE, name: 'Papá Noel', skin: '#f4c6a5', width: 1.32, eyes: 'happy', shirt: 'tee', shirtColor: '#d62828', accent: '#ffffff', pants: 'long', pantsColor: '#d62828', hat: 'santa', face: 'mustache', hairColor: '#ffffff', shoes: '#1c1c24', gloves: '#1c1c24' },
    // Discoteca: el DJ — cascos, gafas, chaqueta de cuero, cadena y barras de luz
    dj: { ...BASE, name: 'DJ Pong', skin: '#b39cff', eyes: 'normal', shirt: 'leather', shirtColor: '#1c1c24', accent: '#ff5fb2', pants: 'jeans', pantsColor: '#2d2366', hat: 'headphones', hatColor: '#ff5fb2', glasses: 'sun', neck: 'chain', shoes: '#3ee0b0' },
  };
  const BY_STAGE = { hall: 'umpire', colosseum: 'caesar', hell: 'devil', sea: 'poseidon', olympic: 'zeus', favela: 'samba', beach: 'lifeguard', rooftop: 'hero', moon: 'alien', polar: 'santa', neon: 'dj' };
  const CHAIR = {
    base: { leg: NAVY, wood: WOOD, back: NAVY, sign: 0xffc93c, roof: 0xff5a6e },
    umpire: { leg: 0x1c2036, wood: 0xc8232b, back: 0x1c2036, sign: 0xffffff, roof: 0x1c2036 },
    caesar: { leg: 0xd9a92e, wood: 0x6b2a8c, back: 0x6b2a8c, sign: 0xd9a92e, roof: 0x6b2a8c },     // trono dorado con dosel púrpura
    devil: { leg: 0x1c1014, wood: 0x8a1c14, back: 0x1c1014, sign: 0xff6a1f, roof: 0x1c1014 },     // trono negro con brasas
    poseidon: { leg: 0xf2b632, wood: 0x1f9e8a, back: 0xf2b632, sign: 0xf6e7c8, roof: 0x16796a },   // coral dorado y verde mar
    zeus: { leg: 0xf7f3ea, wood: 0xd9a92e, back: 0xf7f3ea, sign: 0x3b9bff, roof: 0xf7f3ea },       // mármol y oro
    samba: { leg: 0x2fbf71, wood: 0xffc629, back: 0x2f6bff, sign: 0xff5fb2, roof: 0xffc629 },     // colores de carnaval
    lifeguard: { leg: 0xffffff, wood: 0xe0352b, back: 0xffffff, sign: 0xe0352b, roof: 0xe0352b },  // torre de socorrista
    hero: { leg: 0x1c1c24, wood: 0xffc629, back: 0x2d2366, sign: 0xffc629, roof: 0x2d2366 },
    alien: { leg: 0xb8bcc6, wood: 0x8b6cff, back: 0xb8bcc6, sign: 0x3ee0b0, roof: 0x3ee0b0 },
    santa: { leg: 0xffffff, wood: 0xd62828, back: 0x2f8a46, sign: 0xffc629, roof: 0xd62828 },
    dj: { leg: 0x1c1c24, wood: 0xff5fb2, back: 0x1c1c24, sign: 0x3ee0b0, roof: 0x8b6cff },
  };
  const LINES = {
    umpire: ['LET', 'TIEMPO', '¡SILENCIO, POR FAVOR!'],
    caesar: ['¡AVE!', 'VENI, VIDI, VICI', '¡ALEA IACTA EST!', '¡PAN Y CIRCO!'],
    devil: ['¡MUAJAJA!', '¡AL INFIERNO!', '¡QUÉ CALOR DE PUNTO!', 'TU ALMA ES MÍA'],
    poseidon: ['¡POR LOS SIETE MARES!', '¡QUE SE HUNDA!', '¡MAREJADA!', '¡A LAS PROFUNDIDADES!'],
    zeus: ['¡POR EL OLIMPO!', '¡RAYOS Y CENTELLAS!', '¡CASTIGO DIVINO!'],
    samba: ['¡É ISSO AÍ!', '¡QUE GOLAÇO!', '¡SAMBA, SAMBA!'],
    lifeguard: ['¡BANDERA ROJA!', '¡FUERA DEL AGUA!', '¡A LA ORILLA!'],
    hero: ['¡JUSTICIA!', 'LA CIUDAD ESTÁ A SALVO', '¡NI UN CRIMEN MÁS!'],
    alien: ['¡BIP BUP!', 'LLEVADME ANTE VUESTRO ÁRBITRO', '¡ZORG APRUEBA!'],
    santa: ['¡JO, JO, JO!', '¡CARBÓN PARA TI!', '¡A LA LISTA DE BUENOS!'],
    dj: ['¡DROP!', '¡ESA BOLA TIENE RITMO!', '¡SUBE EL VOLUMEN!'],
  };

  // ---- Accesorios propios de cada juez (piezas toon con contorno) ----
  const cone = (r, h, col, t = 0.008) => cyl(0.001, r, h, col, t);
  const basic = col => new THREE.MeshBasicMaterial({ color: col });
  function trident(shaft, metal, len = 1.15) {
    const g = new THREE.Group();
    const pole = cyl(0.017, 0.017, len, shaft, 0.007); g.add(pole);
    const knob = sphere(0.032, metal, 0.008); knob.position.y = -len / 2; g.add(knob);
    const collar = cyl(0.03, 0.026, 0.05, metal, 0.007); collar.position.y = len / 2 - 0.02; g.add(collar);
    const bar = box(0.23, 0.032, 0.032, metal, 0.008); bar.position.y = len / 2 + 0.02; g.add(bar);
    for (const x of [-0.1, 0, 0.1]) {
      const h = x ? 0.17 : 0.22;
      const p = cyl(0.014, 0.014, h, metal, 0.006); p.position.set(x, len / 2 + 0.02 + h / 2, 0); g.add(p);
      const tip = cone(0.035, 0.08, metal); tip.position.set(x, len / 2 + 0.02 + h + 0.035, 0); g.add(tip);
      const barb = cone(0.018, 0.05, metal, 0.005); barb.position.set(x - (x ? Math.sign(x) * 0.018 : 0.02), len / 2 + 0.02 + h - 0.005, 0); barb.rotation.z = (x >= 0 ? -1 : 1) * 2.6; g.add(barb);
    }
    return g;
  }
  let boltGeo = null;
  function bolt() {
    if (!boltGeo) {
      const sh = new THREE.Shape([[0.02, 0.2], [0.09, 0.2], [0.03, 0.04], [0.08, 0.04], [-0.05, -0.2], [-0.01, -0.03], [-0.06, -0.03]].map(([x, y]) => new THREE.Vector2(x, y)));
      boltGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 }); boltGeo.translate(0, 0, -0.015);
      boltGeo.userData.keep = true;
    }
    const g = new THREE.Group();
    g.add(new THREE.Mesh(boltGeo, toon(0xffd23f)));
    const o = new THREE.Mesh(boltGeo, outlineMat); o.scale.set(1.12, 1.08, 1.6); g.add(o);
    const glow = new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color: 0xfff6a8, transparent: true, opacity: 0.35, depthWrite: false })); glow.scale.setScalar(1.35); g.add(glow);
    return g;
  }
  // barba esculpida: racimo de bolas bajo la boca, más larga en el centro
  function bigBeard(A, col, add, long = 1) {
    const { torso, H, surf, zAt } = A, g = new THREE.Group();
    for (let row = 0; row < 4; row++) {
      const sv = 0.56 - row * 0.065 * long, n = 7 - row;
      for (let i = 0; i < n; i++) {
        const u = n === 1 ? 0 : i / (n - 1) - 0.5, x = u * surf(sv) * (1.25 - row * 0.18);
        const b = sphere(0.056 - row * 0.004, col, 0); b.position.set(x, H * sv - Math.abs(u) * 0.03, zAt(sv, Math.min(Math.abs(x), surf(sv) * 0.95)) - 0.005);
        g.add(b);
      }
    }
    // base sólida con un único contorno: la barba se lee como una nube, no como burbujas
    const back = sphere(surf(0.46) * 0.56, col, 0.012); back.scale.set(1.05, 0.9 * long, 0.3); back.position.set(0, H * (0.55 - 0.13 * long), zAt(0.46, 0) - 0.04); g.add(back);
    const tipB = sphere(0.045, col, 0.009); tipB.position.set(0, H * (0.56 - 4 * 0.065 * long), zAt(0.56 - 4 * 0.065 * long, 0) + 0.01); g.add(tipB);
    add(torso, g); return g;
  }
  // monta los accesorios del juez sobre los anclajes del personaje
  function dress(v, kind) {
    const A = v.anchors; if (!A) return { tick() {} };
    const { torso, offHand, hand, H, R, surf, zAt } = A;
    const parts = [];
    const add = (parent, o) => { parent.add(o); parts.push(o); return o; };
    let tick = () => {};
    const ringAt = (sv, w, col, extra = 0.014) => { const m = new THREE.Mesh(new THREE.TorusGeometry(surf(sv) + extra, w, 8, 40), toon(col)); m.rotation.x = Math.PI / 2; m.position.y = H * sv; add(torso, m); return m; };
    if (kind === 'devil') {
      // cuernos curvos: base gruesa + punta inclinada hacia fuera
      for (const sx of [-1, 1]) {
        const x = sx * surf(0.9) * 0.55, g = new THREE.Group();
        g.position.set(x, H * 0.9, zAt(0.9, x) * 0.25); g.rotation.z = -sx * 0.45; g.rotation.x = -0.15;
        const base = cyl(0.045, 0.072, 0.13, 0x6a1410, 0.012); base.position.y = 0.06; g.add(base);
        const mid = cyl(0.029, 0.046, 0.12, 0x8a1c14, 0.011); mid.position.set(-sx * 0.018, 0.17, 0); mid.rotation.z = sx * 0.38; g.add(mid);
        const tip = cone(0.03, 0.11, 0xf6ead2, 0.01); tip.position.set(-sx * 0.055, 0.27, 0); tip.rotation.z = sx * 0.7; g.add(tip);
        add(torso, g);
      }
      // cola: cadena de bolitas que sale de la espalda y termina en punta de flecha
      const tail = new THREE.Group(); tail.position.set(0, H * 0.2, -surf(0.2) + 0.02); add(torso, tail);
      const segs = [];
      for (let i = 0; i < 11; i++) { const sg = sphere(0.026 - i * 0.0008, 0xd8261c, 0.007); tail.add(sg); segs.push(sg); }
      const spade = new THREE.Group(); tail.add(spade);
      const sp = box(0.08, 0.08, 0.022, 0x8a1c14, 0.008); sp.rotation.z = Math.PI / 4; sp.scale.set(1, 1.35, 1); spade.add(sp);
      tick = t => {
        for (let i = 0; i < segs.length; i++) {
          const k = i / segs.length, w = Math.sin(t * 2.4 - i * 0.45) * 0.05 * k;
          segs[i].position.set(w + Math.sin(k * 2.2) * 0.04, -0.05 + k * k * 0.42, -0.04 - k * 0.3);
        }
        const last = segs[segs.length - 1].position;
        spade.position.set(last.x, last.y + 0.06, last.z - 0.03); spade.rotation.z = Math.sin(t * 2.4 - 5) * 0.25;
      };
      // tridente negro y rojo en la mano
      const tr = trident(0x1c1014, 0xc8231a); tr.position.set(0.02, 0.2, 0.02); add(offHand, tr);
      // ascuas en los hombros de la capa (detalle)
      ringAt(0.5, 0.012, 0xff3b2f, 0.03);
    } else if (kind === 'poseidon') {
      const tr = trident(0xb07d1a, 0xf2b632, 1.25); tr.position.set(0.02, 0.24, 0.02); add(offHand, tr);
      bigBeard(A, 0xeef7fb, add, 1.15);
      // collar de perlas
      const r = surf(0.5) + 0.018;
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, p = sphere(0.019, 0xfbf7ee, 0.005); p.position.set(Math.sin(a) * r, H * 0.5 - Math.cos(a) * 0.012 * (Math.cos(a) > 0 ? 1 : 0), Math.cos(a) * r); add(torso, p); }
      // estrella de mar en el pecho y concha
      const star = new THREE.Group(); star.position.set(surf(0.22) * 0.4, H * 0.22, zAt(0.22, surf(0.22) * 0.4) + 0.03);
      for (let k = 0; k < 5; k++) { const arm = cone(0.022, 0.07, 0xff8a3d, 0.006); arm.rotation.z = (k / 5) * Math.PI * 2; arm.position.set(Math.sin(-(k / 5) * Math.PI * 2) * 0.03, Math.cos((k / 5) * Math.PI * 2) * 0.03, 0); star.add(arm); }
      add(torso, star);
      // algas que cuelgan de la corona (toque marino)
      for (const sx of [-1, 1]) { const al = capsule(0.012, 0.12, 0x2f8a46, 0.005); al.position.set(sx * surf(0.86) * 0.9, H * 0.82, 0.02); al.rotation.z = sx * 0.2; add(torso, al); }
      tick = t => { tr.rotation.z = Math.sin(t * 1.3) * 0.05; };
    } else if (kind === 'zeus') {
      const bl = bolt(); bl.position.set(0.02, 0.17, 0.03); bl.rotation.z = -0.2; add(offHand, bl);
      bigBeard(A, 0xf4f4f4, add, 1.1);
      ringAt(0.24, 0.016, 0xd9a92e);   // cinturón dorado
      tick = t => { bl.children[2].material.opacity = 0.25 + Math.max(0, Math.sin(t * 9)) * 0.35; };
    } else if (kind === 'samba') {
      // penacho de plumas detrás de la cabeza
      const fan = new THREE.Group(); fan.position.set(0, H * 0.86, -0.06); add(torso, fan);
      const cols = [0xff5fb2, 0xffc629, 0x2fbf71, 0x3b9bff, 0xff8a3d];
      for (let i = 0; i < 11; i++) {
        const a = -1.25 + (i / 10) * 2.5, f = capsule(0.028, 0.3, cols[i % cols.length], 0.008);
        f.scale.z = 0.35; f.position.set(Math.sin(a) * 0.2, Math.cos(a) * 0.2, -0.02 - Math.abs(a) * 0.01); f.rotation.z = -a; fan.add(f);
      }
      const band = new THREE.Mesh(new THREE.TorusGeometry(surf(0.86) + 0.012, 0.022, 8, 40), toon(0xffc629)); band.rotation.x = Math.PI / 2; band.position.y = H * 0.86; add(torso, band);
      for (let k = -2; k <= 2; k++) { const gem = sphere(0.02, [0xff3b2f, 0x3b9bff, 0x2fbf71, 0x3b9bff, 0xff3b2f][k + 2], 0.005); const ang = k * 0.32; gem.position.set(Math.sin(ang) * (surf(0.86) + 0.03), H * 0.86, Math.cos(ang) * (surf(0.86) + 0.03)); add(torso, gem); }
      // maraca
      const mar = new THREE.Group(); const head = sphere(0.055, 0xff5fb2, 0.01); head.position.y = 0.11; mar.add(head);
      const dots = sphere(0.056, 0xffc629, 0); dots.scale.set(0.5, 1.02, 1.02); dots.position.y = 0.11; mar.add(dots);
      const stick = cyl(0.014, 0.017, 0.12, 0x8a5a2b, 0.006); stick.position.y = 0.02; mar.add(stick);
      mar.position.set(0.01, 0.02, 0.02); add(offHand, mar);
      tick = t => { fan.rotation.z = Math.sin(t * 5) * 0.05; mar.rotation.z = Math.sin(t * 14) * 0.25; };
    } else if (kind === 'lifeguard') {
      // flotador-torpedo rojo con correa
      const buoy = new THREE.Group(); const body = capsule(0.055, 0.28, 0xe0352b, 0.01); body.rotation.z = Math.PI / 2; buoy.add(body);
      for (const x of [-0.1, 0.1]) { const ring = cyl(0.058, 0.058, 0.02, 0xffffff, 0); ring.rotation.z = Math.PI / 2; ring.position.x = x; buoy.add(ring); }
      const strap = cyl(0.008, 0.008, 0.3, 0xffc629, 0); strap.position.set(-0.24, 0.08, 0); strap.rotation.z = -0.9; buoy.add(strap);
      buoy.position.set(0.12, 0.0, 0.05); add(offHand, buoy);
      // visera de sol y crema en la nariz
      const visor = box(0.24, 0.018, 0.12, 0xffc629, 0.007); visor.position.set(0, H * 0.83, zAt(0.83, 0) + 0.04); visor.rotation.x = 0.25; add(torso, visor);
      const band = new THREE.Mesh(new THREE.TorusGeometry(surf(0.83) + 0.008, 0.012, 6, 36), toon(0xffc629)); band.rotation.x = Math.PI / 2; band.position.y = H * 0.83; add(torso, band);
      const zinc = sphere(0.03, 0xffffff, 0.006); zinc.scale.set(1.2, 0.7, 0.5); zinc.position.set(0, H * 0.64, zAt(0.64, 0) + 0.005); add(torso, zinc);
    } else if (kind === 'hero') {
      // emblema en el pecho: rombo con la P
      const em = new THREE.Group(); em.position.set(0, H * 0.45, zAt(0.45, 0) + 0.015);
      const dia = box(0.15, 0.15, 0.01, 0xffc629, 0.008); dia.rotation.z = Math.PI / 4; dia.scale.y = 0.75; em.add(dia);
      const p1 = box(0.02, 0.08, 0.012, 0x2d2366, 0); p1.position.set(-0.015, 0, 0.008); em.add(p1);
      const p2 = box(0.035, 0.035, 0.012, 0x2d2366, 0); p2.position.set(0.005, 0.02, 0.008); em.add(p2);
      add(torso, em);
      ringAt(0.24, 0.02, 0xffc629);   // cinturón utilitario
      for (const x of [-0.12, 0.12]) { const pouch = box(0.05, 0.05, 0.035, 0xffc629, 0.006); pouch.position.set(x, H * 0.24, zAt(0.24, x) + 0.02); add(torso, pouch); }
    } else if (kind === 'alien') {
      // pistola de rayos retro
      const gun = new THREE.Group();
      const grip = box(0.04, 0.09, 0.04, 0x8b6cff, 0.008); gun.add(grip);
      const body = cyl(0.035, 0.045, 0.16, 0xd8dde6, 0.008); body.rotation.x = Math.PI / 2; body.position.set(0, 0.06, 0.06); gun.add(body);
      for (const z of [0.03, 0.07, 0.11]) { const fin = cyl(0.055, 0.055, 0.012, 0x8b6cff, 0.005); fin.rotation.x = Math.PI / 2; fin.position.set(0, 0.06, z); gun.add(fin); }
      const tipM = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 10), basic(0x3ee0b0)); tipM.position.set(0, 0.06, 0.16); gun.add(tipM);
      gun.position.set(0, 0.02, 0.03); add(offHand, gun);
      // platillo volante pequeñito orbitando
      const ufo = new THREE.Group(); const disc = cyl(0.09, 0.09, 0.025, 0xd8dde6, 0.007); ufo.add(disc);
      const dome = sphere(0.045, 0x3ee0b0, 0.006); dome.scale.y = 0.7; dome.position.y = 0.02; ufo.add(dome);
      add(torso, ufo);
      tick = t => { ufo.position.set(Math.cos(t * 1.4) * 0.5, H * 1.15 + Math.sin(t * 2.8) * 0.05, Math.sin(t * 1.4) * 0.5); ufo.rotation.y = t * 3; tipM.material.color.setHSL(0.45, 0.8, 0.5 + Math.sin(t * 8) * 0.15); };
    } else if (kind === 'santa') {
      bigBeard(A, 0xffffff, add, 0.9);
      ringAt(0.34, 0.035, 0x1c1c24, 0.016);   // cinturón
      const buckle = box(0.1, 0.08, 0.02, 0xffc629, 0.008); buckle.position.set(0, H * 0.34, zAt(0.34, 0) + 0.04); add(torso, buckle);
      const hole = box(0.05, 0.035, 0.022, 0x1c1c24, 0); hole.position.set(0, H * 0.34, zAt(0.34, 0) + 0.045); add(torso, hole);
      ringAt(0.14, 0.04, 0xffffff, 0.02);     // ribete blanco del bajo
      for (const yv of [0.45, 0.55]) { const bt = sphere(0.022, 0xffffff, 0.005); bt.position.set(0, H * yv, zAt(yv, 0) + 0.012); add(torso, bt); }
      // regalo en la mano
      const gift = new THREE.Group(); const gb = box(0.14, 0.12, 0.14, 0x2f8a46, 0.008); gift.add(gb);
      const r1 = box(0.145, 0.125, 0.03, 0xd62828, 0); gift.add(r1); const r2 = box(0.03, 0.125, 0.145, 0xd62828, 0); gift.add(r2);
      for (const sx of [-1, 1]) { const bow = sphere(0.03, 0xd62828, 0.006); bow.scale.set(1.3, 0.8, 0.6); bow.position.set(sx * 0.03, 0.08, 0); gift.add(bow); }
      gift.position.set(0.02, 0.04, 0.06); add(offHand, gift);
    } else if (kind === 'umpire') {
      // acreditación colgada del cuello y portapapeles
      const lan = new THREE.Mesh(new THREE.TorusGeometry(surf(0.5) + 0.012, 0.006, 6, 40, Math.PI), toon(0xc8232b)); lan.rotation.set(Math.PI / 2, 0, Math.PI); lan.position.y = H * 0.52; add(torso, lan);
      const badge = box(0.08, 0.11, 0.01, 0xffffff, 0.006); badge.position.set(0, H * 0.4, zAt(0.4, 0) + 0.02); add(torso, badge);
      const strip = box(0.08, 0.025, 0.012, 0xc8232b, 0); strip.position.set(0, H * 0.43, zAt(0.43, 0) + 0.022); add(torso, strip);
      const clip = new THREE.Group(); const brd = box(0.16, 0.22, 0.015, 0x8a5a2b, 0.008); clip.add(brd); const pap = box(0.13, 0.17, 0.004, 0xffffff, 0); pap.position.z = 0.01; clip.add(pap);
      clip.position.set(0.03, 0.06, 0.06); clip.rotation.x = -0.4; add(offHand, clip);
    } else if (kind === 'dj') {
      const mk = (col, parent) => { const st = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.2, 6, 10), basic(col)); st.position.set(0, 0.1, 0.02); parent.add(st); parts.push(st); return st; };
      const s1 = mk(0xff5fb2, offHand), s2 = mk(0x3ee0b0, hand);
      tick = t => { s1.rotation.z = Math.sin(t * 7) * 0.5; s2.rotation.z = Math.sin(t * 7 + 1.6) * 0.5; };
    }
    return { tick, dispose() { for (const p of parts) p.parent && p.parent.remove(p); } };
  }

  const NO_REF = ['park', 'warehouse', 'subway'];
  let style = 'base';
  const make = look => { const v = createCharacter(look, { referee: true }); holder.add(v.root); return v; };
  let view = make(LOOKS.base), outfit = dress(view, 'base');
  function setStage(id) {
    chair.visible = !NO_REF.includes(id);   // en el parque y en la bodega no hay juez
    const want = BY_STAGE[id] || 'base';
    if (want === style) return;
    style = want;
    outfit.dispose(); holder.remove(view.root); view.dispose(); view = make(LOOKS[want]); outfit = dress(view, want);
    const C = CHAIR[want], paint = (p, col) => { p.userData.mesh.material = toon(col); };
    legs.forEach(l => paint(l, C.leg)); rungs.forEach(r => paint(r, C.wood)); paint(seat, C.wood); paint(step, C.wood);
    paint(backrest, C.back); paint(sign, C.sign); paint(pole, C.leg); paint(umbrella, C.roof);
  }
  const c = { idx: 9, x: 0, z: 0, vx: 0, vz: 0, sign: 1, hand: 1, swing: 0, charging: false, charge: 0, mood: 0, celebrate: 0, emote: null, focus: false, team: -1 };
  const local = new THREE.Vector3();

  // estado de las travesuras
  const S = { fall: 0, sleepT: 0, nextGag: 6 + Math.random() * 6, lastRally: 0 };
  const emote = (id, dur = 1.6, extra = {}) => { c.emote = { id, t: dur, dur, ...extra }; };

  function onPoint(winnerTeam, rally) {
    if (!chair.visible) return;
    S.sleepT = 0;
    const r = Math.random();
    if (r < 0.1 && S.fall <= 0) {
      // intenta pitar con demasiado entusiasmo… y se cae
      emote('whistle', 0.5); S.fall = 2.8; onSound('whistle');
      setTimeout(() => { onSound('fall'); onBubble('¡AY!', worldHead()); }, 450);
      return;
    }
    if (r < 0.24) {
      // le saca el dedo al perdedor (con su debida censura)
      emote('finger', 1.8, { dir: winnerTeam === 0 ? -1 : 1 });
      onBubble('#@%!', worldHead()); onSound('boo');
      return;
    }
    emote(winnerTeam === 0 ? 'refA' : 'refB', 1.4);
    onSound('whistle');
    const L = LINES[style]; if (L && Math.random() < 0.4) onBubble(L[Math.floor(Math.random() * L.length)], worldHead());
  }
  function onRally(rally) {
    if (!chair.visible) return;
    S.lastRally = rally;
    if (rally === 14 && Math.random() < 0.6) { emote('sleep', 6); onBubble('Zzz…', worldHead()); }
  }
  function worldHead() { const v = new THREE.Vector3(); view.root.getWorldPosition(v); v.y += 1.25; return v; }

  function update(dt, t, ball) {
    if (!chair.visible) return;
    if (c.emote && (c.emote.t -= dt) <= 0) c.emote = null;
    // la caída: se vuelca hacia fuera, rebota en el suelo, se queda un momento KO y vuelve a subir
    if (S.fall > 0) {
      S.fall -= dt;
      const k = 2.8 - S.fall;                                   // tiempo transcurrido
      if (k < 0.45) { holder.rotation.z = 0; holder.position.y = SEAT_Y + 0.03 + Math.sin(k / 0.45 * Math.PI) * 0.12; }
      else if (k < 0.9) { const f = (k - 0.45) / 0.45; holder.rotation.z = -f * 1.5; holder.position.set(f * 0.55, SEAT_Y + 0.03 - f * f * (SEAT_Y - 0.25), 0); }
      else if (k < 2.0) { holder.rotation.z = -1.5 + Math.sin((k - 0.9) * 30) * 0.03 * (2 - k); holder.position.set(0.55, 0.28, 0); }
      else { const f = Math.min(1, (k - 2.0) / 0.8); holder.rotation.z = -1.5 * (1 - f); holder.position.set(0.55 * (1 - f), 0.28 + (SEAT_Y - 0.25) * f, 0); }
      if (S.fall <= 0) { holder.rotation.z = 0; holder.position.set(0, SEAT_Y + 0.03, 0); }
    }
    // mira la bola (en coordenadas locales del asiento)
    local.copy(ball);
    view.sync(c, dt, local, t);
    // el cuerpo del juez está en (0,0,0) del soporte: compensamos la posición que pone sync
    view.root.position.set(0, 0, 0);
    outfit.tick(t);
  }

  return { update, onPoint, onRally, setStage, get view() { return view; } };
}
