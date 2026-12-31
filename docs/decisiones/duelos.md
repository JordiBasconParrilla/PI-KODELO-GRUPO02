# Duelos entre dos jugadores: reglas y mensajes

**Decisión (31/12/2026):** el servidor lleva los duelos en memoria y guarda en MySQL el inicio, cada envío y el resultado. El navegador solo pide cosas y muestra lo que recibe. Funciona con **una sola API en marcha**: con dos habría dos colas distintas, y al arrancar una cancelaría los duelos de la otra.

## Reglas que no se ven en los mensajes

- **Rango de búsqueda:** ±100, y 100 más cada 10 segundos. La diferencia tiene que caber en el rango de los dos, no solo en el de quien más espera.
- **Problema:** al azar, pero primero los que ninguno de los dos ha resuelto en Práctica. En la revancha se evita repetir.
- **Cuenta atrás:** 3 segundos, y la lleva el servidor. Quien recarga vuelve a ella. Si al llegar a cero falta alguien, se le espera 1,5 segundos más. Si no vuelve, no hay duelo: en la cola, el otro sigue buscando con su tiempo de espera. En salas y revanchas recibe `duelo_no_empieza`.
- **Victorias:** porcentaje en ese lenguaje, solo con duelos clasificatorios terminados. Un empate cuenta como jugado.
- **Orden de los envíos:** cuenta cuándo llega cada uno. Si uno correcto se corrige antes que otro que llegó antes, se espera a ese otro.
- **Reloj a cero:** los envíos que llegaron a tiempo se terminan de corregir antes de decidir.
- **Porcentaje:** redondeado hacia abajo. Un error de compilación guarda un 0 %.
- **Desconexión:** se considera desconectado quien no tiene ninguna pestaña abierta. Si se corta la red sin avisar, se detecta en 10 o 20 segundos y ahí empiezan los 30.
- **Juez:** se comprueba cada 5 segundos mientras hay duelos o búsquedas. A los dos fallos seguidos, o si falla un envío y el juez no responde, el duelo se cancela. Si el juez responde pero no puede con un envío concreto, falla solo ese envío, para que nadie pueda cancelar un duelo a propósito.
- **Amistoso:** es el duelo que tiene `codigo_sala`. No cuenta para ELO, monedas, victorias, rachas ni ranking. Su revancha también es amistosa.
- **Cuenta bloqueada:** pierde el duelo en curso.
- **Sesión:** para buscar, crear sala, entrar o aceptar revancha tienen que quedarle al menos 25 minutos.

## Conexión

`/ws`, sin nada más en la dirección. El primer mensaje es `entrar`, antes de 5 segundos. Todos los mensajes son JSON con el campo `tipo`.

Límites: 2 KB por mensaje, 10 mensajes por segundo (ráfagas de 20) y 5 pestañas por jugador. Al abrir la sexta se cierra la más antigua.

| Código de cierre | Motivo |
|---|---|
| 1009 | Mensaje de más de 2 KB |
| 1012 | El servidor se reinicia |
| 1013 | Demasiadas conexiones sin identificar |
| 4400 | La dirección lleva parámetros, como el token |
| 4401 | Sesión no válida |
| 4403 | Cuenta bloqueada |
| 4408 | No ha enviado `entrar` a tiempo |
| 4409 | Demasiadas pestañas |
| 4429 | Demasiados mensajes |

## Del navegador al servidor

| Mensaje | Ejemplo |
|---|---|
| Identificarse | `{"tipo":"entrar","token":"eyJhbGciOi…"}` |
| Comprobar la conexión | `{"tipo":"ping"}` |
| Buscar rival | `{"tipo":"buscar","lenguaje":"Python"}` |
| Cancelar la búsqueda | `{"tipo":"cancelar_busqueda"}` |
| Crear una sala | `{"tipo":"crear_sala","lenguaje":"Python"}` |
| Cerrar tu sala | `{"tipo":"cerrar_sala"}` |
| Entrar en una sala | `{"tipo":"entrar_sala","codigo":"A7AG7B"}` |
| Rendirse | `{"tipo":"rendirse"}` |
| Pedir o aceptar la revancha | `{"tipo":"revancha","dueloId":657}` |
| Rechazar la revancha | `{"tipo":"rechazar_revancha","dueloId":657}` |

## Del servidor al navegador

### `bienvenida`

Llega después de `entrar` y dice en qué está el jugador. `situacion` puede ser `LIBRE`, `BUSCANDO` (con `busqueda`), `SALA` (con `sala`), `PREPARANDO`, `ENCONTRADO` (con `encuentro`, igual que `rival_encontrado` y con lo que falta) o `DUELO` (con `duelo`, igual que `duelo_empieza` y con el tiempo que queda).

`ultimoDuelo` es el que terminó en los últimos 15 minutos, por si acabó mientras no estaba. Con `LIBRE` llega también `ultimoFin`: el último `duelo_fin` completo, o `null` si han pasado 15 minutos o la API se ha reiniciado.

