import { pool } from '../db/pool.js';

const EXPR_ULTIMO = `(SELECT MAX(m.fecha) FROM hilo_mensaje m WHERE m.hilo_id = h.id)`;
const EXPR_ASUNTO = `(SELECT m.texto FROM hilo_mensaje m WHERE m.hilo_id = h.id ORDER BY m.fecha ASC, m.id ASC LIMIT 1)`;

export async function emailDe(usuarioId) {
  const [filas] = await pool.query('SELECT email FROM usuario WHERE id = ?', [usuarioId]);
  return filas[0]?.email ?? null;
}

export async function bloquearUsuario(conexion, usuarioId) {
  await conexion.query('SELECT id FROM usuario WHERE id = ? FOR UPDATE', [usuarioId]);
}

export async function contarHilosRecientes(conexion, usuarioId, minutos) {
  const [filas] = await conexion.query(
    'SELECT COUNT(*) AS total FROM hilo WHERE usuario_id = ? AND fecha >= NOW() - INTERVAL ? MINUTE',
    [usuarioId, minutos]
  );
  return Number(filas[0].total);
}

export async function contarMensajesJugador(conexion, usuarioId, minutos) {
  const [filas] = await conexion.query(
    `SELECT COUNT(*) AS total
       FROM hilo_mensaje m
       JOIN hilo h ON h.id = m.hilo_id
      WHERE h.usuario_id = ? AND m.autor_tipo = 'JUGADOR' AND m.fecha >= NOW() - INTERVAL ? MINUTE`,
    [usuarioId, minutos]
  );
  return Number(filas[0].total);
}

export async function crearHilo(conexion, usuarioId, { nombre, consulta }) {
  const [resultado] = await conexion.query(
    `INSERT INTO hilo (usuario_id, nombre, consulta, estado, esperando_desde, sin_leer)
     VALUES (?, ?, ?, 'ABIERTO', NOW(), 0)`,
    [usuarioId, nombre, consulta]
  );
  return resultado.insertId;
}

export async function insertarMensaje(conexion, hiloId, { autorTipo, autorId, texto }) {
  const [resultado] = await conexion.query(
    'INSERT INTO hilo_mensaje (hilo_id, autor_tipo, autor_id, texto) VALUES (?, ?, ?, ?)',
    [hiloId, autorTipo, autorId, texto]
  );
  return resultado.insertId;
}

export async function bloquearHilo(conexion, hiloId) {
  const [filas] = await conexion.query(
    `SELECT h.id, h.usuario_id, h.nombre, h.estado, h.esperando_desde, u.nick
       FROM hilo h
       JOIN usuario u ON u.id = h.usuario_id
      WHERE h.id = ?
      FOR UPDATE`,
    [hiloId]
  );
  return filas[0] ?? null;
}

export async function ultimoAutor(conexion, hiloId) {
  const [filas] = await conexion.query(
    'SELECT autor_tipo FROM hilo_mensaje WHERE hilo_id = ? ORDER BY fecha DESC, id DESC LIMIT 1',
    [hiloId]
  );
  return filas[0]?.autor_tipo ?? null;
}

export async function marcarAbiertoJugador(conexion, hiloId) {
  await conexion.query(
    `UPDATE hilo
        SET estado = 'ABIERTO', esperando_desde = COALESCE(esperando_desde, NOW())
      WHERE id = ?`,
    [hiloId]
  );
}

export async function marcarRespondido(conexion, hiloId) {
  await conexion.query(
    `UPDATE hilo SET estado = 'RESPONDIDO', esperando_desde = NULL, sin_leer = 1 WHERE id = ?`,
    [hiloId]
  );
}

export async function cambiarEstado(conexion, hiloId, estado) {
  await conexion.query(
    `UPDATE hilo
        SET estado = ?, esperando_desde = IF(? = 'ABIERTO', NOW(), NULL)
      WHERE id = ?`,
    [estado, estado, hiloId]
  );
}

export async function hiloDelUsuario(usuarioId, hiloId) {
  const [filas] = await pool.query(
    `SELECT h.id, h.nombre, h.estado, h.sin_leer, h.fecha, ${EXPR_ULTIMO} AS ultimoMensajeEn, ${EXPR_ASUNTO} AS asunto
       FROM hilo h
      WHERE h.id = ? AND h.usuario_id = ?`,
    [hiloId, usuarioId]
  );
  return filas[0] ?? null;
}

