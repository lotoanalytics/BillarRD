# Servidor de Billar RD

Corre en el servidor de Hetzner (CAX11, el mismo de LotoAnalytics) dentro de `/opt/billar`, con Docker.
No toca nada de LotoAnalytics (`/opt/robot`, `/opt/beisbol`…).

| Pieza | Qué hace |
|---|---|
| `basedatos` | PostgreSQL 17: jugadores, ligas, monedas, créditos… (datos en el volumen `datos`) |
| `servidor` | Node.js (`index.js`): cuentas, partidas en vivo (`/ws`) y `/salud` |
| `puerta` | Caddy: candado https automático para la dirección de `DOMINIO` |

## Instalar (una sola vez)
```
apt install -y git
cd /opt/billar && git clone https://github.com/lotoanalytics/BillarRD.git codigo
cd /opt/billar/codigo/servidor && cp .env.ejemplo .env
sed -i "s/CAMBIAR/$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')/" .env
docker compose up -d --build
```
En Hetzner → Firewalls hay que tener abiertas las entradas TCP **80** y **443**.

## Ver cómo está
- `https://billar.2-31-75-80.sslip.io/salud` (conectados, base de datos, jugadores registrados)
- `cd /opt/billar/codigo/servidor && docker compose ps` y `docker compose logs --tail 50 servidor`

## Actualizar después de cambiar el código
```
cd /opt/billar/codigo && git pull && cd servidor && docker compose up -d --build
```

## Copia de la base de datos y mudanza a otro servidor
```
cd /opt/billar/codigo/servidor && docker compose exec -T basedatos pg_dump -U billar billar > /opt/billar/copia.sql
```
En el servidor nuevo: instalar igual, copiar `.env` y `copia.sql`, cargarla con
`docker compose exec -T basedatos psql -U billar billar < /opt/billar/copia.sql`, y cambiar `DOMINIO`
(o apuntar el dominio al servidor nuevo).

## Amigos y retos en vivo
- Cada jugador tiene un `codigo` de 4 dígitos. Rutas: `POST /api/buscar-codigo`, `POST /api/amigos/agregar`, `POST /api/amigos/quitar`, `GET /api/amigos`.
- `/ws`: `auth` (con el pase), `retar`, `responder`, `cancelar-reto`, `p` (jugadas), `fin`, `salir`. El servidor avisa `reto`, `empieza`, `abandono`, `amigo-nuevo`.
- Los retos y partidas en curso viven en la memoria del servidor: si se reinicia, las partidas en curso se cortan (los amigos y códigos quedan en la base de datos).
