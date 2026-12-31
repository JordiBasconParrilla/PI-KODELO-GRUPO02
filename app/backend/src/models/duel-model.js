import { enTransaccion, pool, sinInterbloqueo } from '../db/pool.js';
import { nuevoElo } from '../services/elo-service.js';

export async function jugadores(ids, lenguaje) {
  const [filas] = await pool.query(
    `SELECT u.id, u.nick, COALESCE(ul.elo, 1000) AS elo,
            (u.estado = 'BLOQUEADO' AND (u.bloqueado_hasta IS NULL OR u.bloqueado_hasta > NOW())) AS bloqueado,
            (SELECT ROUND(100 * AVG(d.ganador_id <=> u.id))
               FROM duelo d
               JOIN problema p ON p.id = d.problema_id
              WHERE p.lenguaje_id = l.id AND d.estado = 'FINALIZADO' AND d.codigo_sala IS NULL
                AND u.id IN (d.jugador1_id, d.jugador2_id)) AS victorias
       FROM usuario u
       JOIN lenguaje l ON l.nombre = ?
       LEFT JOIN usuario_lenguaje ul ON ul.usuario_id = u.id AND ul.lenguaje_id = l.id
      WHERE u.id IN (?)`,
    [lenguaje, ids]
  );
  return new Map(filas.map((f) => [f.id, {
    ...f,
    elo: Number(f.elo),
    bloqueado: Boolean(f.bloqueado),
    victorias: f.victorias === null ? null : Number(f.victorias),
  }]));
}

export async function sinPermiso(ids) {
  if (!ids.length) {
    return [];
  }
  const [filas] = await pool.query(
    `SELECT id FROM usuario
      WHERE id IN (?) AND NOT (estado = 'BLOQUEADO' AND (bloqueado_hasta IS NULL OR bloqueado_hasta > NOW()))`,
    [ids]
  );
  const permitidos = new Set(filas.map((f) => f.id));
  return ids.filter((id) => !permitidos.has(id));
}

export async function elegirProblema(lenguaje, ids, anterior) {
  const [filas] = await pool.query(
    `SELECT p.id
       FROM problema p
       JOIN lenguaje l ON l.id = p.lenguaje_id
      WHERE p.activo = TRUE AND l.nombre = ?
      ORDER BY (p.id = ?),
               (SELECT COUNT(*) FROM practica_resuelta pr WHERE pr.problema_id = p.id AND pr.usuario_id IN (?)),
               RAND()
      LIMIT 1`,
    [lenguaje, anterior ?? 0, ids]
  );
  return filas[0]?.id ?? null;
}

export async function codigoUsado(codigo) {
  const [filas] = await pool.query('SELECT 1 FROM duelo WHERE codigo_sala = ?', [codigo]);
  return filas.length > 0;
}

export async function crear(problemaId, [jugador1, jugador2], codigoSala) {
  const [resultado] = await sinInterbloqueo(() => pool.query(
    'INSERT INTO duelo (problema_id, jugador1_id, jugador2_id, codigo_sala) VALUES (?, ?, ?, ?)',
    [problemaId, jugador1, jugador2, codigoSala]
  ));
  return resultado.insertId;
}

export async function guardarEntrega(dueloId, usuarioId, codigo) {
  const [resultado] = await sinInterbloqueo(() => pool.query('INSERT INTO entrega (duelo_id, usuario_id, codigo) VALUES (?, ?, ?)', [dueloId, usuarioId, codigo]));
  return resultado.insertId;
}

export async function puntuarEntrega(id, { porcentaje, tiempoMs, memoriaKb }) {
  await sinInterbloqueo(() => pool.query('UPDATE entrega SET porcentaje_tests = ?, tiempo_ms = ?, memoria_kb = ? WHERE id = ?', [porcentaje, tiempoMs, memoriaKb, id]));
}

