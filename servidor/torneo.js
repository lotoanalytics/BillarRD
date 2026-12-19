/* ---------- Torneo de Clanes (15 dic 2026, reglas del dueño) ----------
   - El líder (o un administrador) le da a «Entrar al torneo». El clan queda inscrito todas las semanas hasta que le dé a «Salir».
   - Cada lunes a las 12:00 p. m. (hora de RD) se hace el sorteo: el juego escoge hasta 32 clanes, primero uno por provincia
     (el de más copas de cada una) y después los que falten, por copas. Si no son 32 justos, algunos pasan directo la primera ronda.
   - Una ronda cada noche a las 8:00 p. m. (lunes, martes, miércoles…). Con 32 clanes son 5 rondas: de lunes a viernes.
   - En cada cruce juegan tantos jugadores como tenga el clan más pequeño (15 contra 10 = 10 duelos), los de más nivel de cada
     clan, el mejor contra el mejor. Cada duelo es a 2 de 3 partidas.
   - Hay que darle a «¡Estoy listo!» (se puede desde 15 minutos antes). A los 10 minutos de la hora:
     si solo uno está listo, gana él; si no está ninguno, tienen un plazo de 3 horas: el primero que llegue espera 15 minutos al otro
     y, si no llega, gana. Si en 3 horas no llega ninguno, el duelo queda nulo para los dos.
   - Pasa el clan que ganó más duelos; si empatan, el que ganó más partidas en total; si siguen iguales, el de más copas.
   - El premio lo decide el dueño después.
   15 dic 2026 (tarde, más reglas del dueño):
   - Un clan necesita **mínimo 15 miembros** para entrar (se le dice al inscribirse y, si el día del sorteo tiene menos, se queda fuera esa semana).
   - **Grupos de 32:** si se inscriben más de 32 clanes, se arman varios torneos a la vez (grupo 1, grupo 2…), hasta que no quede ninguno fuera.
     Los clanes se ordenan por copas y se reparten parejo (ejemplo: 40 clanes = 2 grupos de 20), así cada grupo junta clanes de fuerza parecida.
   - Los jugadores de cada clan se ordenan por **méritos**: nivel, rango del Mapa de Reyes, efectividad, Élite y corona. El mejor contra el mejor, hasta el peor contra el peor.
   Los clanes que entran se guardan en torneo_inscritos; cada torneo, sus cruces y sus duelos, en torneos, torneo_cruces y torneo_duelos.

   ===== 19 dic 2026: NUEVAS REGLAS DEL DUEÑO (reemplazan lo de arriba donde choque) =====
   - El torneo es **los domingos, de 7:00 a. m. a 12:00 de la noche** (hora de RD). Se entra desde la pantalla de inicio (tarjeta «Torneo de Clanes»).
   - El líder o un colíder toca **«Buscar torneo»** (el clan necesita mínimo 15 miembros). El clan queda buscando.
   - Cuando hay **32 clanes buscando**, el servidor arma el cuadro al momento y empieza (decisión del dueño: solo con 32).
     Se pueden armar varios cuadros en el día. Un clan eliminado puede volver a buscar ese mismo domingo.
   - En cada cruce juegan **los que estén en línea** en ese momento de cada clan, ordenados por méritos, el mejor contra el mejor
     (tantos duelos como tenga en línea el clan con menos). Cada duelo es **una sola partida** y empieza sola (ya no hay «¡Estoy listo!»).
     Si un jugador no puede empezar en 10 minutos, ese duelo no cuenta para ninguno.
   - Pasa el clan que ganó más duelos. **Si empatan: desempate rápido**, otra partida entre los mejores de cada clan que estén en línea.
   - Las rondas siguen una detrás de otra (1 minuto para ver el resultado), hasta que quede un campeón.
   - A las 12:00 de la noche los clanes que seguían buscando sin juntarse 32 salen de la búsqueda (se les avisa). Los cuadros que
     ya estaban jugándose terminan. */

const HORA_RD = -4;                       // RD es UTC−4 todo el año
const ESCALA = Number(process.env.TORNEO_ESCALA) || 1;   // solo para probar en la computadora: 60 = cada minuto dura un segundo
const DIA = 864e5, MIN = 6e4 / ESCALA;
const SORTEO_H = 12, RONDA_H = 20;        // 12:00 p. m. el sorteo; 8:00 p. m. cada ronda
const MAX_CLANES = 32;
const MIN_MIEMBROS = 15;                 // mínimo de jugadores para que un clan entre al torneo
const LISTO_ANTES = 15 * MIN;             // «¡Estoy listo!» se puede desde 15 minutos antes
const ESPERA = 10 * MIN;                  // a los 10 minutos de la hora se ve quién llegó
const PLAZO = 180 * MIN;                 // si no llegó ninguno: 3 horas de plazo
const ESPERA_OTRO = 15 * MIN;             // en el plazo, el que llega espera 15 minutos al otro
const PAUSA = 10 * MIN;                   // entre partidas del mismo duelo: si uno se fue, tiene 10 minutos para volver
const ENTRE_PARTIDAS = 8000 / ESCALA;              // 8 s para ver el resultado antes de la siguiente partida
const PRUEBA_ENTRE_RONDAS = 5 * MIN;      // torneo de prueba del dueño: la siguiente ronda empieza 5 minutos después

