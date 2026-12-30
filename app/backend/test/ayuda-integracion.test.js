import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

const ACTIVA = process.env.KODELO_TEST_DB === '1';

if (!ACTIVA) {
  describe('Ayuda (integración con MySQL)', () => {
    test('omitida: define KODELO_TEST_DB=1 y una base de datos de prueba', { skip: true }, () => {});
  });
} else {
  if (!String(process.env.DB_NAME).includes('prueba')) {
    throw new Error('Las pruebas de integración solo se ejecutan en una base cuyo nombre contenga "prueba"');
  }

  const { config } = await import('../src/config/env.js');
  const { pool } = await import('../src/db/pool.js');
  const { actualizarEsquema } = await import('../src/db/migraciones.js');
  const { app } = await import('../src/app.js');
  const { default: http } = await import('node:http');

  const fetchOriginal = globalThis.fetch;
  const sufijo = Date.now().toString(36);
  const usuarios = {};
  let servidor;
  let base;

  async function crearUsuario(clave, rol) {
    const nick = `ayu_${clave}_${sufijo}`.slice(0, 30);
    const [r] = await pool.query(
      `INSERT INTO usuario (nick, email, password_hash, rol, estado) VALUES (?, ?, 'x', ?, 'ACTIVO')`,
      [nick, `${nick}@prueba.local`, rol]
    );
    usuarios[clave] = { id: r.insertId, rol, token: jwt.sign({ sub: r.insertId, rol }, config.jwt.secreto, { expiresIn: '1h' }) };
  }

  async function peticion(metodo, ruta, clave, cuerpo) {
    const cabeceras = { 'Content-Type': 'application/json' };
    if (clave) cabeceras.Authorization = `Bearer ${usuarios[clave].token}`;
    const respuesta = await fetch(`${base}${ruta}`, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    return { estado: respuesta.status, datos: await respuesta.json().catch(() => null) };
  }

  const consulta = 'No consigo que el duelo cargue el enunciado';

  before(async () => {
    await actualizarEsquema();
    await crearUsuario('jugador', 'JUGADOR');
    await crearUsuario('otro', 'JUGADOR');
    await crearUsuario('equipo', 'MODERADOR');
    servidor = http.createServer(app).listen(0);
    await new Promise((r) => servidor.once('listening', r));
    base = `http://127.0.0.1:${servidor.address().port}/api`;
  });

  after(async () => {
    globalThis.fetch = fetchOriginal;
    config.telegram.token = '';
    config.telegram.chatId = '';
    servidor.closeAllConnections();
    await new Promise((r) => servidor.close(r));
    const ids = Object.values(usuarios).map((u) => u.id);
    try {
      await pool.query('DELETE FROM auditoria_admin WHERE admin_id IN (?)', [ids]);
      await pool.query('DELETE FROM usuario WHERE id IN (?)', [ids]);
    } finally {
      await pool.end();
    }
  });

  test('ejecutar la migración dos veces no cambia nada la segunda vez', async () => {
    const segunda = await actualizarEsquema();
    assert.deepEqual(segunda, []);
  });

  test('si Telegram falla, la consulta se guarda igualmente', async () => {
    config.telegram.token = 'TOKEN-FALSO';
    config.telegram.chatId = '1';
    globalThis.fetch = (url, opciones) => {
      if (String(url).includes('api.telegram.org')) {
        return Promise.reject(new TypeError('caída simulada'));
      }
      return fetchOriginal(url, opciones);
    };
    try {
      const respuesta = await peticion('POST', '/hilos', 'jugador', { nombre: 'Ayuda', consulta });
      assert.equal(respuesta.estado, 201);
      const [filas] = await pool.query('SELECT estado FROM hilo WHERE id = ?', [respuesta.datos.id]);
      assert.equal(filas[0].estado, 'ABIERTO');
    } finally {
      globalThis.fetch = fetchOriginal;
      config.telegram.token = '';
      config.telegram.chatId = '';
    }
  });

  test('un jugador no ve ni escribe en el hilo de otro', async () => {
    const creado = await peticion('POST', '/hilos', 'jugador', { nombre: 'Ayuda', consulta });
    const hiloId = creado.datos.id;
    assert.equal((await peticion('GET', `/hilos/${hiloId}`, 'otro')).estado, 404);
    assert.equal((await peticion('POST', `/hilos/${hiloId}/mensajes`, 'otro', { texto: 'hola' })).estado, 404);
  });

  test('un hilo cerrado no admite mensajes del jugador', async () => {
    const creado = await peticion('POST', '/hilos', 'jugador', { nombre: 'Ayuda', consulta });
    const hiloId = creado.datos.id;
    assert.equal((await peticion('PATCH', `/admin/hilos/${hiloId}`, 'equipo', { accion: 'cerrar' })).estado, 200);
    assert.equal((await peticion('POST', `/hilos/${hiloId}/mensajes`, 'jugador', { texto: 'sigo sin poder' })).estado, 409);
  });

  test('un jugador sin permiso no entra en /admin/hilos', async () => {
    assert.equal((await peticion('GET', '/admin/hilos', 'jugador')).estado, 403);
  });

  test('el equipo responde y la consulta pasa a RESPONDIDO sin revelar al equipo ante el jugador', async () => {
    const creado = await peticion('POST', '/hilos', 'jugador', { nombre: 'Ayuda', consulta });
    const hiloId = creado.datos.id;
    assert.equal((await peticion('POST', `/admin/hilos/${hiloId}/mensajes`, 'equipo', { texto: 'Revisa el enlace' })).estado, 201);
    const vista = await peticion('GET', `/hilos/${hiloId}`, 'jugador');
    assert.equal(vista.datos.estado, 'RESPONDIDO');
    const respuestaEquipo = vista.datos.mensajes.find((m) => m.esEquipo);
    assert.equal(respuestaEquipo.autor, 'Equipo de KODELO');
    const [nickEquipo] = await pool.query('SELECT nick FROM usuario WHERE id = ?', [usuarios.equipo.id]);
    assert.ok(!JSON.stringify(vista.datos).includes(nickEquipo[0].nick));
  });
}