```json
{"tipo":"bienvenida","usuarioId":1021,"situacion":"LIBRE","ultimoFin":null,"ultimoDuelo":{"dueloId":657,"amistoso":false,"resultado":"cancelado","eloCambio":null}}
{"tipo":"bienvenida","usuarioId":1021,"situacion":"BUSCANDO","busqueda":{"lenguaje":"Python","elo":1000,"rango":200,"esperaMs":12400,"ampliaCadaMs":10000,"duracionMs":600000,"monedas":25},"ultimoDuelo":null}
{"tipo":"bienvenida","usuarioId":1021,"situacion":"SALA","sala":{"codigo":"A7AG7B","lenguaje":"Python","caducaEnMs":512000,"duracionMs":600000},"ultimoDuelo":null}
{"tipo":"bienvenida","usuarioId":1021,"situacion":"ENCONTRADO","encuentro":{"empiezaEnMs":1850,"…":"el resto, como en rival_encontrado"},"ultimoDuelo":null}
{"tipo":"bienvenida","usuarioId":1022,"situacion":"DUELO","duelo":{"dueloId":657,"restanteMs":599765,"…":"el resto, como en duelo_empieza"},"ultimoDuelo":null}
```

### `pong`

```json
{"tipo":"pong"}
```

### `buscando`

Al entrar en la cola y cada vez que se amplía el rango.

```json
{"tipo":"buscando","lenguaje":"Python","elo":1000,"rango":100,"esperaMs":0,"ampliaCadaMs":10000,"duracionMs":600000,"monedas":25}
```

### `busqueda_cancelada`

```json
{"tipo":"busqueda_cancelada"}
```

### `sala_creada`

```json
{"tipo":"sala_creada","codigo":"A7AG7B","lenguaje":"Python","caducaEnMs":600000,"duracionMs":600000}
```

### `sala_cerrada`

Motivos: `CERRADA`, `CADUCADA`, `CREADOR_DESCONECTADO`, `CUENTA_BLOQUEADA`, `REINICIO`.

```json
{"tipo":"sala_cerrada","codigo":"A7AG7B","motivo":"CADUCADA"}
```

### `rival_encontrado`

Llega a los dos al emparejar, al entrar en una sala y al aceptar la revancha. No lleva el problema. `victorias` es un porcentaje, o `null` si no ha jugado ningún clasificatorio en ese lenguaje. En los amistosos, `enJuego` va a cero.

```json
{"tipo":"rival_encontrado","lenguaje":"Python","amistoso":false,"empiezaEnMs":3000,"duracionMs":600000,"tu":{"nick":"ana_ej","elo":1000,"victorias":null},"rival":{"nick":"luis_ej","elo":1016,"victorias":100},"enJuego":{"siGanas":17,"siEmpatas":1,"siPierdes":-15,"monedas":25}}
```

### `duelo_empieza`

Llega a los dos a la vez, al acabar la cuenta. Aquí empiezan los 10 minutos. Es la primera vez que se ve el problema. `graciaMs` es el tiempo para volver si se pierde la conexión. `rival.vuelveEnMs` es lo que le queda al rival para volver, o `null` si está conectado.

```json
{"tipo":"duelo_empieza","dueloId":657,"lenguaje":"Python","amistoso":false,"empezado":"2026-12-31T15:15:09.567Z","duracionMs":600000,"graciaMs":30000,"restanteMs":600000,"problema":{"id":1,"titulo":"Two Sum Express","enunciado":"Se recibe en la primera línea…","dificultad":"MEDIA","limiteTiempoMs":2000,"limiteMemoriaMb":256,"ejemplos":[{"entrada":"2 7 11 15\n9","salida":"0 1"}],"casosOcultos":2},"tu":{"nick":"ana_ej","elo":1000,"porcentaje":0},"rival":{"nick":"luis_ej","elo":1000,"porcentaje":0,"conectado":true,"vuelveEnMs":null},"enJuego":{"siGanas":16,"siEmpatas":0,"siPierdes":-16,"monedas":25}}
```

### `duelo_no_empieza`

Había rival, pero no se ha podido empezar. Motivos: `RIVAL_NO_DISPONIBLE`, `JUEZ_NO_DISPONIBLE`, `SIN_PROBLEMAS`, `REINICIO`, `ERROR`. Si solo falla el rival, quien venía de la cola vuelve a ella con su tiempo de espera y recibe `buscando`.

```json
{"tipo":"duelo_no_empieza","motivo":"JUEZ_NO_DISPONIBLE"}
```

### `progreso`

Cuando uno de los dos mejora su porcentaje.

```json
{"tipo":"progreso","dueloId":657,"tu":0,"rival":33}
```

### `rival_desconectado` y `rival_conectado`