// lunes 00:00 (hora de RD) de la semana de ese momento, en milisegundos
function lunesDe(ms) {
  const d = new Date(ms + HORA_RD * 3600e3), dow = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow) - HORA_RD * 3600e3;
}
const claveSemana = lunes => new Date(lunes + HORA_RD * 3600e3).toISOString().slice(0, 10);
const horaSorteo = lunes => lunes + SORTEO_H * 3600e3;
const horaRonda = (lunes, r) => lunes + (r - 1) * DIA + RONDA_H * 3600e3;
const potencia2 = n => { let p = 2; while (p < n) p *= 2; return p; };
const rondasDe = tam => Math.round(Math.log2(tam));
// 19 dic 2026: ¿está abierto el torneo? (domingo de 7:00 a. m. a 12:00 de la noche, hora de RD)
const ABRE_H = 7;
function rdFecha(ms) { return new Date(ms + HORA_RD * 3600e3); }
function enVentana(ms) { const d = rdFecha(ms); return d.getUTCDay() === 0 && d.getUTCHours() >= ABRE_H; }
function proximaApertura(ms) {   // el próximo domingo a las 7:00 a. m. (o hoy, si es domingo antes de las 7)
  const d = rdFecha(ms), dias = (7 - d.getUTCDay()) % 7;
  let t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + dias, ABRE_H) - HORA_RD * 3600e3;
  if (t <= ms && !enVentana(ms)) t += 7 * DIA;
  return t;
}
function cierreDe(ms) { const d = rdFecha(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) - HORA_RD * 3600e3; }
const claveDia = ms => rdFecha(ms).toISOString().slice(0, 10);
const NULO_SI_NO = 10;   // minutos para poder empezar un duelo; si no, no cuenta
function barajar(a) { for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; }

