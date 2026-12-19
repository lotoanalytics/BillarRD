/* ---------- Vigilancia contra trampas (19 dic 2026, pedido del dueño: «protección contra hackers») ----------
   El celular calcula la física y guarda el progreso (nivel, liga, coronas). Antes el servidor le creía todo.
   Ahora el servidor lleva su PROPIO CUADERNO de cada jugador (columna jugadores.vg) y no acepta lo imposible:

   - Cuenta las partidas que él mismo vio terminar: las de la máquina (con /api/partida/empieza al principio y
     /api/partida al final, con al menos 30 segundos entre las dos) y las de en línea (las cuenta él al cerrarlas).
   - Con eso pone TECHOS: las ganadas no pasan de las que él contó; la experiencia no pasa de lo máximo que dan
     esas partidas (360 por ganada, 200 por perdida); la liga sube como mucho «un paso» (100) por partida de liga
     ganada; para ser Retador o Rey tiene que haber visto una victoria contra el Guardián; los puntos de Rey suben
     como mucho 13 por partida ganada.
   - Si el progreso que manda el celular pasa un techo, el servidor guarda lo de antes (o lo baja al techo) y le
     devuelve al celular lo corregido.
   - Tope por día (hora de RD): 150 partidas ganadas cuentan y 30,000 monedas de premio. Más que eso no paga.
   - En línea: revisa cada tiro (fuerza, giro, potencia) contra lo que permite el taco que el servidor sabe que tienes.

   La primera vez (jugadores de antes) el cuaderno empieza con lo que ya tenían guardado. El dueño no tiene techos. */
const { TACO_BASE } = require('./catalogo');

const XP_GANA = 360, XP_PIERDE = 200;           // lo máximo que da una partida (ganarXP del juego: (100+10×8)×2 y (30+10×7)×2)
const PASO = 100;                               // la liga: cada estrella son 300 (0–100 puntos, serie 1 ganada = 200, subir = 300)
const REY_INICIO = 20, REY_GANA_MAX = 13;
const DIA_GANADAS = 150, DIA_MONEDAS = 30000, MIN_PARTIDA = 30000;
const LIGA_CAL = 10, LIGA_ULT = 4;
const ligaDeCal = w => w >= 9 ? 4 : w >= 7 ? 3 : w >= 5 ? 2 : w >= 3 ? 1 : 0;   // igual que en el juego

function leer(p, k) { try { const v = p && p[k]; return typeof v === 'string' ? JSON.parse(v) : (v || null); } catch (e) { return null; } }
const num = v => { const n = Number(v); return isFinite(n) ? n : 0; };
function diaRD(t = Date.now()) { return new Date(t - 4 * 3600e3).toISOString().slice(0, 10); }   // RD = UTC−4 todo el año

// el cuaderno nuevo, con lo que el jugador ya tenía guardado
function vgDesde(progreso, vgViejo) {
  const S = leer(progreso, 'billar_stats') || {};
  return { ...(vgViejo || {}), ini: 1, w: Math.round(num(S.w || S.ganadas)), l: Math.round(num(S.l || S.perdidas)), xp: Math.round(num(S.xp)),
    gt: Math.round(num(S.guardW)), el: S.elite ? 1 : 0, lw: 0, ll: 0, gw: 0, ult: { lw: 0, ll: 0, gw: 0 } };
}
function nuevoDia(vg) { const d = diaRD(); if (vg.dia !== d) { vg.dia = d; vg.dw = 0; vg.dm = 0; } return vg; }

// anota una partida que el servidor vio terminar. modo: maquina | casual | liga | guardian | torneo
// Devuelve false si ya pasó el tope de ganadas del día (no se cuenta).
function anotar(vg, gano, modo) {
  nuevoDia(vg);
  if (gano && vg.dw >= DIA_GANADAS) return false;
  if (gano) vg.dw++;
  if (!vg.ini) return true;               // todavía sin cuaderno (empieza con su próximo progreso)
  if (gano) { vg.w++; vg.xp += XP_GANA; } else { vg.l++; vg.xp += XP_PIERDE; }
  if (modo === 'liga') gano ? vg.lw++ : vg.ll++;
  if (modo === 'guardian' && gano) { vg.gw++; vg.gt++; vg.el = 1; }
  return true;
}
// cuánto se le puede pagar todavía hoy (las monedas de premio por ganar)
function pagable(vg, pago) { nuevoDia(vg); const p = Math.max(0, Math.min(pago, DIA_MONEDAS - vg.dm)); vg.dm += p; return p; }