```json
{"tipo":"rival_desconectado","dueloId":657,"esperaMs":30000}
{"tipo":"rival_conectado","dueloId":657}
```

### `duelo_fin`

`resultado`: `victoria`, `derrota`, `empate` o `cancelado`. `elo` es `null` en amistosos y cancelados. `revanchaMs` es el tiempo para pedir la revancha; 0 si no se puede.

- `terminoEn`: segundo del duelo en que terminó.
- `segundos`: cuándo envió cada uno la solución que supera todos los tests, o `null`.
- `envios`: cuántos ha hecho cada uno.
- `rival.elo`: el que tenía al empezar.

Motivos: `SOLUCION`, `TIEMPO`, `RENDICION`, `ABANDONO`, `CUENTA_BLOQUEADA`, y para los cancelados `SIN_JUGADORES`, `JUEZ_NO_DISPONIBLE`, `REINICIO` y `ERROR`.

```json
{"tipo":"duelo_fin","dueloId":657,"lenguaje":"Python","amistoso":false,"resultado":"victoria","motivo":"SOLUCION","terminoEn":272,"duracion":600,"problema":{"titulo":"Two Sum Express","dificultad":"MEDIA"},"rival":{"nick":"luis_ej","elo":1016},"porcentaje":{"tu":100,"rival":33},"segundos":{"tu":272,"rival":null},"envios":{"tu":2,"rival":3},"elo":{"antes":1000,"despues":1016,"cambio":16},"monedasGanadas":25,"monedas":25,"revanchaMs":60000}
{"tipo":"duelo_fin","dueloId":658,"lenguaje":"Python","amistoso":true,"resultado":"cancelado","motivo":"JUEZ_NO_DISPONIBLE","terminoEn":41,"duracion":600,"problema":{"titulo":"Two Sum Express","dificultad":"MEDIA"},"rival":{"nick":"luis_ej","elo":1016},"porcentaje":{"tu":0,"rival":0},"segundos":{"tu":null,"rival":null},"envios":{"tu":0,"rival":0},"elo":null,"monedasGanadas":0,"monedas":25,"revanchaMs":0}
```

### `revancha_pedida`, `revancha_propuesta` y `revancha_cancelada`

La primera llega a quien la pide y la segunda a su rival. Si aceptan los dos, llega `rival_encontrado`. Motivos para cancelarla: `RECHAZADA`, `CADUCADA` (60 segundos), `RIVAL_OCUPADO` y `RIVAL_AUSENTE`.

```json
{"tipo":"revancha_pedida","dueloId":657}
{"tipo":"revancha_propuesta","dueloId":657}
{"tipo":"revancha_cancelada","dueloId":657,"motivo":"RECHAZADA"}
```

### `expulsado`

La cuenta se ha bloqueado. Después se cierra la conexión con 4403.

```json
{"tipo":"expulsado","motivo":"CUENTA_BLOQUEADA"}
```

### `error`

`en` es el mensaje que lo ha provocado. `mensaje` se puede enseñar tal cual.

```json
{"tipo":"error","codigo":"JUEZ_NO_DISPONIBLE","mensaje":"Corrección no disponible. Ahora no se pueden empezar duelos.","en":"buscar"}
```

Códigos: `MENSAJE_NO_VALIDO`, `MENSAJE_DESCONOCIDO`, `SIN_SESION`, `SESION_CADUCA`, `ARRANCANDO`, `YA_OCUPADO`, `CUENTA_BLOQUEADA`, `LENGUAJE_NO_VALIDO`, `SIN_PARTIDAS`, `SIN_PROBLEMAS`, `JUEZ_NO_DISPONIBLE`, `SIN_BUSQUEDA`, `YA_EMPAREJADO`, `SIN_SALA`, `SALA_NO_EXISTE`, `CREADOR_AUSENTE`, `DEMASIADOS_CODIGOS`, `SIN_DUELO`, `SIN_REVANCHA`, `RIVAL_AUSENTE`, `ERROR`.

## Enviar la solución

No va por el WebSocket, sino por `POST /api/problemas/:id/enviar` con `{"codigo":"…"}`, solo durante un duelo propio en curso y con su problema. La respuesta es la corrección de siempre más `porcentaje`:

```json
{"estado":"FALLA_CASO_OCULTO","mensaje":"","superados":1,"total":3,"casos":[{"numero":1,"oculto":false,"estado":"CORRECTO","salida":"0 1\n","esperada":"0 1","mensaje":"","tiempoMs":10},{"numero":2,"oculto":true,"pasa":false},{"numero":3,"oculto":true,"pasa":false}],"porcentaje":33}
```

«Ejecutar» sigue en `POST /api/problemas/:id/ejecutar` y solo prueba los ejemplos.

## Pruebas

`app/backend/test/duelos-integracion.test.js` necesita `KODELO_TEST_DB=1`, una base cuyo nombre contenga «prueba» y `KODELO_TEST_JUEZ` con la dirección del juez.
