// Lo que se vende en la Tienda y su precio en monedas del juego.
// Decisión del dueño (8 dic 2026): tres niveles fijos — normales 15,000, especiales 20,000 y las mejores 25,000.
// El número de cada mesa o taco es su tema en el juego (THEMES). La mesa y el taco Clásicos (0) y el marco
// Sencillo son de todos; las mesas y tacos de corona (2 a 6) no se venden: los da el puesto en el Mapa de Reyes.
const NORMAL = 15000, ESPECIAL = 20000, MEJOR = 25000, AMISTAD = 50000;   // Amistad: premios de «Invita y gana» que también se venden (11 dic 2026)

const MESAS = [
  { t: 37, n: 'Rosa', p: MEJOR },   // 11 dic 2026
  { t: 27, n: 'Amistad', p: AMISTAD },
  { t: 23, n: 'Galaxia', p: MEJOR },   // 10 dic 2026
  { t: 21, n: 'Jaguar', p: MEJOR }, { t: 20, n: 'Pirata', p: ESPECIAL }, { t: 19, n: 'Diamante', p: MEJOR },
  { t: 18, n: 'Playa Caribe', p: NORMAL }, { t: 17, n: 'Neón Urbano', p: MEJOR }, { t: 16, n: 'Cobra', p: ESPECIAL },
  { t: 14, n: 'Hielo', p: ESPECIAL }, { t: 13, n: 'Volcán', p: MEJOR }, { t: 12, n: 'Tiburón', p: ESPECIAL },
  { t: 11, n: 'Águila Real', p: ESPECIAL }, { t: 10, n: 'Cocodrilo', p: NORMAL }, { t: 9, n: 'Carnaval', p: NORMAL },
  { t: 8, n: 'Quisqueya', p: NORMAL }, { t: 7, n: 'Dragón Rojo', p: MEJOR }, { t: 1, n: 'Futurista', p: NORMAL }
];
const TACOS = [
  { t: 39, n: 'Láser', p: MEJOR },   // 11 dic 2026: dispara un láser
  { t: 37, n: 'Rosa', p: MEJOR },   // 11 dic 2026
  { t: 26, n: 'Amistad', p: AMISTAD },
  { t: 25, n: 'Cupido', p: MEJOR },   // 10 dic 2026: solo taco, con brillos que titilan
  { t: 24, n: 'Calavera de Fuego', p: MEJOR },   // 10 dic 2026: solo taco, con llamas que se mueven
  { t: 21, n: 'Jaguar', p: MEJOR }, { t: 20, n: 'Pirata', p: ESPECIAL }, { t: 19, n: 'Diamante', p: MEJOR },
  { t: 18, n: 'Playa Caribe', p: NORMAL }, { t: 17, n: 'Neón Urbano', p: MEJOR }, { t: 16, n: 'Cobra', p: ESPECIAL },
  { t: 15, n: 'León', p: MEJOR }, { t: 14, n: 'Hielo', p: ESPECIAL }, { t: 13, n: 'Volcán', p: MEJOR },
  { t: 12, n: 'Tiburón', p: ESPECIAL }, { t: 11, n: 'Águila Real', p: ESPECIAL }, { t: 10, n: 'Cocodrilo', p: NORMAL },
  { t: 9, n: 'Carnaval', p: NORMAL }, { t: 8, n: 'Quisqueya', p: NORMAL }, { t: 7, n: 'Dragón Rojo', p: MEJOR }
];
const MARCOS = [{ id: 'dragon', n: 'Dragón', p: MEJOR }, { id: 'real', n: 'Billar Real', p: ESPECIAL }, { id: 'amistad', n: 'Amistad', p: AMISTAD }, { id: 'rosa', n: 'Rosa', p: MEJOR }];

// id de cada cosa: mesa:21, taco:21, marco:dragon
// 13 dic 2026 (decisión del dueño): casi todo se vende con DINERO (Google Play, en la app de Android). Con monedas del
// juego solo quedan las mesas y los tacos Amistad y Quisqueya y el marco Amistad. Precios en centavos de dólar (usd):
// mesas Volcán, Dragón Rojo y Galaxia y los tacos épicos (Cupido, Láser, Calavera de Fuego) US$5; las demás mesas y
// tacos US$3; los marcos US$2. «precio» (monedas) solo lo tienen las de monedas. El producto en Play se llama mesa_21, taco_39, marco_dragon.
const CON_MONEDAS = new Set(['mesa:27', 'mesa:8', 'taco:26', 'taco:8', 'marco:amistad']);
const USD5 = new Set(['mesa:13', 'mesa:7', 'mesa:23', 'taco:25', 'taco:39', 'taco:24']);
const CATALOGO = {};
function poner(obj, tipo, n, p) {
  if (CON_MONEDAS.has(obj)) CATALOGO[obj] = { tipo, n, precio: p };
  else CATALOGO[obj] = { tipo, n, usd: tipo === 'marco' ? 200 : USD5.has(obj) ? 500 : 300, play: obj.replace(':', '_') };
}
for (const x of MESAS) poner('mesa:' + x.t, 'mesa', x.n, x.p);
for (const x of TACOS) poner('taco:' + x.t, 'taco', x.n, x.p);
for (const x of MARCOS) poner('marco:' + x.id, 'marco', x.n, x.p);
const DE_PLAY = Object.fromEntries(Object.entries(CATALOGO).filter(([, v]) => v.play).map(([k, v]) => [v.play, k]));   // mesa_21 → mesa:21

