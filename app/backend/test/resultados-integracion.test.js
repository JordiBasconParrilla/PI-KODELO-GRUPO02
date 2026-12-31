import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';

if (process.env.KODELO_TEST_DB !== '1') {
  test('Empates, amistosos y cancelados: omitida, define KODELO_TEST_DB=1', { skip: true }, () => {});
} else {
  if (!String(process.env.DB_NAME).includes('prueba')) {
    throw new Error('Las pruebas de integración solo se ejecutan en una base cuyo nombre contenga "prueba"');
  }
  const { pool } = await import('../src/db/pool.js');
  const usuarios = await import('../src/services/user-service.js');
  const ranking = await import('../src/services/ranking-service.js');
  const sufijo = Date.now().toString(36);
  const ids = [];
  let yo;
  let rival;

  async function crearUsuario(nombre) {
    const [r] = await pool.query("INSERT INTO usuario (nick, email, password_hash) VALUES (?, ?, 'x')", [`${nombre}_${sufijo}`, `${nombre}_${sufijo}@prueba.local`]);
    await pool.query('INSERT INTO usuario_lenguaje (usuario_id, lenguaje_id, elo) SELECT ?, id, 1010 FROM lenguaje', [r.insertId]);
    ids.push(r.insertId);
    return r.insertId;
  }

  async function duelo(minutos, estado, ganador, cambio, sala = null) {
    await pool.query(
      `INSERT INTO duelo (problema_id, jugador1_id, jugador2_id, ganador_id, estado, elo_cambio_jugador1, elo_cambio_jugador2, codigo_sala, fecha_inicio, fecha_fin)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, NOW() - INTERVAL ? MINUTE, NOW() - INTERVAL ? MINUTE)`,
      [yo, rival, ganador, estado, cambio, cambio === null ? null : -cambio, sala, minutos + 5, minutos]
    );
  }

  describe('Empates, amistosos y cancelados en Inicio, Historial, Perfil y Ranking', () => {
    before(async () => {
      yo = await crearUsuario('res_a');
      rival = await crearUsuario('res_b');
      await duelo(60, 'FINALIZADO', yo, 16);
      await duelo(50, 'FINALIZADO', null, -6);
      await duelo(40, 'FINALIZADO', yo, 0, `A${sufijo.slice(-5).toUpperCase()}`);
      await duelo(30, 'CANCELADO', null, null);
      await duelo(20, 'FINALIZADO', yo, 0, `B${sufijo.slice(-5).toUpperCase()}`);
    });

    after(async () => {
      await pool.query('DELETE FROM duelo WHERE jugador1_id = ?', [yo]);
      await pool.query('DELETE FROM usuario WHERE id IN (?)', [ids]);
      await pool.end();
    });

    test('Perfil: el empate no es derrota y los amistosos no cuentan', async () => {
      const p = await usuarios.perfilCompleto(yo);
      assert.deepEqual([p.duelos, p.victorias, p.empates, p.derrotas], [2, 1, 1, 0]);
      assert.deepEqual(p.lenguajes.find((l) => l.lenguaje === 'Python').evolucion, [1000, 1016, 1010]);
    });

    test('Inicio: porcentaje, racha y ELO de la semana solo con clasificatorios', async () => {
      const p = await usuarios.perfilPropio(yo);
      assert.deepEqual([p.duelos, p.victorias, p.racha], [2, 1, 0]);
      assert.equal(p.lenguajes.find((l) => l.lenguaje === 'Python').eloSemana, 10);
    });

    test('Historial: amistosos señalados, cancelados fuera y empates aparte', async () => {
      const { conteo, duelos } = await usuarios.duelosPropios(yo, { limite: 50 });
      assert.deepEqual(conteo, { todos: 4, victorias: 3, derrotas: 0, empates: 1, mejorRacha: 1 });
      assert.deepEqual(duelos.map((d) => [d.resultado, d.amistoso, d.eloAntes, d.eloDespues]), [
        ['victoria', true, 1010, 1010], ['victoria', true, 1010, 1010], ['empate', false, 1016, 1010], ['victoria', false, 1000, 1016],
      ]);
      assert.equal((await usuarios.duelosPropios(yo, { resultado: 'empate' })).duelos.length, 1);
    });

    test('Ranking: ni amistosos ni cancelados', async () => {
      const r = await ranking.rankingDeLenguaje(yo, { lenguaje: 'Python', limite: 5 });
      const mio = r.jugadores.find((j) => j.esTuyo);
      assert.deepEqual([mio.duelos, mio.victorias, mio.racha], [2, 1, 0]);
    });
  });
}
