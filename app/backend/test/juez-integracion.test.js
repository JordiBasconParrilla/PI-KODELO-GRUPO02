import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';

if (process.env.KODELO_TEST_DB !== '1') {
  describe('Juez y práctica (integración con MySQL)', () => {
    test('omitida: define KODELO_TEST_DB=1 y una base de datos de prueba', { skip: true }, () => {});
  });
} else {
  if (!String(process.env.DB_NAME).includes('prueba')) {
    throw new Error('Las pruebas de integración solo se ejecutan en una base cuyo nombre contenga "prueba"');
  }
  const { config } = await import('../src/config/env.js');
  const { pool } = await import('../src/db/pool.js');
  const { app } = await import('../src/app.js');

  const sufijo = Date.now().toString(36);
  const usuarios = [];
  let problemaId;
  let servidor;
  let juez;
  let base;
  let responder;
  let recibido;

  async function crearUsuario() {
    const nick = `jz_${usuarios.length}_${sufijo}`;
    const [r] = await pool.query("INSERT INTO usuario (nick, email, password_hash) VALUES (?, ?, 'x')", [nick, `${nick}@prueba.local`]);
    const usuario = { id: r.insertId, token: jwt.sign({ sub: r.insertId, rol: 'JUGADOR' }, config.jwt.secreto, { expiresIn: '1h' }) };
    usuarios.push(usuario);
    return usuario;
  }

  async function enviar(usuario, ruta, codigo = 'print(2)') {
    const respuesta = await fetch(`${base}${ruta}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(usuario ? { Authorization: `Bearer ${usuario.token}` } : {}) },
      body: JSON.stringify({ codigo }),
    });
    return { estado: respuesta.status, cuerpo: await respuesta.json() };
  }

  async function monedas(usuario) {
    const [[fila]] = await pool.query('SELECT monedas, (SELECT COUNT(*) FROM practica_resuelta WHERE usuario_id = usuario.id) AS resueltas FROM usuario WHERE id = ?', [usuario.id]);
    return { monedas: fila.monedas, resueltas: Number(fila.resueltas) };
  }

  const salidas = (...textos) => () => ({ compila: true, mensaje: '', casos: textos.map((salida) => ({ estado: 'OK', salida, mensaje: '', tiempoMs: 4, memoriaKb: 10 })) });

  describe('Juez y práctica (integración con MySQL)', () => {
    before(async () => {
      const [[lenguaje]] = await pool.query("SELECT id FROM lenguaje WHERE nombre = 'Python'");
      const [r] = await pool.query("INSERT INTO problema (lenguaje_id, titulo, enunciado, dificultad) VALUES (?, ?, 'Enunciado de prueba', 'FACIL')", [lenguaje.id, `Juez ${sufijo}`]);
      problemaId = r.insertId;
      await pool.query('INSERT INTO caso_prueba (problema_id, entrada, salida_esperada, oculto) VALUES (?, ?, ?, TRUE), (?, ?, ?, FALSE)', [problemaId, 'ENTRADA-OCULTA', 'SALIDA-OCULTA', problemaId, '1', '2']);
      juez = http.createServer(async (req, res) => {
        let texto = '';
        for await (const trozo of req) texto += trozo;
        recibido = JSON.parse(texto);
        await new Promise((listo) => setTimeout(listo, 60));
        const { estado = 200, ...cuerpo } = responder();
        res.writeHead(estado, { 'Content-Type': 'application/json' }).end(JSON.stringify(cuerpo));
      });
      await new Promise((listo) => juez.listen(0, '127.0.0.1', listo));
      config.juez.url = `http://127.0.0.1:${juez.address().port}`;
      servidor = app.listen(0, '127.0.0.1');
      await new Promise((listo) => servidor.once('listening', listo));
      base = `http://127.0.0.1:${servidor.address().port}/api`;
    });

    after(async () => {
      await pool.query('DELETE FROM practica_resuelta WHERE problema_id = ?', [problemaId]);
      await pool.query('DELETE FROM caso_prueba WHERE problema_id = ?', [problemaId]);
      await pool.query('DELETE FROM problema WHERE id = ?', [problemaId]);
      await pool.query('DELETE FROM usuario WHERE id IN (?)', [usuarios.map((u) => u.id)]);
      servidor.close();
      servidor.closeAllConnections();
      juez.close();
      juez.closeAllConnections();
      await pool.end();
    });

    test('sin sesión no se corrige nada', async () => {
      for (const ruta of ['ejecutar', 'enviar']) {
        assert.equal((await enviar(null, `/problemas/${problemaId}/${ruta}`)).estado, 401);
      }
      assert.equal((await enviar(null, `/practica/${problemaId}/enviar`)).estado, 401);
    });

    test('Ejecutar manda solo los ejemplos y no da monedas', async () => {
      const usuario = await crearUsuario();
      responder = salidas('2\n');
      const r = await enviar(usuario, `/problemas/${problemaId}/ejecutar`);
      assert.equal(r.cuerpo.estado, 'CORRECTO');
      assert.deepEqual(recibido.entradas, ['1']);
      assert.equal((await monedas(usuario)).resueltas, 0);
    });

    test('Enviar prueba todos y no revela nada de los ocultos', async () => {
      const usuario = await crearUsuario();
      responder = salidas('2', 'LO-QUE-IMPRIMIO');
      const r = await enviar(usuario, `/practica/${problemaId}/enviar`);
      assert.deepEqual(recibido.entradas, ['1', 'ENTRADA-OCULTA']);
      assert.doesNotMatch(JSON.stringify(recibido), /SALIDA-OCULTA/);
      assert.equal(r.cuerpo.estado, 'FALLA_CASO_OCULTO');
      assert.deepEqual(r.cuerpo.casos[1], { numero: 2, oculto: true, pasa: false });
      assert.doesNotMatch(JSON.stringify(r.cuerpo), /OCULTA"|ENTRADA-|IMPRIMIO/);
      assert.deepEqual(await monedas(usuario), { monedas: 0, resueltas: 0 });
    });

    test('dos envíos a la vez del mismo problema suman las monedas una sola vez', async () => {
      const usuario = await crearUsuario();
      responder = salidas('2', 'SALIDA-OCULTA');
      const respuestas = await Promise.all([1, 2].map(() => enviar(usuario, `/practica/${problemaId}/enviar`)));
      assert.deepEqual(respuestas.map((r) => r.estado), [200, 200]);
      assert.deepEqual(respuestas.map((r) => r.cuerpo.monedasGanadas).sort((a, b) => a - b), [0, 10]);
      assert.deepEqual(await monedas(usuario), { monedas: 10, resueltas: 1 });
      const otra = await enviar(usuario, `/practica/${problemaId}/enviar`);
      assert.equal(otra.cuerpo.monedasGanadas, 0);
      assert.deepEqual(await monedas(usuario), { monedas: 10, resueltas: 1 });
    });

    test('veinte premios a la vez, sin pasar por el límite, suman una sola vez', async () => {
      const usuario = await crearUsuario();
      const { premiar } = await import('../src/services/practice-service.js');
      const premios = await Promise.all(Array.from({ length: 20 }, () => premiar(usuario.id, problemaId)));
      assert.equal(premios.filter((p) => p.monedasGanadas === 10).length, 1);
      assert.deepEqual(await monedas(usuario), { monedas: 10, resueltas: 1 });
    });

    test('si falla la suma de monedas tampoco se guarda el problema', async () => {
      const usuario = await crearUsuario();
      const { enTransaccion } = await import('../src/db/pool.js');
      const practica = await import('../src/models/practice-model.js');
      await assert.rejects(enTransaccion(async (conexion) => {
        await practica.guardarResuelta(conexion, usuario.id, problemaId);
        throw new Error('corte');
      }));
      assert.deepEqual(await monedas(usuario), { monedas: 0, resueltas: 0 });
    });

    test('un usuario no puede tener más de dos correcciones a la vez', async () => {
      const usuario = await crearUsuario();
      responder = salidas('2');
      const estados = (await Promise.all([1, 2, 3, 4].map(() => enviar(usuario, `/problemas/${problemaId}/ejecutar`)))).map((r) => r.estado).sort();
      assert.deepEqual(estados, [200, 200, 429, 429]);
    });

    test('si el juez falla o no responde, no se inventa un resultado', async () => {
      const usuario = await crearUsuario();
      const ruta = `/practica/${problemaId}/enviar`;
      for (const respuesta of [{ estado: 500 }, { estado: 503 }, { compila: true, casos: [] }, {}]) {
        responder = () => respuesta;
        const r = await enviar(usuario, ruta);
        assert.equal(r.estado, 503);
        assert.deepEqual(r.cuerpo, { error: 'Corrección no disponible' });
      }
      const url = config.juez.url;
      config.juez.url = 'http://127.0.0.1:9';
      assert.deepEqual((await enviar(usuario, ruta)).cuerpo, { error: 'Corrección no disponible' });
      config.juez.url = '';
      assert.deepEqual((await enviar(usuario, ruta)).cuerpo, { error: 'Corrección no disponible' });
      config.juez.url = url;
      assert.deepEqual(await monedas(usuario), { monedas: 0, resueltas: 0 });
    });

    test('rechaza código vacío, enorme o de un problema que no existe', async () => {
      const usuario = await crearUsuario();
      assert.equal((await enviar(usuario, `/problemas/${problemaId}/ejecutar`, '  ')).estado, 400);
      assert.equal((await enviar(usuario, `/problemas/${problemaId}/ejecutar`, 'a'.repeat(50_001))).estado, 400);
      assert.equal((await enviar(usuario, '/problemas/99999999/ejecutar')).estado, 404);
    });

    test('no se busca partida en HTML ni CSS y se explica', async () => {
      const usuario = await crearUsuario();
      const respuesta = await fetch(`${base}/problemas/aleatorio?lenguaje=HTML`, { headers: { Authorization: `Bearer ${usuario.token}` } });
      assert.equal(respuesta.status, 409);
      assert.match((await respuesta.json()).error, /^HTML describe/);
    });
  });
}
