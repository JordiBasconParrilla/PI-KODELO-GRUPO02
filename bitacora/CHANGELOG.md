# Historial de cambios — KODELO

Formato: la entrada más reciente arriba. Cada versión enlaza a la sesión de la bitácora en la que se hizo.

| Fecha | Versión | Cambios | Sesión |
| :--- | :---: | :--- | :--- |
| 17/11/2026 | `v3.2` | Preparado el canal de avisos de Telegram: variables en `.env.example`, pasadas a la API, y comando `./kodelo.sh telegram` para enviar un mensaje de prueba. | [Sesión 08](prompts/2026-11-17-sesion-08.md) |
| 16/11/2026 | `v3.1` | Instalador completo `instalar-kodelo.sh` (Docker, proyecto y arranque en un solo archivo) y las 365 frases del día de KODY en `docs/recursos/kody/`. | [Sesión 07](prompts/2026-11-16-sesion-07.md) |
| 16/11/2026 | `v3.0` | Revisión 2: vuelve `app/` con la aplicación de la Revisión 1, 17 pruebas unitarias (`./kodelo.sh test`), 4 fallos corregidos (validación, contraste del modo oscuro y ARIA del login), y en `docs/` la memoria de la Revisión 2 (PDF y Word), el Gantt en GanttProject, los resultados de las pruebas, el enunciado v7.0.0 y la rúbrica. | [Sesión 07](prompts/2026-11-16-sesion-07.md) |
| 26/10/2026 | `v2.11` | Retirada la carpeta `app/` (Docker, API, base de datos) hasta que esté terminada; sigue en el historial de Git. | [Sesión 06](prompts/2026-10-26-sesion-06.md) |
| 26/10/2026 | `v2.10` | Nueva versión del prototipo navegable (`diseno/prototipo/kodelo-prototipo.html`, copiada también a `app/frontend/public/index.html`). | [Sesión 06](prompts/2026-10-26-sesion-06.md) |
| 26/10/2026 | `v2.9` | Anteproyecto reordenado según el enunciado (sin quitar contenido) con el MER nuevo; diagrama ER completo de 12 entidades y documento de decisiones del modelo de datos. | [Sesión 06](prompts/2026-10-26-sesion-06.md) |
| 22/10/2026 | `v2.8` | README: apartado de la tipografía, sin puesta en marcha ni historial. Nueva carpeta `docs/cambios/` para registrar todos los cambios. | [Sesión 05](prompts/2026-10-22-sesion-05.md) |
| 22/10/2026 | `v2.7` | Traído todo el repositorio antiguo `PROYECTO`: anteproyecto, presentación (recuperada del historial de Git), investigación, banner, imágenes de KODY y logos, y el prototipo `KODELO-Ejemplo` en `docs/prototipo-antiguo/`. Prototipo nuevo también como archivo propio en `diseno/prototipo/kodelo-prototipo.html`. | [Sesión 05](prompts/2026-10-22-sesion-05.md) |
| 22/10/2026 | `v2.6` | Repositorio privado `KODELO` en GitHub con todo lo hecho en los chats: prototipo como `app/frontend/public/index.html`, fuente en `diseno/` y `public/fonts/`, decisiones técnicas en `docs/decisiones/`, bitácora de la máquina virtual en texto, sesiones 02–05 y un `README.md` por carpeta. `EMPEZAR_AQUI.txt` ya no usa el zip. | [Sesión 05](prompts/2026-10-22-sesion-05.md) |
| 21/10/2026 | `v2.5` | Fuente propia **Kodelo Grotesk** (derivada de Space Grotesk, OFL) en toda la web, versión `.ttf` para Word y script de generación. | [Sesión 04](prompts/2026-10-21-sesion-04.md) |
| 21/10/2026 | `v2.4` | Prototipo navegable nuevo en un solo HTML: 7 lenguajes con ELO y cola propios, Arena con Monaco, sala privada, Práctica, página de KODY (frase del día, chat y 3 ayudas por duelo), perfil editable, tienda con equipar, y gestión de problemas, cuentas y tienda. | [Sesión 04](prompts/2026-10-21-sesion-04.md) |
| 20/10/2026 | `v2.3.2` | Bitácora de la máquina virtual (`KODELO-BITACORA.docx`) reescrita con formato profesional. | [Sesión 03](prompts/2026-10-20-sesion-03.md) |
| 19/10/2026 | `v2.3.1` | Elección de la API de IA para KODY (Gemini Flash; Groq u OpenRouter de reserva). | [Sesión 02](prompts/2026-10-19-sesion-02.md) |
| 19/10/2026 | `v2.3` | Todo el proyecto en una máquina virtual de Linux Mint en el portátil (desarrollo y despliegue). Reescritos `EMPEZAR_AQUI.txt` y `DESPLIEGUE.md`; se eliminan WSL, Docker Desktop, varios PCs y Codespaces; se añaden copias de seguridad (instantáneas y exportación) y la preparación de la defensa. | [Sesión 01](prompts/2026-10-19-sesion-01.md) |
| 19/10/2026 | `v2.2` | Servidor de despliegue Linux Mint en máquina virtual de VirtualBox (fase 10 de `EMPEZAR_AQUI.txt`); recuperados el script de instalación de Docker para Mint y `./kodelo.sh instalar`. | [Sesión 01](prompts/2026-10-19-sesion-01.md) |
| 19/10/2026 | `v2.1` | Entorno solo para Windows (WSL2 + Docker Desktop): guía única `EMPEZAR_AQUI.txt`; eliminados la guía y el script de instalación de Linux Mint; `DESPLIEGUE.md` reescrito. | [Sesión 01](prompts/2026-10-19-sesion-01.md) |
| 19/10/2026 | `v2.0` | Creado el repositorio KODELO: documentos reorganizados en `docs/`, despliegue con Docker en `app/` (Nginx + Node.js 24 + MySQL 8.4), esquema SQL desde el modelo E-R, guía paso a paso, análisis inicial y bitácora de prompts. | [Sesión 01](prompts/2026-10-19-sesion-01.md) |
| 04/10/2026 | `v1.1` | Presentación del anteproyecto y prototipo navegable de la app (repositorio `PROYECTO`). | — |
| 29/09/2026 | `v1.0` | README del repositorio, documentación del anteproyecto, investigación y recursos (repositorio `PROYECTO`). | — |
