# app/backend/ — API REST + WebSockets

Node.js 24 + Express 5 + `ws` + `mysql2`. Un solo servidor HTTP atiende la API en `/api` y los WebSockets en `/ws`.

| Ruta | Qué es |
| --- | --- |
| `Dockerfile` | `node:24-alpine`, dependencias de producción y usuario sin privilegios (`node`) |
| `package.json` | Dependencias y scripts (`start`, `dev` con `node --watch`) |
| `src/index.js` | Servidor: rutas, manejo de errores, WebSocket y parada limpia |
| `src/db.js` | Pool de conexiones a MySQL y `pingDb()` |

## Lo que ya existe

| Endpoint | Descripción |
| --- | --- |
| `GET /api/health` | Estado de la API y de la base de datos (lo usan Docker y Nginx) |
| `GET /api/tienda` | Catálogo de la tienda leído de MySQL |
| `WS /ws` | Bienvenida + eco de mensajes JSON, con *heartbeat* cada 30 s (base del margen de reconexión) |

Los errores nunca devuelven detalles internos al cliente.

## Lo que pide el prototipo (pendiente)

Sacado de las pantallas ya diseñadas. Todo lo que decide la partida lo decide **el servidor**, nunca el navegador.

| Área | Endpoints / eventos previstos |
| --- | --- |
| Cuentas | Registro y login con bcrypt + JWT · `PATCH /api/usuarios/me` · `PUT /api/usuarios/me/password` |
| Emparejamiento | Una cola por lenguaje en el WebSocket |
| Sala privada | `POST /api/salas` → `{ codigo }` · eventos `sala:unido` y `duelo:inicio` |
| Duelo | Temporizador, tests, ganador y ELO calculados en el servidor |
| Ayudas de KODY | `POST /api/duelos/:id/ayuda { tipo: "revisar" \| "pista", codigo }`: el servidor lleva la cuenta (3 por duelo) y avisa al rival |
| Chat de KODY | `POST /api/kody/chat`: llama a la IA con la clave guardada en el servidor; bloqueado en duelos clasificatorios |
| Administración | `GET/POST/PUT/DELETE /api/admin/items` (imagen por `multipart/form-data`) · `GET/PATCH/DELETE /api/admin/usuarios/:id` · `POST /api/admin/usuarios/:id/bloqueo` |

Detalles y razones en [`docs/decisiones/`](../../docs/decisiones/README.md).

**Al bloquear a un usuario**, el servidor debe invalidar sus JWT y cerrar su WebSocket para que el bloqueo surta efecto al momento.
