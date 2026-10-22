# docs/ — Documentación

| Carpeta | Contenido | Estado |
| --- | --- | --- |
| [`anteproyecto/`](anteproyecto/README.md) | Anteproyecto (`.docx` y `.pdf`): requisitos, modelo E-R, estado del arte | Pendiente de subir |
| [`presentacion/`](presentacion/README.md) | Presentación del anteproyecto (`.pptx` y `.pdf`) | Pendiente de subir |
| [`investigacion/`](investigacion/README.md) | Investigación de herramientas (prueba de chat con Firebase) | Pendiente de subir |
| [`analisis/`](analisis/2026-10-19-analisis-inicial.md) | Revisión inicial del proyecto, convertida en lista de tareas | ✔ |
| [`decisiones/`](decisiones/README.md) | Decisiones técnicas: lenguajes y juez, IA de KODY, qué entregar al tutor | ✔ |
| [`despliegue/`](despliegue/bitacora-maquina-virtual.md) | Bitácora de la máquina virtual (VirtualBox + Linux Mint) | ✔ texto · capturas pendientes |
| [`recursos/`](recursos/README.md) | Imágenes: banner, logo, KODY… | Pendiente de subir |

Los documentos de Word, PDF, PowerPoint e imágenes no se pueden recuperar de las conversaciones con Claude, por eso las carpetas marcadas como *pendiente* solo tienen un `README.md` que dice qué archivo va dentro. Para añadirlos:

```bash
cd ~/KODELO
cp ~/Descargas/Anteproyecto.pdf docs/anteproyecto/
git add docs && git commit -m "Docs: anteproyecto" && git push
```

Nombres de archivo **sin tildes, eñes ni espacios** (se corrompen al comprimir).