// 11 dic 2026: premios del evento «Invita y gana». Se RECOGEN tocando la casilla (POST /api/recoger); los de 10 días
// empiezan a contar al recogerlos. Los tres Amistad también se venden en la Tienda (50,000). META = amigos que hacen falta para cada casilla (igual que en el juego).
const META_INV = [1, 2, 3, 5, 7, 10, 15, 20];
const PREMIOS_INV = { 0: 'monedas:500', 1: 'tiempo:marco:dragon:10', 2: 'monedas:1000', 3: 'tiempo:taco:24:10', 4: 'tiempo:mesa:7:10', 5: 'marco:amistad', 6: 'taco:26', 7: 'mesa:27' };   // casilla 1 (1 amigo): 500 monedas · casilla 2 (2): marco Dragón 10 días · casilla 3 (3 amigos): 1000 monedas · casilla 4 (5): taco Calavera de Fuego 10 días · casilla 5 (7): mesa Dragón Rojo 10 días (11 dic 2026)   // casillas 6, 7 y 8 (10, 15 y 20 amigos): Marco, Taco y Mesa Amistad

// gratis para todos
const GRATIS = new Set(['mesa:0', 'mesa:22', 'taco:0', 'marco:']);   // 22 = Clásica Pro (10 dic 2026)

// Premios al ganar (iguales a los del juego): Jugar con la máquina Fácil/Normal/Difícil,
// Buscar partida y Mapa de Reyes por nivel, y Guardián. Sin límite por ahora (decisión del dueño).
const PAGO_MAQUINA = [50, 200, 1000], PAGO_LIGA = [50, 100, 200], PAGO_GUARDIAN = 300;
const MONEDAS_INICIO = 500;

// 16 dic 2026 (pedido del dueño): PODERES DE LOS TACOS Y GEMAS. Cada taco trae rayas (de 0 a 10) en cuatro barras:
// [fuerza, puntería, giro, tiempo]. El Taco Clásico no trae nada. Las gemas se compran con monedas y se le ponen a un taco
// para llenarle una barra: Chica +1 raya (3,000), Mediana +2 (7,000), Grande +3 (12,000). Ninguna barra pasa de 10.
// Esta misma tabla está en el juego (web/jugar/index.html, TACO_BASE): si se cambia aquí, se cambia allá.
const TACO_BASE = {
  39: [2, 6, 3, 3], 25: [3, 4, 3, 4], 24: [6, 2, 3, 3],                                   // épicos: Láser, Cupido, Calavera de Fuego
  37: [2, 3, 4, 3], 26: [3, 3, 3, 3], 21: [4, 3, 3, 2], 19: [2, 4, 2, 4], 17: [2, 3, 4, 3],  // Rosa, Amistad, Jaguar, Diamante, Neón Urbano
  15: [5, 2, 2, 3], 13: [5, 2, 3, 2], 7: [4, 2, 4, 2],                                      // León, Volcán, Dragón Rojo
  20: [3, 2, 2, 2], 16: [2, 2, 4, 1], 14: [1, 3, 2, 3], 12: [3, 3, 2, 1], 11: [1, 4, 2, 2],  // Pirata, Cobra, Hielo, Tiburón, Águila Real
  18: [1, 1, 2, 2], 10: [2, 1, 2, 1], 9: [1, 2, 2, 1], 8: [2, 2, 1, 1],                     // Playa Caribe, Cocodrilo, Carnaval, Quisqueya
  40: [4, 4, 4, 3],                                                                         // Relámpago (Cofre Misterioso)
  2: [5, 5, 5, 5], 3: [4, 4, 4, 4], 4: [4, 4, 3, 3], 5: [3, 3, 3, 3], 6: [3, 3, 2, 2],      // tacos de corona del Mapa de Reyes
  36: [5, 5, 5, 4], 35: [4, 4, 4, 4], 34: [4, 4, 3, 4], 33: [4, 3, 3, 4], 32: [3, 3, 3, 4], // regalos de la Temporada
  31: [3, 3, 3, 3], 30: [3, 3, 2, 3], 29: [2, 3, 2, 3], 28: [2, 2, 2, 2]
};
const GEMA_TIPOS = ['f', 'p', 'g', 't'];                       // fuerza, puntería, giro, tiempo
const GEMA_NIVEL = { 1: { rayas: 1, precio: 3000 }, 2: { rayas: 2, precio: 7000 }, 3: { rayas: 3, precio: 12000 } };

// 16 dic 2026 (regla del dueño): el COFRE MISTERIOSO lleva lo exclusivo (mesa, taco y marco Relámpago) y también GEMAS.
// Cada vez que el cofre se cambie, viene con su diseño nuevo y con algunas gemas. «gema:f2» = gema Mediana (+2) de Fuerza
// (f fuerza, p puntería, g giro, t tiempo; 1 Chica, 2 Mediana, 3 Grande). Las gemas que salen se guardan en la bolsa del
// jugador y él se las pone al taco que quiera. Esta lista es la misma que COFRE.dentro en el juego.
const COFRE_DENTRO = ['mesa:40', 'taco:40', 'marco:relampago', 'gema:f2', 'gema:p1', 'gema:t3', 'gema:g2'];

module.exports = { COFRE_DENTRO, TACO_BASE, GEMA_TIPOS, GEMA_NIVEL, DE_PLAY, AMISTAD, META_INV, PREMIOS_INV, CATALOGO, GRATIS, PAGO_MAQUINA, PAGO_LIGA, PAGO_GUARDIAN, MONEDAS_INICIO, NORMAL, ESPECIAL, MEJOR };