module.exports = function torneoDeClanes(ctx) {
  const { db, avisar, SOCK, PARTIDAS, nuevaPartida, clanPub, esDueno, mal, leer, miembro } = ctx;
  const PID = new Map();           // duelo → partida en juego
  const SIGUE = new Map();         // duelo → desde cuándo puede empezar la siguiente partida
  const MIRA = new Map();          // duelo → conexiones de los que están mirando (espectadores)
  const AVISADO = new Set();       // duelos a los que ya se les avisó que abrió
  let ocupado = false;

  async function prepararTablas() {
    await db.query(`create table if not exists torneo_inscritos(
      clan bigint primary key, desde timestamptz not null default now())`);
    await db.query(`create table if not exists torneos(
      id bigserial primary key, semana text not null, grupo int not null default 1, lunes bigint not null, estado text not null default 'jugando',
      tam int not null, ronda int not null default 1, campeon bigint, prueba boolean not null default false,
      creado timestamptz not null default now(), unique (semana, grupo))`);
    await db.query(`create table if not exists torneo_cruces(
      id bigserial primary key, torneo bigint not null references torneos(id) on delete cascade, ronda int not null, pos int not null,
      clan_a bigint, clan_b bigint, hora bigint not null, ganador bigint, da int not null default 0, db int not null default 0,
      pa int not null default 0, pb int not null default 0, estado text not null default 'espera', unique (torneo, ronda, pos))`);
    await db.query(`create table if not exists torneo_duelos(
      id bigserial primary key, cruce bigint not null references torneo_cruces(id) on delete cascade, orden int not null,
      jug_a bigint not null, jug_b bigint not null, hora bigint not null, estado text not null default 'espera',
      ga int not null default 0, gb int not null default 0, ganador bigint, listo_a bigint, listo_b bigint, pausa bigint, motivo text not null default '')`);
  }

  const libre = id => { const w = SOCK.get(Number(id)); return w && w.readyState === 1 && !w.partida ? w : null; };
  const conectado = id => { const w = SOCK.get(Number(id)); return !!(w && w.readyState === 1); };
  // méritos de un jugador (para ordenar a los de cada clan): nivel + rango del Mapa de Reyes + efectividad + Élite + corona
  const xpPara = n => 60 + 20 * (n - 1) + (n >= 50 ? 15 * (n - 49) : 0);   // igual que en el juego
  function nivelDe(xp) { let n = 1; while (n < 200 && xp >= xpPara(n)) { xp -= xpPara(n); n++; } return n; }
  function meritos(prog) {
    const p = prog || {}, S = leer(p, 'billar_stats') || {}, L = leer(p, 'billar_liga') || {}, R = leer(p, 'billar_reino') || {};
    const nv = nivelDe(Number(S.xp) || 0);
    const rango = L.fase === 'rey' ? 20 + Math.min(10, (Number(L.rp) || 0) / 100) : L.fase === 'liga' && L.l >= 0 ? L.l * 3 + (L.e || 1) : 0;   // Bronce★ = 1 … Diamante★★★ = 15; Rey 20+
    const w = Number(S.w) || 0, l = Number(S.l) || 0, ef = w + l >= 10 ? w / (w + l) : .5 * (w + l) / 10 * (w + l ? w / (w + l) : 0);
    const corona = Array.isArray(R.elite) && R.elite.some(e => e && e.id === 'yo');
    return nv + rango * 10 + ef * 100 + (S.elite ? 50 : 0) + (corona ? 100 : 0);
  }

  // los jugadores de un clan, del de más méritos al de menos
  async function jugadoresDe(clan, soloEnLinea = true) {   // 19 dic 2026: juegan los que estén en línea
    const r = await db.query('select j.id, j.progreso from clan_miembros m join jugadores j on j.id=m.jugador where m.clan=$1', [clan]);
    return r.rows.filter(x => !soloEnLinea || conectado(x.id)).map(x => ({ id: Number(x.id), m: meritos(x.progreso) })).sort((a, b) => b.m - a.m).map(x => x.id);
  }

  // arma un cruce y sus duelos
  async function crearCruce(cx, torneo, ronda, pos, a, b, hora) {
    const c = (await cx.query(`insert into torneo_cruces(torneo, ronda, pos, clan_a, clan_b, hora) values($1,$2,$3,$4,$5,$6) returning id`,
      [torneo, ronda, pos, a, b, hora])).rows[0];
    if (!a || !b) {   // pasa directo
      await cx.query(`update torneo_cruces set ganador=$2, estado='listo' where id=$1`, [c.id, a || b || null]);
      return;
    }
    const ja = await jugadoresDe(a), jb = await jugadoresDe(b), n = Math.min(ja.length, jb.length);
    for (let i = 0; i < n; i++)
      await cx.query('insert into torneo_duelos(cruce, orden, jug_a, jug_b, hora) values($1,$2,$3,$4,$5)', [c.id, i, ja[i], jb[i], hora]);
    if (!n) {   // algún clan se quedó sin jugadores: pasa el que tiene
      const gana = ja.length ? a : jb.length ? b : (Math.random() < .5 ? a : b);
      await cx.query(`update torneo_cruces set ganador=$2, estado='listo' where id=$1`, [c.id, gana]);
    }
    for (const id of [...ja.slice(0, n), ...jb.slice(0, n)]) avisar(id, { t: 'torneo-cambio' });
  }

  async function enTransaccion(fn) {
    const cx = await db.connect();
    try { await cx.query('begin'); const r = await fn(cx); await cx.query('commit'); return r; }
    catch (e) { await cx.query('rollback'); throw e; } finally { cx.release(); }
  }

  // los grupos: todos los clanes inscritos que tengan el mínimo de miembros, por copas, repartidos parejo en grupos de hasta 32.
  // En cada grupo, si se puede, que no se toquen en la primera ronda dos clanes de la misma provincia.
  async function escoger(minimo) {
    const ids = (await db.query('select clan from torneo_inscritos')).rows.map(x => Number(x.clan));
    const cs = [];
    for (const id of ids) {
      const c = await clanPub(id); if (!c || !c.m) continue;
      if (c.m < minimo) { avisarClanTodos(id, { t: 'torneo-aviso', msg: `Tu clan no entró al torneo de esta semana: necesita mínimo ${minimo} miembros y tiene ${c.m}.` }); continue; }
      cs.push(c);
    }
    cs.sort((a, b) => b.copas - a.copas || Math.random() - .5);
    const g = Math.ceil(cs.length / MAX_CLANES), grupos = [];
    for (let i = 0, k = 0; i < g; i++) { const n = Math.round((cs.length - k) / (g - i)); grupos.push(cs.slice(k, k + n)); k += n; }
    return grupos.filter(x => x.length >= 2);
  }
  function primeraRonda(cs, tam) {   // cs ya barajados; separa provincias iguales cuando se puede
    const mitad = tam / 2, A = cs.slice(0, mitad), B = cs.slice(mitad);
    for (let i = 0; i < B.length; i++) {
      if (!A[i] || !B[i] || !A[i].prov || A[i].prov !== B[i].prov) continue;
      const j = B.findIndex((x, k) => k !== i && x.prov !== A[i].prov && (!A[k] || A[k].prov !== B[i].prov));
      if (j >= 0) [B[i], B[j]] = [B[j], B[i]];
    }
    return { A, B };
  }

  async function sorteo(semana, lunes, prueba, primeraHora, lista) {
    const grupos = lista ? [lista] : await escoger(prueba ? 1 : MIN_MIEMBROS);
    if (!grupos.length) return null;
    const ids = [];
    for (let gi = 0; gi < grupos.length; gi++) {
      const cs = barajar(grupos[gi]), tam = Math.min(MAX_CLANES, potencia2(cs.length)), { A, B } = primeraRonda(cs, tam);
      const t = await enTransaccion(async cx => {
        const gr = lista ? Number((await cx.query('select coalesce(max(grupo),0)+1 n from torneos where semana=$1', [semana])).rows[0].n) : gi + 1;
        const t = (await cx.query('insert into torneos(semana, grupo, lunes, tam, prueba) values($1,$2,$3,$4,$5) returning id', [semana, gr, lunes, tam, !!prueba])).rows[0];
        for (let i = 0; i < tam / 2; i++) await crearCruce(cx, t.id, 1, i, A[i] ? A[i].id : null, B[i] ? B[i].id : null, primeraHora);
        return t;
      });
      for (const c of cs) avisarClanTodos(c.id, { t: 'torneo-cambio' });
      console.log('Torneo de Clanes', semana, 'grupo', gi + 1, ':', cs.length, 'clanes, cuadro de', tam);
      ids.push(t.id);
    }
    return ids[0];
  }
  async function avisarClanTodos(clan, msg) {
    const r = await db.query('select jugador from clan_miembros where clan=$1', [clan]);
    for (const x of r.rows) avisar(x.jugador, msg);
  }

  // terminó una partida de un duelo (ganador = número de cuenta, o null si no se pusieron de acuerdo: se repite)
  async function resultado(p, ganador) {
    const id = p.duelo; PID.delete(id);
    if (ganador == null) { SIGUE.set(id, Date.now() + ENTRE_PARTIDAS); return; }
    mirones(id, { t: 'mirar-partida', ganador: Number(ganador) });
    const d = (await db.query('select * from torneo_duelos where id=$1', [id])).rows[0];
    if (!d || d.estado !== 'jugando') return;
    const deA = Number(ganador) === Number(d.jug_a), ga = d.ga + (deA ? 1 : 0), gb = d.gb + (deA ? 0 : 1);
    if (true) await terminarDuelo(d, deA ? d.jug_a : d.jug_b, ga, gb, '');   // 19 dic 2026: una sola partida por duelo
    else {
      await db.query('update torneo_duelos set ga=$2, gb=$3, pausa=null where id=$1', [id, ga, gb]);
      SIGUE.set(id, Date.now() + ENTRE_PARTIDAS);
      for (const j of [d.jug_a, d.jug_b]) avisar(j, { t: 'torneo-duelo', ga: Number(j) === Number(d.jug_a) ? ga : gb, gb: Number(j) === Number(d.jug_a) ? gb : ga, sigue: true });
    }
  }
  async function terminarDuelo(d, ganador, ga, gb, motivo) {
    await db.query(`update torneo_duelos set estado=$2, ganador=$3, ga=$4, gb=$5, motivo=$6 where id=$1`,
      [d.id, ganador ? 'terminado' : 'nulo', ganador, ga, gb, motivo]);
    PID.delete(Number(d.id)); SIGUE.delete(Number(d.id));
    mirones(Number(d.id), { t: 'mirar-fin', ganador: ganador ? Number(ganador) : null, ga, gb, motivo }); MIRA.delete(Number(d.id));
    for (const j of [d.jug_a, d.jug_b]) {
      const yoA = Number(j) === Number(d.jug_a);
      avisar(j, { t: 'torneo-duelo', fin: true, gane: ganador ? Number(ganador) === Number(j) : null, nulo: !ganador, motivo, ga: yoA ? ga : gb, gb: yoA ? gb : ga });
    }
  }

  // «¡Estoy listo!»
  async function listo(ws) {
    if (!ws.jug) return;
    const yo = Number(ws.jug.id), ahora = Date.now();
    const d = (await db.query(`select d.* from torneo_duelos d join torneo_cruces c on c.id=d.cruce join torneos t on t.id=c.torneo
      where t.estado='jugando' and d.estado in ('espera','plazo','jugando') and (d.jug_a=$1 or d.jug_b=$1) order by d.hora limit 1`, [yo])).rows[0];
    if (!d) return ws.send(JSON.stringify({ t: 'torneo-listo-no', motivo: 'No tienes duelo ahora.' }));
    if (ahora < Number(d.hora) - LISTO_ANTES) return ws.send(JSON.stringify({ t: 'torneo-listo-no', motivo: 'Todavía es temprano: se puede 15 minutos antes.' }));
    const col = Number(d.jug_a) === yo ? 'listo_a' : 'listo_b', otro = Number(d.jug_a) === yo ? d.jug_b : d.jug_a;
    if (!d[col]) await db.query(`update torneo_duelos set ${col}=$2 where id=$1`, [d.id, ahora]);
    ws.send(JSON.stringify({ t: 'torneo-listo-ok' }));
    avisar(otro, { t: 'torneo-rival-listo' });
    revisar().catch(e => console.error('torneo', e));
  }

  function empezarPartida(d) {
    const wa = libre(d.jug_a), wb = libre(d.jug_b);
    if (!wa || !wb) return false;
    const n = d.ga + d.gb;   // se turnan para romper
    const [x, y] = n % 2 === 0 ? [wa, wb] : [wb, wa];
    nuevaPartida(x, y, { modo: 'torneo', duelo: Number(d.id), torneo: { n: n + 1, una: true, desempate: d.orden >= 99, g: { [Number(d.jug_a)]: d.ga, [Number(d.jug_b)]: d.gb } } });
    PID.set(Number(d.id), x.partida);
    return true;
  }

  /* ---- espectadores (15 dic 2026, pedido del dueño): cualquiera puede mirar un duelo del torneo sin jugar ----
     El que mira recibe todo lo que se mandan los dos celulares (tiros, apuntar, cómo quedó la mesa) y lo pinta igual. */
  function mirones(duelo, msg) { const S = MIRA.get(duelo); if (!S) return; const m = JSON.stringify(msg); for (const w of S) if (w.readyState === 1) w.send(m); }
  function dejar(ws) { if (ws.mira == null) return; const S = MIRA.get(ws.mira); if (S) { S.delete(ws); if (!S.size) MIRA.delete(ws.mira); } ws.mira = null; }
  function juegoDe(id) {   // la partida que se está jugando en ese duelo, para el que llega a mirar a la mitad
    const pid = PID.get(id), p = pid && PARTIDAS.get(pid);
    return p ? { semilla: p.semilla, rompe: Number(p.rompe), n: p.torneo ? p.torneo.n : 1, ult: p.ult || null, eq: p.eq || {} } : null;
  }
  async function mirar(ws, b) {
    if (ws.partida) return ws.send(JSON.stringify({ t: 'mirar-no', motivo: 'Estás jugando una partida.' }));
    const id = Number(b.duelo);
    const d = (await db.query(`select d.*, ja.nombre na, ja.foto fa, jb.nombre nb, jb.foto fb from torneo_duelos d
      join jugadores ja on ja.id=d.jug_a join jugadores jb on jb.id=d.jug_b where d.id=$1`, [id])).rows[0];
    if (!d || d.estado === 'terminado' || d.estado === 'nulo') return ws.send(JSON.stringify({ t: 'mirar-no', motivo: 'Ese duelo ya terminó.' }));
    dejar(ws); ws.mira = id; if (!MIRA.has(id)) MIRA.set(id, new Set()); MIRA.get(id).add(ws);
    ws.send(JSON.stringify({ t: 'mirar-ok', duelo: id, a: { id: Number(d.jug_a), nombre: d.na, foto: d.fa }, b: { id: Number(d.jug_b), nombre: d.nb, foto: d.fb },
      ga: d.ga, gb: d.gb, juego: d.estado === 'jugando' ? juegoDe(id) : null }));
  }
  function relevo(p, de, d) {   // algo de una partida del torneo: se guarda lo último y se les pasa a los que miran
    if (!d || typeof d !== 'object') return;
    if (d.k === 'estado') p.ult = { de: Number(de), d };
    if (d.k === 'equipo') (p.eq = p.eq || {})[Number(de)] = d;
    mirones(p.duelo, { t: 'mp', de: Number(de), d });
  }
  function nueva(pid) { const p = PARTIDAS.get(pid); if (p && p.duelo) mirones(p.duelo, { t: 'mirar-nueva', juego: juegoDe(p.duelo) }); }

  // se revisa todo cada 20 s (y cada vez que alguien da «listo»)
  async function revisar() {
    if (ocupado) return; ocupado = true;
    try {
      const ahora = Date.now();
      // 1) 19 dic 2026: el domingo, cada vez que hay 32 clanes buscando se arma un cuadro y empieza al momento
      if (enVentana(ahora)) {
        for (;;) {
          const q = (await db.query('select clan from torneo_inscritos order by desde limit $1', [MAX_CLANES])).rows.map(x => Number(x.clan));
          if (q.length < MAX_CLANES) break;
          const cs = []; for (const id of q) { const c = await clanPub(id); if (c && c.m) cs.push(c); }
          await db.query('delete from torneo_inscritos where clan = any($1::bigint[])', [q]);
          if (cs.length >= 2) await sorteo(claveDia(ahora), lunesDe(ahora), false, ahora + MIN, cs);
        }
      } else {
        // fuera del domingo: los que seguían buscando salen (no se juntaron 32)
        // (solo los que buscaron antes del último cierre; lo que busque el dueño para probar entre semana se queda)
        const ultCierre = proximaApertura(ahora) - 7 * DIA + 17 * 3600e3;
        const q = (await db.query('select clan from torneo_inscritos where desde < to_timestamp($1)', [ultCierre / 1000])).rows.map(x => Number(x.clan));
        if (q.length) {
          await db.query('delete from torneo_inscritos where clan = any($1::bigint[])', [q]);
          for (const c of q) avisarClanTodos(c, { t: 'torneo-aviso', msg: 'Se cerró el Torneo de Clanes de hoy sin juntarse 32 clanes. ¡El próximo domingo a las 7:00 a. m.!' });
        }
      }
      // 2) los duelos de cada torneo (grupo) que se está jugando
      for (const t of (await db.query(`select * from torneos where estado='jugando' order by id`)).rows) await revisarTorneo(t, ahora);
    } finally { ocupado = false; }
  }
  async function revisarTorneo(t, ahora) {
    {
      const cruces = (await db.query('select * from torneo_cruces where torneo=$1 and ronda=$2 order by pos', [t.id, t.ronda])).rows;
      for (const c of cruces) {
        if (c.estado === 'listo') continue;
        const ds = (await db.query('select * from torneo_duelos where cruce=$1 order by orden', [c.id])).rows;
        for (const d of ds) await revisarDuelo(d, ahora);
        const fin = (await db.query('select * from torneo_duelos where cruce=$1', [c.id])).rows;
        if (fin.every(d => d.estado === 'terminado' || d.estado === 'nulo')) await decidirCruce(c, fin);
      }
      // 3) ¿terminó la ronda?
      const todos = (await db.query('select * from torneo_cruces where torneo=$1 and ronda=$2 order by pos', [t.id, t.ronda])).rows;
      if (todos.length && todos.every(c => c.estado === 'listo')) {
        const pasan = todos.map(c => c.ganador == null ? null : Number(c.ganador));
        if (pasan.length === 1) {
          await db.query(`update torneos set estado='terminado', campeon=$2 where id=$1`, [t.id, pasan[0]]);
          console.log('Torneo de Clanes', t.semana, 'grupo', t.grupo, ': campeón el clan', pasan[0]);
          for (const c of await cuadroClanes(t.id)) avisarClanTodos(c, { t: 'torneo-cambio', campeon: pasan[0] });
        } else {
          const r = t.ronda + 1;
          const hora = ahora + MIN;   // 19 dic 2026: la siguiente ronda empieza al minuto (para ver el resultado)
          await enTransaccion(async cx => {
            await cx.query('update torneos set ronda=$2 where id=$1', [t.id, r]);
            for (let i = 0; i < pasan.length / 2; i++) await crearCruce(cx, t.id, r, i, pasan[2 * i], pasan[2 * i + 1], hora);
          });
          for (const c of pasan) if (c) avisarClanTodos(c, { t: 'torneo-cambio' });
        }
      }
    }
  }
  async function cuadroClanes(tid) {
    const r = await db.query('select clan_a, clan_b from torneo_cruces where torneo=$1 and ronda=1', [tid]);
    return r.rows.flatMap(x => [x.clan_a, x.clan_b]).filter(Boolean).map(Number);
  }

  async function revisarDuelo(d, ahora) {
    const id = Number(d.id), hora = Number(d.hora);
    if (d.estado === 'terminado' || d.estado === 'nulo' || ahora < hora) return;
    if (!AVISADO.has(id)) { AVISADO.add(id); for (const j of [d.jug_a, d.jug_b]) avisar(j, { t: 'torneo-abre', hora }); }
    const la = d.listo_a ? Number(d.listo_a) : 0, lb = d.listo_b ? Number(d.listo_b) : 0;
    if (d.estado === 'jugando') {
      const pid = PID.get(id);
      if (pid && PARTIDAS.has(pid)) return;          // hay una partida en juego
      PID.delete(id);
      if ((SIGUE.get(id) || 0) > ahora) return;
      if (empezarPartida(d)) { await db.query('update torneo_duelos set pausa=null where id=$1', [id]); return; }
      // alguien no está: tiene 10 minutos para volver
      if (!d.pausa) return db.query('update torneo_duelos set pausa=$2 where id=$1', [id, ahora]);
      if (ahora - Number(d.pausa) >= PAUSA) return terminarDuelo(d, null, d.ga, d.gb, 'no-estaba');   // 19 dic 2026: no cuenta
      if (ahora - Number(d.pausa) < PAUSA) return;
      const ca = conectado(d.jug_a), cb = conectado(d.jug_b);
      if (ca && !cb) return terminarDuelo(d, d.jug_a, 2, d.gb, 'se-fue');
      if (cb && !ca) return terminarDuelo(d, d.jug_b, d.ga, 2, 'se-fue');
      if (!ca && !cb) return terminarDuelo(d, d.ga > d.gb ? d.jug_a : d.gb > d.ga ? d.jug_b : null, d.ga, d.gb, 'se-fueron');
      return;   // los dos conectados pero alguno en otra partida: se espera
    }
    // 19 dic 2026: ya no hay «¡Estoy listo!»: empieza sola en cuanto los dos estén libres; si en 10 minutos no se pudo, no cuenta
    if (d.estado === 'espera') {
      if (empezarPartida(d)) { await db.query(`update torneo_duelos set estado='jugando' where id=$1`, [id]); return; }
      if (ahora - hora >= NULO_SI_NO * MIN) return terminarDuelo(d, null, 0, 0, 'no-estaba');
      return;
    }
    if (la && lb) {
      if (empezarPartida(d)) { await db.query(`update torneo_duelos set estado='jugando' where id=$1`, [id]); return; }
      return;
    }
    if (d.estado === 'espera') {
      if (ahora < hora + ESPERA) return;
      if (la && !lb) return terminarDuelo(d, d.jug_a, 2, 0, 'no-vino');
      if (lb && !la) return terminarDuelo(d, d.jug_b, 0, 2, 'no-vino');
      await db.query(`update torneo_duelos set estado='plazo' where id=$1`, [id]);
      for (const j of [d.jug_a, d.jug_b]) avisar(j, { t: 'torneo-cambio' });
      return;
    }
    if (d.estado === 'plazo') {
      const llego = la || lb;
      if (llego && ahora - llego >= ESPERA_OTRO) return terminarDuelo(d, la ? d.jug_a : d.jug_b, la ? 2 : 0, la ? 0 : 2, 'no-vino');
      if (!llego && ahora >= hora + PLAZO) return terminarDuelo(d, null, 0, 0, 'ninguno');
    }
  }

  async function decidirCruce(c, ds) {
    let da = 0, dbb = 0, pa = 0, pb = 0;
    for (const d of ds) {
      if (d.ganador != null) { if (Number(d.ganador) === Number(d.jug_a)) da++; else dbb++; }
      pa += d.ga; pb += d.gb;
    }
    let gana;
    const des = ds.find(d => d.orden >= 99);   // 19 dic 2026: desempate rápido entre los mejores de cada clan
    if (da !== dbb && !des) gana = da > dbb ? c.clan_a : c.clan_b;
    else if (!des) {
      const ja = await jugadoresDe(c.clan_a), jb = await jugadoresDe(c.clan_b);
      if (ja.length && jb.length) {
        await db.query('insert into torneo_duelos(cruce, orden, jug_a, jug_b, hora) values($1,99,$2,$3,$4)', [c.id, ja[0], jb[0], Date.now()]);
        await db.query(`update torneo_cruces set da=$2, db=$3 where id=$1`, [c.id, da, dbb]);
        for (const x of [c.clan_a, c.clan_b]) avisarClanTodos(x, { t: 'torneo-cambio', desempate: true });
        return;
      }
      if (ja.length || jb.length) gana = ja.length ? c.clan_a : c.clan_b;   // del otro clan no hay nadie en línea
    } else if (des.ganador != null) gana = Number(des.ganador) === Number(des.jug_a) ? c.clan_a : c.clan_b;
    if (gana != null) {}
    else {
      const A = await clanPub(c.clan_a), B = await clanPub(c.clan_b);
      const ca = A ? A.copas : -1, cb = B ? B.copas : -1;
      gana = ca !== cb ? (ca > cb ? c.clan_a : c.clan_b) : (Math.random() < .5 ? c.clan_a : c.clan_b);
    }
    await db.query(`update torneo_cruces set ganador=$2, da=$3, db=$4, pa=$5, pb=$6, estado='listo' where id=$1`, [c.id, gana, da, dbb, pa, pb]);
    // 19 dic 2026: cada cruce ganado = 1 trofeo para el clan (los de los torneos de prueba no cuentan); con trofeos se abren las alas del escudo
    const tp = (await db.query('select prueba from torneos where id=$1', [c.torneo])).rows[0];
    if (gana && tp && !tp.prueba) await db.query('update clanes set trofeos=trofeos+1 where id=$1', [gana]);
    for (const x of [c.clan_a, c.clan_b]) avisarClanTodos(x, { t: 'torneo-cambio' });
  }

  // ¿el clan está jugando ahora un cuadro (y sigue vivo)?
  async function ocupado2(clan) {
    const r = await db.query(`select c.ganador from torneos t join torneo_cruces c on c.torneo=t.id and c.ronda=t.ronda
      where t.estado='jugando' and (c.clan_a=$1 or c.clan_b=$1)`, [clan]);
    return r.rows.some(x => x.ganador == null || Number(x.ganador) === Number(clan));
  }
  // lo que ve el juego
  async function estado(j, tid) {
    const ahora = Date.now(), lunes = lunesDe(ahora);
    // 19 dic 2026: domingo de 7:00 a. m. a 12:00 de la noche; cuadros de 32 en cuanto se juntan
    const abierto = enVentana(ahora), abre = proximaApertura(ahora);
    const inscritos = (await db.query('select count(*)::int n from torneo_inscritos')).rows[0].n;
    const out = { ahora, abierto, abre, cierra: abierto ? cierreDe(ahora) : null, necesita: MAX_CLANES, proximoSorteo: abre, inscritos, buscando: inscritos };
    // 19 dic 2026: los clanes que están buscando, en el orden en que llegaron (la pantalla de búsqueda los empareja de 2 en 2)
    out.cola = [];
    for (const x of (await db.query('select clan from torneo_inscritos order by desde limit $1', [MAX_CLANES])).rows) {
      const c = await clanPub(x.clan); if (c) out.cola.push({ id: c.id, n: c.n, tag: c.tag, col: c.col, aura: c.aura, prov: c.prov });
    }
    let miClan = null, miRol = '';
    if (j) { const m = await miembro(j.id); if (m) { miClan = Number(m.clan); miRol = m.rol; } }
    if (miClan) { const b = !!(await db.query('select 1 from torneo_inscritos where clan=$1', [miClan])).rows[0]; out.miClan = { id: miClan, inscrito: b, buscando: b, ocupado: await ocupado2(miClan), puede: miRol !== 'miembro' }; }
    out.dueno = !!(j && esDueno(j));
    out.minimo = MIN_MIEMBROS;
    if (miClan) { const c = await clanPub(miClan); out.miClan.m = c ? c.m : 0; }
    // el torneo (grupo) de mi clan; si mi clan no está en ninguno, el grupo 1 del último torneo
    let t = miClan ? (await db.query(`select t.* from torneos t join torneo_cruces c on c.torneo=t.id and c.ronda=1
      where t.estado in ('jugando','terminado') and (c.clan_a=$1 or c.clan_b=$1) order by t.id desc limit 1`, [miClan])).rows[0] : null;
    const ult = (await db.query(`select * from torneos where estado in ('jugando','terminado') order by id desc limit 1`)).rows[0];
    if (t && ult && t.semana !== ult.semana) t = null;   // el de mi clan era de una semana vieja
    if (!t && ult) t = (await db.query(`select * from torneos where semana=$1 order by grupo limit 1`, [ult.semana])).rows[0];
    if (tid) { const x = (await db.query(`select * from torneos where id=$1 and estado in ('jugando','terminado')`, [tid])).rows[0]; if (x) t = x; }
    if (ult) out.grupos = (await db.query('select count(*)::int n from torneos where semana=$1', [ult.semana])).rows[0].n;
    if (t && (tid || t.estado === 'jugando' || ahora - Number(t.lunes) < 7 * DIA)) {
      const cs = (await db.query('select * from torneo_cruces where torneo=$1 order by ronda, pos', [t.id])).rows;
      const cache = new Map(), pub = async id => {
        if (id == null) return null; id = Number(id);
        if (!cache.has(id)) { const c = await clanPub(id); cache.set(id, c ? { id: c.id, n: c.n, tag: c.tag, prov: c.prov, col: c.col, aura: c.aura, m: c.m } : { id, n: 'Clan borrado', tag: '?' }); }
        return cache.get(id);
      };
      const rondas = [];
      for (const c of cs) {
        (rondas[c.ronda - 1] = rondas[c.ronda - 1] || []).push({ id: Number(c.id), pos: c.pos, a: await pub(c.clan_a), b: await pub(c.clan_b), hora: Number(c.hora),
          ganador: c.ganador == null ? null : Number(c.ganador), da: c.da, db: c.db, estado: c.estado });
      }
      out.torneo = { id: Number(t.id), semana: t.semana, grupo: t.grupo, estado: t.estado, tam: t.tam, ronda: t.ronda, rondas: rondasDe(t.tam), prueba: t.prueba,
        campeon: t.campeon == null ? null : await pub(t.campeon), cuadro: rondas };
      // el cruce de mi clan en la ronda de ahora, con sus duelos
      if (miClan) {
        // el cruce de mi clan en la ronda de ahora o, si ya lo eliminaron, el último que jugó
        const mc = cs.filter(c => Number(c.clan_a) === miClan || Number(c.clan_b) === miClan).sort((x, y) => y.ronda - x.ronda)[0];
        if (mc) {
          const ds = (await db.query(`select d.*, ja.nombre na, ja.foto fa, jb.nombre nb, jb.foto fb from torneo_duelos d
            join jugadores ja on ja.id=d.jug_a join jugadores jb on jb.id=d.jug_b where d.cruce=$1 order by d.orden`, [mc.id])).rows;
          const soyA = Number(mc.clan_a) === miClan;
          out.miCruce = { id: Number(mc.id), ronda: mc.ronda, hora: Number(mc.hora), estado: mc.estado, ganador: mc.ganador == null ? null : Number(mc.ganador),
            yo: await pub(miClan), rival: await pub(soyA ? mc.clan_b : mc.clan_a),
            duelos: ds.map(d => {
              const a = soyA ? { id: Number(d.jug_a), n: d.na, foto: d.fa, g: d.ga, listo: !!d.listo_a } : { id: Number(d.jug_b), n: d.nb, foto: d.fb, g: d.gb, listo: !!d.listo_b };
              const b = soyA ? { id: Number(d.jug_b), n: d.nb, foto: d.fb, g: d.gb, listo: !!d.listo_b } : { id: Number(d.jug_a), n: d.na, foto: d.fa, g: d.ga, listo: !!d.listo_a };
              return { id: Number(d.id), hora: Number(d.hora), estado: d.estado, motivo: d.motivo, nuestro: a, suyo: b,
                ganamos: d.ganador == null ? null : Number(d.ganador) === a.id };
            }) };
          if (j) { const md = out.miCruce.duelos.find(d => d.nuestro.id === Number(j.id)); if (md) out.miDuelo = md; }
        }
      }
    }
    return out;
  }

  const rutas = {
    'GET /api/torneo': async (req, b, j) => estado(j, Number(new URL(req.url, 'http://x').searchParams.get('id')) || 0),   // hace falta cuenta
    // todos los torneos (grupos) de la semana: los ve cualquiera
    'GET /api/torneos': async () => {
      const ult = (await db.query(`select semana from torneos where estado in ('jugando','terminado') order by id desc limit 1`)).rows[0];
      if (!ult) return { lista: [] };
      const ts = (await db.query(`select * from torneos where semana=$1 and estado in ('jugando','terminado') order by grupo`, [ult.semana])).rows, lista = [];
      for (const t of ts) {
        const n = (await db.query('select count(*)::int n from (select clan_a c from torneo_cruces where torneo=$1 and ronda=1 union all select clan_b from torneo_cruces where torneo=$1 and ronda=1) x where c is not null', [t.id])).rows[0].n;
        const vivos = (await db.query(`select count(*)::int n from torneo_duelos d join torneo_cruces c on c.id=d.cruce where c.torneo=$1 and d.estado='jugando'`, [t.id])).rows[0].n;
        const c = t.campeon == null ? null : await clanPub(t.campeon);
        lista.push({ id: Number(t.id), grupo: t.grupo, tam: t.tam, ronda: t.ronda, rondas: rondasDe(t.tam), estado: t.estado, prueba: t.prueba, clanes: n, vivos,
          campeon: c ? { id: c.id, n: c.n, tag: c.tag, col: c.col, aura: c.aura } : null });
      }
      return { lista };
    },
    // un cruce cualquiera con sus duelos (para ver cómo va y mirar las partidas)
    'GET /api/torneo/cruce': async req => {
      const id = Number(new URL(req.url, 'http://x').searchParams.get('id'));
      const c = (await db.query('select * from torneo_cruces where id=$1', [id])).rows[0]; if (!c) throw mal('No existe', 404);
      const ds = (await db.query(`select d.*, ja.nombre na, jb.nombre nb from torneo_duelos d join jugadores ja on ja.id=d.jug_a join jugadores jb on jb.id=d.jug_b
        where d.cruce=$1 order by d.orden`, [id])).rows;
      const pub = async x => { if (x == null) return null; const k = await clanPub(x); return k ? { id: k.id, n: k.n, tag: k.tag, col: k.col, aura: k.aura } : { id: Number(x), n: 'Clan borrado', tag: '?' }; };
      return { id: Number(c.id), ronda: c.ronda, hora: Number(c.hora), estado: c.estado, ganador: c.ganador == null ? null : Number(c.ganador), da: c.da, db: c.db,
        a: await pub(c.clan_a), b: await pub(c.clan_b),
        duelos: ds.map(d => ({ id: Number(d.id), estado: d.estado, hora: Number(d.hora), a: { id: Number(d.jug_a), n: d.na, g: d.ga }, b: { id: Number(d.jug_b), n: d.nb, g: d.gb },
          ganador: d.ganador == null ? null : Number(d.ganador), mirando: (MIRA.get(Number(d.id)) || new Set()).size })) };
    },
    'POST /api/torneo/entrar': async (req, b, j) => {
      const m = await miembro(j.id);
      if (!m) throw mal('Primero tienes que estar en un clan');
      if (m.rol === 'miembro') throw mal('Solo el líder o un colíder puede buscar torneo');
      if (b.salir) await db.query('delete from torneo_inscritos where clan=$1', [m.clan]);
      else {
        const c = await clanPub(m.clan);
        if (!esDueno(j) && (!c || c.m < MIN_MIEMBROS)) throw mal(`Tu clan necesita mínimo ${MIN_MIEMBROS} miembros para entrar al torneo. Ahora tiene ${c ? c.m : 0}.`);
        if (!esDueno(j) && !enVentana(Date.now())) throw mal('El Torneo de Clanes es los domingos de 7:00 a. m. a 12:00 de la noche.');
        if (await ocupado2(m.clan)) throw mal('Tu clan ya está jugando un torneo ahora.');
        await db.query('insert into torneo_inscritos(clan) values($1) on conflict do nothing', [m.clan]);
      }
      avisarClanTodos(m.clan, { t: 'torneo-cambio' });
      // 19 dic 2026: a todos los clanes que están buscando, para que vean llegar (o irse) a otro clan
      for (const x of (await db.query('select clan from torneo_inscritos where clan<>$1', [m.clan])).rows) avisarClanTodos(x.clan, { t: 'torneo-cambio' });
      return estado(j);
    },
    // el dueño: armar ya un torneo de prueba con los clanes inscritos (la primera ronda en «min» minutos), o pararlo
    'POST /api/torneo/prueba': async (req, b, j) => {
      if (!esDueno(j)) throw mal('Solo el dueño', 403);
      if (b.parar) { await db.query(`update torneos set estado='parado' where estado='jugando' and prueba`); return estado(j); }
      if ((await db.query(`select 1 from torneos where estado='jugando'`)).rows[0]) throw mal('Ya hay un torneo jugándose');
      const min = Math.max(1, Math.min(120, Number(b.min) || 5)), ahora = Date.now();
      // 19 dic 2026: con los clanes que estén buscando ahora (aunque no sean 32 ni sea domingo)
      const q = (await db.query('select clan from torneo_inscritos order by desde limit $1', [MAX_CLANES])).rows.map(x => Number(x.clan));
      const cs = []; for (const id of q) { const c = await clanPub(id); if (c && c.m) cs.push(c); }
      if (cs.length < 2) throw mal('Hacen falta por lo menos 2 clanes buscando torneo');
      await db.query('delete from torneo_inscritos where clan = any($1::bigint[])', [cs.map(c => c.id)]);
      await sorteo('prueba-' + ahora, lunesDe(ahora), true, ahora + min * MIN, cs);
      return estado(j);
    }
  };
  return {
    rutas, resultado, listo, mirar, dejar, relevo, nueva,
    iniciar: async () => {
      await prepararTablas();
      setInterval(() => revisar().catch(e => console.error('torneo', e)), Math.max(1000, 20000 / ESCALA));
    }
  };
};
