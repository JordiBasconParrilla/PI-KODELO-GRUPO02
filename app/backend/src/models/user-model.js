import { pool } from '../db/pool.js';

export async function buscarParaLogin(identificador) {
  const [filas] = await pool.query(
    `SELECT id, nick, password_hash, rol, estado, bloqueado_hasta, motivo_bloqueo
       FROM usuario
      WHERE email = ? OR nick = ?`,
    [identificador.toLowerCase(), identificador]
  );
  return filas[0] ?? null;
}

export async function buscarDuplicado(nick, email) {
  const [filas] = await pool.query(
    'SELECT nick, email FROM usuario WHERE nick = ? OR email = ? LIMIT 1',
    [nick, email]
  );
  return filas[0] ?? null;
}

export async function crear(conexion, { nick, email, passwordHash }) {
  const [resultado] = await conexion.query(
    'INSERT INTO usuario (nick, email, password_hash) VALUES (?, ?, ?)',
    [nick, email, passwordHash]
  );
  return resultado.insertId;
}

export async function crearEloPorLenguaje(conexion, usuarioId) {
  await conexion.query(
    'INSERT INTO usuario_lenguaje (usuario_id, lenguaje_id) SELECT ?, id FROM lenguaje',
    [usuarioId]
  );
}

export async function darAvatarInicial(conexion, usuarioId) {
  await conexion.query(
    `INSERT INTO inventario (usuario_id, item_id, equipado)
     SELECT ?, id, TRUE FROM item_tienda
      WHERE tipo = 'AVATAR' AND precio = 0 AND activo = TRUE
      ORDER BY id
      LIMIT 1`,
    [usuarioId]
  );
}

export async function desbloquear(id) {
  await pool.query(
    `UPDATE usuario
        SET estado = 'ACTIVO', bloqueado_hasta = NULL, motivo_bloqueo = NULL
      WHERE id = ?`,
    [id]
  );
}

export async function buscarPerfil(id) {
  const [filas] = await pool.query(
    `SELECT u.id, u.nick, u.bio, u.rol, u.elo, u.monedas, u.fecha_registro,
            (SELECT l.nombre FROM lenguaje l WHERE l.id = u.lenguaje_favorito_id) AS lenguajeFavorito,
            (SELECT i.imagen
               FROM inventario inv
               JOIN item_tienda i ON i.id = inv.item_id
              WHERE inv.usuario_id = u.id AND inv.equipado = TRUE AND i.tipo = 'AVATAR'
              LIMIT 1) AS avatar,
            (SELECT COUNT(*) FROM duelo d
              WHERE d.estado = 'FINALIZADO' AND d.codigo_sala IS NULL AND u.id IN (d.jugador1_id, d.jugador2_id)) AS duelos,
            (SELECT COUNT(*) FROM duelo d
              WHERE d.estado = 'FINALIZADO' AND d.codigo_sala IS NULL AND d.ganador_id = u.id) AS victorias
       FROM usuario u
      WHERE u.id = ?`,
    [id]
  );
  return filas[0] ?? null;
}

export async function estadisticasPorLenguaje(id) {
  const [filas] = await pool.query(
    `SELECT l.nombre AS lenguaje,
            ul.elo,
            (SELECT COUNT(*) + 1
               FROM usuario_lenguaje otro
               JOIN usuario u ON u.id = otro.usuario_id
              WHERE otro.lenguaje_id = ul.lenguaje_id AND u.rol = 'JUGADOR' AND u.estado = 'ACTIVO' AND otro.elo > ul.elo) AS posicion,
            (SELECT COUNT(*)
               FROM usuario_lenguaje otro
               JOIN usuario u ON u.id = otro.usuario_id
              WHERE otro.lenguaje_id = ul.lenguaje_id AND u.rol = 'JUGADOR' AND u.estado = 'ACTIVO') AS jugadores,
            (SELECT COALESCE(SUM(IF(d.jugador1_id = ul.usuario_id, d.elo_cambio_jugador1, d.elo_cambio_jugador2)), 0)
               FROM duelo d
               JOIN problema p ON p.id = d.problema_id
              WHERE p.lenguaje_id = ul.lenguaje_id
                AND d.estado = 'FINALIZADO'
                AND d.codigo_sala IS NULL
                AND ul.usuario_id IN (d.jugador1_id, d.jugador2_id)
                AND d.fecha_fin >= NOW() - INTERVAL 7 DAY) AS eloSemana
       FROM usuario_lenguaje ul
       JOIN lenguaje l ON l.id = ul.lenguaje_id
      WHERE ul.usuario_id = ?
      ORDER BY l.id`,
    [id]
  );
  return filas.map((fila) => ({ ...fila, eloSemana: Number(fila.eloSemana) }));
}

export async function duelosPorLenguaje(id) {
  const [filas] = await pool.query(
    `SELECT l.nombre AS lenguaje,
            IF(d.jugador1_id = ?, d.elo_cambio_jugador1, d.elo_cambio_jugador2) AS cambio,
            IF(d.ganador_id IS NULL, 'empate', IF(d.ganador_id = ?, 'victoria', 'derrota')) AS resultado,
            TIMESTAMPDIFF(SECOND, d.fecha_inicio, d.fecha_fin) AS segundos
       FROM duelo d
       JOIN problema p ON p.id = d.problema_id
       JOIN lenguaje l ON l.id = p.lenguaje_id
      WHERE d.estado = 'FINALIZADO' AND d.codigo_sala IS NULL AND ? IN (d.jugador1_id, d.jugador2_id)
      ORDER BY d.fecha_fin DESC, d.id DESC`,
    [id, id, id]
  );
  return filas.map((fila) => ({
    lenguaje: fila.lenguaje,
    cambio: Number(fila.cambio ?? 0),
    resultado: fila.resultado,
    segundos: Number(fila.segundos ?? 0),
  }));
}

