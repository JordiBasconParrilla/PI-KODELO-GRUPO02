import { describe, test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const ACTIVA = process.env.KODELO_TEST_DB === '1';

if (!ACTIVA) {
  describe('Límites (integración con MySQL)', () => {
    test('omitida: define KODELO_TEST_DB=1 y una base de datos de prueba', { skip: true }, () => {});
  });
} else {
  if (!String(process.env.DB_NAME).includes('prueba')) {
    throw new Error('Las pruebas de integración solo se ejecutan en una base cuyo nombre contenga "prueba"');
  }
  const { pool } = await import('../src/db/pool.js');
  const { app } = await import('../src/app.js');
  const { frenos } = await import('../src/services/limits-service.js');
  const sufijo = Date.now().toString(36);
  const ana = { nick: `lim_ana_${sufijo}`, email: `lim_ana_${sufijo}@x.es`, password: 'clave-buena-1' };
  let servidor;
  let base;
  let ahora = Date.now();

  const pedir = async (ruta, datos, { ip = '203.0.113.1', token } = {}) => {
    const respuesta = await fetch(`${base}${ruta}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip, ...(token && { Authorization: `Bearer ${token}` }) },
      body: JSON.stringify(datos),
    });
    return { estado: respuesta.status, espera: Number(respuesta.headers.get('retry-after')), ...(await respuesta.json()) };
  };
  const entrar = (identificador, password, ip) => pedir('/auth/login', { identificador, password }, { ip });

  describe('Límites de intentos con base de datos', { concurrency: false }, () => {
    before(async () => {
      for (const freno of Object.values(frenos)) freno.reloj = () => ahora;
      servidor = http.createServer(app).listen(0, '127.0.0.1');
      await new Promise((listo) => servidor.once('listening', listo));
      base = `http://127.0.0.1:${servidor.address().port}/api`;
      assert.equal((await pedir('/auth/registro', ana)).estado, 201);
    });

    beforeEach(() => {
      for (const freno of Object.values(frenos)) freno.claves.clear();
    });

    after(async () => {
      servidor.closeAllConnections();
      servidor.close();
      await pool.query('DELETE FROM usuario WHERE nick LIKE ?', [`lim\\_%${sufijo}`]);
      await pool.end();
    });

    test('por cuenta: cinco fallos, espera creciente, y da igual la IP, el nick o el email', async () => {
      for (let i = 0; i < 5; i += 1) {
        assert.equal((await entrar(i % 2 ? ana.nick : ana.email, 'mala', `198.51.100.${i}`)).estado, 401);
      }
      const frenada = await entrar(ana.nick.toUpperCase(), ana.password, '198.51.100.77');
      assert.deepEqual([frenada.estado, frenada.espera], [429, 30]);
      assert.match(frenada.error, /Espera 30 segundos/);
      for (const esperada of [60, 120, 240, 480, 900, 900]) {
        ahora += frenos.entrarCuenta.espera([...frenos.entrarCuenta.claves.keys()][0]);
        assert.equal((await entrar(ana.nick, 'mala', '198.51.100.78')).estado, 401);
        assert.equal((await entrar(ana.nick, 'mala', '198.51.100.79')).espera, esperada);
      }
      ahora += 900_000;
      assert.equal((await entrar(ana.nick, ana.password)).estado, 200);
      assert.equal(frenos.entrarCuenta.claves.size, 0);
    });

    test('una cuenta que no existe se comporta igual', async () => {
      const nadie = `nadie_${sufijo}`;
      for (let i = 0; i < 5; i += 1) assert.equal((await entrar(nadie, 'mala')).estado, 401);
      const { estado, espera, error } = await entrar(nadie, 'mala');
      assert.deepEqual([estado, espera], [429, 30]);
      assert.match(error, /^Demasiados intentos de entrar/);
    });

    test('por IP: veinte fallos con cuentas distintas, y las demás IP siguen entrando', async () => {
      for (let i = 0; i < 20; i += 1) assert.equal((await entrar(`x${i}_${sufijo}`, 'mala', '192.0.2.5')).estado, 401);
      assert.equal((await entrar(ana.nick, ana.password, '192.0.2.5')).estado, 429);
      assert.equal((await entrar(ana.nick, ana.password, '192.0.2.6')).estado, 200);
    });

    test('entrar bien con otra cuenta no borra los fallos de la IP', async () => {
      for (let i = 0; i < 19; i += 1) await entrar(`y${i}_${sufijo}`, 'mala', '192.0.2.9');
      assert.equal((await entrar(ana.nick, ana.password, '192.0.2.9')).estado, 200);
      await entrar(`y19_${sufijo}`, 'mala', '192.0.2.9');
      assert.equal((await entrar(ana.nick, ana.password, '192.0.2.9')).estado, 429);
    });

    test('cien intentos a la vez no se cuelan', async () => {
      const estados = (await Promise.all(Array.from({ length: 100 }, (_, i) => entrar(ana.nick, 'mala', `10.0.${i}.1`)))).map((r) => r.estado);
      assert.equal(estados.filter((estado) => estado === 401).length, 5);
      assert.equal(estados.filter((estado) => estado === 429).length, 95);
    });

    test('poner más IP delante en X-Forwarded-For no sirve', async () => {
      for (let i = 0; i < 20; i += 1) await entrar(`z${i}_${sufijo}`, 'mala', `8.8.8.${i}, 192.0.2.20`);
      assert.equal((await entrar('otra_mas', 'mala', '1.2.3.4, 192.0.2.20')).estado, 429);
    });

    test('crear cuentas: veinte por IP y después a esperar', async () => {
      const crear = (i, ip) => pedir('/auth/registro', { ...ana, nick: `lim_r${i}_${sufijo}` }, { ip });
      for (let i = 0; i < 20; i += 1) assert.equal((await crear(i, '192.0.2.30')).estado, 409);
      const frenada = await crear(20, '192.0.2.30');
      assert.deepEqual([frenada.estado, frenada.espera], [429, 60]);
      assert.equal((await crear(21, '192.0.2.31')).estado, 409);
      assert.equal((await pedir('/auth/registro', { nick: 'a' }, { ip: '192.0.2.32' })).estado, 400);
      assert.equal(frenos.registroIp.leer('192.0.2.32'), null);
    });

    test('consultas: cinco por cuenta aunque lleguen a la vez, y tope por IP', async () => {
      const { token } = await entrar(ana.nick, ana.password);
      const consulta = { nombre: 'Ana', consulta: 'No me carga la Arena en Python' };
      const estados = (await Promise.all(Array.from({ length: 12 }, () => pedir('/hilos', consulta, { token, ip: '192.0.2.40' })))).map((r) => r.estado);
      assert.equal(estados.filter((estado) => estado === 201).length, 5);
      assert.equal(estados.filter((estado) => estado === 429).length, 7);
      for (let i = 0; i < 8; i += 1) await pedir('/hilos', consulta, { token, ip: '192.0.2.40' });
      assert.match((await pedir('/hilos', consulta, { token, ip: '192.0.2.40' })).error, /desde tu conexión/);
    });
  });
}
