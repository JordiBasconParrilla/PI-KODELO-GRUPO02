# Registro de cambios

Aquí se apunta **todo cambio** que se haga en el proyecto: código, diseño, base de datos, documentación o entorno. Un archivo por día de trabajo, con nombre `AAAA-MM-DD.md`.

| Archivo | Resumen |
| --- | --- |
| [`2027-01-01.md`](2027-01-01.md) | Anuncio «Un duelo» en 3D y guion de su voz en off |
| [`2026-12-31.md`](2026-12-31.md) | Administración, Historial, Ranking, KODY y Arena con el diseño nuevo; rutas de ranking y detalle de duelo |
| [`2026-12-30.md`](2026-12-30.md) | Ruta de duelos finalizados y rediseño de Inicio en PC, tablet y móvil |
| [`2026-12-10.md`](2026-12-10.md) | MER conceptual de la Revisión 1 con las 9 entidades |
| [`2026-12-07.md`](2026-12-07.md) | Memoria de la Revisión 1 terminada en Word y PDF |
| [`2026-11-17.md`](2026-11-17.md) | Canal de avisos de Telegram y nueva sección «Hilos» |
| [`2026-11-16.md`](2026-11-16.md) | Revisión 2: app de la Revisión 1, pruebas unitarias, correcciones, memoria y Gantt |
| [`2026-10-26.md`](2026-10-26.md) | Anteproyecto reordenado según el enunciado y diagrama ER completo |
| [`2026-10-22.md`](2026-10-22.md) | Repositorio KODELO en GitHub, contenido de PROYECTO y README |
| [`2026-10-21.md`](2026-10-21.md) | Prototipo navegable nuevo y fuente Kodelo Grotesk |
| [`2026-10-20.md`](2026-10-20.md) | Bitácora de la máquina virtual con formato profesional |
| [`2026-10-19.md`](2026-10-19.md) | Análisis, despliegue con Docker, entorno en Linux Mint y API de IA para KODY |

## Diferencia con otros registros

| Registro | Para qué |
| --- | --- |
| `docs/cambios/` (aquí) | **Qué** ha cambiado, archivo por archivo: el detalle técnico |
| [`bitacora/CHANGELOG.md`](../../bitacora/CHANGELOG.md) | Resumen de cada versión en una línea |
| [`bitacora/prompts/`](../../bitacora/prompts/) | **Cómo** se ha hecho: los prompts a la IA y lo que se respondió |

## Cómo registrar un cambio

Si el archivo del día no existe, créalo copiando esta plantilla. Si existe, añade una sección al final.

```markdown
# Cambios — DD/MM/AAAA

## Título breve del cambio

**Tipo:** Nuevo | Cambio | Corrección | Eliminado | Documentación
**Área:** Frontend | Backend | Base de datos | Despliegue | Diseño | Documentación
**Archivos:** `ruta/archivo1`, `ruta/archivo2`

- Qué se ha hecho.
- Por qué (si no es obvio).
- Qué queda pendiente, si algo.
```

Reglas:
- La entrada más reciente va **al final** del archivo del día; los días van en archivos separados.
- Rutas relativas a la raíz del repositorio.
- Si el cambio sube de versión, añade también su fila en `bitacora/CHANGELOG.md`.
- Nunca apuntes contraseñas, claves ni el contenido de un `.env`.
