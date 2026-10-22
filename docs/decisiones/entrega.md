# Qué entregar al tutor

Primero, mirar la guía o rúbrica del proyecto intermodular del centro: esa manda. Lo habitual en DAW:

## Entregables

1. **Memoria final (PDF):** evolución del anteproyecto (introducción, requisitos, diseño E-R y arquitectura, implementación, pruebas, despliegue, conclusiones, bibliografía). Anexos:
   - **Manual de instalación y despliegue:** con Docker son tres comandos (`git clone`, `./kodelo.sh instalar`, `./kodelo.sh prod`).
   - **Manual de usuario:** capturas y usuarios de prueba.
   - Para la memoria en Word, la fuente Kodelo Grotesk está en [`diseno/fuente-kodelo-grotesk/escritorio/`](../../diseno/fuente-kodelo-grotesk/escritorio/COMO_INSTALAR.txt). Si se envía el `.docx`, activar «Incrustar fuentes»; mejor entregar el PDF.
2. **Código fuente:** acceso al repositorio (*Settings → Collaborators*) o un zip, marcando la versión entregada con una etiqueta (`v1.0-entrega`).
3. **Presentación de la defensa** (PDF o PowerPoint).
4. **Recomendado:** vídeo de demostración de 3–5 minutos, por si algo falla el día de la defensa.

**No enviar:** `.env`, `node_modules/`, la máquina virtual `.ova` (salvo que la pidan) ni `EMPEZAR_AQUI.txt` (es la guía personal).

## «Algo de Docker»

El tutor pidió enviar algo de Docker. Tres posibilidades:

| Opción | Qué es | Cuándo |
| --- | --- | --- |
| 1. Archivos de configuración | `docker-compose.yml`, `Dockerfile`s, `db/init/`, `.env.example` + código: el tutor ejecuta `docker compose up` | **Siempre** (ya está en `app/`) |
| 2. Imágenes en Docker Hub | El tutor solo necesita el `docker-compose.yml` | Si lo pide (forma profesional) |
| 3. Imágenes en `.tar` | `docker save` / `docker load`, sin internet, pesa cientos de MB | Solo si lo pide expresamente |

Pendiente: preguntarle el formato exacto. Mensaje propuesto:

> Hola, Javier. Para la entrega de KODELO con Docker, ¿qué prefieres que te envíe: los archivos de configuración (docker-compose.yml y los Dockerfile) junto con el código, las imágenes publicadas en Docker Hub o las imágenes exportadas en un archivo .tar? Gracias.

## Uso de IA

Consultar la normativa del centro y **declararlo** en la memoria. La [bitácora de prompts](../../bitacora/README.md) demuestra con transparencia cómo se ha trabajado y qué decisiones se han tomado.
