import { describe, test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import jwt from 'jsonwebtoken';
import WebSocket from 'ws';

const JUEZ = process.env.KODELO_TEST_JUEZ;

if (process.env.KODELO_TEST_DB !== '1' || !JUEZ) {
  test('Duelos: omitida, define KODELO_TEST_DB=1 y KODELO_TEST_JUEZ=http://ip-del-juez:4000', { skip: true }, () => {});
} else {
  if (!String(process.env.DB_NAME).includes('prueba')) {
    throw new Error('Las pruebas de integración solo se ejecutan en una base cuyo nombre contenga "prueba"');
  }
  const { config } = await import('../src/config/env.js');
  const { pool } = await import('../src/db/pool.js');
  const { app } = await import('../src/app.js');
  const { duelos } = await import('../src/services/duel-service.js');
  const { cerrar, guardarEntrega } = await import('../src/models/duel-model.js');
  const { iniciarSocketDuelos } = await import('../src/sockets/duel-socket.js');

  const DE_SERIE = { ...duelos.opciones, cuentaMs: 60, volverMs: 400 };
  const CUENTA = duelos.opciones.cuentaMs;
  const sufijo = Date.now().toString(36);
  const BIEN = 'print(int(input()) * 2)';
  const NADA = 'print("no")';
  const acierta = (n) => `x = int(input())\nprint(x * 2 if x <= ${n} else "no")`;
  const lenta = (codigo, s) => `import time\ntime.sleep(${s})\n${codigo}`;
  const espera = (ms) => new Promise((listo) => setTimeout(listo, ms));
  const vencer = (ms) => new Promise((listo) => setTimeout(listo, ms).unref());
  const usuarios = [];
  const clientes = new Set();
  let contador = 0;
  let problemaId;
  let servidor;
  let wss;
  let puerto;
  let interruptor;
  let encendido = true;

  class Cliente {
    constructor(usuario, enPuerto = puerto) {
      Object.assign(this, { usuario, enPuerto, mensajes: [], historial: [], avisos: [] });
      clientes.add(this);
    }

    async abrir() {
      this.ws = new WebSocket(`ws://127.0.0.1:${this.enPuerto}/ws`);
      this.ws.on('error', () => {});
      this.cierre = new Promise((listo) => this.ws.on('close', (codigo) => listo(codigo)));
      this.ws.on('message', (texto) => {
        const mensaje = JSON.parse(texto);
        this.mensajes.push(mensaje);
        this.historial.push(mensaje);
        this.avisos.splice(0).forEach((avisar) => avisar());
      });
      await new Promise((listo) => this.ws.once('open', listo));
      this.enviar('entrar', { token: this.usuario.token });
      this.saludo = await this.esperar('bienvenida');
      return this;
    }

    enviar(tipo, datos = {}) {
      this.ws.send(JSON.stringify({ tipo, ...datos }));
    }

    async esperar(tipo, ms = 15_000) {
      const limite = Date.now() + ms;
      for (;;) {
        const i = this.mensajes.findIndex((m) => m.tipo === tipo);
        if (i >= 0) return this.mensajes.splice(0, i + 1).at(-1);
        const falta = limite - Date.now();
        if (falta <= 0) throw new Error(`${this.usuario.nick} no recibió «${tipo}». Tiene: ${JSON.stringify(this.mensajes).slice(0, 400)}`);
        await Promise.race([new Promise((listo) => this.avisos.push(listo)), vencer(falta)]);
      }
    }

    async mandar(codigo, ruta = `/problemas/${problemaId}/enviar`) {
      const r = await fetch(`http://127.0.0.1:${this.enPuerto}/api${ruta}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.usuario.token}` },
        body: JSON.stringify({ codigo }),
      });
      return { estado: r.status, ...(await r.json()) };
    }

    async cerrar(brusco = false) {
      if (brusco) this.ws.terminate();
      else this.ws.close();
      return this.cierre;
    }
  }

  async function crearUsuario(elo = 1000) {
    contador += 1;
    const nick = `d${contador}_${sufijo}`;
    const [r] = await pool.query("INSERT INTO usuario (nick, email, password_hash) VALUES (?, ?, 'x')", [nick, `${nick}@prueba.local`]);
    await pool.query('INSERT INTO usuario_lenguaje (usuario_id, lenguaje_id, elo) SELECT ?, id, ? FROM lenguaje', [r.insertId, elo]);
    await pool.query('INSERT INTO practica_resuelta (usuario_id, problema_id) SELECT ?, id FROM problema WHERE id <> ?', [r.insertId, problemaId]);
    const usuario = { id: r.insertId, nick, token: jwt.sign({ sub: String(r.insertId), rol: 'JUGADOR' }, config.jwt.secreto, { expiresIn: '1h' }) };
    usuarios.push(usuario);
    return usuario;
  }

  const entrar = async (elo) => new Cliente(await crearUsuario(elo)).abrir();
  const fila = async (id) => (await pool.query('SELECT * FROM duelo WHERE id = ?', [id]))[0][0];
  const entregas = async (id) => (await pool.query('SELECT * FROM entrega WHERE duelo_id = ? ORDER BY id', [id]))[0];
  const saldo = async ({ usuario }) => (await pool.query('SELECT u.monedas, ul.elo FROM usuario u JOIN usuario_lenguaje ul ON ul.usuario_id = u.id AND ul.lenguaje_id = 1 WHERE u.id = ?', [usuario.id]))[0][0];

  async function duelo(elos = [1000, 1000]) {
    const a = await entrar(elos[0]);
    const b = await entrar(elos[1]);
    a.enviar('buscar', { lenguaje: 'Python' });
    await a.esperar('buscando');
    b.enviar('buscar', { lenguaje: 'Python' });
    const [inicio] = await Promise.all([a.esperar('duelo_empieza'), b.esperar('duelo_empieza')]);
    return { a, b, id: inicio.dueloId, inicio };
  }

  describe('Duelos con base de datos y juez reales', { concurrency: false }, () => {
    before(async () => {
      const [r] = await pool.query("INSERT INTO problema (lenguaje_id, titulo, enunciado, dificultad, limite_tiempo_ms) VALUES (1, ?, 'Escribe el doble del número', 'FACIL', 4000)", [`Doble ${sufijo}`]);
      problemaId = r.insertId;
      await pool.query('INSERT INTO caso_prueba (problema_id, entrada, salida_esperada, oculto) VALUES (?, 1, 2, FALSE), (?, 2, 4, TRUE), (?, 3, 6, TRUE), (?, 4, 8, TRUE)', Array(4).fill(problemaId));
      const destino = new URL(JUEZ);
      const abiertas = new Set();
      interruptor = net.createServer((entrada) => {
        if (!encendido) return entrada.destroy();
        const salida = net.connect(Number(destino.port), destino.hostname);
        for (const s of [entrada, salida]) {
          abiertas.add(s);
          s.on('error', () => {});
          s.on('close', () => { abiertas.delete(s); entrada.destroy(); salida.destroy(); });
        }
        return entrada.pipe(salida).pipe(entrada);
      });
      interruptor.apagar = () => { encendido = false; abiertas.forEach((s) => s.destroy()); };
      await new Promise((listo) => interruptor.listen(0, '127.0.0.1', listo));
      config.juez.url = `http://127.0.0.1:${interruptor.address().port}`;
      servidor = http.createServer(app);
      wss = iniciarSocketDuelos(servidor);
      await new Promise((listo) => servidor.listen(0, '127.0.0.1', listo));
      puerto = servidor.address().port;
      await duelos.arrancar();
    });

    beforeEach(() => {
      encendido = true;
      duelos.fallosJuez = 0;
      Object.assign(duelos.opciones, DE_SERIE);
      for (const cliente of clientes) cliente.ws?.terminate();
      clientes.clear();
    });

    after(async () => {
      for (const cliente of clientes) cliente.ws?.terminate();
      await duelos.apagar();
      wss.close();
      servidor.close();
      servidor.closeAllConnections();
      interruptor.apagar();
      interruptor.close();
      await espera(200);
      const ids = usuarios.map((u) => u.id);
      await pool.query('DELETE FROM duelo WHERE problema_id = ? OR jugador1_id IN (?)', [problemaId, ids]);
      await pool.query('DELETE FROM practica_resuelta WHERE usuario_id IN (?)', [ids]);
      await pool.query('DELETE FROM caso_prueba WHERE problema_id = ?', [problemaId]);
      await pool.query('DELETE FROM problema WHERE id = ?', [problemaId]);
      await pool.query('DELETE FROM usuario WHERE id IN (?)', [ids]);
      await pool.end();
    });

    test('victoria y derrota: ELO, 25 monedas, entregas guardadas y nada del rival', async () => {
      const { a, b, id, inicio } = await duelo([1000, 1080]);
      assert.equal(inicio.problema.id, problemaId);
      assert.deepEqual(inicio.problema.ejemplos, [{ entrada: '1', salida: '2' }]);
      assert.equal(inicio.problema.casosOcultos, 3);
      assert.ok(inicio.restanteMs > 599_000);
      const media = await a.mandar(`${acierta(2)}\n# SECRETO-DE-A`);
      assert.deepEqual([media.estado, media.porcentaje], ['FALLA_CASO_OCULTO', 50]);
      const progreso = await b.esperar('progreso');
      assert.deepEqual(progreso, { tipo: 'progreso', dueloId: id, tu: 0, rival: 50 });
      assert.equal((await b.mandar('print(')).estado, 'ERROR_COMPILACION');
      assert.equal((await a.mandar(BIEN)).estado, 'CORRECTO');
      const [ga, gb] = await Promise.all([a.esperar('duelo_fin'), b.esperar('duelo_fin')]);
      assert.deepEqual([ga.resultado, ga.motivo, ga.monedasGanadas, ga.monedas, gb.resultado, gb.monedasGanadas], ['victoria', 'SOLUCION', 25, 25, 'derrota', 0]);
      assert.deepEqual(ga.elo, { antes: 1000, despues: 1020, cambio: 20 });
      assert.deepEqual(gb.elo, { antes: 1080, despues: 1060, cambio: -20 });
      const d = await fila(id);
      assert.deepEqual([d.estado, d.ganador_id, d.elo_cambio_jugador1, d.elo_cambio_jugador2], ['FINALIZADO', a.usuario.id, 20, -20]);
      assert.deepEqual((await entregas(id)).map((e) => [e.usuario_id, e.porcentaje_tests]), [[a.usuario.id, 50], [b.usuario.id, 0], [a.usuario.id, 100]]);
      assert.ok((await entregas(id))[2].tiempo_ms > 0);
      assert.deepEqual([await saldo(a), await saldo(b)], [{ monedas: 25, elo: 1020 }, { monedas: 0, elo: 1060 }]);
      assert.doesNotMatch(JSON.stringify(b.historial), /SECRETO-DE-A|email|@prueba/);
      assert.doesNotMatch(JSON.stringify([...a.historial, ...b.historial]), /"entrada":"[234]"/);
    });

    test('los dos aciertan a la vez: gana quien llegó antes aunque se corrija después', async () => {
      const { a, b, id } = await duelo();
      const deA = a.mandar(lenta(BIEN, 1));
      await espera(150);
      const deB = b.mandar(BIEN);
      assert.equal((await deB).estado, 'CORRECTO');
      assert.equal((await fila(id)).estado, 'EN_CURSO');
      assert.equal((await deA).estado, 'CORRECTO');
      assert.equal((await a.esperar('duelo_fin')).resultado, 'victoria');
      assert.equal((await b.esperar('duelo_fin')).resultado, 'derrota');
    });

    test('tiempo agotado: mejor porcentaje, desempate por orden y empate sin aciertos', async () => {
      duelos.opciones.duracionMs = 5000;
      const partidas = [
        { envios: [['a', acierta(1)], ['b', acierta(3)]], gana: 'b' },
        { envios: [['b', acierta(2)], ['a', acierta(1)], ['a', acierta(2)]], gana: 'b' },
        { envios: [['a', NADA]], gana: null },
      ];
      await Promise.all(partidas.map(async ({ envios, gana }, i) => {
        await espera(i * 700);
        const partida = await duelo([1000 + i * 1000, 1000 + i * 1000]);
        for (const [quien, codigo] of envios) await partida[quien].mandar(codigo);
        const [fa, fb] = await Promise.all([partida.a.esperar('duelo_fin'), partida.b.esperar('duelo_fin')]);
        const esperado = gana === null ? ['empate', 'empate'] : gana === 'a' ? ['victoria', 'derrota'] : ['derrota', 'victoria'];
        assert.deepEqual([fa.resultado, fb.resultado, fa.motivo], [...esperado, 'TIEMPO']);
        const d = await fila(partida.id);
        assert.equal(d.ganador_id, gana === null ? null : partida[gana].usuario.id);
        if (gana === null) assert.deepEqual([fa.monedasGanadas, fb.monedasGanadas, fa.elo.cambio], [0, 0, 0]);
      }));
    });

    test('un envío que llega a tiempo cuenta aunque se corrija con el reloj a cero, y después no se admite ninguno', async () => {
      duelos.opciones.duracionMs = 2500;
      const { a, b } = await duelo();
      await espera(1500);
      const tarde = a.mandar(lenta(BIEN, 0.6));
      await espera(1300);
      assert.equal((await b.mandar(BIEN)).error, 'El duelo ya ha terminado.');
      assert.equal((await tarde).estado, 'CORRECTO');
      assert.deepEqual(((m) => [m.resultado, m.motivo])(await a.esperar('duelo_fin')), ['victoria', 'SOLUCION']);
    });

    test('rival encontrado: tres segundos, sin el problema, con victorias y lo que hay en juego', async () => {
      assert.equal(CUENTA, 3000);
      duelos.opciones.cuentaMs = CUENTA;
      const previa = await duelo();
      previa.a.enviar('rendirse');
      await previa.b.esperar('duelo_fin');
      const nuevo = await entrar(1000);
      nuevo.enviar('buscar', { lenguaje: 'Python' });
      await nuevo.esperar('buscando');
      previa.b.enviar('buscar', { lenguaje: 'Python' });
      const encontrado = await nuevo.esperar('rival_encontrado');
      const llegada = Date.now();
      assert.deepEqual(encontrado, {
        tipo: 'rival_encontrado', lenguaje: 'Python', amistoso: false, empiezaEnMs: encontrado.empiezaEnMs, duracionMs: 600_000,
        tu: { nick: nuevo.usuario.nick, elo: 1000, victorias: null },
        rival: { nick: previa.b.usuario.nick, elo: 1016, victorias: 100 },
        enJuego: { siGanas: 17, siEmpatas: 1, siPierdes: -15, monedas: 25 },
      });
      assert.ok(encontrado.empiezaEnMs > 2900);
      nuevo.enviar('cancelar_busqueda');
      assert.equal((await nuevo.esperar('error')).codigo, 'YA_EMPAREJADO');
      await espera(700);
      await nuevo.cerrar(true);
      const vuelta = await new Cliente(nuevo.usuario).abrir();
      assert.equal(vuelta.saludo.situacion, 'ENCONTRADO');
      assert.ok(vuelta.saludo.encuentro.empiezaEnMs < 2400);
      const inicio = await vuelta.esperar('duelo_empieza');
      assert.ok(Date.now() - llegada > 2850 && Date.now() - llegada < 3600);
      assert.ok(inicio.restanteMs > 599_800);
      vuelta.enviar('rendirse');
      await previa.b.esperar('duelo_fin');
    });

    test('irse durante la cuenta: no hay duelo y el otro vuelve a la cola con su espera', async () => {
      duelos.opciones.cuentaMs = 500;
      const a = await entrar(7000);
      const b = await entrar(7000);
      a.enviar('buscar', { lenguaje: 'Python' });
      await a.esperar('buscando');
      await espera(600);
      b.enviar('buscar', { lenguaje: 'Python' });
      await a.esperar('rival_encontrado');
      await b.cerrar(true);
      const otra = await a.esperar('buscando');
      assert.ok(otra.esperaMs > 1400, `espera ${otra.esperaMs}`);
      assert.ok(!a.historial.some((m) => m.tipo === 'duelo_empieza'));
      assert.equal(duelos.situaciones.has(b.usuario.id), false);
      a.enviar('cancelar_busqueda');
      await a.esperar('busqueda_cancelada');

      const c = await entrar();
      a.enviar('crear_sala', { lenguaje: 'Python' });
      const { codigo } = await a.esperar('sala_creada');
      c.enviar('entrar_sala', { codigo });
      const amistoso = await a.esperar('rival_encontrado');
      assert.deepEqual([amistoso.amistoso, amistoso.enJuego.siGanas, amistoso.enJuego.monedas], [true, 0, 0]);
      await c.cerrar(true);
      assert.equal((await a.esperar('duelo_no_empieza')).motivo, 'RIVAL_NO_DISPONIBLE');
    });

    test('el final lleva tiempos, envíos y rival, y se recupera al volver', async () => {
      const { a, b } = await duelo([1000, 1040]);
      await b.mandar(NADA);
      await espera(1100);
      await a.mandar(NADA);
      await a.mandar(BIEN);
      const [fa, fb] = await Promise.all([a.esperar('duelo_fin'), b.esperar('duelo_fin')]);
      assert.ok(fa.segundos.tu >= 1 && fa.segundos.tu < 6);
      assert.deepEqual([fa.segundos.rival, fa.terminoEn, fa.envios, fa.rival], [null, fa.segundos.tu, { tu: 2, rival: 1 }, { nick: b.usuario.nick, elo: 1040 }]);
      assert.deepEqual([fb.segundos, fb.envios, fb.rival.elo], [{ tu: null, rival: fa.segundos.tu }, { tu: 1, rival: 2 }, 1000]);
      await b.cerrar();
      const vuelta = await new Cliente(b.usuario).abrir();
      const { revanchaMs, ...final } = vuelta.saludo.ultimoFin;
      const { revanchaMs: total, tipo, ...original } = fb;
      assert.deepEqual(final, original);
      assert.ok(revanchaMs > 0 && revanchaMs <= total);
      await vuelta.cerrar();
      a.enviar('revancha', { dueloId: fa.dueloId });
      assert.equal((await a.esperar('error')).codigo, 'RIVAL_AUSENTE');
    });

    test('rendirse es perder', async () => {
      const { a, b, id } = await duelo();
      a.enviar('rendirse');
      assert.deepEqual(((m) => [m.resultado, m.motivo, m.elo.cambio])(await a.esperar('duelo_fin')), ['derrota', 'RENDICION', -16]);
      assert.equal((await b.esperar('duelo_fin')).monedasGanadas, 25);
      assert.equal((await fila(id)).ganador_id, b.usuario.id);
    });

    test('desconectarse y volver recupera el duelo', async () => {
      duelos.opciones.graciaMs = 1500;
      const { a, b, id } = await duelo();
      await a.mandar(acierta(1));
      await a.cerrar(true);
      assert.equal((await b.esperar('rival_desconectado')).esperaMs, 1500);
      await espera(700);
      const vuelta = await new Cliente(a.usuario).abrir();
      assert.equal(vuelta.saludo.situacion, 'DUELO');
      assert.equal(vuelta.saludo.duelo.dueloId, id);
      assert.deepEqual([vuelta.saludo.duelo.tu.porcentaje, vuelta.saludo.duelo.problema.id], [25, problemaId]);
      await b.esperar('rival_conectado');
      await espera(1200);
      assert.equal((await fila(id)).estado, 'EN_CURSO');
      vuelta.enviar('rendirse');
      await vuelta.esperar('duelo_fin');
    });

    test('no volver es perder, e irse los dos cancela', async () => {
      duelos.opciones.graciaMs = 800;
      const uno = await duelo();
      await uno.a.cerrar(true);
      assert.deepEqual(((m) => [m.resultado, m.motivo])(await uno.b.esperar('duelo_fin')), ['victoria', 'ABANDONO']);
      const vuelta = await new Cliente(uno.a.usuario).abrir();
      assert.deepEqual([vuelta.saludo.situacion, vuelta.saludo.ultimoDuelo.resultado], ['LIBRE', 'derrota']);

      const dos = await duelo();
      await dos.a.cerrar();
      await espera(400);
      await dos.b.cerrar();
      await espera(1200);
      const d = await fila(dos.id);
      assert.deepEqual([d.estado, d.ganador_id, d.elo_cambio_jugador1], ['CANCELADO', null, null]);
      assert.deepEqual(await saldo(dos.a), { monedas: 0, elo: 1000 });
    });

    test('dos pestañas: una sola búsqueda, los avisos llegan a las dos y cerrar una no abandona', async () => {
      duelos.opciones.graciaMs = 500;
      const a = await entrar();
      const otra = await new Cliente(a.usuario).abrir();
      a.enviar('buscar', { lenguaje: 'Python' });
      otra.enviar('buscar', { lenguaje: 'Python' });
      otra.enviar('crear_sala', { lenguaje: 'Python' });
      assert.equal((await otra.esperar('error')).codigo, 'YA_OCUPADO');
      assert.equal((await otra.esperar('error')).codigo, 'YA_OCUPADO');
      await espera(1300);
      assert.ok(!a.historial.some((m) => m.tipo === 'duelo_empieza'), 'no juega contra sí mismo');
      const b = await entrar();
      b.enviar('buscar', { lenguaje: 'Python' });
      const [m1, m2] = await Promise.all([a.esperar('duelo_empieza'), otra.esperar('duelo_empieza')]);
      assert.equal(m1.dueloId, m2.dueloId);
      await a.cerrar();
      await espera(900);
      assert.equal((await fila(m1.dueloId)).estado, 'EN_CURSO');
      otra.enviar('rendirse');
      await b.esperar('duelo_fin');
    });

    test('cancelar: antes de tener rival funciona, justo al encontrarlo no deja a nadie a medias', async () => {
      const solo = await entrar();
      solo.enviar('buscar', { lenguaje: 'Python' });
      await solo.esperar('buscando');
      solo.enviar('cancelar_busqueda');
      await solo.esperar('busqueda_cancelada');
      solo.enviar('cancelar_busqueda');
      assert.equal((await solo.esperar('error')).codigo, 'SIN_BUSQUEDA');

      const finales = await Promise.all(Array.from({ length: 8 }, async (_, i) => {
        const a = await entrar(3000 + i * 1000);
        const b = await entrar(3000 + i * 1000);
        a.enviar('buscar', { lenguaje: 'Python' });
        await a.esperar('buscando');
        b.enviar('buscar', { lenguaje: 'Python' });
        await espera(i * 6);
        a.enviar('cancelar_busqueda');
        await espera(1500);
        const cancelo = a.historial.some((m) => m.tipo === 'busqueda_cancelada');
        const juegan = [a, b].map((c) => c.historial.some((m) => m.tipo === 'duelo_empieza'));
        assert.deepEqual(juegan, cancelo ? [false, false] : [true, true]);
        if (!cancelo) assert.ok(a.historial.some((m) => m.codigo === 'YA_EMPAREJADO'));
        a.enviar(cancelo ? 'ping' : 'rendirse');
        b.enviar(cancelo ? 'cancelar_busqueda' : 'ping');
        await espera(300);
        return cancelo;
      }));
      assert.ok(finales.includes(false));
    });

    test('la búsqueda amplía el rango y avisa', async () => {
      Object.assign(duelos.opciones, { rangoCadaMs: 1000, buscarCadaMs: 200 });
      duelos.colas.clear();
      const a = await entrar(1000);
      const b = await entrar(1250);
      a.enviar('buscar', { lenguaje: 'Python' });
      b.enviar('buscar', { lenguaje: 'Python' });
      assert.equal((await a.esperar('buscando')).rango, 100);
      assert.equal((await a.esperar('buscando')).rango, 200);
      await Promise.all([a.esperar('duelo_empieza', 5000), b.esperar('duelo_empieza', 5000)]);
      a.enviar('rendirse');
      await b.esperar('duelo_fin');
      duelos.colas.clear();
    });

    test('salas: amistosas, sin ELO ni monedas, con caducidad y límite de códigos', async () => {
      const a = await entrar(1000);
      const b = await entrar(2500);
      a.enviar('crear_sala', { lenguaje: 'Python' });
      const { codigo, caducaEnMs } = await a.esperar('sala_creada');
      assert.match(codigo, /^[A-HJKMNP-Z2-9]{6}$/);
      assert.ok(caducaEnMs > 599_000);
      a.enviar('entrar_sala', { codigo });
      assert.equal((await a.esperar('error')).codigo, 'YA_OCUPADO');
      b.enviar('entrar_sala', { codigo: codigo.toLowerCase() });
      const inicio = await b.esperar('duelo_empieza');
      assert.deepEqual([inicio.amistoso, inicio.enJuego.siGanas, inicio.enJuego.monedas], [true, 0, 0]);
      await b.mandar(BIEN);
      const fin = await b.esperar('duelo_fin');
      assert.deepEqual([fin.resultado, fin.elo, fin.monedasGanadas], ['victoria', null, 0]);
      const d = await fila(inicio.dueloId);
      assert.deepEqual([d.codigo_sala, d.elo_cambio_jugador1, d.elo_cambio_jugador2], [codigo, 0, 0]);
      assert.deepEqual(await saldo(b), { monedas: 0, elo: 2500 });

      duelos.opciones.salaMs = 300;
      a.enviar('crear_sala', { lenguaje: 'Python' });
      const vieja = await a.esperar('sala_creada');
      assert.equal((await a.esperar('sala_cerrada')).motivo, 'CADUCADA');
      const c = await entrar();
      c.enviar('entrar_sala', { codigo: vieja.codigo });
      assert.equal((await c.esperar('error')).codigo, 'SALA_NO_EXISTE');
      for (let i = 0; i < 9; i += 1) {
        c.enviar('entrar_sala', { codigo: 'AAAAAA' });
        assert.equal((await c.esperar('error')).codigo, 'SALA_NO_EXISTE');
      }
      c.enviar('entrar_sala', { codigo: 'AAAAAA' });
      assert.equal((await c.esperar('error')).codigo, 'DEMASIADOS_CODIGOS');
    });

    test('dos jugadores con el mismo código a la vez: solo entra uno', async () => {
      const [a, b, c] = [await entrar(), await entrar(), await entrar()];
      a.enviar('crear_sala', { lenguaje: 'Python' });
      const { codigo } = await a.esperar('sala_creada');
      b.enviar('entrar_sala', { codigo });
      c.enviar('entrar_sala', { codigo });
      await a.esperar('duelo_empieza');
      await espera(500);
      const dentro = [b, c].filter((x) => x.historial.some((m) => m.tipo === 'duelo_empieza'));
      assert.equal(dentro.length, 1);
      a.enviar('rendirse');
      await a.esperar('duelo_fin');
    });

    test('juez caído: no se empieza, y si cae a mitad se cancela sin cambios', async () => {
      const cola = await entrar(9000);
      interruptor.apagar();
      cola.enviar('buscar', { lenguaje: 'Python' });
      assert.equal((await cola.esperar('error')).codigo, 'JUEZ_NO_DISPONIBLE');
      cola.enviar('crear_sala', { lenguaje: 'Python' });
      assert.equal((await cola.esperar('error')).codigo, 'JUEZ_NO_DISPONIBLE');
      encendido = true;

      cola.enviar('buscar', { lenguaje: 'Python' });
      await cola.esperar('buscando');
      interruptor.apagar();
      const rival = { id: (await crearUsuario(9000)).id };
      duelos.conectar(rival.id, () => {});
      duelos.situaciones.set(rival.id, { tipo: 'COMPROBANDO' });
      duelos.meterEnCola({ id: rival.id, elo: 9000, desde: duelos.ahora() }, 'Python');
      assert.equal((await cola.esperar('duelo_no_empieza')).motivo, 'JUEZ_NO_DISPONIBLE');
      encendido = true;

      const enviando = await duelo();
      const respuesta = enviando.a.mandar(lenta(BIEN, 1.5));
      await espera(600);
      interruptor.apagar();
      assert.deepEqual(((r) => [r.estado, r.error])(await respuesta), [503, 'Corrección no disponible']);
      const fin = await enviando.b.esperar('duelo_fin');
      assert.deepEqual([fin.resultado, fin.motivo, fin.elo, fin.revanchaMs], ['cancelado', 'JUEZ_NO_DISPONIBLE', null, 0]);
      assert.equal((await fila(enviando.id)).estado, 'CANCELADO');
      assert.deepEqual(await saldo(enviando.a), { monedas: 0, elo: 1000 });
      encendido = true;

      const quietos = await duelo();
      interruptor.apagar();
      assert.equal((await quietos.a.esperar('duelo_fin', 20_000)).motivo, 'JUEZ_NO_DISPONIBLE');
    });

    test('revancha: hace falta que acepten los dos', async () => {
      const { a, b, id } = await duelo();
      a.enviar('rendirse');
      await Promise.all([a.esperar('duelo_fin'), b.esperar('duelo_fin')]);
      a.enviar('revancha', { dueloId: id });
      await a.esperar('revancha_pedida');
      await b.esperar('revancha_propuesta');
      a.enviar('revancha', { dueloId: id });
      await espera(500);
      assert.ok(!a.mensajes.some((m) => m.tipo === 'duelo_empieza'));
      b.enviar('revancha', { dueloId: id });
      const nuevo = await a.esperar('duelo_empieza');
      assert.notEqual(nuevo.dueloId, id);
      assert.equal(nuevo.tu.elo, 984);
      b.enviar('rendirse');
      await Promise.all([a.esperar('duelo_fin'), b.esperar('duelo_fin')]);
      a.enviar('revancha', { dueloId: nuevo.dueloId });
      await b.esperar('revancha_propuesta');
      b.enviar('rechazar_revancha', { dueloId: nuevo.dueloId });
      assert.equal((await a.esperar('revancha_cancelada')).motivo, 'RECHAZADA');
      const intruso = await entrar();
      intruso.enviar('revancha', { dueloId: nuevo.dueloId });
      assert.equal((await intruso.esperar('error')).codigo, 'SIN_REVANCHA');
    });

    test('muchos finales a la vez pagan una sola vez', async () => {
      const { a, b, id } = await duelo();
      const final = { estado: 'FINALIZADO', premio: 25, duracionSegundos: 600 };
      const resultados = await Promise.all([
        ...Array.from({ length: 8 }, (_, i) => cerrar(id, { ...final, ganadorId: i % 2 ? a.usuario.id : b.usuario.id })),
        a.mandar(BIEN),
      ]);
      assert.equal(resultados.slice(0, 8).filter(Boolean).length, 1);
      a.enviar('rendirse');
      await espera(500);
      const [sa, sb] = [await saldo(a), await saldo(b)];
      assert.equal(sa.monedas + sb.monedas, 25);
      assert.deepEqual([sa.elo, sb.elo].sort(), [1016, 984].sort());
    });

    test('enviar justo al cerrarse el duelo no pierde el envío ni el cierre', async () => {
      const [a, b] = [await crearUsuario(), await crearUsuario()];
      for (let ronda = 0; ronda < 15; ronda += 1) {
        const [r] = await pool.query('INSERT INTO duelo (problema_id, jugador1_id, jugador2_id) VALUES (?, ?, ?)', [problemaId, a.id, b.id]);
        const final = { estado: 'FINALIZADO', premio: 25, duracionSegundos: 600, ganadorId: a.id };
        await Promise.all([
          ...Array.from({ length: 4 }, (_, i) => guardarEntrega(r.insertId, i % 2 ? a.id : b.id, 'x')),
          cerrar(r.insertId, final), cerrar(r.insertId, final),
          ...Array.from({ length: 4 }, (_, i) => guardarEntrega(r.insertId, i % 2 ? b.id : a.id, 'x')),
        ]);
        assert.equal((await entregas(r.insertId)).length, 8);
      }
      assert.equal((await saldo({ usuario: a })).monedas, 15 * 25);
    });

    test('Enviar está cerrado fuera del duelo y Práctica durante él', async () => {
      const fuera = await entrar();
      assert.equal((await fuera.mandar(BIEN)).estado, 403);
      const { a, b } = await duelo();
      const otro = (await pool.query('SELECT id FROM problema WHERE id <> ? AND lenguaje_id = 1 AND activo = TRUE LIMIT 1', [problemaId]))[0][0].id;
      assert.equal((await a.mandar(BIEN, `/problemas/${otro}/enviar`)).estado, 403);
      const practica = await a.mandar(BIEN, `/practica/${problemaId}/enviar`);
      assert.deepEqual([practica.estado, practica.error.startsWith('Estás jugando')], [409, true]);
      assert.equal((await a.mandar(BIEN, `/problemas/${problemaId}/ejecutar`)).total, 1);
      assert.equal((await fila(duelos.dueloDe(a.usuario.id).id)).estado, 'EN_CURSO');
      const primero = a.mandar(lenta(NADA, 0.3));
      await espera(80);
      assert.equal((await a.mandar(BIEN)).estado, 429);
      await primero;
      b.enviar('rendirse');
      await a.esperar('duelo_fin');
      assert.equal((await a.mandar(BIEN)).estado, 403);
    });

    test('una cuenta bloqueada no entra, no busca y pierde su duelo', async () => {
      const { a, b } = await duelo();
      const { bloquear } = await import('../src/services/admin-account-service.js');
      const [[admin]] = await pool.query("SELECT id, rol FROM usuario WHERE rol = 'ADMIN' LIMIT 1");
      await bloquear(admin, a.usuario.id, { duracion: '24h', motivo: 'Prueba de bloqueo' });
      assert.equal(await a.cierre, 4403);
      assert.deepEqual(((m) => [m.resultado, m.motivo])(await b.esperar('duelo_fin')), ['victoria', 'CUENTA_BLOQUEADA']);
      const ws = new WebSocket(`ws://127.0.0.1:${puerto}/ws`);
      ws.on('open', () => ws.send(JSON.stringify({ tipo: 'entrar', token: a.usuario.token })));
      assert.equal(await new Promise((listo) => ws.on('close', listo)), 4403);
      await pool.query('DELETE FROM auditoria_admin WHERE accion LIKE ?', [`Bloqueó a ${a.usuario.nick}%`]);

      const { a: c, b: d } = await duelo();
      await pool.query("UPDATE usuario SET estado = 'BLOQUEADO', motivo_bloqueo = 'directo' WHERE id = ?", [c.usuario.id]);
      assert.equal((await d.esperar('duelo_fin', 12_000)).motivo, 'CUENTA_BLOQUEADA');
    });

    test('el socket rechaza tokens en la dirección, sesiones falsas, ráfagas y mensajes grandes', async () => {
      const cerrado = (url, alAbrir) => new Promise((listo) => {
        const ws = new WebSocket(url);
        ws.on('error', () => {});
        ws.on('open', () => alAbrir?.(ws));
        ws.on('close', listo);
      });
      const base = `ws://127.0.0.1:${puerto}/ws`;
      const u = await crearUsuario();
      assert.equal(await cerrado(`${base}?token=${u.token}`), 4400);
      assert.equal(await cerrado(base, (ws) => ws.send(JSON.stringify({ tipo: 'entrar', token: 'falso' }))), 4401);
      assert.equal(await cerrado(base, (ws) => ws.send('x'.repeat(3000))), 1009);
      const c = await new Cliente(u).abrir();
      c.ws.send('no es json');
      assert.equal((await c.esperar('error')).codigo, 'MENSAJE_NO_VALIDO');
      c.enviar('constructor');
      assert.equal((await c.esperar('error')).codigo, 'MENSAJE_DESCONOCIDO');
      c.enviar('buscar', { lenguaje: 'HTML' });
      assert.equal((await c.esperar('error')).codigo, 'SIN_PARTIDAS');
      c.enviar('buscar', { lenguaje: { $gt: '' } });
      assert.equal((await c.esperar('error')).codigo, 'LENGUAJE_NO_VALIDO');
      for (let i = 0; i < 60; i += 1) c.enviar('ping');
      assert.equal(await c.cierre, 4429);
      assert.equal(await cerrado(base), 4408);
    });

    test('si la API se cae, los duelos en curso se cancelan al volver', async () => {
      let otroPuerto;
      const levantar = async () => {
        const proceso = spawn(process.execPath, ['src/index.js'], { env: { ...process.env, PORT: '0', JUEZ_URL: JUEZ, TELEGRAM_BOT_TOKEN: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
        let texto = '';
        await new Promise((listo, fallo) => {
          proceso.stdout.on('data', (d) => { texto += d; if (texto.includes('Duelos listos')) listo(); });
          proceso.stderr.on('data', (d) => { texto += d; });
          proceso.on('exit', () => fallo(new Error(texto)));
        });
        otroPuerto = Number(texto.match(/en el puerto (\d+)/)[1]);
        return { proceso, texto: () => texto };
      };
      const jugar = async () => {
        const [a, b] = [new Cliente(await crearUsuario(), otroPuerto), new Cliente(await crearUsuario(), otroPuerto)];
        await a.abrir();
        await b.abrir();
        for (const c of [a, b]) c.enviar('buscar', { lenguaje: 'Python' });
        const { dueloId } = await a.esperar('duelo_empieza');
        await b.esperar('duelo_empieza');
        return { a, b, dueloId };
      };
      const primera = await levantar();
      const partida = await jugar();
      assert.equal((await partida.a.mandar(acierta(2))).porcentaje, 50);
      primera.proceso.kill('SIGKILL');
      await partida.a.cierre;
      assert.equal((await fila(partida.dueloId)).estado, 'EN_CURSO');
      const segunda = await levantar();
      assert.match(segunda.texto(), /Cancelados por el reinicio: 1/);
      const d = await fila(partida.dueloId);
      assert.deepEqual([d.estado, d.elo_cambio_jugador1], ['CANCELADO', null]);
      const vuelta = await new Cliente(partida.a.usuario, otroPuerto).abrir();
      assert.deepEqual([vuelta.saludo.situacion, vuelta.saludo.ultimoDuelo.resultado], ['LIBRE', 'cancelado']);

      const otra = await jugar();
      segunda.proceso.kill('SIGTERM');
      assert.deepEqual(((m) => [m.resultado, m.motivo])(await otra.a.esperar('duelo_fin')), ['cancelado', 'REINICIO']);
      assert.equal(await otra.a.cierre, 1012);
      assert.equal((await fila(otra.dueloId)).estado, 'CANCELADO');
    });

    test('veinte duelos a la vez', async () => {
      const partidas = await Promise.all(Array.from({ length: 20 }, async (_, i) => {
        const elo = 20_000 + i * 1000;
        const partida = await duelo([elo, elo]);
        assert.ok(partida.inicio.rival.nick);
        return partida;
      }));
      assert.equal(duelos.duelos.size, 20);
      const inicio = Date.now();
      await Promise.all(partidas.map(async ({ a, b }) => {
        const [ra, rb] = await Promise.all([a.mandar(acierta(2)), b.mandar(acierta(1))]);
        assert.deepEqual([ra.porcentaje, rb.porcentaje], [50, 25]);
        assert.equal((await a.mandar(BIEN)).estado, 'CORRECTO');
        const [fa, fb] = await Promise.all([a.esperar('duelo_fin', 60_000), b.esperar('duelo_fin', 60_000)]);
        assert.deepEqual([fa.resultado, fb.resultado], ['victoria', 'derrota']);
      }));
      console.log(`veinte duelos y 60 envíos en ${((Date.now() - inicio) / 1000).toFixed(1)} s`);
      for (const { a, b, id } of partidas) {
        const [sa, sb] = [await saldo(a), await saldo(b)];
        assert.deepEqual([sa.monedas, sb.monedas, (sa.elo + sb.elo) % 1000], [25, 0, 0]);
        assert.equal((await entregas(id)).length, 3);
      }
      assert.equal(duelos.duelos.size, 0);
    });
  });
}
