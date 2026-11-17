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
