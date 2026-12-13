#!/bin/sh
# Copia de seguridad de la base de datos de Billar RD (13 dic 2026).
# La corre el servidor solo, todos los días a las 4:30 a. m. (archivo /etc/cron.d/billar-copia).
# Guarda las copias en /opt/billar/copias, una por día, y borra las de más de 14 días.
# Solo toca lo de Billar RD (/opt/billar); no toca nada de LotoAnalytics.
set -e
cd /opt/billar/codigo/servidor
mkdir -p /opt/billar/copias
f=/opt/billar/copias/billar-$(date +%Y-%m-%d).sql.gz
docker compose exec -T basedatos pg_dump -U billar billar | gzip > "$f.tmp"
mv "$f.tmp" "$f"
find /opt/billar/copias -name 'billar-*.sql.gz' -mtime +14 -delete
echo "Copia lista: $f ($(du -h "$f" | cut -f1))"
