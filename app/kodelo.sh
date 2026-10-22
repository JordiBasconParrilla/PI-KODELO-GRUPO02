#!/usr/bin/env bash
# KODELO — atajos para la máquina virtual de Linux Mint
# Uso (en la Terminal de Mint): ./kodelo.sh <comando>
set -euo pipefail
cd "$(dirname "$0")"

DEV="-f docker-compose.yml -f docker-compose.dev.yml"
PROD="-f docker-compose.yml"

preparar_env() {
  if [ ! -f .env ]; then
    cp .env.example .env
    # Genera secretos aleatorios para este equipo
    sed -i "s/^DB_PASSWORD=.*/DB_PASSWORD=$(openssl rand -hex 16)/" .env
    sed -i "s/^DB_ROOT_PASSWORD=.*/DB_ROOT_PASSWORD=$(openssl rand -hex 16)/" .env
    sed -i "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env
    echo "✔ Creado .env con contraseñas aleatorias para este equipo"
  fi
}

puerto() { grep -E '^WEB_PORT=' .env 2>/dev/null | cut -d= -f2 || echo 8080; }

case "${1:-ayuda}" in
  instalar)  bash scripts/instalar-docker-mint.sh ;;
  dev)       preparar_env; docker compose $DEV up -d --build
             echo "✔ KODELO (desarrollo) en http://localhost:$(puerto)  ·  API en http://localhost:3000/api/health" ;;
  prod)      preparar_env; docker compose $PROD up -d --build
             echo "✔ KODELO (producción) en http://localhost:$(puerto)" ;;
  parar)     docker compose $DEV down ;;
  logs)      docker compose $DEV logs -f --tail=100 "${@:2}" ;;
  estado)    docker compose $DEV ps ;;
  bd)        docker compose $DEV exec db sh -c 'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' ;;
  reset-bd)  read -rp "Esto BORRA la base de datos y la recrea con db/init. ¿Seguro? (s/N) " r
             [ "$r" = "s" ] || exit 0
             docker compose $DEV down -v; docker compose $DEV up -d --build ;;
  *)         cat <<EOF
KODELO — comandos:
  ./kodelo.sh instalar   Instala Docker en Linux Mint (solo la primera vez)
  ./kodelo.sh dev        Arranca en modo desarrollo (recarga automática)
  ./kodelo.sh prod       Arranca en modo producción
  ./kodelo.sh parar      Detiene todo (los datos se conservan)
  ./kodelo.sh logs [api] Muestra los registros
  ./kodelo.sh estado     Estado de los contenedores
  ./kodelo.sh bd         Abre una consola MySQL
  ./kodelo.sh reset-bd   Borra y recrea la BD con los scripts de db/init
EOF
  ;;
esac