export function cerrar(dueloId, { estado, ganadorId, premio, duracionSegundos }) {
  return sinInterbloqueo(() => enTransaccion(async (conexion) => {
    const [[duelo]] = await conexion.query('SELECT * FROM duelo WHERE id = ? FOR UPDATE', [dueloId]);
    if (!duelo || duelo.estado !== 'EN_CURSO') {
      return null;
    }
    const ids = [duelo.jugador1_id, duelo.jugador2_id];
    const cancelado = estado === 'CANCELADO';
    const clasificatorio = !cancelado && duelo.codigo_sala === null;
    const cambios = new Map(ids.map((id) => [id, { eloAntes: null, eloDespues: null, monedasGanadas: 0 }]));

    if (clasificatorio) {
      const [[{ lenguajeId }]] = await conexion.query('SELECT lenguaje_id AS lenguajeId FROM problema WHERE id = ?', [duelo.problema_id]);
      await conexion.query('SELECT id FROM usuario WHERE id IN (?) ORDER BY id FOR UPDATE', [ids]);
      await conexion.query('INSERT IGNORE INTO usuario_lenguaje (usuario_id, lenguaje_id) VALUES (?, ?), (?, ?)', [Math.min(...ids), lenguajeId, Math.max(...ids), lenguajeId]);
      const [filas] = await conexion.query('SELECT usuario_id AS id, elo FROM usuario_lenguaje WHERE lenguaje_id = ? AND usuario_id IN (?) ORDER BY usuario_id FOR UPDATE', [lenguajeId, ids]);
      const elo = new Map(filas.map((f) => [f.id, f.elo]));
      for (const [i, id] of ids.entries()) {
        const rival = ids[1 - i];
        const puntos = ganadorId === null ? 0.5 : Number(ganadorId === id);
        const cambio = cambios.get(id);
        cambio.eloAntes = elo.get(id);
        cambio.eloDespues = nuevoElo(elo.get(id), elo.get(rival), puntos);
        await conexion.query('UPDATE usuario_lenguaje SET elo = ? WHERE usuario_id = ? AND lenguaje_id = ?', [cambio.eloDespues, id, lenguajeId]);
      }
      if (ganadorId !== null) {
        await conexion.query('UPDATE usuario SET monedas = monedas + ? WHERE id = ?', [premio, ganadorId]);
        cambios.get(ganadorId).monedasGanadas = premio;
      }
    }

    const [cambio1, cambio2] = ids.map((id) => {
      if (cancelado) return null;
      const { eloAntes, eloDespues } = cambios.get(id);
      return clasificatorio ? eloDespues - eloAntes : 0;
    });
    await conexion.query(
      `UPDATE duelo
          SET estado = ?, ganador_id = ?, elo_cambio_jugador1 = ?, elo_cambio_jugador2 = ?,
              fecha_fin = GREATEST(fecha_inicio, LEAST(NOW(), fecha_inicio + INTERVAL ? SECOND))
        WHERE id = ?`,
      [estado, cancelado ? null : ganadorId, cambio1, cambio2, duracionSegundos, dueloId]
    );
    const [saldos] = await conexion.query('SELECT id, monedas FROM usuario WHERE id IN (?)', [ids]);
    for (const { id, monedas } of saldos) {
      cambios.get(id).monedas = monedas;
    }
    return cambios;
  }));
}

export async function cancelarEnCurso() {
  const [resultado] = await pool.query("UPDATE duelo SET estado = 'CANCELADO', fecha_fin = GREATEST(fecha_inicio, NOW()) WHERE estado = 'EN_CURSO'");
  return resultado.affectedRows;
}

export async function ultimoReciente(usuarioId) {
  const [filas] = await pool.query(
    `SELECT id AS dueloId,
            (codigo_sala IS NOT NULL) AS amistoso,
            IF(estado = 'CANCELADO', 'cancelado', IF(ganador_id IS NULL, 'empate', IF(ganador_id = ?, 'victoria', 'derrota'))) AS resultado,
            IF(jugador1_id = ?, elo_cambio_jugador1, elo_cambio_jugador2) AS eloCambio
       FROM duelo
      WHERE ? IN (jugador1_id, jugador2_id) AND estado <> 'EN_CURSO' AND fecha_fin >= NOW() - INTERVAL 15 MINUTE
      ORDER BY fecha_fin DESC, id DESC
      LIMIT 1`,
    [usuarioId, usuarioId, usuarioId]
  );
  return filas[0] ? { ...filas[0], amistoso: Boolean(filas[0].amistoso) } : null;
}
