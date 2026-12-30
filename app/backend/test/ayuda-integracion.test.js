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
    await crearUsuario('cont', 'JUGADOR');
    await crearUsuario('lim', 'JUGADOR');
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

  test('/usuarios/yo: el jugador ve sus respuestas sin leer y el equipo ve las abiertas', async () => {
    const creado = await peticion('POST', '/hilos', 'cont', { nombre: 'Ayuda', consulta });
    const hiloId = creado.datos.id;
    await peticion('POST', `/admin/hilos/${hiloId}/mensajes`, 'equipo', { texto: 'Te respondo aquí' });
    const jugador = await peticion('GET', '/usuarios/yo', 'cont');
    assert.equal(jugador.datos.hilosSinLeer, 1);
    assert.equal((await peticion('PATCH', `/hilos/${hiloId}/leido`, 'cont')).estado, 200);
    assert.equal((await peticion('GET', '/usuarios/yo', 'cont')).datos.hilosSinLeer, 0);
    const [abiertos] = await pool.query("SELECT COUNT(*) AS total FROM hilo WHERE estado = 'ABIERTO'");
    const equipo = await peticion('GET', '/usuarios/yo', 'equipo');
    assert.equal(equipo.datos.hilosSinResponder, Number(abiertos[0].total));
    assert.equal((await peticion('GET', '/usuarios/yo', 'lim')).datos.hilosSinResponder, null);
  });

  test('GET /admin/hilos: ABIERTO primero por espera más antigua, y contadores por estado', async () => {
    const a = (await peticion('POST', '/hilos', 'cont', { nombre: 'Ayuda', consulta })).datos.id;
    const b = (await peticion('POST', '/hilos', 'cont', { nombre: 'Ayuda', consulta })).datos.id;
    const c = (await peticion('POST', '/hilos', 'cont', { nombre: 'Ayuda', consulta })).datos.id;
    await pool.query("UPDATE hilo SET esperando_desde = '2026-01-02 10:00:00' WHERE id = ?", [a]);
    await pool.query("UPDATE hilo SET esperando_desde = '2026-01-01 10:00:00' WHERE id = ?", [b]);
    assert.equal((await peticion('PATCH', `/admin/hilos/${c}`, 'equipo', { accion: 'cerrar' })).estado, 200);
    const cont = usuarios.cont;
    const nick = `ayu_cont_${sufijo}`.slice(0, 30);
    const lista = await peticion('GET', `/admin/hilos?q=${encodeURIComponent(nick)}`, 'equipo');
    assert.equal(lista.estado, 200);
    const [respondidos] = await pool.query("SELECT id FROM hilo WHERE usuario_id = ? AND estado = 'RESPONDIDO'", [cont.id]);
    assert.deepEqual(lista.datos.hilos.map((h) => h.id), [b, a, c, ...respondidos.map((f) => f.id)]);
    const [cuentas] = await pool.query('SELECT estado, COUNT(*) AS total FROM hilo GROUP BY estado');
    const porEstado = Object.fromEntries(cuentas.map((f) => [f.estado, Number(f.total)]));
    assert.equal(lista.datos.contadores.ABIERTO, porEstado.ABIERTO ?? 0);
    assert.equal(lista.datos.contadores.CERRADO, porEstado.CERRADO ?? 0);
    assert.equal(lista.datos.contadores.RESPONDIDO, porEstado.RESPONDIDO ?? 0);
    const cerrados = await peticion('GET', `/admin/hilos?q=${encodeURIComponent(nick)}&estado=CERRADO`, 'equipo');
    assert.deepEqual(cerrados.datos.hilos.map((h) => h.id), [c]);
  });

  test('límite de 20 mensajes del jugador por hora', async () => {
    const hilos = [];
    for (let i = 0; i < 4; i++) {
      hilos.push((await peticion('POST', '/hilos', 'lim', { nombre: 'Ayuda', consulta })).datos.id);
    }
    for (let i = 0; i < 16; i++) {
      const hiloId = hilos[i % 4];
      assert.equal((await peticion('POST', `/hilos/${hiloId}/mensajes`, 'lim', { texto: `Mensaje ${i + 1}` })).estado, 201);
    }
    const veintiuno = await peticion('POST', `/hilos/${hilos[0]}/mensajes`, 'lim', { texto: 'Mensaje de más' });
    assert.equal(veintiuno.estado, 429);
  });

  test('la respuesta no espera a Telegram: aunque no conteste, la consulta vuelve enseguida', async () => {
    config.telegram.token = 'TOKEN-COLGADO';
    config.telegram.chatId = '1';
    globalThis.fetch = (url, opciones) => {
      if (String(url).includes('api.telegram.org')) {
        return new Promise(() => {});
      }
      return fetchOriginal(url, opciones);
    };
    try {
      const inicio = Date.now();
      const respuesta = await peticion('POST', '/hilos', 'otro', { nombre: 'Ayuda', consulta });
      assert.equal(respuesta.estado, 201);
      assert.ok(Date.now() - inicio < 2000, 'la petición tardó más de 2 segundos');
    } finally {
      globalThis.fetch = fetchOriginal;
      config.telegram.token = '';
      config.telegram.chatId = '';
    }
  });

  test('conversación completa: pregunta, respuesta, nueva respuesta del jugador y cierre', async () => {
    await crearUsuario('conv', 'JUGADOR');
    const alta = await peticion('POST', '/hilos', 'conv', { nombre: 'Consulta', consulta: 'Pregunta inicial del jugador' });
    const id = alta.datos.id;

    const enEspera = await peticion('GET', '/admin/hilos?estado=ABIERTO', 'equipo');
    assert.ok(enEspera.datos.contadores.ABIERTO >= 1);
    assert.ok(enEspera.datos.masEsperando && typeof enEspera.datos.masEsperando.minutosEspera === 'number');

    await peticion('POST', `/admin/hilos/${id}/mensajes`, 'equipo', { texto: 'Te respondo' });
    assert.equal((await peticion('GET', `/usuarios/yo`, 'conv')).datos.hilosSinLeer, 1);
    const detalleEquipo = await peticion('GET', `/admin/hilos/${id}`, 'equipo');
    assert.equal(detalleEquipo.datos.estado, 'RESPONDIDO');
    assert.ok(detalleEquipo.datos.email.includes('@'));
    assert.equal(detalleEquipo.datos.mensajes.at(-1).autor, `ayu_equipo_${sufijo}`.slice(0, 30));

    assert.equal((await peticion('POST', `/hilos/${id}/mensajes`, 'conv', { texto: '<b>hola</b>' })).estado, 201);
    const tras = await peticion('GET', `/hilos/${id}`, 'conv');
    assert.equal(tras.datos.estado, 'ABIERTO');
    assert.equal(tras.datos.mensajes.at(-1).texto, '<b>hola</b>');
    assert.equal(tras.datos.mensajes.at(-1).autor, 'Tú');

    assert.equal((await peticion('PATCH', `/admin/hilos/${id}`, 'equipo', { accion: 'cerrar' })).estado, 200);
    assert.equal((await peticion('POST', `/hilos/${id}/mensajes`, 'conv', { texto: 'Sigo' })).estado, 409);
    const reabierto = await peticion('PATCH', `/admin/hilos/${id}`, 'equipo', { accion: 'reabrir' });
    assert.equal(reabierto.datos.estado, 'ABIERTO');
  });
}
