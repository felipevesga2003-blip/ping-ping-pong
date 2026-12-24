# Ping Ping Pong

Ping pong arcade 3D con estilo cartoon, física de efecto real, frijolitos personalizables y multijugador online.

## Jugar
- **Online (GitHub Pages):** abre el enlace del juego en Chrome o Edge.
- **En local:** doble clic en **`Jugar.bat`** (servidor Node.js en `http://localhost:5173`).
  No se puede abrir `index.html` directamente: los módulos ES necesitan http.

### Modos
- **Contra la CPU**: 1 contra 1 o 2 contra 2 (con compañero CPU), al mejor de 1/3/5 juegos, a 5/7/11/21 puntos (prelobby).
- **Online**: 1 contra 1 o 2 contra 2 con hasta 4 jugadores; los huecos libres los ocupa la CPU.

### Modo historia: «Del parque al oro»
*Menú → Historia*: un chaval empieza en el parque del barrio con la vieja pala de su abuelo y sube, partido a partido, hasta la final de los Juegos Ponglímpicos.
- **13 partidos en 3 capítulos**, todo en sitios reales: I *El barrio* (Parque, Bodega abandonada, Gimnasio del instituto, Copa Playa) · II *El circuito* (Favela, Club Pong Ciudad, Estación de metro, Discoteca, Azotea) · III *Los Juegos* (Centro de Alto Rendimiento, Villa Ponglímpica, semifinal en el Pabellón y final en el Estadio).
- **7 escenarios exclusivos de la historia** (Parque, Bodega, Gimnasio, Club, Metro, C. A. R. y Villa): no salen en Partido rápido ni en Aleatorio.
- **Viñetas tipo cómic** antes de cada partido (y tras algunos): retratos 3D de los personajes, bocadillos, narrador y onomatopeyas. Clic o Enter para avanzar, Esc para saltar.
- **Kai**, el surfero de la Copa Playa, se hace tu amigo tras ganarle y juega contigo **2 partidos de dobles** (Favela y Discoteca).
- El protagonista estrena equipación en cada capítulo (camiseta y cinta → chándal → equipación nacional con hachimaki).
- Parque, Bodega y Metro van **sin juez**; el público crece con cada capítulo (la clase en el gimnasio, socios del club, curiosos en el andén, atletas en la Villa… hasta el estadio lleno).
- Estrellas: ★ ganar · ★★ por 4+ puntos · ★★★ por 8+ sin ceder un juego. Primera victoria: premio grande de Pongcoins; repetir da +3 y +3 por estrella nueva.

### Arcade o Realista (se elige en el prelobby, también online)
- **Arcade**: el de siempre: rápido, efectos exagerados, cualquier estilo de control.
- **Realista**: ritmo más lento (×0,66), gravedad real, arrastre del aire, Magnus moderado y bote con
  fricción de Coulomb (el efecto se convierte en velocidad al botar y al revés). Obliga a **mano libre**, con:
  - brazo con inercia (muelle amortiguado: acelera, se pasa y vuelve) y pala más pequeña;
  - muñeca con tres ángulos propios (cara abierta/cerrada, inclinación y orientación) que «latiguean»
    al acelerar y frenar: el latigazo suma velocidad y efecto;
  - el golpe sale del swing: rebote en la goma + empuje; si te pasas de fuerza, la bola se va larga;
    bloquear un liftado sin swing hace saltar la bola;
  - saque reglamentario: la bola sube desde la mano y debe botar primero en tu campo.

### Escenarios
Antes de cada partido (prelobby) eliges entre **10 sedes**, con vista previa en directo detrás del menú, o **Aleatorio**:
Pabellón Ponglímpico (tenis de mesa olímpico de interior: focos, marcador en directo, fotógrafos) · Favela (morro con casitas y cometas) · Playa · Estadio Ponglímpico (la ola y pebetero) · El Infierno (lava y diablillos) ·
Azotea de un rascacielos · Base Lunar · Polo Norte (pingüinos y auroras) · Fondo del Mar · Discoteca Neón ·
Coliseo Romano (anillo de arcos con su tramo derrumbado, palco imperial, velario; el juez es el César).
En online manda el escenario del anfitrión.

