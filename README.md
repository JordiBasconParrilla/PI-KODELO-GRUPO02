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
├── app/                      Aplicación y despliegue con Docker            → app/README.md
│   ├── frontend/             Nginx + web (prototipo navegable y fuentes)
│   ├── backend/              API REST + WebSockets (Node.js 24 + Express)
│   ├── db/init/              Esquema y datos de ejemplo (MySQL 8.4)
│   ├── scripts/              Instalación de Docker en Linux Mint
│   ├── kodelo.sh             Atajos: instalar, dev, prod, parar, logs, bd…
│   └── DESPLIEGUE.md         Resumen técnico del despliegue
├── diseno/                   Diseño visual                                 → diseno/README.md
│   ├── prototipo/            kodelo-prototipo.html + descripción de sus pantallas
│   └── fuente-kodelo-grotesk/  Fuente propia de KODELO (web, Word y script)
├── docs/                     Documentación                                 → docs/README.md
│   ├── anteproyecto/         Anteproyecto (.docx y .pdf)
│   ├── presentacion/         Presentación del anteproyecto
│   ├── investigacion/        Investigación de herramientas
│   ├── analisis/             Revisiones del proyecto
│   ├── decisiones/           Decisiones técnicas tomadas (frontend, IA, entrega)
│   ├── despliegue/           Bitácora de la máquina virtual
│   ├── prototipo-antiguo/    Primer prototipo (KODELO-Ejemplo), para el antes y después
│   └── recursos/             Banner, imágenes de KODY y logos
├── bitacora/                 Trabajo con IA                                → bitacora/README.md
│   ├── prompts/              Una ficha por sesión con cada prompt
│   └── CHANGELOG.md          Historial de versiones
├── EMPEZAR_AQUI.txt          Guía paso a paso: portátil → VirtualBox → Linux Mint → Docker
└── INSTRUCCIONES_IA.md       Reglas para que cualquier IA continúe la bitácora
```

## Ver el prototipo

El prototipo es un único archivo autocontenido: [`diseno/prototipo/kodelo-prototipo.html`](diseno/prototipo/kodelo-prototipo.html).

- **Rápido:** descárgalo y ábrelo con doble clic en Firefox o Chrome.
- **Con Docker** (como en la defensa): `cd app && ./kodelo.sh dev` y abre <http://localhost:8080>.

Recorrido: Login (entra con cualquier dato) → Inicio → elegir lenguaje → Buscar rival → Arena → Resultado. El resto de pantallas, desde el menú lateral. Detalle en [`diseno/prototipo/README.md`](diseno/prototipo/README.md).

## Puesta en marcha

Todo se desarrolla y se despliega en una máquina virtual de Linux Mint (VirtualBox) en el portátil del autor. ¿Primera vez? Sigue [`EMPEZAR_AQUI.txt`](EMPEZAR_AQUI.txt).

En la Terminal de Linux Mint:

```bash
git clone git@github.com:JordiBasconParrilla/KODELO.git
cd KODELO/app
./kodelo.sh instalar   # solo la primera vez; después, cerrar sesión y volver a entrar
./kodelo.sh dev        # web en http://localhost:8080
```

Resumen técnico: [`app/DESPLIEGUE.md`](app/DESPLIEGUE.md)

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
- [x] Diseño de la base de datos (esquema inicial en `app/db/init/`).
- [x] Entorno de despliegue con Docker.
- [x] Prototipo navegable de todas las pantallas (usuario y administración).
- [x] Identidad visual: fuente propia Kodelo Grotesk.
- [ ] Separar el prototipo en archivos (`css/`, `js/`, una vista por pantalla).
- [ ] Autenticación (registro e inicio de sesión con bcrypt + JWT).
- [ ] Duelos 1v1 en tiempo real (WebSockets, servidor autoritativo).
- [ ] Juez de código en sandbox.
- [ ] Tienda, inventario y administración contra la API.
- [ ] KODY con IA (chat y ayudas en el duelo).
- [ ] Despliegue final con HTTPS y pruebas de rendimiento.

## Historial

Ver [`bitacora/CHANGELOG.md`](bitacora/CHANGELOG.md).
