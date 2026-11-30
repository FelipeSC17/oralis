#!/bin/sh
# Cópia diária do banco do Oralis (esquema public do Supabase). Guarda as 14 mais recentes.
# Restaurar (testado em 03/11/2026): pg_restore --clean --if-exists --no-owner -d "<url do banco>" backups/<arquivo>.dump
set -u
URL="${DATABASE_URL%%\?*}"

while true; do
  ARQ="/backups/oralis-$(date -u +%Y%m%d-%H%M)-utc.dump"
  if pg_dump --format=custom --no-owner --no-privileges --schema=public "$URL" > "$ARQ.tmp"; then
    mv "$ARQ.tmp" "$ARQ"
    echo "Cópia criada: $ARQ"
  else
    rm -f "$ARQ.tmp"
    echo "FALHA na cópia do banco"
  fi
  ls -1t /backups/oralis-*.dump 2>/dev/null | tail -n +15 | xargs -r rm -f
  sleep 86400
done