### Torneos y desafíos
*Menú → Jugar* tiene tres pestañas: **Rápido**, **Torneo** y **Desafíos**.
- **Torneos**: Copa Bronce, Plata y Oro. Cuadro de 8 a eliminación directa (cuartos, semifinal y final en el Pabellón Ponglímpico); la dificultad y el formato suben en cada ronda y los partidos entre CPU se resuelven solos. Premio por ronda alcanzada y trofeo al campeón (se cuentan en tu perfil). El torneo en curso se guarda.
- **Desafíos diarios**: tres al día (los mismos todo el día), con progreso guardado y Pongcoins al completarlos; +20 extra por hacer los tres.

### Retransmisión
- **Repeticiones** a cámara lenta de las jugadas destacadas (peloteo de 8+ golpes, smash ganador, cierre de juego), con dos planos de TV: lateral y a ras de mesa. Se saltan con cualquier tecla, clic o botón; se pueden desactivar en Ajustes. No hay repeticiones online (los dos jugadores irían desacompasados).
- **Planos de TV**: contraplano del sacador en los puntos de juego/partido y del ganador al cerrar un juego (solo en 3ª persona).
- **Público vivo**: murmullo grabado que se apaga antes del saque y crece con el peloteo, «¡ooooh!» en los peloteos largos, grito ahogado cuando la bola roza red o borde, y **la ola** en el primer punto decisivo de cada juego.

### Rachas
3, 5 o 7 puntos seguidos te dan un poder que activas cuando quieras con **F** (también Q/E en clásico, **B** en el mando o tocando la tarjeta). Dura 2–3 puntos:
- ×3: **Mareo** (al rival le da vueltas la cabeza y le baila el brazo) · **Bola fantasma** (invisible a medio vuelo)
- ×5: **¡En llamas!** (tu pala crece, la del rival encoge) · **Bola loca** (zigzag por el aire)
- ×7: **Congelado** (el rival, en un bloque de hielo) · **Pala imán** (todo te sale perfecto)

### Perfil y progreso
- La primera vez el juego pide tu **nombre** y lo guarda (perfil con partidos, victorias y nivel).
- **Pongcoins**: solo las gana quien gana el partido (Normal a 11 = 5; más difícil o más largo, algo más).
  Todo cuesta **5**, lo que da un partido normal ganado. Al empezar regalamos 10.
- **Vestidor**: la mayoría de prendas y outfits están bloqueados. Puedes probártelos y comprarlos ahí mismo;
  comprar un outfit desbloquea todas sus prendas.
- **Taller**: árbol de habilidades del frijolito (Agilidad, Fuerza, Reflejos, Alcance) y **3 palas**
  personalizables (nombre, tipo, color y mejoras de Velocidad, Efecto, Control y Remate). 5 niveles por rama.
- Todo se guarda en el navegador (localStorage).

### Multijugador online
*Menú → Online*:
1. Uno pulsa **Crear sala**, elige **Privada** o **Pública** → recibe un código de 5 letras (o copia el enlace).
2. El otro pulsa **Unirse** y escribe el código, abre el enlace o elige la sala en **Salas públicas**.
3. El anfitrión pulsa **Empezar partido**. Al terminar, *Revancha* cuando ambos la pidan.

**Salas públicas sin servidor:** el primer navegador que abre *Online* reclama un ID fijo de PeerJS y hace de
tablón (directorio). Los anfitriones de salas públicas se registran en él y quien busca partida recibe la lista.
Si ese navegador se cierra, otro reclama el ID en unos segundos y las salas se vuelven a anunciar solas
(latido cada 4 s). Limitación: solo aparecen salas mientras su anfitrión tiene el juego abierto.

