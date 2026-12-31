SET NAMES utf8mb4;

INSERT INTO lenguaje (id, nombre) VALUES
  (1, 'Python'), (2, 'JavaScript'), (3, 'Java'), (4, 'PHP'), (5, 'SQL'), (6, 'HTML'), (7, 'CSS');

INSERT INTO problema (id, lenguaje_id, titulo, enunciado, dificultad, limite_tiempo_ms, limite_memoria_mb) VALUES
  (1, 1, 'Two Sum Express', 'Se recibe en la primera línea una lista de enteros separados por espacios y en la segunda un entero objetivo. Escribe los índices de los dos números que suman el objetivo, separados por un espacio.', 'MEDIA', 2000, 256),
  (2, 1, 'Palíndromo bajo presión', 'Se recibe una frase. Escribe True si es un palíndromo ignorando mayúsculas, espacios y signos, o False si no lo es.', 'FACIL', 1000, 128),
  (3, 2, 'FizzBuzz relámpago', 'Se recibe un entero n. Escribe los números del 1 al n, uno por línea, cambiando los múltiplos de 3 por Fizz, los de 5 por Buzz y los de ambos por FizzBuzz.', 'FACIL', 1000, 128),
  (4, 3, 'Suma de dígitos', 'Se recibe un entero positivo. Escribe la suma de sus dígitos.', 'FACIL', 2000, 256),
  (5, 5, 'Jugadores de élite', 'Dada la tabla jugador(nick, elo), escribe una consulta que devuelva el nick de los jugadores con más de 1200 de ELO, ordenados de mayor a menor ELO.', 'MEDIA', 2000, 128),
  (6, 4, 'Invertir palabras', 'Se recibe una frase. Escribe las mismas palabras en orden inverso, separadas por un espacio.', 'FACIL', 1000, 128);

INSERT INTO caso_prueba (problema_id, entrada, salida_esperada, oculto) VALUES
  (1, '2 7 11 15\n9', '0 1', FALSE),
  (1, '3 2 4\n6', '1 2', TRUE),
  (1, '1 5 9 13\n22', '2 3', TRUE),
  (2, 'Anita lava la tina', 'True', FALSE),
  (2, 'KODELO', 'False', TRUE),
  (3, '3', '1\n2\nFizz', FALSE),
  (3, '15', '1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz', TRUE),
  (4, '1234', '10', FALSE),
  (4, '9', '9', TRUE),
  (5, 'ana 1300\nluis 1100\neva 1250', 'ana\neva', FALSE),
  (6, 'hola mundo', 'mundo hola', FALSE),
  (6, 'el duelo empieza ya', 'ya empieza duelo el', TRUE);

INSERT INTO item_tienda (id, nombre, tipo, precio, imagen, descripcion, rareza, activo) VALUES
  (1, 'KODY clásico',         'AVATAR',      0,    'img/tienda/kody-clasico.svg',    'El KODY de siempre, listo para el duelo', 'COMUN',      TRUE),
  (2, 'KODY neón',            'AVATAR',      300,  'img/tienda/kody-neon.svg',       'KODY con brillo de neón índigo',          'RARO',       TRUE),
  (3, 'Marco índigo',         'MARCO',       150,  'img/tienda/marco-indigo.svg',    'Marco con el color de KODELO',            'COMUN',      TRUE),
  (4, 'Marco dorado',         'MARCO',       800,  'img/tienda/marco-dorado.svg',    'Solo para quien gana a menudo',           'EPICO',      TRUE),
  (5, 'Tema Medianoche',      'TEMA_EDITOR', 400,  'img/tienda/tema-medianoche.svg', 'Editor en azul noche, suave para la vista','RARO',      TRUE),
  (6, 'Tema Terminal retro',  'TEMA_EDITOR', 650,  'img/tienda/tema-retro.svg',      'Verde sobre negro, como en los 80',       'EPICO',      TRUE),
  (7, 'Fondo cuadrícula',     'FONDO',       100,  'img/tienda/fondo-cuadricula.svg','Cuadrícula discreta para el perfil',      'COMUN',      TRUE),
  (8, 'Fondo constelación',   'FONDO',       1500, 'img/tienda/fondo-constelacion.svg','Un cielo de estrellas detrás de tu nick','LEGENDARIO', TRUE),
  (9, 'Marco Halloween 2026', 'MARCO',       200,  'img/tienda/marco-halloween.svg', 'Edición limitada de octubre',             'RARO',       FALSE);

INSERT INTO frase (texto, dia_del_anio) VALUES
  ('Primero haz que funcione. Luego, que sea bonito.', 1),
  ('Un bug encontrado hoy es un duelo ganado mañana.', 316),
  ('Lee el enunciado dos veces y programa una.', 317),
  ('Los casos ocultos también cuentan. Piensa en los bordes.', 318),
  ('Perder un duelo también suma: aprendes cómo lo resolvió tu rival.', 319),
  ('Nombres claros, funciones cortas, menos sustos.', 320),
  ('Si el código te da miedo, escribe un test.', 321),
  ('Hoy toca practicar: el ELO se gana entrenando.', 322);
