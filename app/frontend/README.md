# app/frontend/ — Web

Imagen de Nginx que sirve la web y redirige `/api/` y `/ws` al contenedor de la API.

| Ruta | Qué es |
| --- | --- |
| `Dockerfile` | `nginx:1.28-alpine` + la configuración + la carpeta `public/` |
| `nginx.conf` | Sirve `public/`, proxy a `api:3000` en `/api/` y `/ws` (con *upgrade* para WebSockets) y cabeceras básicas de seguridad |
| `public/index.html` | Copia desplegada del prototipo navegable. El original está en [`diseno/prototipo/kodelo-prototipo.html`](../../diseno/prototipo/kodelo-prototipo.html) |
| `public/fonts/` | Kodelo Grotesk en `.woff2` + `kodelo-grotesk.css` + licencia OFL, para servirla desde Nginx |

## El prototipo (`public/index.html`)

- Todas las pantallas: login, inicio con elección de lenguaje, sala de búsqueda, sala privada, arena, resultado, práctica, KODY, perfil, tienda, ranking, historial y las tres de administración. Ver [`diseno/prototipo/README.md`](../../diseno/prototipo/README.md).
- **Autocontenido:** la fuente Kodelo Grotesk va incrustada, así que se ve igual sin internet. Solo carga de internet el editor **Monaco** (cdnjs) y **JetBrains Mono** (Google Fonts) para el código. Sin conexión, el editor muestra el código en estático.
- **Datos simulados:** el login acepta cualquier cosa, el rival y el juez son simulados. La interfaz ya está preparada para los eventos reales de la API y del WebSocket (los comentarios del código indican qué endpoint sustituye a cada simulación).
- Sustituye al prototipo antiguo `KODELO-Ejemplo` del repositorio `PROYECTO`.

En modo `dev` la carpeta `public/` está montada en el contenedor: guarda y recarga el navegador (F5). En modo `prod` hay que volver a ejecutar `./kodelo.sh prod`.

## Próximo paso

Partir `index.html` en archivos (`css/tokens.css`, `css/components.css`, `js/router.js`, `js/api.js`, `js/ws.js`, una vista por pantalla), cambiar la fuente incrustada por `<link rel="stylesheet" href="/fonts/kodelo-grotesk.css">` y conectar el primer flujo real: registro e inicio de sesión contra la API.