Funciona entre navegadores, sin servidores propios ni coste:
- **WebRTC P2P** (PeerJS): los datos van directos de un jugador al otro.
- Señalización gratuita de PeerJS + STUN de Google + TURN gratuito de PeerJS para redes restrictivas.
- **Autoridad por turnos:** quien recibe la bola decide en su máquina si la devuelve (sin lag en tus
  golpes) y envía solo el estado de la bola en el golpe; la física es determinista y ambos simulan
  el mismo vuelo. Los puntos los arbitra quien recibe. Cada jugador se ve en el lado cercano: los
  mensajes se giran 180° en Y al recibirlos.

### Controles
Dos estilos de juego (*Menú → Estilo de juego*):

| Clásico | Mano libre |
|---|---|
| Ratón: apuntar en la mesa rival (retícula) | Ratón: mueve la pala (brazo elástico, alcance 1,15 m) |
| Clic izq./der.: liftado / cortado (mantener = potencia) | Swing ↑ liftado · ↓ cortado · ↔ curva; velocidad del swing = potencia |
| Soltar cuando el anillo se cierre | Clic izq./der. (o Q/E): girar la pala ← / → (dirección + curva extra) |
| Sacudir el ratón al soltar: curva | Anillo guía: verde = pala centrada con la bola |

**Mando** (Xbox, PlayStation o compatible; pulsa un botón para que el navegador lo detecte):

| | Clásico | Mano libre |
|---|---|---|
| Stick derecho | Apunta | Mueve la pala (rápido = swing) |
| RT / A · LT / X | Liftado · cortado (mantener = potencia) | — |
| LB / RB | Curva al soltar | Girar la pala |
| Stick izquierdo | Moverte en modo manual (si no, también apunta / mueve la pala) | |

Y cámara · View cambiar estilo · Menu pausa · cruceta y L3/R3 emotes. En los menús: cruceta/stick para moverte, A elegir, B volver, LB/RB cambiar de sección.

Comunes: **Tab** cambia entre Clásico y Mano libre en pleno partido (también desde la pausa) · 1–6 emotes · bola alta = smash · rueda = distancia de cámara (al tope, 1ª persona) · WASD mover (modo manual) · Esc pausa · M sonido · P (o H) ocultar controles.

## Dirección de arte: «Hinomaru»
Síntesis de dos referencias elegidas entre cuatro propuestas:
- **Estructura del constructivismo** (Lissitzky, Rodchenko, carteles de la Spartakiada): un gran círculo rojo
  que sangra por la esquina con el logo, el menú en **escalera de barras negras a −15°**, la **cuña roja**
  que señala la opción elegida, el 3D visto por una **ventana con marco negro** sobre papel crema y las
  **cintas cruzadas** para los puntos.
- **Voz del manga deportivo** (*Ping Pong* de Taiyō Matsumoto, spokon): Gasoek One, katakana como
  segunda capa (しあい, たいせん…), tramas de puntos, selección por inversión a negro y onomatopeyas (ドン!).

El círculo rojo une ambas: es el sol (hinomaru), la bola y el círculo constructivista.
Tintas: rojo , amarillo , negro  y papel . Tipos: **Gasoek One** (rótulos: bloque negro de onomatopeya de manga) con cifras de **Rammetto One** (0–9 abiertos y legibles en el marcador; incluida en assets/fonts, OFL), **Murecho** (texto y katakana) y **Chakra Petch** (rotulación pequeña espaciada, de marcador deportivo). Intro del estudio: Michroma.
Ángulos: −15° para la estructura, −6° para cintas y avisos. Sin gradientes, brillos ni sombras.

## Motor y arquitectura
- **Three.js r169** (local en `vendor/`), WebGL, sombras PCF, materiales toon + contorno *inverted hull*.
- **Física propia** a 240 Hz: gravedad, arrastre, efecto Magnus (ω × v), rebote con fricción que acopla efecto y velocidad, red y suelo.
- **Reglas** de tenis de mesa: bote en campo rival, doble bote, red, fuera, saque cada 2 puntos, ventaja de 2.

