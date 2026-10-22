# Instrucciones para asistentes de IA (Claude u otros)

Este repositorio guarda **todo** el proyecto KODELO de Jordi Bascón Parrilla: documentos, código y la bitácora de trabajo con IA. Si trabajas en él, sigue estas reglas.

## Al empezar una sesión

1. Lee este archivo, `README.md`, `bitacora/CHANGELOG.md` y la última sesión de `bitacora/prompts/`.
2. Crea un archivo de sesión nuevo: `bitacora/prompts/AAAA-MM-DD-sesion-NN.md`. `NN` es el siguiente número tras la última sesión, aunque sea otro día.

## Durante la sesión: registrar cada prompt

Por cada mensaje de Jordi, añade al archivo de la sesión una sección con este formato:

```markdown
## N. Título breve · HH:MM

**Prompt:**

> Texto EXACTO del mensaje, sin corregir erratas.

**Respuesta / acciones:**
- Qué se hizo, qué se decidió y por qué (resumido, no la respuesta entera).
- Enlaces relativos a los archivos creados o modificados.
```

- Los adjuntos se anotan como `*(adjunto: nombre.ext)*`; si se guardan en el repositorio, se enlazan.
- **Nunca** se escriben en la bitácora contraseñas, tokens, claves ni el contenido de un `.env`. Si un prompt contiene uno, se sustituye por `[DATO SENSIBLE OMITIDO]`.

## Al terminar una tarea

1. Registra cada cambio en `docs/cambios/AAAA-MM-DD.md` siguiendo la plantilla de `docs/cambios/README.md`.
1. Si sube de versión, añade una fila arriba del todo en `bitacora/CHANGELOG.md`, con la versión siguiente y el enlace a la sesión.
2. Si se corrige algún punto de `docs/analisis/`, márcalo como hecho (`[x]`).
3. Haz commit con un mensaje claro en español y súbelo (push).

## Dónde va cada cosa

| Carpeta | Contenido |
| --- | --- |
| `docs/` | Documentación del proyecto: anteproyecto, presentaciones, investigación, análisis, decisiones, recursos gráficos |
| `app/` | Código de la aplicación y despliegue con Docker (resumen en `app/DESPLIEGUE.md`) |
| `app/frontend/public/index.html` | El prototipo navegable (un solo archivo). Es la referencia de diseño para el frontend real |
| `diseno/` | Descripción del prototipo y la fuente Kodelo Grotesk |
| `docs/decisiones/` | Decisiones técnicas tomadas; añadir aquí las nuevas |
| `EMPEZAR_AQUI.txt` | Guía completa para Jordi (todo en la máquina virtual Linux Mint del portátil); mantenerla al día si cambia algo del entorno |
| `bitacora/prompts/` | Un archivo por sesión de trabajo con IA |
| `bitacora/CHANGELOG.md` | Historial de versiones |

## Convenciones

- Jordi hace **todo en su portátil**, dentro de una **máquina virtual de Linux Mint 22** (VirtualBox), y se lo lleva a casa, a clase y a la defensa. No usa WSL ni Docker Desktop ni otros PCs. Las instrucciones deben ser para la Terminal de Linux Mint. Linux Mint es un requisito del tutor.
- Como solo hay un equipo, GitHub es también su copia de seguridad: recordarle `git push` al terminar.
- Nombres de archivos y carpetas **sin tildes, eñes ni espacios** (se corrompen al comprimir o en otros sistemas).
- Documentos y comentarios en español.
- Los cambios de base de datos, siempre en scripts de `app/db/init/`.
- Nunca subir `.env` ni secretos.
- Cada carpeta tiene un `README.md` que explica su contenido: si añades o mueves algo, actualízalo.
- Diseño: Kodelo Grotesk en toda la interfaz y JetBrains Mono solo para el código; acento índigo `#4F46E5`; la Arena siempre en oscuro.
