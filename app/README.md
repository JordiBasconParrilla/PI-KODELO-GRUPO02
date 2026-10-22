# app/ — Aplicación y despliegue

Todo lo que se ejecuta. KODELO corre en tres contenedores Docker que se levantan con un solo comando, así funciona igual en cualquier equipo con Docker (en la práctica, la máquina virtual de Linux Mint del portátil).

```text
Navegador ──► web (Nginx :8080) ──► /        frontend/public (el prototipo)
                     │
                     ├──► /api/  ──► api (Node.js + Express :3000)
                     └──► /ws    ──► api (WebSockets)
                                       │
                                       └──► db (MySQL 8.4)  ◄── volumen db_data
```

## Contenido

| Ruta | Qué es |
| --- | --- |
| [`frontend/`](frontend/README.md) | Imagen de Nginx: sirve la web y hace de proxy a la API y a los WebSockets |
| [`backend/`](backend/README.md) | API REST + WebSockets en Node.js 24 |
| [`db/`](db/README.md) | Scripts SQL que crean la base de datos la primera vez |
| `docker-compose.yml` | Los 3 contenedores en modo producción |
| `docker-compose.dev.yml` | Añadidos para desarrollo: carpetas montadas, recarga automática, API en `:3000` |
| `.env.example` | Plantilla de configuración. `./kodelo.sh dev` crea un `.env` con contraseñas aleatorias (nunca se sube) |
| `kodelo.sh` | Atajos para no recordar comandos de Docker |
| `scripts/instalar-docker-mint.sh` | Instala Docker Engine en Linux Mint (usa el nombre de la versión de Ubuntu en la que se basa) |
| `DESPLIEGUE.md` | Resumen técnico del entorno y del despliegue |

## Comandos

| Comando | Qué hace |
| --- | --- |
| `./kodelo.sh instalar` | Instala Docker en Linux Mint (primera vez) |
| `./kodelo.sh dev` | Modo desarrollo: lo que editas se ve al momento y la API se reinicia sola |
| `./kodelo.sh prod` | Modo producción (defensa): el código va dentro de las imágenes y solo se expone la web |
| `./kodelo.sh parar` | Detiene todo, los datos se conservan |
| `./kodelo.sh estado` | Estado de los contenedores |
| `./kodelo.sh logs api` | Registros de la API en vivo |
| `./kodelo.sh bd` | Consola MySQL |
| `./kodelo.sh reset-bd` | Borra la base de datos y la recrea desde `db/init/` |

Direcciones: web <http://localhost:8080> · salud de la API <http://localhost:3000/api/health> (modo dev) · MySQL `127.0.0.1:3307`.

## Estado

- **Hecho:** la infraestructura (los 3 contenedores, red, healthchecks, scripts) y un esqueleto de API con `/api/health`, `/api/tienda` y un WebSocket de eco.
- **El frontend** todavía es el prototipo con datos simulados: aún no llama a la API.
- **Probado:** los archivos de Compose y los scripts se validaron, y la API se probó con Node. El arranque completo con Docker se comprueba en el portátil con `./kodelo.sh dev`.
