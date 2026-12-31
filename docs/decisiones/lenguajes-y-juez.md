# Lenguajes, emparejamiento y juez

**Decisión (21/10/2026):** el jugador elige el lenguaje del duelo y solo se le empareja con quien haya elegido el mismo. Lenguajes: **Python, JavaScript, Java, PHP, SQL, HTML y CSS**.

## Qué implica

- **ELO por lenguaje**: cada jugador tiene un ELO distinto en cada uno. El ranking se filtra por lenguaje.
- **Una cola de emparejamiento por lenguaje** en el servidor de WebSockets. Si una cola tiene poca gente (PHP, HTML), se amplía el rango de ELO o se ofrece una partida de práctica.
- **Sala privada:** quien la crea elige el lenguaje; quien entra con el código juega en ese. Es amistosa: no cambia el ELO.
- **Tres tipos de problema y de juez:**

| Tipo | Lenguajes | Cómo se corrige |
| --- | --- | --- |
| Algoritmos | Python, JavaScript, Java, PHP | El mismo problema; se ejecuta el código contra los casos de prueba en un contenedor aislado por lenguaje (Judge0 ya trae los cuatro) |
| Consultas | SQL | Contra una base de datos de solo lectura que se reinicia en cada envío; se compara el resultado |
| Maquetación | HTML, CSS | Un navegador sin interfaz en el servidor (por ejemplo, Playwright) comprueba estructura y estilos |

Cada ejecución, sin red, con sistema de archivos de solo lectura, usuario no root, límites de CPU, memoria y procesos, y *timeout* estricto.

> **Actualización (31/12/2026):** el juez corrige Python, JavaScript, Java, PHP y SQL en un solo servicio. HTML y CSS se quedan sin partidas. Ver [`juez.md`](juez.md).

## Alcance recomendado

Siete lenguajes con tres jueces es mucho más trabajo que uno. **MVP: Python y SQL** (un juez sencillo de cada tipo). El resto, como ampliación: la interfaz del prototipo ya los soporta todos.

## Base de datos

Tablas `lenguaje` y `usuario_lenguaje (usuario_id, lenguaje_id, elo)`; `problema` y `duelo` llevan `lenguaje_id`. Ver [`app/db/README.md`](../../app/db/README.md).
