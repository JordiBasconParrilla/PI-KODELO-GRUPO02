# El juez: cómo se ejecuta el código de los jugadores

**Decisión (31/12/2026):** un servicio propio, `juez`, en Docker Compose. No se usa Judge0 porque necesita un contenedor con privilegios.

## Recorrido

1. La web manda el código a la API (`/api/problemas/:id/ejecutar`, `/api/problemas/:id/enviar` o `/api/practica/:id/enviar`).
2. La API comprueba la sesión y el límite de envíos y manda al juez el código y las **entradas**. Nunca le manda las salidas esperadas.
3. El juez ejecuta y devuelve lo que ha pasado. La API compara y decide el resultado.
4. De los casos ocultos, la API solo responde si pasan.

## Barreras

| Capa | Qué hace |
|---|---|
| Red | Red interna `juez` sin salida a internet. Solo están la API y el juez. Sin puertos abiertos. |
| Contenedor | Usuario 10777, solo lectura, sin capabilities, `no-new-privileges`, 256 procesos y 1,7 GB como máximo. Sin secretos, sin base de datos y sin socket de Docker. |
| Landlock | Cada programa solo lee los lenguajes instalados y su propia carpeta. No puede leer `/etc`, `/proc`, el código del juez ni otra ejecución. |
| seccomp | No puede crear procesos, abrir conexiones, mandar señales ni reservar memoria fuera del control. |
| Límites | Tiempo y memoria del problema, 64 KB de salida, 64 hilos y 256 archivos. No puede escribir en disco. |
| Limpieza | Al acabar se matan sus procesos y se borra su carpeta. |

Al arrancar, el juez se ataca a sí mismo. Si alguna barrera falla, no corrige nada y la web dice «Corrección no disponible».

## Reglas

- **Cola:** 2 correcciones a la vez y 20 en espera. Cada usuario puede tener 2 en curso y hacer 12 por minuto.
- **Margen de arranque:** se suman 0,3 s al límite del problema, y 1,5 s en Java. Compilar Java va aparte, con 15 s como máximo.
- **Memoria:** JavaScript tiene 64 MB de más y Java 160 MB, porque el propio lenguaje los gasta.
- **Bucles:** tras dos casos con el tiempo o la memoria agotados, no se prueban los demás.
- **Casos ocultos:** si los ejemplos pasan y falla uno oculto, se dice solo eso. No se dice si fue por tiempo, memoria o error, porque también daría pistas.
- **SQL:** se corrige con SQLite en memoria, no con MySQL. La tabla sale del enunciado, por ejemplo `jugador(nick, elo)`, y cada línea de la entrada es una fila. También se puede escribir la entrada como `CREATE TABLE` e `INSERT`. Solo se admiten consultas `SELECT`.
- **HTML y CSS:** no dan un resultado que se pueda comparar, así que no tienen problemas ni partidas.

## Requisitos

Linux 5.13 o posterior con Landlock activo. Linux Mint 22 lo cumple.

## Versiones

Ubuntu 24.04 con Python 3.12, Node.js 18, Java 21, PHP 8.3 y SQLite 3.45.

## Cómo probarlo

`./kodelo.sh dev` y después `./kodelo.sh probar-juez`. Tiene que acabar en «90 de 90 pruebas bien».
