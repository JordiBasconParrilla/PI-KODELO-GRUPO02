# Despliegue de KODELO — resumen técnico

Todo KODELO se desarrolla, se prueba y se despliega en **un único entorno**: una máquina virtual de **Linux Mint 22** en VirtualBox, dentro del portátil de Jordi. El portátil se lleva a casa, a clase y a la defensa.

La guía completa paso a paso está en [`../EMPEZAR_AQUI.txt`](../EMPEZAR_AQUI.txt).

## Entorno

| Pieza | Detalle |
| --- | --- |
| Equipo | Portátil con Windows (8 GB de RAM mínimo, 16 GB recomendado) |
| Virtualización | VirtualBox 7.x |
| Máquina virtual `KODELO` | Linux Mint 22 Cinnamon · 4–8 GB de RAM · 2+ CPU · disco dinámico de 60 GB · red NAT |
| Dentro de Mint | Docker Engine + Compose, Git (SSH), VS Code (.deb oficial), Firefox, DBeaver |
| Copia de seguridad | GitHub (`git push` diario) + instantáneas y exportación `.ova` de VirtualBox |

## Arquitectura

```text
Navegador ──► web (Nginx :8080) ──► /        archivos del frontend
                     │
                     ├──► /api/  ──► api (Node.js + Express :3000)
                     └──► /ws    ──► api (WebSockets)
                                       │
                                       └──► db (MySQL 8.4)  ◄── volumen db_data
```

| Contenedor | Imagen | Función |
| --- | --- | --- |
| `web` | nginx:1.28-alpine | Sirve el frontend y hace de proxy a la API y los WebSockets |
| `api` | node:24-alpine | API REST + WebSockets |
| `db` | mysql:8.4 | Base de datos (solo accesible desde la propia máquina virtual) |

## Puesta en marcha (Terminal de Mint)

```bash
cd ~/KODELO/app
./kodelo.sh instalar      # solo la primera vez; después, cerrar sesión y volver a entrar
./kodelo.sh dev           # crea .env con contraseñas aleatorias y arranca todo
```

Web: <http://localhost:8080> · Salud de la API: <http://localhost:3000/api/health>

## Modos

| Modo | Comando | Uso |
| --- | --- | --- |
| Desarrollo | `./kodelo.sh dev` | Programar: carpetas montadas, la API se reinicia sola, API expuesta en `:3000` |
| Producción | `./kodelo.sh prod` | Defensa y presentaciones: código dentro de las imágenes, solo se expone la web |

Para cambiar de modo: `./kodelo.sh parar` y arrancar el otro.

## Rutina diaria

```bash
cd ~/KODELO/app && ./kodelo.sh dev
# ... programar ...
cd ~/KODELO && git add . && git commit -m "Qué he hecho" && git push
cd app && ./kodelo.sh parar
```

## Comandos

| Comando | Qué hace |
| --- | --- |
| `./kodelo.sh instalar` | Instala Docker en Linux Mint (primera vez) |
| `./kodelo.sh dev` | Modo desarrollo |
| `./kodelo.sh prod` | Modo producción |
| `./kodelo.sh parar` | Detiene los contenedores, conserva los datos |
| `./kodelo.sh logs api` | Registros de la API en vivo |
| `./kodelo.sh estado` | Estado de los contenedores |
| `./kodelo.sh bd` | Consola MySQL |
| `./kodelo.sh reset-bd` | Borra la BD y la recrea desde `db/init/` |

DBeaver: `127.0.0.1`, puerto `3307`, usuario y contraseña los de `app/.env`.

Los cambios de base de datos se hacen **siempre en un script de `db/init/`** y se aplican con `./kodelo.sh reset-bd`.

## Acceso desde otros dispositivos (defensa)

Con la red de la máquina virtual en *Adaptador puente*, KODELO es accesible en `http://IP_DE_MINT:8080` (la IP se ve con `hostname -I`). En el uso normal la red queda en *NAT*.

## Seguridad

- `.env` nunca se sube a GitHub; `./kodelo.sh dev` lo crea con contraseñas aleatorias.
- MySQL y la API (en desarrollo) solo escuchan en `127.0.0.1`.
- La API corre como usuario sin privilegios dentro del contenedor.
- Usuarios de prueba: `usuario@prueba.com` y `admin@prueba.com`, contraseña `kodelo123` (solo desarrollo).
