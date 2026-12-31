# Publicar KODELO: qué falta antes de salir a internet

> **Decisión del 31/12/2026:** KODELO no se publica. Se queda en el Linux Mint y se presenta en modo desarrollo (`./kodelo.sh dev`). Este documento se conserva por si se retoma más adelante.

Estado a 31/12/2026. No se ha publicado nada ni se ha creado ninguna cuenta en Vercel ni en TiDB Cloud. La forma recomendada es un servidor propio con Docker (apartado 2). El desarrollo en Linux Mint sigue igual.

## 1. ¿Puede KODELO funcionar en Vercel con TiDB Cloud Starter?

**Parcialmente. El frontend sí; el backend, tal como está, no.**

- **Frontend (HTML, CSS y JS sin framework):** es estático y se puede servir desde Vercel sin cambios. Solo hay que decidir cómo llegan las llamadas a `/api` al backend, por ejemplo con reglas de reescritura hacia el servidor donde corra Express.
- **Backend (Express 5 + `ws`):** Vercel sí admite WebSockets con Fluid compute (https://vercel.com/docs/functions/websockets). Pero hay tres condiciones que afectan a KODELO:
  - Cada conexión queda en **una** instancia de función, y la conexión se cierra cuando la función llega a su duración máxima. Según https://vercel.com/docs/functions/limitations la duración máxima es **300 s en Hobby** y **800 s en Pro** (1800 s en beta, solo para algunos runtimes y con configuración por función). El cliente tiene que reconectar.
  - Al reconectar, el cliente puede caer en **otra instancia**. Por eso el estado de un duelo (problema, progreso, tiempo) no puede vivir en memoria del proceso: tiene que estar en MySQL/TiDB o en un almacén compartido como Redis, tal como recomienda la documentación de Vercel.
  - Mientras una conexión está abierta, la instancia cuenta como memoria provisionada aunque no haya mensajes, así que cada duelo activo tiene coste.
  - El código Express actual (`src/index.js`) crea un servidor HTTP y monta el socket sobre él; no está escrito para el patrón `api/*.js` de Vercel. Haría falta adaptarlo.
- **Base de datos (TiDB Cloud Starter):** TiDB es compatible con el protocolo de MySQL, pero hay que comprobar antes de migrar:
  - El esquema usa `COLLATE=utf8mb4_0900_ai_ci` (`app/db/init/01-esquema.sql`). Confirmar en TiDB que esa collation existe en la versión del plan gratuito; si no, habría que cambiarla, y eso sería un cambio de esquema que hoy no está autorizado.
  - TiDB Cloud exige TLS. `src/db/pool.js` crea el pool sin opciones `ssl`, así que habría que añadir la configuración de certificado y probarla.
  - Las migraciones (`src/db/migraciones.js`) deben ejecutarse contra TiDB y comprobarse, no asumirse.
- **Variables de entorno:** `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `PORT`. Ninguna va en el repositorio.

**Recomendación:** dos opciones válidas.
- **A (más sencilla):** frontend en Vercel y backend con WebSocket en un servicio de proceso continuo (VM, Render, Railway o Fly.io). Sin límite de duración de conexión ni reconexiones forzadas por la plataforma.
- **B (todo en Vercel):** posible, pero exige Pro para conexiones de 800 s, Redis o equivalente para compartir el estado entre instancias y reconexión transparente en el cliente. Más piezas que mantener.

En ambos casos la base es TiDB Cloud Starter tras comprobar la collation y el TLS.

## 2. Producción con Docker

Producción y desarrollo son dos instalaciones separadas en el mismo equipo: cada una tiene sus contraseñas, su base de datos y su puerto. Arrancar una no toca los datos de la otra.

| | Desarrollo | Producción |
|---|---|---|
| Arrancar | `./kodelo.sh dev` | `./kodelo.sh prod` |
| Contraseñas | `app/.env` | `app/.env.produccion` |
| Datos | volumen `kodelo_db_data` | volumen `kodelo-prod_db_data` |
| Web | puerto 8080 | puerto 8081, solo desde el propio equipo |
| Cuentas y duelos de ejemplo | sí | no |

El resto de comandos de producción llevan `prod` delante: `./kodelo.sh prod estado`, `prod logs api`, `prod parar`.

### Primera vez

```bash
cd app
./kodelo.sh prod               # crea .env.produccion con contraseñas aleatorias y arranca
./kodelo.sh prod crear-admin   # pide nick, email y contraseña, sin enseñarla
```

Guarda `app/.env.produccion` en un sitio seguro fuera del servidor. Sin él no se puede abrir la base de datos.

### Ponerlo en internet

KODELO no lleva HTTPS incluido: hace falta un programa delante que lo ponga. Sin HTTPS las contraseñas viajan sin cifrar, y por eso la web de producción solo escucha en el propio equipo. Con [Caddy](https://caddyserver.com/docs/quick-starts/reverse-proxy) instalado en el servidor, este `Caddyfile` consigue el certificado y reenvía a KODELO:

```
tu-dominio.es {
    reverse_proxy 127.0.0.1:8081
}
```

En el cortafuegos, abiertos solo los puertos 80 y 443, y el de SSH.

| Variable de `.env.produccion` | Para qué | Por defecto |
|---|---|---|
| `WEB_DIRECCION` | Dirección en la que escucha la web | `127.0.0.1` |
| `WEB_PORT` | Puerto de la web | `8081` |
| `PROXY_DE_CONFIANZA` | IP del programa que pone el HTTPS, si no está en el mismo equipo | Automática |
| `RED_WEB` | Tres primeros números de la red interna, si choca con otra | `172.31.250` |

Si el programa del HTTPS está en otro equipo y falta `PROXY_DE_CONFIANZA`, todos los jugadores parecerán venir de la misma IP y compartirán los límites de intentos.

### Copias de la base de datos

```bash
./kodelo.sh prod copia                                  # la deja en app/copias/
./kodelo.sh prod restaurar copias/NOMBRE.sql.gz         # pide escribir RESTAURAR
```

- La copia se hace con KODELO en marcha y solo se guarda si está completa.
- Restaurar prueba antes la copia en una base aparte, guarda los datos actuales y, si algo falla, los vuelve a poner. La API se para mientras tanto y los duelos en curso se cancelan.
- En producción no se admite una copia con cuentas de ejemplo.
- Las copias llevan correos y contraseñas cifradas: no van al repositorio. Guárdalas también fuera del servidor.
- No hay copias automáticas.

## 3. Seguridad

| Área | Estado |
|---|---|
| Entrar | 5 fallos por cuenta o 20 por IP. Después, 30 segundos de espera que se doblan con cada fallo, hasta 15 minutos. Se olvida tras una hora sin intentos. Una cuenta que no existe se comporta igual. |
| Crear cuentas | 20 intentos por IP. Después, 1 minuto que se dobla hasta 1 hora. |
| Consultas | 5 consultas y 20 mensajes por hora y cuenta. Por IP, 20 consultas y 60 mensajes; después, 1 minuto que se dobla hasta 1 hora. |
| IP real | La pone Nginx y descarta la que mande el navegador. En IPv6 cuenta el bloque /64. |
| Contraseñas de KODELO | No arranca si `JWT_SECRET` (32 caracteres o más), `DB_PASSWORD` o `DB_ROOT_PASSWORD` (16 o más) están vacías, son cortas, de ejemplo o repetidas. Tampoco si la base tiene cuentas con la contraseña de ejemplo. |
| Cabeceras | CSP estricta (solo archivos propios, nada en línea), HSTS con HTTPS, y contra marcos, cámara, micrófono y ubicación. |
| Red | Solo se ve la web. La base de datos y el juez no tienen puertos publicados ni salida a internet. |
| Código de los jugadores | En el contenedor `juez`. Ver [`../decisiones/juez.md`](../decisiones/juez.md). Pasar `./kodelo.sh prod probar-juez` en el servidor antes de abrir. |
| Rival | Ninguna respuesta lleva su código ni su correo. Mantenerlo en cualquier dirección nueva. |

Límites conocidos:

- Los intentos se cuentan en la memoria de la API: al reiniciarla empiezan de cero.
- Quien falle a propósito con el nick de otro puede hacerle esperar hasta 15 minutos.
- Un aula o una casa comparten IP, y por tanto el tope por IP.
- No se comprueba que el correo exista ni se puede recuperar la contraseña.

## 4. ¿Funcionan de verdad los duelos entre dos jugadores reales?

**Sí. Probado con dos navegadores contra el proyecto entero en Docker, en modo producción y con HTTPS delante.** Las imágenes de MySQL, Nginx y Node eran sustitutas hechas con Ubuntu: falta repetirlo con las oficiales.

- **Existe:** búsqueda por lenguaje y ELO, salas con código, duelo con reloj del servidor, envíos, desconexiones, resultado, ELO, monedas y revancha. Ver [`../decisiones/duelos.md`](../decisiones/duelos.md).
- **En la web:** Buscando rival, Rival encontrado, Sala privada, Arena con el rival en directo, avisos y resultado, conectados al WebSocket. Probado con dos navegadores a la vez.
- **Condición para publicar:** una sola copia de la API en marcha, porque los duelos en curso viven en su memoria. Al reiniciarla se cancelan.

## 5. Qué queda antes de publicar

1. Repetir el arranque de producción en el Linux Mint, con las imágenes oficiales.
2. Contratar el servidor y el dominio, y poner el HTTPS.
3. Programar copias diarias que se guarden fuera del servidor.
4. Preparar el aviso legal y la política de privacidad, porque se guardan correos.

Si se elige Vercel con TiDB en lugar de un servidor propio, vale el apartado 1: el juez y los duelos necesitan de todas formas un servidor en marcha continua.
