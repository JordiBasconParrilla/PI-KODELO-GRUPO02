-- KODELO — datos de ejemplo para desarrollo
-- La base de datos se puede reconstruir en cualquier momento con los mismos datos (./kodelo.sh reset-bd).

SET NAMES utf8mb4;

-- Contraseña de prueba de ambos usuarios: "kodelo123" (hash bcrypt de ejemplo, solo para desarrollo)
INSERT INTO usuario (nick, email, password_hash, bio, rol, elo, puntos) VALUES
  ('Kodeler_042', 'usuario@prueba.com', '$2b$10$z.KTiY23PFOZOik6DNS.z.GtANZhFxk.TLJV337IOMZcMvyxKlzEO', 'Jugador 1v1 | ELO 1200', 'JUGADOR', 1200, 1250),
  ('admin',       'admin@prueba.com',   '$2b$10$z.KTiY23PFOZOik6DNS.z.GtANZhFxk.TLJV337IOMZcMvyxKlzEO', 'Administrador', 'ADMIN', 1000, 0);

INSERT INTO problema (titulo, enunciado, dificultad, limite_tiempo_ms, limite_memoria_mb) VALUES
  ('Two Sum Express', 'Dado un array nums y un entero target, devuelve los índices de los dos números que suman target.', 'MEDIA', 2000, 256),
  ('Palíndromo Bajo Presión', 'Devuelve True si la cadena es palíndromo ignorando mayúsculas, espacios y signos.', 'FACIL', 1000, 128);

INSERT INTO caso_prueba (problema_id, entrada, salida_esperada, oculto) VALUES
  (1, '[2,7,11,15]\n9', '[0,1]', FALSE),
  (1, '[3,2,4]\n6',     '[1,2]', FALSE),
  (2, 'Anita lava la tina', 'True',  FALSE),
  (2, 'kodelo',             'False', FALSE);

INSERT INTO item_tienda (nombre, tipo, precio, imagen) VALUES
  ('Avatar Kody 2D', 'AVATAR', 0,   'assets/Kody-2d.png'),
  ('Avatar Retro',   'AVATAR', 200, 'assets/Kody.2d-2.jpg'),
  ('Kody HD',        'AVATAR', 250, 'assets/Kody.3d-2.jpg'),
  ('Avatar Kody 3D', 'AVATAR', 300, 'assets/Kody.3d.png'),
  ('Marco Neón',     'MARCO',  0,   'assets/logo-colores.png'),
  ('Marco Oro ELO',  'MARCO',  450, 'assets/logo-negro.png'),
  ('Banner Nombre',  'FONDO',  150, 'assets/nombre-negro.png'),
  ('Fondo Arena',    'FONDO',  350, 'assets/fondo_selector_modo.png');

INSERT INTO inventario (usuario_id, item_id, equipado) VALUES (1, 1, TRUE), (1, 5, TRUE);