export async function listaDelUsuario(usuarioId, limite = 50) {
  const [filas] = await pool.query(
    `SELECT h.id, h.nombre, h.estado, h.sin_leer AS sinLeer, h.fecha, ${EXPR_ULTIMO} AS ultimoMensajeEn, ${EXPR_ASUNTO} AS asunto
       FROM hilo h
      WHERE h.usuario_id = ?
      ORDER BY ultimoMensajeEn DESC, h.id DESC
      LIMIT ?`,
    [usuarioId, limite]
  );
  return filas;
}

export async function mensajesDe(hiloId) {
  const [filas] = await pool.query(
    `SELECT m.id, m.autor_tipo AS autorTipo, m.texto, m.fecha, u.nick AS nickAutor
       FROM hilo_mensaje m
       LEFT JOIN usuario u ON u.id = m.autor_id
      WHERE m.hilo_id = ?
      ORDER BY m.fecha ASC, m.id ASC`,
    [hiloId]
  );
  return filas;
}

export async function marcarLeido(usuarioId, hiloId) {
  const [resultado] = await pool.query(
    'UPDATE hilo SET sin_leer = 0 WHERE id = ? AND usuario_id = ?',
    [hiloId, usuarioId]
  );
  return resultado.affectedRows;
}

export async function sinLeerDelUsuario(usuarioId) {
  const [filas] = await pool.query(
    'SELECT COUNT(*) AS total FROM hilo WHERE usuario_id = ? AND sin_leer = 1',
    [usuarioId]
  );
  return Number(filas[0].total);
}

export async function sinResponder() {
  const [filas] = await pool.query("SELECT COUNT(*) AS total FROM hilo WHERE estado = 'ABIERTO'");
  return Number(filas[0].total);
}

export async function contadoresPorEstado() {
  const [filas] = await pool.query('SELECT estado, COUNT(*) AS total FROM hilo GROUP BY estado');
  const contadores = { ABIERTO: 0, RESPONDIDO: 0, CERRADO: 0 };
  for (const fila of filas) contadores[fila.estado] = Number(fila.total);
  return contadores;
}

export async function listarEquipo({ estado, texto, limite }) {
  const condiciones = [];
  const valores = [];
  if (estado) {
    condiciones.push('h.estado = ?');
    valores.push(estado);
  }
  if (texto) {
    const patron = `%${texto.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    condiciones.push('(h.nombre LIKE ? OR h.consulta LIKE ? OR u.nick LIKE ?)');
    valores.push(patron, patron, patron);
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const [filas] = await pool.query(
    `SELECT h.id, h.nombre, h.estado, h.esperando_desde AS esperandoDesde, h.sin_leer AS sinLeer,
            u.nick AS jugador, ${EXPR_ULTIMO} AS ultimoMensajeEn,
            TIMESTAMPDIFF(MINUTE, h.esperando_desde, NOW()) AS minutosEspera,
            (SELECT m.texto FROM hilo_mensaje m WHERE m.hilo_id = h.id ORDER BY m.fecha DESC, m.id DESC LIMIT 1) AS ultimoTexto
       FROM hilo h
       JOIN usuario u ON u.id = h.usuario_id
       ${where}
      ORDER BY CASE WHEN h.estado = 'ABIERTO' THEN 0 ELSE 1 END,
               CASE WHEN h.estado = 'ABIERTO' THEN h.esperando_desde END ASC,
               ultimoMensajeEn DESC,
               h.id DESC
      LIMIT ?`,
    [...valores, limite]
  );
  return filas;
}

export async function detalleEquipo(hiloId) {
  const [filas] = await pool.query(
    `SELECT h.id, h.nombre, h.estado, h.esperando_desde AS esperandoDesde, h.sin_leer AS sinLeer,
            h.fecha, u.nick AS jugador, u.email
       FROM hilo h
       JOIN usuario u ON u.id = h.usuario_id
      WHERE h.id = ?`,
    [hiloId]
  );
  return filas[0] ?? null;
}

export async function masEsperando() {
  const [filas] = await pool.query(
    `SELECT h.id, h.nombre, u.nick AS jugador,
            TIMESTAMPDIFF(MINUTE, h.esperando_desde, NOW()) AS minutosEspera,
            (SELECT m.texto FROM hilo_mensaje m WHERE m.hilo_id = h.id ORDER BY m.fecha ASC, m.id ASC LIMIT 1) AS primerTexto
       FROM hilo h
       JOIN usuario u ON u.id = h.usuario_id
      WHERE h.estado = 'ABIERTO'
      ORDER BY h.esperando_desde ASC, h.id ASC
      LIMIT 1`
  );
  return filas[0] ?? null;
}
