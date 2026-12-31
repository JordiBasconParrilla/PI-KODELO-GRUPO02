import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

if (process.env.KODELO_TEST_DB !== '1') {
  describe('Ranking e Historial (integración con MySQL)', () => {
    test('omitida: define KODELO_TEST_DB=1 y una base de datos de prueba', { skip: true }, () => {});
  });
} else {
  if (!String(process.env.DB_NAME).includes('prueba')) {
    throw new Error('Las pruebas de integración solo se ejecutan en una base cuyo nombre contenga "prueba"');
  }

  const { config } = await import('../src/config/env.js');
  const { pool } = await import('../src/db/pool.js');
  const { app } = await import('../src/app.js');
  const { default: http } = await import('node:http');

  const sufijo = Date.now().toString(36);
  const LENGUAJE = `Prueba ${sufijo}`;
  const usuarios = {};
  const duelos = [];
  let lenguajeId;
  let problemaId;
  let servidor;
  let base;

  async function crearUsuario(clave, { rol = 'JUGADOR', estado = 'ACTIVO', elo = 1000 } = {}) {
    const nick = `rk_${clave}_${sufijo}`;
    const [r] = await pool.query(
      `INSERT INTO usuario (nick, email, password_hash, rol, estado, motivo_bloqueo) VALUES (?, ?, 'x', ?, ?, ?)`,
      [nick, `${nick}@prueba.local`, rol, estado, estado === 'BLOQUEADO' ? 'Prueba' : null]
    );
    await pool.query('INSERT INTO usuario_lenguaje (usuario_id, lenguaje_id, elo) VALUES (?, ?, ?)', [r.insertId, lenguajeId, elo]);
    usuarios[clave] = { id: r.insertId, nick, token: jwt.sign({ sub: r.insertId, rol }, config.jwt.secreto, { expiresIn: '1h' }) };
  }

  async function crearDuelo(a, b, ganador, cambio, minutos) {
    const [r] = await pool.query(
      `INSERT INTO duelo (problema_id, jugador1_id, jugador2_id, ganador_id, estado, elo_cambio_jugador1, elo_cambio_jugador2, fecha_inicio, fecha_fin)
       VALUES (?, ?, ?, ?, 'FINALIZADO', ?, ?, NOW() - INTERVAL ? MINUTE, NOW() - INTERVAL ? MINUTE)`,
      [problemaId, usuarios[a].id, usuarios[b].id, usuarios[ganador].id, cambio, -cambio, minutos + 5, minutos]
    );
    duelos.push(r.insertId);
    return r.insertId;
  }

  async function entregar(dueloId, clave, codigo, segundos, porcentaje) {
    await pool.query(
      `INSERT INTO entrega (duelo_id, usuario_id, codigo, tiempo_ms, porcentaje_tests, fecha_envio)
       SELECT id, ?, ?, 28, ?, fecha_inicio + INTERVAL ? SECOND FROM duelo WHERE id = ?`,
      [usuarios[clave].id, codigo, porcentaje, segundos, dueloId]
    );
  }

  async function pedir(ruta, clave) {
    const respuesta = await fetch(`${base}${ruta}`, {
      headers: clave ? { Authorization: `Bearer ${usuarios[clave].token}` } : {},
    });
    const texto = await respuesta.text();
    return { estado: respuesta.status, texto, datos: JSON.parse(texto) };
  }

  const ranking = (clave, limite = 10) => pedir(`/ranking?lenguaje=${encodeURIComponent(LENGUAJE)}&limite=${limite}`, clave);

  before(async () => {
    const [[{ siguiente }]] = await pool.query('SELECT MAX(id) + 1 AS siguiente FROM lenguaje');
    lenguajeId = siguiente;
    await pool.query('INSERT INTO lenguaje (id, nombre) VALUES (?, ?)', [lenguajeId, LENGUAJE]);
    const [p] = await pool.query(
      `INSERT INTO problema (lenguaje_id, titulo, enunciado, dificultad) VALUES (?, ?, 'Enunciado', 'FACIL')`,
      [lenguajeId, `Problema ${sufijo}`]
    );
    problemaId = p.insertId;
    await crearUsuario('uno', { elo: 1500 });
    await crearUsuario('dos', { elo: 1400 });
    await crearUsuario('tres', { elo: 1400 });
    await crearUsuario('cuatro', { elo: 1200 });
    await crearUsuario('yo', { elo: 1100 });
    await crearUsuario('seis', { elo: 1050 });
    await crearUsuario('bloqueado', { elo: 1900, estado: 'BLOQUEADO' });
    await crearUsuario('sinverificar', { elo: 1800, estado: 'SIN_VERIFICAR' });
    await crearUsuario('admin', { elo: 2000, rol: 'ADMIN' });

    const primero = await crearDuelo('yo', 'uno', 'yo', 16, 10);
    await crearDuelo('yo', 'dos', 'dos', -14, 20);
    await crearDuelo('yo', 'tres', 'yo', 12, 30);
    await crearDuelo('yo', 'cuatro', 'yo', 11, 40);
    await entregar(primero, 'yo', 'print("mio peor")', 90, 40);
    await entregar(primero, 'yo', 'print("mio mejor")', 120, 100);
    await entregar(primero, 'uno', 'CODIGO_DEL_RIVAL', 180, 80);

    servidor = http.createServer(app).listen(0);
    await new Promise((r) => servidor.once('listening', r));
    base = `http://127.0.0.1:${servidor.address().port}/api`;
  });

  after(async () => {
    servidor?.closeAllConnections();
    await new Promise((r) => (servidor ? servidor.close(r) : r()));
    try {
      if (duelos.length) await pool.query('DELETE FROM duelo WHERE id IN (?)', [duelos]);
      const ids = Object.values(usuarios).map((u) => u.id);
      if (ids.length) await pool.query('DELETE FROM usuario WHERE id IN (?)', [ids]);
      if (problemaId) await pool.query('DELETE FROM problema WHERE id = ?', [problemaId]);
      if (lenguajeId) await pool.query('DELETE FROM lenguaje WHERE id = ?', [lenguajeId]);
    } finally {
      await pool.end();
    }
  });

  test('ranking e historial exigen sesión', async () => {
    assert.equal((await ranking(null)).estado, 401);
    assert.equal((await pedir('/usuarios/yo/duelos/1', null)).estado, 401);
  });

  test('el ranking ordena por ELO, comparte puesto en los empates y deja fuera a quien no juega', async () => {
    const { estado, datos } = await ranking('yo');
    assert.equal(estado, 200);
    assert.deepEqual(datos.jugadores.map((j) => [j.posicion, j.elo]), [[1, 1500], [2, 1400], [2, 1400], [4, 1200], [5, 1100], [6, 1050]]);
    assert.equal(datos.total, 6);
    const nicks = datos.jugadores.map((j) => j.nick);
    for (const clave of ['bloqueado', 'sinverificar', 'admin']) {
      assert.ok(!nicks.includes(usuarios[clave].nick));
    }
  });

  test('el ranking no contiene correos ni identificadores', async () => {
    const { texto, datos } = await ranking('yo');
    assert.ok(!texto.includes('@'));
    assert.deepEqual(Object.keys(datos.jugadores[0]).sort(), ['duelos', 'elo', 'esTuyo', 'nick', 'posicion', 'racha', 'victorias']);
  });

  test('con límite devuelve los primeros, tus vecinos y tu puesto', async () => {
    const { datos } = await ranking('yo', 2);
    assert.deepEqual(datos.jugadores.map((j) => j.elo), [1500, 1400, 1200, 1100, 1050]);
    assert.deepEqual(datos.yo, { posicion: 5, nick: usuarios.yo.nick, elo: 1100 });
    assert.deepEqual(datos.siguiente, { nick: usuarios.cuatro.nick, elo: 1200 });
    const mio = datos.jugadores.find((j) => j.esTuyo);
    assert.deepEqual([mio.duelos, mio.victorias, mio.racha], [4, 3, 1]);
  });

  test('quien no compite ve el ranking sin puesto propio', async () => {
    const { estado, datos } = await ranking('admin');
    assert.equal(estado, 200);
    assert.equal(datos.yo, null);
    assert.equal(datos.siguiente, null);
  });

  test('el ranking rechaza parámetros no válidos', async () => {
    assert.equal((await pedir('/ranking', 'yo')).estado, 400);
    assert.equal((await pedir('/ranking?lenguaje=Klingon', 'yo')).estado, 404);
    assert.equal((await ranking('yo', 51)).estado, 400);
    assert.equal((await ranking('yo', 0)).estado, 400);
  });

  test('el historial calcula la mejor racha con los duelos guardados', async () => {
    const { datos } = await pedir('/usuarios/yo/duelos', 'yo');
    assert.deepEqual(datos.conteo, { todos: 4, victorias: 3, derrotas: 1, empates: 0, mejorRacha: 2 });
  });

  test('el detalle trae tu mejor código y la marca del rival, nunca su código ni su correo', async () => {
    const { estado, datos, texto } = await pedir(`/usuarios/yo/duelos/${duelos[0]}`, 'yo');
    assert.equal(estado, 200);
    assert.equal(datos.codigo, 'print("mio mejor")');
    assert.equal(datos.segundos, 120);
    assert.deepEqual(datos.rival, { nick: usuarios.uno.nick, elo: 1500, segundos: 180, mejorPorcentaje: 80 });
    assert.deepEqual([datos.eloAntes, datos.eloDespues], [1084, 1100]);
    assert.ok(!texto.includes('CODIGO_DEL_RIVAL'));
    assert.ok(!texto.includes('@'));
  });

  test('sin entregas, código y marca del rival son nulos', async () => {
    const { datos } = await pedir(`/usuarios/yo/duelos/${duelos[1]}`, 'yo');
    assert.equal(datos.codigo, null);
    assert.equal(datos.rival.segundos, null);
  });

  test('nadie puede abrir un duelo en el que no participó', async () => {
    assert.equal((await pedir(`/usuarios/yo/duelos/${duelos[0]}`, 'dos')).estado, 404);
    assert.equal((await pedir(`/usuarios/yo/duelos/${duelos[0]}`, 'admin')).estado, 404);
    assert.equal((await pedir('/usuarios/yo/duelos/abc', 'yo')).estado, 400);
  });
}
