<p align="center">
  <img src="docs/recursos/BannerProyecto.png" alt="Banner del proyecto KODELO" width="100%">
</p>

<h1 align="center">KODELO</h1>

<p align="center">
  <img src="https://img.shields.io/badge/Grado_Superior-DAW-blue?style=for-the-badge" alt="Grado Superior DAW">
  <img src="https://img.shields.io/badge/Estado-En_desarrollo-orange?style=for-the-badge" alt="Estado">
  <img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker">
</p>

<p align="center">
  <b>Proyecto Intermodular — I.E.S. Isidro de Arcenegui y Carmona</b><br>
  <b>Autor:</b> Jordi Bascón Parrilla | <b>Tutor:</b> Javier Atoche Ortega<br>
  <b>Fecha de defensa:</b> Mayo 2027 (por confirmar)
</p>

---

## Resumen

**KODELO** es una plataforma web de competición de programación en tiempo real. Dos programadores reciben el mismo problema y se enfrentan en un duelo 1v1: gana quien lo resuelva antes y mejor. Las partidas ajustan la puntuación ELO de cada jugador (una por lenguaje) y dan monedas para canjear en una tienda de cosméticos (avatares, marcos, fondos). La mascota **KODY** acompaña al jugador: frase del día, chat de dudas y hasta 3 ayudas por duelo.

## Estructura del repositorio

Cada carpeta tiene su propio `README.md` que explica qué contiene.

```text
├── diseno/                   Diseño visual                                 → diseno/README.md
│   ├── prototipo/            kodelo-prototipo.html + descripción de sus pantallas
│   └── fuente-kodelo-grotesk/  Fuente propia de KODELO (web, Word y script)
├── app/                      Aplicación: Docker, API, base de datos y web   → README de abajo
├── docs/                     Documentación                                 → docs/README.md
│   ├── memoria/              Memoria de la Revisión 2 (PDF y Word)
│   ├── planificacion/        Diagrama de Gantt (GanttProject)
│   ├── pruebas/              Resultados de las pruebas del 6.4
│   ├── proyecto/             Enunciado y rúbricas
│   ├── anteproyecto/         Anteproyecto reorganizado según el enunciado (.docx)
│   ├── presentacion/         Presentación del anteproyecto
│   ├── investigacion/        Investigación de herramientas
│   ├── analisis/             Revisiones del proyecto
│   ├── cambios/              Registro de todos los cambios, un archivo por día
│   ├── decisiones/           Decisiones técnicas, incluido el modelo de datos
│   ├── despliegue/           Bitácora de la máquina virtual
│   ├── prototipo-antiguo/    Primer prototipo (KODELO-Ejemplo), para el antes y después
│   └── recursos/             Banner, imágenes de KODY, logos y diagramas (ER y MER conceptual)
├── bitacora/                 Trabajo con IA                                → bitacora/README.md
│   ├── prompts/              Una ficha por sesión con cada prompt
│   └── CHANGELOG.md          Historial de versiones
├── instalar-kodelo.sh       Instalador completo: Docker, el proyecto y el arranque, en un solo archivo
└── INSTRUCCIONES_IA.md       Reglas para que cualquier IA continúe la bitácora
```

## Puesta en marcha

Todo se hace en la Terminal de Linux Mint, dentro de la máquina virtual. La forma más rápida es el instalador, que instala Docker, copia el proyecto en `~/KODELO/kodelo` y lo arranca:

```bash
bash instalar-kodelo.sh
```

Si ya tienes Docker, también se puede arrancar a mano:

```bash
cd app
chmod +x kodelo.sh
./kodelo.sh instalar   # solo la primera vez; después, cerrar sesión y volver a entrar
./kodelo.sh dev        # web en http://localhost:8080
./kodelo.sh test       # pruebas unitarias con la cobertura
```

Usuarios de prueba (contraseña `kodelo123`): `usuario@prueba.com` (jugador), `admin@prueba.com` (administrador) y `moderador@prueba.com` (moderador).

Para abrir la web desde el ordenador anfitrión, añade en VirtualBox una regla de reenvío de puertos: Configuración → Red → Adaptador 1 (NAT) → Avanzadas → Reenvío de puertos → TCP, anfitrión `127.0.0.1:8080`, invitado `8080`.

| Carpeta de `app/` | Contenido |
| --- | --- |
| `docker-compose.yml`, `docker-compose.dev.yml` y `docker-compose.prod.yml` | Los 4 contenedores (web, api, db y juez) y lo propio de desarrollo y de producción |
| `kodelo.sh` | Atajos: instalar, dev, prod, parar, logs, estado, bd, copia, restaurar, problemas, reset-bd, test y telegram. Producción: [`docs/despliegue/publicar.md`](docs/despliegue/publicar.md) |
| `db/init/` | Esquema, datos base, problemas y datos de ejemplo (solo desarrollo) |
| `backend/` | API REST y WebSockets (Node.js 24, Express 5 y ws), por capas: rutas, controladores, servicios y modelos |
| `backend/test/` | Pruebas unitarias con node:test |
| `frontend/` | Nginx y la web: Login, Inicio, Arena, Tienda y el panel de administración |

