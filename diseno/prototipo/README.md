# Prototipo navegable

**Archivo:** [`kodelo-prototipo.html`](kodelo-prototipo.html), en esta misma carpeta (≈330 KB, un solo archivo con HTML, CSS y JavaScript sin framework).

Descárgalo y ábrelo con doble clic en Firefox o Chrome.

La web que sirve Nginx es una copia: `app/frontend/public/index.html`. Si cambias el prototipo, cópialo también allí (`cp diseno/prototipo/kodelo-prototipo.html app/frontend/public/index.html`) y se verá en <http://localhost:8080> con `./kodelo.sh dev`. Los datos son de ejemplo y el login acepta cualquier cosa.

## Menú lateral

**Inicio · Perfil · KODY · Tienda · Ranking · Historial · Práctica** y, en la sección *Administración*, **Gestión de problemas · Gestión de cuentas · Gestión de tienda**. Abajo, el interruptor de modo oscuro.

## Pantallas

| Pantalla | Qué tiene |
| --- | --- |
| Login / Registro | Pestañas para entrar o crear cuenta |
| Inicio | Cuadrícula con los **7 lenguajes** (Python, JavaScript, Java, PHP, SQL, HTML, CSS): tu ELO en cada uno y cuánta gente busca partida. Botón *Buscar rival de…*, crear sala privada y unirse con código |
| Sala de búsqueda | Emparejamiento por ELO dentro de la cola del lenguaje elegido; si hay poca gente, amplía el rango. Cuenta atrás antes del duelo |
| Sala privada | Código de 6 caracteres (sin 0/O ni 1/I), botones de copiar código y enlace, espera con efecto radar y caducidad a los 10 min. Solo el anfitrión pulsa *Empezar duelo*. Duelo **amistoso**: no cambia el ELO ni da monedas |
| Arena | Siempre oscura. Izquierda: enunciado + tarjeta **Ayudas de KODY** (3 por duelo: *Revisar mi código* y *Dame una pista*). Centro: editor **Monaco** con el archivo según el lenguaje (`solucion.py`, `Solucion.java`, `consulta.sql`…). En HTML y CSS, vista previa en directo. Derecha: progreso tuyo y del rival, lo que te juegas (ELO y monedas) y las ayudas gastadas por cada uno. Temporizador y *Rendirse* con confirmación |
| Resultado | Victoria o derrota, cambio de ELO, monedas y tiempo **empleado** |
| Práctica | Problemas por lenguaje y dificultad (11 de ejemplo), estado resuelto/intentado/nuevo, problema aleatorio. Editor sin tiempo ni rival, *Revisar* test por test con explicación del fallo, solución de referencia tras resolverlo o tras 3 intentos, +10 monedas la primera vez. Ayudas de KODY ilimitadas. Botones *← Problemas* y *Volver al menú* |
| KODY | Página propia: mensaje personalizado, rachas, **frase del día** (30 frases propias, la misma para todos, cambia a medianoche) y **chat** de dudas con preguntas sugeridas y respuestas con código |
| Perfil | Banner (el fondo equipado) con el avatar superpuesto, nombre, biografía, lenguaje favorito, cosméticos equipados, ELO por lenguaje y gráfica. **Editar perfil**: nombre (3–20 caracteres, único), biografía (120), lenguaje favorito y cambio de contraseña opcional |
| Tienda | Avatares, marcos y fondos con rareza y precio. Comprar, **equipar y desequipar**: el avatar y el marco se ven en toda la app y el fondo es la portada del perfil |
| Ranking | Por lenguaje, con buscador y tu fila resaltada |
| Historial | Duelos con lenguaje, rival, resultado y tiempo, con filtros |
| Gestión de problemas | Tabla de problemas con los lenguajes en que están disponibles |
| Gestión de cuentas | Resumen, tabla con filtros por rol y estado, ficha de cada cuenta (correo, rol, monedas con motivo obligatorio, enlace de nueva contraseña, verificar), **bloquear** (24 h, 7 días, 30 días o permanente, con motivo), eliminar escribiendo el nombre, y **registro de acciones**. No puedes cambiarte el rol ni bloquearte a ti mismo, y siempre queda al menos un admin |
| Gestión de tienda | Resumen de ventas, tabla con buscador y filtro, crear y editar con **vista previa en vivo**, imagen PNG/JPG/WebP de hasta 1 MB, interruptor visible/oculto, eliminar (si alguien lo compró, propone ocultarlo) |

## Decisiones que conviene recordar

- **El servidor manda:** temporizador, tests, ganador, ELO y el contador de ayudas los decide la API, nunca el navegador. El prototipo los simula y los comentarios del código indican qué endpoint los sustituirá.
- **Seguridad en la interfaz:** todo texto que escribe un usuario o un admin (chat, nombres de producto, biografía) se pinta como texto, nunca como HTML, para evitar XSS. Se probó con un nombre malicioso.
- **Juego limpio:** las ayudas de KODY se limitan a 3 por duelo y el rival ve cuántas has gastado. El chat no está disponible en duelos clasificatorios. Los espectadores no verían el código hasta que acabe el duelo.
- **MVP recomendado:** arrancar con Python y SQL (un tipo de juez sencillo de cada) y añadir el resto de lenguajes después; la interfaz ya los soporta todos.

## Corrige fallos del prototipo antiguo

El análisis inicial ([`docs/analisis/`](../../docs/analisis/2026-10-19-analisis-inicial.md)) señalaba fallos del prototipo `KODELO-Ejemplo`. En este se tuvieron en cuenta: la Arena se abre en oscuro, *Rendirse* avisa de la penalización, el resultado guarda el tiempo empleado, la tienda permite equipar y desequipar con efecto real y el ranking es por lenguaje.
