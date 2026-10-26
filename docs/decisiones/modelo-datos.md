# Modelo de datos (MER / relacional de KODELO)

Versión del 26/10/2026. Diagrama: `diseno/diagramas/kodelo_diagrama_er.html` y `docs/recursos/KODELO_diagrama_ER.png`.

## Tablas

| Tabla | Para qué |
|---|---|
| USUARIO | Cuenta, rol, estado, bloqueo y monedas (UNSIGNED) |
| LENGUAJE | Los 7 lenguajes de la plataforma |
| USUARIO_LENGUAJE | ELO por usuario y lenguaje |
| PROBLEMA | Enunciado, dificultad y límites de tiempo y memoria |
| CASO_PRUEBA | Entradas y salidas esperadas; las ocultas solo las ve el juez |
| DUELO | Dos jugadores, ganador, estado y código de sala privada |
| ENTREGA | Cada envío de código con tiempo, memoria y % de tests |
| ITEM_TIENDA | Cosméticos: tipo, precio, descripción, rareza, activo |
| INVENTARIO | Qué tiene cada usuario y qué lleva equipado |
| PRACTICA_RESUELTA | Problemas resueltos por usuario y lenguaje (monedas solo la primera vez) |
| AUDITORIA_ADMIN | Acciones de los administradores |
| FRASE | Frase del día de KODY |

## Decisiones pendientes de confirmar

- ELO por lenguaje: `usuario.elo` pasa a `usuario_lenguaje.elo`.
- Puntos o monedas: el modelo usa `monedas`; la guía de despliegue usa `puntos`. Unificar.
- `ENTREGA.lenguaje` como texto; alternativa `lenguaje_id` FK.
- `PRACTICA_RESUELTA` lleva `lenguaje_id`, que podría deducirse del problema.
- El diagrama incluye PK, FK y tipos. El enunciado del anteproyecto pide un MER conceptual sin claves ni tipos: revisar antes de entregar.
