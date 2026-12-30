import { pool } from './pool.js';

const MIGRACIONES = [
  {
    nombre: 'usuario.lenguaje_favorito_id',
    aplicada: async () => {
      const [filas] = await pool.query(
        `SELECT 1 FROM information_schema.COLUMNS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'usuario' AND COLUMN_NAME = 'lenguaje_favorito_id'`
      );
      return filas.length > 0;
    },
    aplicar: async () => {
      await pool.query(
        `ALTER TABLE usuario
           ADD COLUMN lenguaje_favorito_id TINYINT UNSIGNED NULL AFTER bio,
           ADD CONSTRAINT fk_usuario_lenguaje_favorito FOREIGN KEY (lenguaje_favorito_id)
               REFERENCES lenguaje(id) ON DELETE SET NULL ON UPDATE CASCADE`
      );
    },
  },
  {
    nombre: 'tabla hilo',
    aplicada: async () => {
      const [filas] = await pool.query(
        `SELECT 1 FROM information_schema.TABLES
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hilo'`
      );
      return filas.length > 0;
    },
    aplicar: async () => {
      await pool.query(
        `CREATE TABLE hilo (
           id         INT UNSIGNED  NOT NULL AUTO_INCREMENT,
           usuario_id INT UNSIGNED  NOT NULL,
           nombre     VARCHAR(60)   NOT NULL,
           consulta   VARCHAR(1000) NOT NULL,
           fecha      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
           CONSTRAINT pk_hilo PRIMARY KEY (id),
           CONSTRAINT fk_hilo_usuario FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE CASCADE ON UPDATE CASCADE,
           CONSTRAINT ck_hilo_nombre CHECK (CHAR_LENGTH(nombre) BETWEEN 2 AND 60),
           CONSTRAINT ck_hilo_consulta CHECK (CHAR_LENGTH(consulta) BETWEEN 10 AND 1000),
           INDEX idx_hilo_usuario_fecha (usuario_id, fecha)
         ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`
      );
    },
  },
  {
    nombre: 'tabla hilo_mensaje',
    aplicada: async () => {
      const [filas] = await pool.query(
        `SELECT 1 FROM information_schema.TABLES
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hilo_mensaje'`
      );
      return filas.length > 0;
    },
    aplicar: async () => {
      await pool.query(
        `CREATE TABLE hilo_mensaje (
           id          INT UNSIGNED  NOT NULL AUTO_INCREMENT,
           hilo_id     INT UNSIGNED  NOT NULL,
           autor_tipo  ENUM('JUGADOR','EQUIPO') NOT NULL,
           autor_id    INT UNSIGNED  NULL,
           texto       VARCHAR(1000) NOT NULL,
           fecha       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
           CONSTRAINT pk_hilo_mensaje PRIMARY KEY (id),
           CONSTRAINT fk_hilo_mensaje_hilo FOREIGN KEY (hilo_id) REFERENCES hilo(id) ON DELETE CASCADE ON UPDATE CASCADE,
           CONSTRAINT fk_hilo_mensaje_autor FOREIGN KEY (autor_id) REFERENCES usuario(id) ON DELETE SET NULL ON UPDATE CASCADE,
           CONSTRAINT ck_hilo_mensaje_texto CHECK (CHAR_LENGTH(texto) BETWEEN 1 AND 1000),
           INDEX idx_hilo_mensaje_hilo_fecha (hilo_id, fecha)
         ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`
      );
    },
  },
  {
    nombre: 'primer mensaje de los hilos existentes',
    aplicada: async () => {
      const [filas] = await pool.query(
        `SELECT 1 FROM hilo h
          WHERE NOT EXISTS (SELECT 1 FROM hilo_mensaje m WHERE m.hilo_id = h.id)
          LIMIT 1`
      );
      return filas.length === 0;
    },
    aplicar: async () => {
      await pool.query(
        `INSERT INTO hilo_mensaje (hilo_id, autor_tipo, autor_id, texto, fecha)
         SELECT h.id, 'JUGADOR', h.usuario_id, h.consulta, h.fecha
           FROM hilo h
          WHERE NOT EXISTS (SELECT 1 FROM hilo_mensaje m WHERE m.hilo_id = h.id)`
      );
    },
  },
  {
    nombre: 'estado y espera en hilo',
    aplicada: async () => {
      const [filas] = await pool.query(
        `SELECT 1 FROM information_schema.COLUMNS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hilo' AND COLUMN_NAME = 'estado'`
      );
      return filas.length > 0;
    },
    aplicar: async () => {
      await pool.query(
        `ALTER TABLE hilo
           ADD COLUMN estado ENUM('ABIERTO','RESPONDIDO','CERRADO') NOT NULL DEFAULT 'ABIERTO' AFTER fecha,
           ADD COLUMN esperando_desde DATETIME NULL AFTER estado,
           ADD COLUMN sin_leer TINYINT(1) NOT NULL DEFAULT 0 AFTER esperando_desde,
           ADD INDEX idx_hilo_estado_espera (estado, esperando_desde)`
      );
    },
  },
  {
    nombre: 'espera desde en hilos abiertos',
    aplicada: async () => {
      const [filas] = await pool.query(
        `SELECT 1 FROM hilo WHERE estado = 'ABIERTO' AND esperando_desde IS NULL LIMIT 1`
      );
      return filas.length === 0;
    },
    aplicar: async () => {
      await pool.query(
        `UPDATE hilo SET esperando_desde = fecha WHERE estado = 'ABIERTO' AND esperando_desde IS NULL`
      );
    },
  },
];

export async function actualizarEsquema() {
  const aplicadas = [];
  for (const migracion of MIGRACIONES) {
    if (!(await migracion.aplicada())) {
      await migracion.aplicar();
      aplicadas.push(migracion.nombre);
    }
  }
  return aplicadas;
}
