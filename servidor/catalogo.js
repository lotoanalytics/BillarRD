// Lo que se vende en la Tienda y su precio en monedas del juego.
// Decisión del dueño (8 dic 2026): tres niveles fijos — normales 15,000, especiales 20,000 y las mejores 25,000.
// El número de cada mesa o taco es su tema en el juego (THEMES). La mesa y el taco Clásicos (0) y el marco
// Sencillo son de todos; las mesas y tacos de corona (2 a 6) no se venden: los da el puesto en el Mapa de Reyes.
const NORMAL = 15000, ESPECIAL = 20000, MEJOR = 25000, AMISTAD = 50000;   // Amistad: premios de «Invita y gana» que también se venden (11 dic 2026)

const MESAS = [
  { t: 38, n: 'Cadenas de Fuego', p: MEJOR },   // 11 dic 2026: la lava se mueve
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
const CATALOGO = {};
for (const x of MESAS) CATALOGO['mesa:' + x.t] = { tipo: 'mesa', n: x.n, precio: x.p };
for (const x of TACOS) CATALOGO['taco:' + x.t] = { tipo: 'taco', n: x.n, precio: x.p };
for (const x of MARCOS) CATALOGO['marco:' + x.id] = { tipo: 'marco', n: x.n, precio: x.p };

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

module.exports = { AMISTAD, META_INV, PREMIOS_INV, CATALOGO, GRATIS, PAGO_MAQUINA, PAGO_LIGA, PAGO_GUARDIAN, MONEDAS_INICIO, NORMAL, ESPECIAL, MEJOR };
