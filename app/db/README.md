# app/db/ — Base de datos

MySQL 8.4 ejecuta los scripts de `init/` **solo la primera vez** que crea la base de datos, en orden alfabético.

| Archivo | Qué hace |
| --- | --- |
| `init/01-esquema.sql` | Tablas sacadas del modelo E-R del anteproyecto |
| `init/02-datos-ejemplo.sql` | Usuarios de prueba, dos problemas con casos de prueba e ítems de la tienda |

## Tablas actuales

| Tabla | Para qué |
| --- | --- |
| `usuario` | Cuenta, rol, ELO, monedas (`UNSIGNED`: nunca negativas) y bloqueo |
| `problema` | Enunciado, dificultad y límites de tiempo y memoria |
| `caso_prueba` | Entradas y salidas esperadas; las ocultas solo las ve el juez |
| `duelo` | Los dos jugadores, el ganador, el estado y el código de sala privada |
| `entrega` | Cada envío de código, con tiempo, memoria y porcentaje de tests superados |
| `item_tienda` | Cosméticos: avatar, marco, tema del editor y fondo |
| `inventario` | Qué tiene cada usuario y qué lleva equipado (cada ítem se compra una sola vez) |

Usuarios de prueba (solo desarrollo): `usuario@prueba.com` y `admin@prueba.com`, contraseña `kodelo123` (guardada en bcrypt).

Los ítems de ejemplo apuntan a imágenes `assets/…` del prototipo antiguo (están en `docs/prototipo-antiguo/KODELO-Ejemplo/assets/` y en `docs/recursos/`). Hay que actualizar las rutas cuando el frontend real sirva sus imágenes.

## Cambios que pide el prototipo nuevo (pendiente)

- **Lenguajes:** tabla `lenguaje` y `usuario_lenguaje (usuario_id, lenguaje_id, elo)`, porque el ELO es por lenguaje. `problema` y `duelo` llevan `lenguaje_id`. `entrega.lenguaje` debe admitir los 7: Python, JavaScript, Java, PHP, SQL, HTML y CSS.
- **Tienda:** `item_tienda` necesita `descripcion` y `rareza`. Ocultar un producto es poner `disponible = 0` (ya existe), en vez de borrarlo, así no se rompe `inventario`.
- **Cuentas:** `usuario` necesita `estado` (activo, bloqueado, sin verificar), `bloqueado_hasta` y `motivo_bloqueo`, y el rol `MODERADOR`.
- **Auditoría:** tabla `auditoria_admin (admin_id, accion, fecha)` con cada cambio que hace un administrador.
- **KODY:** tabla `frase` para la frase del día (la elige el día del año, igual para todos).
- **Práctica:** problemas resueltos por usuario y lenguaje, para dar +10 monedas solo la primera vez.

## Cómo cambiar el esquema

1. Edita los scripts de `init/` (o crea `03-algo.sql`). Nunca cambies las tablas a mano.
2. `./kodelo.sh reset-bd` (borra la base de datos y la recrea con los scripts).
3. Commit y push.
