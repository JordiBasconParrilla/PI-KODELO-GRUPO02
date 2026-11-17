import { pool } from '../db/pool.js';

export async function emailDe(usuarioId) {
  const [filas] = await pool.query('SELECT email FROM usuario WHERE id = ?', [usuarioId]);
  return filas[0]?.email ?? null;
}

export async function contarRecientes(usuarioId, minutos) {
  const [filas] = await pool.query(
    'SELECT COUNT(*) AS total FROM hilo WHERE usuario_id = ? AND fecha >= NOW() - INTERVAL ? MINUTE',
    [usuarioId, minutos]
  );
  return Number(filas[0].total);
}

export async function crear(usuarioId, { nombre, consulta }) {
  const [resultado] = await pool.query(
    'INSERT INTO hilo (usuario_id, nombre, consulta) VALUES (?, ?, ?)',
    [usuarioId, nombre, consulta]
  );
  return resultado.insertId;
}

export async function delUsuario(usuarioId, limite = 50) {
  const [filas] = await pool.query(
    `SELECT id, nombre, consulta, fecha
       FROM hilo
      WHERE usuario_id = ?
      ORDER BY fecha DESC, id DESC
      LIMIT ?`,
    [usuarioId, limite]
  );
  return filas;
}
