#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

DEV="-f docker-compose.yml -f docker-compose.dev.yml"
PROD="-f docker-compose.yml"

preparar_env() {
  if [ ! -f .env ]; then
    cp .env.example .env
    sed -i "s/^DB_PASSWORD=.*/DB_PASSWORD=$(openssl rand -hex 16)/" .env
    sed -i "s/^DB_ROOT_PASSWORD=.*/DB_ROOT_PASSWORD=$(openssl rand -hex 16)/" .env
    sed -i "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env
    echo "✔ Creado .env con contraseñas aleatorias"
  fi
}

valor_env() {
  grep -E "^$1=" .env 2>/dev/null | tail -n 1 | cut -d= -f2- | tr -d '\r' | sed -e 's/^"//' -e 's/"$//'
}

probar_telegram() {
  [ -f .env ] || { echo "✘ No hay .env. Arranca antes KODELO con ./kodelo.sh dev"; exit 1; }
  for clave in TELEGRAM_BOT_TOKEN TELEGRAM_CHAT_ID; do
    grep -qE "^$clave=" .env || echo "$clave=" >> .env
  done
  local token chat
  token="$(valor_env TELEGRAM_BOT_TOKEN)"
  chat="$(valor_env TELEGRAM_CHAT_ID)"
  if [ -z "$token" ] || [ -z "$chat" ]; then
    echo "✘ Falta el token o el chat_id. Ábrelo con:  nano .env"
    echo "  y rellena las líneas TELEGRAM_BOT_TOKEN= y TELEGRAM_CHAT_ID= (el del canal empieza por -100)."
    exit 1
  fi
  local respuesta
  respuesta="$(curl -s "https://api.telegram.org/bot${token}/sendMessage" \
    --data-urlencode "chat_id=${chat}" \
    --data-urlencode "text=✅ KODELO: prueba de avisos desde $(hostname) el $(date '+%d/%m/%Y a las %H:%M')" || true)"
  if [ -z "$respuesta" ]; then
    echo "✘ No se ha podido conectar con Telegram. Comprueba que la máquina virtual tiene Internet."
  elif echo "$respuesta" | grep -q '"ok":true'; then
    echo "✔ Mensaje enviado. Míralo en el canal de Telegram."
  else
    echo "✘ Telegram ha contestado con un error:"
    echo "$respuesta" | sed -n 's/.*"description":"\([^"]*\)".*/  \1/p'
    echo "  Revisa el token, que el bot sea administrador del canal y que el chat_id empiece por -100."
  fi
}

diagnosticar() {
  echo
  echo "✘ KODELO no ha arrancado bien."
  if docker compose $DEV logs api 2>/dev/null | grep -q "ER_ACCESS_DENIED_ERROR"; then
    echo "  La API no puede entrar en MySQL: la contraseña del .env no coincide con la de la base de datos."
    echo "  Pasa cuando se crea un .env nuevo (por ejemplo, al descomprimir el zip en otra carpeta)."
    echo "  Solución: ./kodelo.sh reset-bd   (recrea la base de datos con los datos de ejemplo)"
  else
    echo "  Mira qué dice la API con: ./kodelo.sh logs api"
  fi
  exit 1
}

comprobar_docker() {
  if ! docker info >/dev/null 2>&1; then
    if docker info 2>&1 | grep -qi "permission denied"; then
      echo "✘ Tu usuario aún no puede usar Docker en esta terminal."
      echo "  Ejecuta: newgrp docker   y vuelve a lanzar ./kodelo.sh $1"
      echo "  Para que no vuelva a pasar, reinicia la máquina virtual una vez."
      echo "  Si sigue igual tras reiniciar: sudo usermod -aG docker \$USER  y reinicia otra vez."
    else
      echo "✘ Docker no está en marcha. Arráncalo con: sudo systemctl start docker"
    fi
    exit 1
  fi
}

avisar_copias() {
  if [ -d kodelo/app ]; then
    echo "⚠ Hay una copia de KODELO dentro de esta carpeta ($(pwd)/kodelo)."
    echo "  Descomprime siempre el zip desde ~/KODELO, no desde dentro de app."
  fi
}

puerto() { grep -E '^WEB_PORT=' .env 2>/dev/null | cut -d= -f2 || echo 8080; }

case "${1:-ayuda}" in
  instalar)  bash scripts/instalar-docker-mint.sh ;;
  dev)       comprobar_docker dev; avisar_copias; preparar_env; docker compose $DEV up -d --build || diagnosticar
             echo "✔ KODELO (desarrollo) en http://localhost:$(puerto)  ·  API en http://localhost:3000/api/health" ;;
  prod)      comprobar_docker prod; avisar_copias; preparar_env; docker compose $PROD up -d --build || diagnosticar
             echo "✔ KODELO (producción) en http://localhost:$(puerto)" ;;
  parar)     docker compose $DEV down ;;
  logs)      docker compose $DEV logs -f --tail=100 "${@:2}" ;;
  estado)    docker compose $DEV ps ;;
  bd)        docker compose $DEV exec db sh -c 'mysql -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' ;;
  test)      comprobar_docker test
             docker run --rm -v "$(pwd)/backend":/app -w /app node:24-alpine \
               node --test --test-reporter=spec --experimental-test-coverage --test-coverage-include='src/**' ;;
  probar-juez) comprobar_docker probar-juez
             docker compose $DEV exec -T juez python3 - < juez/pruebas/probar.py ;;
  telegram)  probar_telegram ;;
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
  ./kodelo.sh test       Ejecuta las pruebas unitarias (backend/test)
  ./kodelo.sh probar-juez  Prueba el juez: lenguajes, límites y ataques (tarda un minuto)
  ./kodelo.sh telegram   Envía un mensaje de prueba al canal de avisos de Telegram
EOF
  ;;
esac
