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

export async function bloquearUsuario(conexion, usuarioId) {
  await conexion.query('SELECT id FROM usuario WHERE id = ? FOR UPDATE', [usuarioId]);
}

export async function guardarResuelta(conexion, usuarioId, problemaId) {
  const [[anterior]] = await conexion.query(
    'SELECT 1 AS existe FROM practica_resuelta WHERE usuario_id = ? AND problema_id = ? FOR UPDATE',
    [usuarioId, problemaId]
  );
  if (anterior) {
    return false;
  }
  await conexion.query('INSERT INTO practica_resuelta (usuario_id, problema_id) VALUES (?, ?)', [usuarioId, problemaId]);
  return true;
}

export async function sumarMonedas(conexion, usuarioId, cantidad) {
  await conexion.query('UPDATE usuario SET monedas = monedas + ? WHERE id = ?', [cantidad, usuarioId]);
}

export async function monedasDe(conexion, usuarioId) {
  const [[fila]] = await conexion.query('SELECT monedas FROM usuario WHERE id = ?', [usuarioId]);
  return fila.monedas;
}
