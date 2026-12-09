// Servidor de Billar RD: partidas en vivo, cuentas y base de datos.
// Por ahora (paso 1) solo: se conecta a la base de datos, crea la tabla de jugadores,
// cuenta cuántas personas hay conectadas y responde en /salud.
// Lo siguiente (iniciar sesión con Google/Facebook, buscar partida, créditos) se va agregando aquí.
const http = require('http');
const { WebSocketServer } = require('ws');
const { Pool } = require('pg');

const PUERTO = process.env.PUERTO || 3000;
const db = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
let dbOk = false;

// La base de datos tarda unos segundos en encender la primera vez: se espera hasta 1 minuto.
async function prepararDB() {
  for (let i = 0; i < 30; i++) {
    try {
      await db.query(`create table if not exists jugadores(
        id bigserial primary key,
        creado timestamptz not null default now(),
        nombre text not null,
        proveedor text,            -- google o facebook
        proveedor_id text,         -- el número de la cuenta en Google o Facebook
        unique (proveedor, proveedor_id))`);
      dbOk = true;
      console.log('Base de datos lista');
      return;
    } catch (e) {
      console.log('Esperando la base de datos…', e.message);
      await new Promise(r => setTimeout(r, 2000));
    }
  }
}

const server = http.createServer(async (req, res) => {
  if (req.url === '/salud') {
    let registrados = null;
    try { registrados = (await db.query('select count(*)::int n from jugadores')).rows[0].n; dbOk = true; }
    catch (e) { dbOk = false; }
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
    res.end(JSON.stringify({
      ok: true, juego: 'Billar RD',
      conectados: wss.clients.size,
      baseDeDatos: dbOk ? 'bien' : 'sin conexión',
      jugadoresRegistrados: registrados,
      hora: new Date().toISOString()
    }));
    return;
  }
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('Servidor de Billar RD encendido. Para ver cómo está: /salud');
});

// Conexión en vivo (WebSocket) en /ws: aquí irán buscar partida y los tiros.
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });
wss.on('connection', ws => {
  ws.vivo = true;
  ws.on('pong', () => { ws.vivo = true; });
  ws.on('message', m => {
    let d; try { d = JSON.parse(m); } catch (_) { return; }
    if (d.t === 'ping') ws.send(JSON.stringify({ t: 'pong', conectados: wss.clients.size }));
  });
  ws.send(JSON.stringify({ t: 'hola', conectados: wss.clients.size }));
});
// cada 30 segundos se sacan las conexiones muertas (celular sin señal, app cerrada)
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.vivo) { ws.terminate(); continue; } ws.vivo = false; ws.ping(); }
}, 30000);

prepararDB();
server.listen(PUERTO, () => console.log('Servidor de Billar RD en el puerto', PUERTO));
process.on('SIGTERM', () => { server.close(); db.end(); process.exit(0); });
