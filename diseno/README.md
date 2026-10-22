# diseno/ — Diseño visual

Todo lo que define cómo se ve KODELO.

| Carpeta | Contenido |
| --- | --- |
| [`prototipo/`](prototipo/README.md) | Qué pantallas y funciones tiene el prototipo navegable y las decisiones de diseño. El archivo en sí está en [`app/frontend/public/index.html`](../app/frontend/public/index.html), que es el que sirve Nginx |
| [`fuente-kodelo-grotesk/`](fuente-kodelo-grotesk/LEEME.md) | La fuente propia de KODELO: archivos para la web y para Word, el script que la genera y la licencia |

## Sistema visual

| Elemento | Decisión |
| --- | --- |
| Tipografía | **Kodelo Grotesk** en toda la interfaz; **JetBrains Mono** solo para el código |
| Color de acento | Índigo `#4F46E5`, el único color de marca |
| Monedas y rival | Ámbar (`#F79009` / `#B54708`) |
| Victoria / derrota | Verde y rojo, solo para eso |
| Fondo | Gris muy claro `#F6F7F9`, tarjetas blancas con borde fino |
| Modo oscuro | Disponible en toda la app; la **Arena siempre se abre en oscuro** (requisito RNF-U.3) |
| KODY | Tarjetas en gris claro `#EEF0F4` (gris oscuro suave en modo oscuro). Su dibujo es provisional, hecho en SVG |

Los colores están definidos como variables CSS al principio del prototipo (`--accent`, `--ink`, `--surface`, `--kody-bg`…), así que se pueden pasar casi tal cual a un `tokens.css`.

## Lo que se probó y se descartó

- **Lienzo de diseño (Claude Design)** con las 4 primeras pantallas (Login, Inicio, Arena, Resultado): se sustituyó por el prototipo en un solo HTML, más fácil de ver y de desplegar.
- **Figma:** se empezó un archivo con variables y estilos (`KODELO — Diseño web`), pero se abandonó para centrarse en el prototipo HTML. Quedó a medias en la cuenta de Figma de Jordi, sin pantallas.