## Ver el prototipo

El prototipo es un único archivo autocontenido: [`diseno/prototipo/kodelo-prototipo.html`](diseno/prototipo/kodelo-prototipo.html).

- **Rápido:** descárgalo y ábrelo con doble clic en Firefox o Chrome.
- **Con Docker** (como en la defensa): pendiente, mientras se restaura la carpeta `app/`.

Recorrido: Login (entra con cualquier dato) → Inicio → elegir lenguaje → Buscar rival → Arena → Resultado. El resto de pantallas, desde el menú lateral. Detalle en [`diseno/prototipo/README.md`](diseno/prototipo/README.md).

## Tipografía: Kodelo Grotesk

<p align="center">
  <img src="diseno/fuente-kodelo-grotesk/kodelo-grotesk-muestra.png" alt="Muestra de Kodelo Grotesk: antes y después de los glifos modificados" width="100%">
</p>

KODELO tiene una fuente propia, **Kodelo Grotesk**, y toda la web la usa.

**Cómo surgió.** Al diseñar el frontend queríamos una fuente única para el proyecto, que se reconociera a simple vista sin perder legibilidad. Crear una tipografía desde cero son meses de trabajo: cientos de glifos, espaciado, acentos, varios grosores… Por eso se eligió el camino que usan muchas marcas: partir de una fuente libre que ya se lee bien y cambiar solo las letras que dan personalidad. La base es **Space Grotesk**, que ya se usaba en los títulos del prototipo. Tiene licencia SIL OFL 1.1, que permite modificarla y redistribuirla siempre que la versión nueva lleve otro nombre.

**Por qué es así.** Cada cambio tiene un motivo ligado a la identidad de KODELO:

| Glifo | Cambio | Motivo |
| --- | --- | --- |
| **K** y **k** | Un asta con un `<` separado | Recuerda al `</>` del logo. Es la letra que más se ve: **K**ODELO, **K**ODY |
| **O** y **Q** | Forma de *squircle*, entre círculo y cuadrado | Evoca una pantalla y la cara de KODY |
| **0** | Más estrecho y con un punto dentro | No se confunde con la O en los códigos de sala (`XK4P9Q`) ni en el ELO |
| `</>` | Ligadura: se dibuja como un solo signo | La marca aparece dentro del propio texto |
| U+E000 | La cara de KODY como carácter | Se puede escribir en mitad de una frase (`&#xE000;` en HTML, `E000` + Alt+X en Word) |
| → ← | Flechas nuevas | La fuente original no las tenía y la interfaz las usa |

El resto de letras no se tocan, así que se lee igual de bien incluso a 14 px.

**Cómo se usa.**
- Va en toda la interfaz (títulos, textos, botones, tablas y cifras) con números tabulares, para que el temporizador y el ELO no "bailen" al cambiar.
- La única excepción es el **código**, que sigue en JetBrains Mono porque necesita una fuente monoespaciada para que la indentación cuadre.
- Hay 4 grosores (400, 500, 600 y 700) de unos 14 KB cada uno, en `.woff2` para la web y en `.ttf` para usarla en Word en la memoria.
- La fuente se genera con un script de Python (fontTools), así que se puede retocar y volver a generar.

Archivos, instalación y licencia: [`diseno/fuente-kodelo-grotesk/`](diseno/fuente-kodelo-grotesk/LEEME.md).

## Tecnologías

| Capa | Tecnología |
| --- | --- |
| Frontend | HTML5, CSS3, JavaScript sin framework · editor Monaco · fuente propia Kodelo Grotesk |
| Backend | Node.js 24 + Express, WebSockets (`ws`) |
| Base de datos | MySQL 8.4 |
| IA de KODY (previsto) | API compatible con OpenAI: Gemini Flash (desarrollo), Groq u OpenRouter |
| Entorno | Linux Mint 22 en VirtualBox (portátil) |
| Despliegue | Docker + Docker Compose, Nginx |

## Estado

- [x] Análisis de requisitos y estudio de viabilidad (anteproyecto).
- [x] Anteproyecto reorganizado según el enunciado, con el modelo de datos nuevo.
- [x] Diseño de la base de datos: MER conceptual y lógico (`docs/recursos/`, `docs/decisiones/modelo-datos.md`).
- [ ] Entorno de despliegue con Docker (carpeta `app/` pendiente de terminar).
- [x] Prototipo navegable de todas las pantallas (usuario y administración).
- [x] Identidad visual: fuente propia Kodelo Grotesk.
- [ ] Separar el prototipo en archivos (`css/`, `js/`, una vista por pantalla).
- [ ] Autenticación (registro e inicio de sesión con bcrypt + JWT).
- [ ] Duelos 1v1 en tiempo real (WebSockets, servidor autoritativo).
- [ ] Juez de código en sandbox.
- [ ] Tienda, inventario y administración contra la API.
- [ ] KODY con IA (chat y ayudas en el duelo).
- [ ] Despliegue final con HTTPS y pruebas de rendimiento.
