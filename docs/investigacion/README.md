# Investigación de herramientas

| Archivo | Qué es |
| --- | --- |
| `Investigacion_chat_Firebase.docx` | Prueba de un chat en tiempo real con Firebase |

Conclusión del análisis: Firebase no encaja con la arquitectura elegida (MySQL + WebSockets propios) y el código de ejemplo tenía dos fallos de seguridad (mensajes pintados con `innerHTML` y reglas en «modo de prueba»). El chat final de KODELO es el de KODY, en el backend propio.

Origen: repositorio `PROYECTO`, carpeta `INVESTIGACIÓN_HERRAMIENTAS/`.