```
index.html          HUD y pantallas (HTML/CSS)
css/style.css       estilo de la interfaz
src/config.js       medidas, física, dificultades, paleta
src/physics.js      física pura de la bola + predicción + solver de tiros
src/game.js         reglas, golpeo, saque, IA, sincronización online (sin render)
src/models.js       materiales toon, piezas con contorno, mesa, bola, cielo
src/character.js    frijolitos procedurales personalizables + rivales CPU + color rival
src/arena.js        pista, gradas con afición instanciada por equipo y cambio de escenario
src/stages.js       los escenarios (cielo, luces, decorado animado)
src/story.js        modo historia: capítulos, reparto, diálogos, viñetas con retratos 3D y mapa
src/gamepad.js      lectura del mando (Gamepad API)
src/referee.js      juez de silla con gestos y gags (señala, censura, se cae, se duerme)
src/fx.js           estela, sombra, anillos, estrellas, confeti, retícula
src/audio.js        sonido: grabaciones reales (assets/sfx) + música y ambientes sintetizados (WebAudio)
src/ui.js           menú principal, selectores, vestidor (con tienda), ayuda, panel de controles
src/progress.js     perfil, Pongcoins, desbloqueos, habilidades y las 3 palas (localStorage)
src/workshop.js     Taller: árboles de habilidades del frijolito y de cada pala
src/lobby.js        salas públicas: tablón P2P que se traspasa entre navegadores
src/net.js          conexión P2P (PeerJS / WebRTC)
src/online.js       sala online: crear/unirse, código, enlace, saludo, ping
src/main.js         render, cámara, entrada, HUD, bucle
vendor/             three.js, GLTFLoader, PeerJS (sin dependencias externas)
server.js           servidor estático local (Jugar.bat)
```

Depuración: `?debug=play&ff=6` (CPU vs CPU con avance rápido) · `?debug=bot&host=1` / `?debug=bot&sala=CÓDIGO` (bots online).

## Sonido
Concepto: **foley real de tenis de mesa + percusión japonesa**, a juego con la identidad Hinomaru. Botes y golpes recortados de un mismo peloteo real (4 variantes de cada, nunca dos iguales seguidas y con ligera variación de tono); la madera y la percusión japonesa marcan el ritmo y la interfaz: mokugyo al elegir, taiko en la cuenta atrás, tsuzumi en los golpes perfectos, furin (campanilla de viento) en las monedas, llamada de kabuki + taiko al ganar y shakuhachi al perder.

Créditos (Freesound): table tennis rally — Chilsville (CC0) · ping pong ball hit — michorvath (CC0) · Ping Pong Ball Single Hit — **EminYILDIRIM (CC-BY 4.0)** · table_tennis_ball_bump — **reinsamba (CC-BY)** · TAIKO DRUM 001 — **sandyrb (CC-BY)** · Taiko Rim y Tsuzumi — **klemmy (CC-BY)** · taiko — Anuj_Shrestha1 (CC0) · Mokugyo — jonopodmore (CC0) · Wooden Blocks — NearTheAtmoshphere (CC0) · Wood Block UI Click — SignatureSoundsOrg (CC0) · kabuki — Kloudkicker1 (CC0) · Furin japanese wind chime — ayustat2001 (CC0) · shakuhachi attack — PhonosUPF (CC0) · swoosh bamboo — Evan_McLoud (CC0) · Referee whistle — Rosa-Orenes256 (CC0) · Small Crowd Applause with cheer — **AudioSea (CC-BY)** · gymnasium applause and cheers — **xtrgamr (CC-BY)** · aww — phmiller42 (CC0) · Crowd Boo — Nox_Sound (CC0) · Crowd Ooohs and Ahhhs — noah0189 (CC0) · Crowd Gasping — ShangusBurger (CC0) · Large crowd far away — eguobyte (CC0) · Small Crowd Walla — IENBA (CC0).
