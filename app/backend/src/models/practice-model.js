import { pool } from '../db/pool.js';

export async function listar(usuarioId) {
  const [filas] = await pool.query(
    `SELECT p.id, p.titulo, p.dificultad, p.limite_tiempo_ms AS limiteTiempoMs,
            l.nombre AS lenguaje,
            (SELECT COUNT(*) FROM caso_prueba c WHERE c.problema_id = p.id) AS casos,
            pr.fecha AS resueltoEl
       FROM problema p
       JOIN lenguaje l ON l.id = p.lenguaje_id
       LEFT JOIN practica_resuelta pr ON pr.problema_id = p.id AND pr.usuario_id = ?
      WHERE p.activo = TRUE
      ORDER BY l.id, FIELD(p.dificultad, 'FACIL', 'MEDIA', 'DIFICIL'), p.titulo`,
    [usuarioId]
  );
  return filas.map((fila) => ({ ...fila, casos: Number(fila.casos), resuelto: fila.resueltoEl !== null }));
}
