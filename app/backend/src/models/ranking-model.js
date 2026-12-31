import { pool } from '../db/pool.js';

const PARTICIPANTES = `
  WITH clasificacion AS (
    SELECT u.id,
           u.nick,
           ul.elo,
           RANK() OVER (ORDER BY ul.elo DESC) AS posicion,
           ROW_NUMBER() OVER (ORDER BY ul.elo DESC, u.nick) AS fila
      FROM usuario_lenguaje ul
      JOIN usuario u ON u.id = ul.usuario_id
     WHERE ul.lenguaje_id = ? AND u.rol = 'JUGADOR' AND u.estado = 'ACTIVO'
  )`;

export async function contarJugadores(lenguajeId) {
  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total
       FROM usuario_lenguaje ul
       JOIN usuario u ON u.id = ul.usuario_id
      WHERE ul.lenguaje_id = ? AND u.rol = 'JUGADOR' AND u.estado = 'ACTIVO'`,
    [lenguajeId]
  );
  return Number(total);
}

export async function clasificacion(lenguajeId, usuarioId, limite) {
  const [filas] = await pool.query(
    `${PARTICIPANTES}
     SELECT id, nick, elo, posicion, fila
       FROM clasificacion
      WHERE fila <= ?
         OR fila BETWEEN (SELECT fila FROM clasificacion WHERE id = ?) - 1
                     AND (SELECT fila FROM clasificacion WHERE id = ?) + 1
      ORDER BY fila`,
    [lenguajeId, limite, usuarioId, usuarioId]
  );
  return filas.map((f) => ({ ...f, elo: Number(f.elo), posicion: Number(f.posicion), fila: Number(f.fila) }));
}

export async function siguientePorEncima(lenguajeId, elo) {
  const [filas] = await pool.query(
    `SELECT u.nick, ul.elo
       FROM usuario_lenguaje ul
       JOIN usuario u ON u.id = ul.usuario_id
      WHERE ul.lenguaje_id = ? AND ul.elo > ? AND u.rol = 'JUGADOR' AND u.estado = 'ACTIVO'
      ORDER BY ul.elo ASC, u.nick
      LIMIT 1`,
    [lenguajeId, elo]
  );
  return filas[0] ?? null;
}

export async function resultadosEnLenguaje(lenguajeId, usuarioIds) {
  if (!usuarioIds.length) {
    return [];
  }
  const [filas] = await pool.query(
    `SELECT u.id AS usuarioId, (d.ganador_id <=> u.id) AS ganado
       FROM usuario u
       JOIN duelo d ON u.id IN (d.jugador1_id, d.jugador2_id)
       JOIN problema p ON p.id = d.problema_id
      WHERE u.id IN (?) AND d.estado = 'FINALIZADO' AND d.codigo_sala IS NULL AND p.lenguaje_id = ?
      ORDER BY d.fecha_fin DESC, d.id DESC`,
    [usuarioIds, lenguajeId]
  );
  return filas.map((f) => ({ usuarioId: f.usuarioId, ganado: Boolean(f.ganado) }));
}
