# Publicar KODELO: qué falta antes de salir a internet

Estado a 31/12/2026. Este documento es una evaluación. No se ha publicado nada ni se ha creado ninguna cuenta en Vercel ni en TiDB Cloud. La versión con Docker en Linux Mint sigue siendo la que se usa para desarrollar y no cambia.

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

## 2. Qué hay que proteger antes de publicar

| Área | Estado actual | Qué hace falta |
|---|---|---|
| Cuentas de ejemplo | `app/db/init/02-datos-ejemplo.sql` crea usuarios de prueba con contraseñas conocidas, entre ellas una cuenta ADMIN. | No cargar el archivo de ejemplo en producción. Crear el administrador real con contraseña nueva y retirar las cuentas de prueba. |
| Contraseñas | Se guardan con hash en el registro (`auth-service`). | Revisar la longitud y la complejidad mínimas antes de abrir el registro. |
| Secretos | `JWT_SECRET` tiene valor de prueba en local. | Generar un secreto largo y aleatorio por entorno, guardado solo en la plataforma de despliegue. |
| Intentos de login | **No hay límite de intentos.** Solo existen bloqueos manuales de cuenta por el equipo (`auth-service.js`). | Añadir límite por IP y por usuario (con espera creciente) antes de exponer el login. |
| Ejecución del código de los jugadores | El servicio `juez` ejecuta el código en un contenedor sin red, sin secretos y con límites. Ver [`../decisiones/juez.md`](../decisiones/juez.md). | Desplegarlo en un servidor propio con Docker y pasar `./kodelo.sh probar-juez` en ese servidor antes de abrir. No sirve una plataforma que no permita redes internas ni contenedores de solo lectura. |
| Datos del rival en duelos | La respuesta de duelo no devuelve código ni correo del rival (regla del proyecto). | Mantener esa regla en cualquier endpoint nuevo y probarla. |
| Frontend | Sin errores de consola en las pantallas revisadas. | Cabeceras de seguridad (CSP, HSTS) en el proxy o la plataforma. |

## 3. ¿Funcionan de verdad los duelos entre dos jugadores reales?

**No. Hoy no hay duelo real entre dos personas.**

Lo que existe y lo que falta:

- **Existe:** el socket `/ws` acepta conexiones con token y responde a `ping`. Vercel lo soportaría (ver sección 1), pero el estado del duelo debería salir de la memoria del proceso. La Arena muestra el problema, el editor, el reloj y el progreso propio. El ELO se calcula con la fórmula de `elo-service.js` y los duelos finalizados se leen en `/usuarios/yo/duelos`.
- **Falta:**
  1. **Emparejamiento.** No hay cola ni búsqueda de rival. La Arena muestra «Sin emparejar» y el progreso del rival como «—».
  2. **Salas.** «Crear sala» y «Unirse» muestran un aviso de que llegan en una próxima versión. No hay código de sala en el servidor.
  3. **Mensajes de duelo en el socket.** Solo está implementado `ping`. No hay inicio de duelo, envío de soluciones ni difusión del progreso.
  4. **Juez en el duelo.** El juez ya corrige soluciones, pero su resultado todavía no se guarda como entrega de un duelo ni se envía al rival.
  5. **Cierre de duelo.** La lógica de quién gana y el registro de ELO solo puede activarse cuando existan los pasos anteriores.

Hasta que existan esos cinco puntos, el duelo funciona solo en modo práctica, sin rival.

## 4. Orden sugerido

1. ~~Implementar el juez en un contenedor aislado.~~ Hecho.
2. Añadir mensajes de duelo al socket, con el estado del duelo guardado fuera del proceso, y el emparejamiento sencillo.
3. Limitar intentos de login y retirar datos de ejemplo.
4. Probar TiDB Cloud (collation, TLS, migraciones) con una base de pruebas.
5. Desplegar el backend en un servicio con proceso continuo y el frontend en Vercel.