// la posición en la liga como un número: cada estrella 300; los puntos (0–100) y la serie para subir (+100 por ganada)
function escalon(L) {
  if (!L || !(num(L.l) >= 0)) return -1;
  const base = (Math.round(num(L.l)) * 3 + Math.max(0, Math.round(num(L.e || 1)) - 1)) * 300;
  if (L.serie && typeof L.serie === 'object') return base + 100 + 100 * Math.max(0, Math.round(num(L.serie.w)));
  return base + Math.max(0, Math.min(100, num(L.pts)));
}
const esElite = L => !!L && (L.fase === 'rey' || L.fase === 'retador');

// ¿se puede pasar de la liga «a» a la liga «b» con dw ganadas, dl perdidas de liga y dg victorias contra el Guardián?
function ligaPosible(a, b, dw, dl, dg, eraElite) {
  if (!b) return true;
  a = a || { l: -1, cal: 0, calW: 0, fase: 'liga' };
  if (b.limpia && a.limpia !== b.limpia) a = { l: -1, cal: 0, calW: 0, fase: 'liga' };   // la limpieza de liga deja todo en cero
  if (esElite(b)) {
    const rp = num(b.rp);
    if (esElite(a) || eraElite) return rp <= Math.max(num(a.rp), esElite(a) ? 0 : REY_INICIO) + REY_GANA_MAX * dw;
    return dg >= 1 && rp <= REY_INICIO + REY_GANA_MAX * dw;
  }
  if (esElite(a)) return true;            // de élite volver a la liga es bajar
  const lb = num(b.l), la = num(a.l);
  if (!(lb >= 0)) {                       // sigue en clasificación
    if (la >= 0) return true;             // bajar
    return num(b.cal) <= num(a.cal) + dw + dl && num(b.calW) <= num(a.calW) + dw && num(b.calW) <= num(b.cal);
  }
  if (lb > LIGA_ULT || num(b.e) > 3 || num(b.e) < 1) return false;
  if (!(la >= 0)) {                       // terminó la clasificación en estas partidas
    const jugadas = num(a.cal) + dw + dl, ganadas = Math.min(LIGA_CAL, num(a.calW) + dw);
    if (jugadas < LIGA_CAL) return false;
    const inicio = escalon({ l: ligaDeCal(ganadas), e: 1, pts: 0 });
    return escalon(b) <= inicio + PASO * dw;
  }
  return escalon(b) <= escalon(a) + PASO * dw;
}

