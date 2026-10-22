-- KODELO — esquema inicial (según el modelo E-R del anteproyecto)
-- Se ejecuta automáticamente la PRIMERA vez que arranca el contenedor de MySQL.
-- Si lo cambias, recrea la BD con:  ./kodelo.sh reset-bd

SET NAMES utf8mb4;

CREATE TABLE usuario (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nick            VARCHAR(30)  NOT NULL UNIQUE,
  email           VARCHAR(255) NOT NULL UNIQUE,
  password_hash   VARCHAR(255) NOT NULL,          -- bcrypt/argon2, nunca texto plano (RNF-S.1)
  bio             VARCHAR(280) NULL,
  rol             ENUM('JUGADOR','ADMIN') NOT NULL DEFAULT 'JUGADOR',
  elo             INT          NOT NULL DEFAULT 1000,
  puntos          INT UNSIGNED NOT NULL DEFAULT 0, -- UNSIGNED: el saldo nunca puede ser negativo
  bloqueado       BOOLEAN      NOT NULL DEFAULT FALSE,
  fecha_registro  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE problema (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  titulo          VARCHAR(120) NOT NULL,
  enunciado       TEXT         NOT NULL,
  dificultad      ENUM('FACIL','MEDIA','DIFICIL') NOT NULL,
  limite_tiempo_ms INT UNSIGNED NOT NULL DEFAULT 2000,
  limite_memoria_mb INT UNSIGNED NOT NULL DEFAULT 256,
  activo          BOOLEAN      NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

-- Casos de prueba de cada problema (los ocultos solo los ve el juez)
CREATE TABLE caso_prueba (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  problema_id     INT UNSIGNED NOT NULL,
  entrada         TEXT         NOT NULL,
  salida_esperada TEXT         NOT NULL,
  oculto          BOOLEAN      NOT NULL DEFAULT TRUE,
  FOREIGN KEY (problema_id) REFERENCES problema(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE duelo (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  problema_id     INT UNSIGNED NOT NULL,
  jugador1_id     INT UNSIGNED NOT NULL,
  jugador2_id     INT UNSIGNED NOT NULL,
  ganador_id      INT UNSIGNED NULL,
  estado          ENUM('EN_CURSO','FINALIZADO','CANCELADO') NOT NULL DEFAULT 'EN_CURSO',
  privado         BOOLEAN      NOT NULL DEFAULT FALSE,
  codigo_sala     VARCHAR(16)  NULL UNIQUE,
  inicio          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fin             DATETIME     NULL,
  FOREIGN KEY (problema_id) REFERENCES problema(id),
  FOREIGN KEY (jugador1_id) REFERENCES usuario(id),
  FOREIGN KEY (jugador2_id) REFERENCES usuario(id),
  FOREIGN KEY (ganador_id)  REFERENCES usuario(id),
  CHECK (jugador1_id <> jugador2_id)                -- dos usuarios distintos
) ENGINE=InnoDB;

CREATE TABLE entrega (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  duelo_id        INT UNSIGNED NOT NULL,
  usuario_id      INT UNSIGNED NOT NULL,
  lenguaje        ENUM('JAVA','PYTHON','SQL','HTML') NOT NULL,
  codigo          MEDIUMTEXT   NOT NULL,
  tiempo_ms       INT UNSIGNED NULL,
  memoria_kb      INT UNSIGNED NULL,
  porcentaje_ok   TINYINT UNSIGNED NOT NULL DEFAULT 0,
  fecha_envio     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (duelo_id)   REFERENCES duelo(id) ON DELETE CASCADE,
  FOREIGN KEY (usuario_id) REFERENCES usuario(id)
) ENGINE=InnoDB;

CREATE TABLE item_tienda (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre          VARCHAR(60)  NOT NULL,
  tipo            ENUM('AVATAR','MARCO','TEMA_EDITOR','FONDO') NOT NULL,
  precio          INT UNSIGNED NOT NULL DEFAULT 0,
  imagen          VARCHAR(255) NULL,
  disponible      BOOLEAN      NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

CREATE TABLE inventario (
  usuario_id      INT UNSIGNED NOT NULL,
  item_id         INT UNSIGNED NOT NULL,
  equipado        BOOLEAN      NOT NULL DEFAULT FALSE,
  fecha_adquisicion DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (usuario_id, item_id),                -- cada ítem se compra una sola vez
  FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE,
  FOREIGN KEY (item_id)    REFERENCES item_tienda(id)
) ENGINE=InnoDB;
