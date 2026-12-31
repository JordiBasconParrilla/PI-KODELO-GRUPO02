#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

ENTORNO=dev
ENV=.env
PROYECTO=kodelo
ORDEN="./kodelo.sh"
if [ "${1:-}" = prod ]; then
  ENTORNO=prod
  ENV=.env.produccion
  PROYECTO=kodelo-prod
  ORDEN="./kodelo.sh prod"
  shift
  [ $# -gt 0 ] || set -- arrancar
fi
HASH_DE_EJEMPLO='$2b$10$gnVtG7Aj3r8e9IXfvoC9feKLSskBcSUcoQVIVZEWjHcFs1YqjvsZi'

componer() {
  if [ "$ENTORNO" = prod ]; then
    local red direccion
    red="$(valor_env RED_WEB)"
    direccion="$(valor_env WEB_DIRECCION)"
    export WEB_DIRECCION="${direccion:-127.0.0.1}"
    PROXY_DE_CONFIANZA="$(valor_env PROXY_DE_CONFIANZA)"
    if [ -z "$PROXY_DE_CONFIANZA" ] && [ "$WEB_DIRECCION" = 127.0.0.1 ]; then
      PROXY_DE_CONFIANZA="${red:-172.31.250}.1"
    fi
    export PROXY_DE_CONFIANZA="${PROXY_DE_CONFIANZA:-127.0.0.1}"
    docker compose -p "$PROYECTO" --env-file "$ENV" -f docker-compose.yml -f docker-compose.prod.yml "$@"
  else
    docker compose -p "$PROYECTO" -f docker-compose.yml -f docker-compose.dev.yml "$@"
  fi
}

preparar_env() {
  if [ ! -f "$ENV" ]; then
    if docker volume inspect "${PROYECTO}_db_data" >/dev/null 2>&1; then
      echo "✘ Falta app/$ENV, pero ya hay una base de datos creada con sus contraseñas."
      echo "  Copia aquí ese archivo desde la carpeta donde arrancabas KODELO. No se ha tocado nada."
      exit 1
    fi
    (umask 077 && cp "$ENV.example" "$ENV" && chmod 600 "$ENV")
    sed -i "s/^DB_PASSWORD=.*/DB_PASSWORD=$(openssl rand -hex 16)/" "$ENV"
    sed -i "s/^DB_ROOT_PASSWORD=.*/DB_ROOT_PASSWORD=$(openssl rand -hex 16)/" "$ENV"
    sed -i "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" "$ENV"
    echo "✔ Creado $ENV con contraseñas aleatorias. Guarda una copia en un sitio seguro."
  fi
}

valor_env() {
  { grep -E "^$1=" "$ENV" 2>/dev/null || true; } | tail -n 1 | cut -d= -f2- | tr -d '\r' | sed -e 's/^"//' -e 's/"$//'
}

probar_telegram() {
  [ -f "$ENV" ] || { echo "✘ No hay $ENV. Arranca antes KODELO."; exit 1; }
  for clave in TELEGRAM_BOT_TOKEN TELEGRAM_CHAT_ID; do
    grep -qE "^$clave=" "$ENV" || echo "$clave=" >> "$ENV"
  done
  local token chat
  token="$(valor_env TELEGRAM_BOT_TOKEN)"
  chat="$(valor_env TELEGRAM_CHAT_ID)"
  if [ -z "$token" ] || [ -z "$chat" ]; then
    echo "✘ Falta el token o el chat_id. Ábrelo con:  nano $ENV"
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
  local motivos
  motivos="$(componer logs --no-log-prefix comprobar api 2>/dev/null | grep -A5 "no arranca en producción" | awk '!v[$0]++' || true)"
  if [ -n "$motivos" ]; then
    echo "$motivos" | sed 's/^/  /'
    echo "  Las contraseñas están en app/$ENV."
  elif componer logs api 2>/dev/null | grep -q "ER_ACCESS_DENIED_ERROR"; then
    echo "  La API no puede entrar en MySQL: la contraseña de $ENV no coincide con la de la base de datos."
    if [ "$ENTORNO" = prod ]; then
      echo "  Recupera el $ENV con el que se creó la base de datos. No borres nada."
      exit 1
    fi
    echo "  Pasa cuando se crea un .env nuevo (por ejemplo, al descomprimir el zip en otra carpeta)."
    echo "  Solución: copia aquí el .env de la carpeta donde arrancabas KODELO. Tus datos siguen ahí."
    echo "  Solo si no te importa perderlos: ./kodelo.sh reset-bd"
  else
    echo "  Mira qué dice la API con: $ORDEN logs api"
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

puerto() { local p; p="$(valor_env WEB_PORT)"; echo "${p:-8080}"; }

exigir_en_marcha() {
  comprobar_docker "$1"
  if [ -z "$(componer ps -q --status running db 2>/dev/null)" ]; then
    echo "✘ La base de datos no está en marcha. Arranca antes KODELO con: ./kodelo.sh $ENTORNO"
    exit 1
  fi
}

mysql_raiz() {
  componer exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --default-character-set=utf8mb4 -uroot "$@"' sh "$@"
}

orden_sql() { mysql_raiz "$@" < /dev/null; }

copiar_bd() {
  local destino="$1"
  mkdir -p copias && chmod 700 copias
  if ! (umask 077 && componer exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump -uroot --single-transaction --routines --triggers --hex-blob --no-tablespaces --set-gtid-purged=OFF --default-character-set=utf8mb4 "$MYSQL_DATABASE"' < /dev/null | gzip > "$destino.parcial") \
    || ! copia_entera "$destino.parcial"; then
    rm -f "$destino.parcial"
    echo "✘ La copia no se ha podido hacer."
    return 1
  fi
  mv "$destino.parcial" "$destino"
  echo "✔ Copia guardada en app/$destino ($(du -h "$destino" | cut -f1))"
}

copia_entera() {
  gzip -t "$1" 2>/dev/null && zcat "$1" | tail -n 1 | grep -q "^-- Dump completed"
}

cargar_bd() {
  orden_sql -e "DROP DATABASE IF EXISTS \`$2\`; CREATE DATABASE \`$2\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci" \
    && zcat "$1" | mysql_raiz "$2"
}

contar_problemas() {
  orden_sql -N "$(valor_env DB_NAME)" -e "SELECT CONCAT(l.nombre, ': ', COUNT(p.id)) FROM lenguaje l JOIN problema p ON p.lenguaje_id = l.id GROUP BY l.id ORDER BY l.id" | paste -sd, | sed 's/,/, /g'
}

anadir_problemas() {
  echo "Problemas antes:   $(contar_problemas)"
  copiar_bd "copias/$PROYECTO-antes-de-problemas-$(date +%Y-%m-%d_%H%M%S).sql.gz" || exit 1
  mysql_raiz "$(valor_env DB_NAME)" < db/init/04-problemas.sql || { echo "✘ No se ha añadido nada."; exit 1; }
  echo "Problemas después: $(contar_problemas)"
}

esperar_api() {
  local _
  for _ in $(seq 1 40); do
    componer exec -T api wget -qO- http://127.0.0.1:3000/api/health < /dev/null >/dev/null 2>&1 && return 0
    sleep 2
  done
  return 1
}

restaurar_bd() {
  local archivo="$1" base ensayo previa cuentas respuesta
  if [ -z "$archivo" ] || [ ! -f "$archivo" ]; then
    echo "✘ Di qué copia quieres restaurar:  $ORDEN restaurar copias/NOMBRE.sql.gz"
    ls -1t copias/*.sql.gz 2>/dev/null | sed 's/^/    /' || true
    exit 1
  fi
  copia_entera "$archivo" || { echo "✘ Esa copia está incompleta o dañada. No se ha tocado nada."; exit 1; }
  base="$(valor_env DB_NAME)"
  ensayo="${base}_ensayo"
  echo "→ Comprobando la copia en una base aparte…"
  if ! cargar_bd "$archivo" "$ensayo" || ! cuentas="$(orden_sql -N "$ensayo" -e "SELECT COUNT(*), COALESCE(SUM(password_hash = '$HASH_DE_EJEMPLO'), 0) FROM usuario")"; then
    orden_sql -e "DROP DATABASE IF EXISTS \`$ensayo\`" || true
    echo "✘ Esa copia no se puede cargar. No se ha tocado nada."
    exit 1
  fi
  orden_sql -e "DROP DATABASE \`$ensayo\`"
  if [ "$ENTORNO" = prod ] && [ "$(echo "$cuentas" | cut -f2)" != 0 ]; then
    echo "✘ Esa copia trae cuentas de ejemplo con contraseña conocida. No se restaura en producción."
    exit 1
  fi
  echo "La copia tiene $(echo "$cuentas" | cut -f1) cuentas. Se van a SUSTITUIR los datos actuales de $ENTORNO por los suyos."
  read -rp "Escribe RESTAURAR para seguir: " respuesta || respuesta=""
  [ "$respuesta" = RESTAURAR ] || { echo "No se ha tocado nada."; exit 0; }
  previa="copias/$PROYECTO-antes-de-restaurar-$(date +%Y-%m-%d_%H%M%S).sql.gz"
  componer stop api
  if ! copiar_bd "$previa"; then
    componer start api
    echo "  Sin copia de los datos actuales no se sigue. No se ha tocado nada."
    exit 1
  fi
  if ! cargar_bd "$archivo" "$base"; then
    echo "✘ Ha fallado. Vuelvo a poner los datos que había…"
    if ! cargar_bd "$previa" "$base"; then
      echo "✘ Tampoco se ha podido. Tus datos están en app/$previa y la API sigue parada."
      exit 1
    fi
    componer start api
    echo "✔ Tus datos están como antes."
    exit 1
  fi
  componer start api
  esperar_api || diagnosticar
  echo "✔ Restaurada $archivo. Lo que había antes está en app/$previa"
}

arrancar() {
  comprobar_docker "$ENTORNO"
  avisar_copias
  preparar_env
  componer up -d --build || diagnosticar
}

case "${1:-ayuda}" in
  instalar)  bash scripts/instalar-docker-mint.sh ;;
  dev)       arrancar
             echo "✔ KODELO (desarrollo) en http://localhost:$(puerto)  ·  API en http://localhost:3000/api/health" ;;
  arrancar)  arrancar
             if [ "$ENTORNO" = prod ]; then
               echo "✔ KODELO (producción) en http://localhost:$(puerto)"
               echo "  Si es la primera vez, crea tu administrador:  ./kodelo.sh prod crear-admin"
             fi ;;
  parar)     componer down ;;
  logs)      componer logs -f --tail=100 "${@:2}" ;;
  estado)    componer ps -a ;;
  bd)        componer exec db sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u"$MYSQL_USER" "$MYSQL_DATABASE"' ;;
  crear-admin) exigir_en_marcha crear-admin
             componer exec api node src/scripts/crear-admin.js ;;
  copia)     exigir_en_marcha copia
             copiar_bd "copias/$PROYECTO-$(date +%Y-%m-%d_%H%M%S).sql.gz" ;;
  restaurar) exigir_en_marcha restaurar
             restaurar_bd "${2:-}" ;;
  problemas) exigir_en_marcha problemas
             anadir_problemas ;;
  test)      ENTORNO=dev; ENV=.env; PROYECTO=kodelo
             comprobar_docker test; preparar_env
             componer build -q api
             componer run --rm --no-deps -T -v "$(pwd)/backend/test":/app/test:ro api \
               node --test --test-reporter=spec --experimental-test-coverage --test-coverage-include='src/**' ;;
  probar-juez) comprobar_docker probar-juez
             componer exec -T juez python3 - < juez/pruebas/probar.py ;;
  telegram)  probar_telegram ;;
  reset-bd)  [ "$ENTORNO" = dev ] || { echo "✘ La base de datos de producción no se borra desde aquí."; exit 1; }
             read -rp "Esto BORRA la base de datos de desarrollo y la recrea con db/init. ¿Seguro? (s/N) " r
             [ "$r" = "s" ] || exit 0
             componer down -v; componer up -d --build ;;
  *)         cat <<EOF
KODELO — comandos:
  ./kodelo.sh instalar   Instala Docker en Linux Mint (solo la primera vez)
  ./kodelo.sh dev        Arranca en modo desarrollo (recarga automática)
  ./kodelo.sh parar      Detiene todo (los datos se conservan)
  ./kodelo.sh logs [api] Muestra los registros
  ./kodelo.sh estado     Estado de los contenedores
  ./kodelo.sh bd         Abre una consola MySQL
  ./kodelo.sh copia      Guarda una copia de la base de datos en copias/
  ./kodelo.sh restaurar copias/NOMBRE.sql.gz   Vuelve a esa copia (pide confirmación)
  ./kodelo.sh problemas  Añade los problemas nuevos sin borrar ni repetir nada (hace antes una copia)
  ./kodelo.sh reset-bd   Borra y recrea la BD de desarrollo con los scripts de db/init
  ./kodelo.sh test       Ejecuta las pruebas unitarias (backend/test)
  ./kodelo.sh probar-juez  Prueba el juez: lenguajes, límites y ataques (tarda un minuto)
  ./kodelo.sh telegram   Envía un mensaje de prueba al canal de avisos de Telegram

Producción (contraseñas y datos aparte, sin cuentas de ejemplo):
  ./kodelo.sh prod              Arranca
  ./kodelo.sh prod crear-admin  Crea el primer administrador
  ./kodelo.sh prod parar | logs | estado | bd | copia | restaurar | probar-juez | telegram
EOF
  ;;
esac
