# Análisis inicial del proyecto KODELO

**Fecha:** 19/10/2026 · **Origen:** revisión del repositorio `PROYECTO` (anteproyecto, investigación y prototipo web).

**Conclusión:** la idea y el análisis de requisitos son sólidos, pero el alcance es muy ambicioso para un proyecto individual, y el prototipo tiene fallos de lógica que conviene corregir antes de enseñarlo.

## Puntos fuertes

- Propuesta clara y diferenciada: duelos 1v1 por ELO con gamificación cosmética, justificada en el estado del arte.
- Requisitos separados por actor (Usuario, Sistema, Administrador), con identificadores y requisitos no funcionales medibles.
- Modelo de datos coherente: USUARIO, PROBLEMA, DUELO, ENTREGA, ITEM_TIENDA e INVENTARIO, con reglas de negocio sensatas.
- Prototipo vistoso, con modo claro/oscuro, flujo completo y un editor de práctica con resaltado y detección de errores propios.

## Fallos del prototipo antiguo ([`docs/prototipo-antiguo/KODELO-Ejemplo/js/app.js`](../prototipo-antiguo/KODELO-Ejemplo/js/app.js))

> El 21/10/2026 este prototipo se sustituyó por uno nuevo ([sesión 04](../../bitacora/prompts/2026-10-21-sesion-04.md)), que ya tiene en cuenta varios de estos puntos (Arena en oscuro, aviso al rendirse, tiempo empleado, equipar y desequipar, ranking por lenguaje). Quedan abiertos hasta que la lógica real esté en el servidor.

- [ ] La victoria por tiempo es aleatoria: ganas si el rival va por debajo del 80 %, aunque tu código esté vacío; el rival nunca pasa del 92 %.
- [ ] "Salir" durante un duelo no penaliza, mientras que "Rendirse" resta 14 ELO.
- [ ] El "Tiempo" del historial guarda el tiempo restante, no el empleado.
- [ ] Perder (o rendirse) suma 20 puntos.
- [ ] La tabla de ranking se construye con el propio historial del jugador (`1200 + delta`).
- [ ] Tienda: equipar marcos o fondos no hace nada, no se puede desequipar (RF-U.11) y los ítems gratis se añaden al inventario al pulsar "Equipar".
- [ ] El ELO es fijo (+18/−14) en vez de usar la fórmula de Elo con factor K.
- [ ] La arena arranca en modo claro, contra RNF-U.3 (oscuro por defecto).
- [ ] Menores: `$` en el balance ELO, color CSS inválido `--pink:#55283`, un `span` vacío en la cabecera, dos editores distintos, estilos inline, botones sin `aria-label`.

## Fallos de la documentación

- [ ] Dice "cinco herramientas" pero se analizan cuatro (TypeRacer solo aparece en la bibliografía).
- [ ] Faltan las cardinalidades "()" y el valor de "mínimo " en RNF-U.1; quedan notas "TIEMPO VARIABLE" y títulos "*.-"; la numeración salta de 4.1 a 4.3; "CodinGame" y "CodingGame" mezclados.
- [ ] Tecnologías sin decidir: "Node.js / Spring Boot", "Monaco / CodeMirror", Bootstrap.
- [ ] La investigación con Firebase no encaja con MySQL + WebSockets; además su código es vulnerable a XSS (`innerHTML`) y usa reglas en modo de prueba.
- [ ] La afirmación "ninguna plataforma ofrece duelos 1v1 con ELO" es arriesgada (existen proyectos como Codebattle).
- [ ] Node.js v20 dejó de tener soporte en abril de 2026: usar una LTS actual.

## Riesgos técnicos

- **Alcance:** definir un MVP (login, sala privada 1v1 por WebSocket, un lenguaje, juez con tests, ELO, historial). Tienda, administración y KODY con IA, como ampliaciones.
- **Sandbox:** valorar Judge0 o un pool de contenedores precalentados. Cada ejecución: sin red, sistema de archivos de solo lectura, usuario no root, límites de CPU/memoria/procesos y timeout.
- **Servidor autoritativo:** temporizador, validación y ganador se deciden en el servidor.
- **Juego limpio:** las pistas de KODY en modo competitivo desequilibran el duelo.

## Repositorio original

- Prototipo dentro de `ANTEPROYECTO/PRESENTACION/`; nombres con tildes que se corrompen al comprimir; `PROYECTO/readme.md` vacío.
- README con erratas, fecha de defensa incoherente y árbol de carpetas desactualizado.
- Sin `.gitignore`.

Estos puntos se resuelven en este repositorio nuevo (estructura `docs/` + `app/`) y se irán marcando en esta lista conforme se corrijan.