export async function actualizarPerfil(id, { nick, bio, lenguajeFavoritoId }) {
  await pool.query(
    'UPDATE usuario SET nick = ?, bio = ?, lenguaje_favorito_id = ? WHERE id = ?',
    [nick, bio, lenguajeFavoritoId, id]
  );
}

export async function buscarLenguaje(nombre) {
  const [filas] = await pool.query('SELECT id, nombre FROM lenguaje WHERE nombre = ?', [nombre]);
  return filas[0] ?? null;
}

export async function nickEnUso(nick, id) {
  const [filas] = await pool.query('SELECT 1 FROM usuario WHERE nick = ? AND id <> ?', [nick, id]);
  return filas.length > 0;
}

export async function ultimosGanadores(id, limite = 20) {
  const [filas] = await pool.query(
    `SELECT ganador_id AS ganadorId
       FROM duelo
      WHERE estado = 'FINALIZADO' AND codigo_sala IS NULL AND ? IN (jugador1_id, jugador2_id)
      ORDER BY fecha_fin DESC, id DESC
      LIMIT ?`,
    [id, limite]
  );
  return filas;
}

export async function duelosFinalizados(id) {
  const [filas] = await pool.query(
    `SELECT d.id,
            l.nombre AS lenguaje,
            p.titulo,
            rival.nick AS rivalNick,
            rul.elo AS rivalElo,
            IF(d.jugador1_id = ?, d.elo_cambio_jugador1, d.elo_cambio_jugador2) AS cambio,
            IF(d.ganador_id IS NULL, 'empate', IF(d.ganador_id = ?, 'victoria', 'derrota')) AS resultado,
            (d.codigo_sala IS NOT NULL) AS amistoso,
            d.fecha_fin AS fechaFin,
            TIMESTAMPDIFF(SECOND, d.fecha_inicio, d.fecha_fin) AS duracionSegundos,
            (SELECT COUNT(*) FROM entrega e WHERE e.duelo_id = d.id AND e.usuario_id = ?) AS envios,
            (SELECT e.porcentaje_tests FROM entrega e
              WHERE e.duelo_id = d.id AND e.usuario_id = ?
              ORDER BY e.porcentaje_tests DESC, e.fecha_envio ASC, e.id ASC LIMIT 1) AS mejorPorcentaje,
            (SELECT TIMESTAMPDIFF(SECOND, d.fecha_inicio, e.fecha_envio) FROM entrega e
              WHERE e.duelo_id = d.id AND e.usuario_id = ?
              ORDER BY e.porcentaje_tests DESC, e.fecha_envio ASC, e.id ASC LIMIT 1) AS segundos
       FROM duelo d
       JOIN problema p ON p.id = d.problema_id
       JOIN lenguaje l ON l.id = p.lenguaje_id
       JOIN usuario rival ON rival.id = IF(d.jugador1_id = ?, d.jugador2_id, d.jugador1_id)
       JOIN usuario_lenguaje rul ON rul.usuario_id = rival.id AND rul.lenguaje_id = p.lenguaje_id
      WHERE d.estado = 'FINALIZADO' AND ? IN (d.jugador1_id, d.jugador2_id)
      ORDER BY d.fecha_fin DESC, d.id DESC`,
    [id, id, id, id, id, id, id]
  );
  return filas.map((fila) => ({
    id: fila.id,
    lenguaje: fila.lenguaje,
    titulo: fila.titulo,
    rival: { nick: fila.rivalNick, elo: Number(fila.rivalElo) },
    cambio: Number(fila.cambio ?? 0),
    resultado: fila.resultado,
    amistoso: Boolean(fila.amistoso),
    fechaFin: fila.fechaFin,
    duracionSegundos: Number(fila.duracionSegundos ?? 0),
    envios: Number(fila.envios),
    mejorPorcentaje: fila.mejorPorcentaje === null ? null : Number(fila.mejorPorcentaje),
    segundos: fila.segundos === null ? null : Number(fila.segundos),
  }));
}

export async function codigoPropio(dueloId, usuarioId) {
  const [filas] = await pool.query(
    `SELECT e.codigo
       FROM entrega e
      WHERE e.duelo_id = ? AND e.usuario_id = ?
      ORDER BY e.porcentaje_tests DESC, e.fecha_envio ASC, e.id ASC
      LIMIT 1`,
    [dueloId, usuarioId]
  );
  return filas[0]?.codigo ?? null;
}

export async function marcaDelRival(dueloId, usuarioId) {
  const [filas] = await pool.query(
    `SELECT TIMESTAMPDIFF(SECOND, d.fecha_inicio, e.fecha_envio) AS segundos, e.porcentaje_tests AS mejorPorcentaje
       FROM entrega e
       JOIN duelo d ON d.id = e.duelo_id
      WHERE d.id = ?
        AND ? IN (d.jugador1_id, d.jugador2_id)
        AND e.usuario_id = IF(d.jugador1_id = ?, d.jugador2_id, d.jugador1_id)
      ORDER BY e.porcentaje_tests DESC, e.fecha_envio ASC, e.id ASC
      LIMIT 1`,
    [dueloId, usuarioId, usuarioId]
  );
  return filas[0] ?? { segundos: null, mejorPorcentaje: null };
}