// revisa el progreso que manda el celular. Devuelve { datos, vg, corregido } (corregido: lo que el celular debe cambiar)
// confiar: primera vez de un jugador que no entraba desde antes del arreglo del progreso (19 dic 2026, 10:30 a. m.): su guardado
// del servidor puede estar viejo, así que se le cree lo que trae el celular. Los demás empiezan con lo que el servidor ya tenía.
function revisarProgreso(antes, nuevo, vgIn, dueno, confiar) {
  const nuevoCuaderno = !(vgIn && vgIn.ini);
  let vg = !nuevoCuaderno ? { ...vgIn } : vgDesde(confiar ? nuevo : antes, vgIn);
  const datos = { ...nuevo }, corregido = {};
  const ult = vg.ult || { lw: 0, ll: 0, gw: 0 };
  const dw = vg.lw - ult.lw, dl = vg.ll - ult.ll, dg = vg.gw - ult.gw;
  vg.ult = { lw: vg.lw, ll: vg.ll, gw: vg.gw };
  if (dueno || (nuevoCuaderno && confiar)) return { datos, vg, corregido };

  // 1. récord y experiencia
  const S = leer(nuevo, 'billar_stats');
  if (S) {
    const S2 = { ...S }; let cambio = false;
    const w = Math.round(num(S.w)), l = Math.round(num(S.l)), xp = Math.round(num(S.xp));
    if (w > vg.w) { S2.w = vg.w; cambio = true; }
    if (l < vg.l) { S2.l = vg.l; cambio = true; }
    if (xp > vg.xp) { S2.xp = vg.xp; cambio = true; }
    if (num(S.guardW) > vg.gt) { S2.guardW = vg.gt; cambio = true; }
    if (S.elite && !vg.el) { delete S2.elite; cambio = true; }
    if (cambio) { datos.billar_stats = JSON.stringify(S2); corregido.billar_stats = datos.billar_stats; }
  }
  // 2. liga, Retador y Rey
  const La = leer(antes, 'billar_liga'), Lb = leer(nuevo, 'billar_liga');
  if (Lb && !ligaPosible(La, Lb, dw, dl, dg, false)) {
    const viejo = antes && antes.billar_liga != null ? antes.billar_liga : JSON.stringify({ cal: 0, calW: 0, l: -1, e: 1, pts: 0, serie: null, fase: 'liga', rp: 0, racha: 0, v: 2, limpia: Lb.limpia });
    datos.billar_liga = typeof viejo === 'string' ? viejo : JSON.stringify(viejo);
    corregido.billar_liga = datos.billar_liga;
  }
  // 3. la élite (coronas): solo si la liga que quedó es de Rey o Retador
  const Lf = leer(datos, 'billar_liga'), R = leer(datos, 'billar_reino');
  if (R && Array.isArray(R.elite) && R.elite.some(e => e && e.id === 'yo') && !esElite(Lf)) {
    const R2 = { ...R, elite: R.elite.filter(e => !(e && e.id === 'yo')) };
    datos.billar_reino = JSON.stringify(R2); corregido.billar_reino = datos.billar_reino;
  }
  return { datos, vg, corregido };
}

// ---------- en línea: lo que permite el taco ----------
// rayas de fuerza, giro y tiempo del taco con sus gemas (igual que poderes() del juego; sin taco conocido, el Clásico: 0)
function poderTaco(taco, gemas) {
  const b = TACO_BASE[taco]; if (!b) return { f: 0, p: 0, g: 0, t: 0 };
  const g = gemas || {}, o = {};
  ['f', 'p', 'g', 't'].forEach((k, i) => { o[k] = Math.min(10, b[i] + (num(g[k]) || 0)); });
  return o;
}
// ¿el tiro es posible? (f: fuerza multiplicada, p: potencia 0–100, sx/sy: giro ya multiplicado). Devuelve el motivo o ''.
function tiroMalo(d, pw, rompe) {
  const f = num(d.f || 1), p = num(d.p), sx = num(d.sx), sy = num(d.sy);
  // 19 dic 2026 (v293): al romper hasta +50% (antes +30%).
  // v299: OJO, en v293 este comentario quedó en la misma línea y se «comió» gMax: el servidor fallaba en cada tiro y NO se lo pasaba
  // al otro celular (el otro no veía la jugada, solo el resultado). Separado en su propia línea.
  const fMax = 1 + (rompe ? .05 : .018) * pw.f, gMax = 1 + .035 * pw.g;
  if (!isFinite(f) || f > fMax + .002 || f < .999) return 'fuerza';
  if (!(p >= 0 && p <= 100.001)) return 'potencia';
  if (Math.hypot(sx, sy) > gMax + .002) return 'giro';
  if (!isFinite(num(d.a))) return 'ángulo';
  return '';
}

module.exports = { vgDesde, anotar, pagable, revisarProgreso, ligaPosible, escalon, poderTaco, tiroMalo, diaRD, nuevoDia,
  MIN_PARTIDA, DIA_GANADAS, DIA_MONEDAS, XP_GANA, XP_PIERDE };
