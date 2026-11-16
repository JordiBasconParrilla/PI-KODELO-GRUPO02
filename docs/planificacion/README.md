# docs/planificacion/ — Diagrama de Gantt

| Archivo | Contenido |
| --- | --- |
| `KODELO-planificacion.gan` | Planificación completa (8 fases, 35 tareas, 563 h) para abrir con GanttProject |
| `gantt-revision2.png` | Imagen del diagrama hasta la entrega de la Revisión 2 (01/02/2027), la que va en la memoria |
| `datos.py` | Las tareas de la Revisión 1 (fechas, horas, dependencias y recursos) |
| `generar.py` | Aplica los cambios de la Revisión 2 y genera el `.gan` y la imagen |

Para regenerarlos (necesita Python 3 con matplotlib):

```bash
cd docs/planificacion
python3 generar.py
```

Los cambios respecto a la Revisión 1 están explicados en el apartado 5.1 de la memoria y en su «Versionado del documento».
