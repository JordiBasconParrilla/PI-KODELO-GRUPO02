import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ganadorPorPorcentaje, ganadorPorSolucion, mejorMarca } from '../src/utils/arbitro.js';
import { generarCodigo, leerCodigo } from '../src/utils/codigo-sala.js';
import { ColaRivales } from '../src/utils/cola-rivales.js';

const envio = (orden, usuarioId, porcentaje, pendiente = false) => ({ orden, usuarioId, porcentaje, pendiente });
const cola = () => new ColaRivales({ rangoInicial: 100, rangoPaso: 100, rangoCadaMs: 10_000 });

describe('Cola de rivales', () => {
  test('empieza en ±100 y amplía 100 cada 10 segundos', () => {
    const c = cola();
    c.meter({ id: 1, elo: 1000, desde: 0 });
    c.meter({ id: 2, elo: 1250, desde: 0 });
    assert.equal(c.siguientePareja(0), null);
    assert.equal(c.siguientePareja(19_999), null);
    assert.deepEqual(c.siguientePareja(20_000).map((j) => j.id), [1, 2]);
    assert.equal(c.esperando.length, 0);
  });
  test('a quien acaba de llegar también se le respeta su ±100', () => {
    const c = cola();
    c.meter({ id: 1, elo: 1000, desde: 0 });
    c.meter({ id: 2, elo: 1300, desde: 60_000 });
    assert.equal(c.siguientePareja(60_000), null);
    assert.ok(c.siguientePareja(80_000));
  });
  test('elige al más parecido y nunca a uno mismo', () => {
    const c = cola();
    for (const [id, elo] of [[1, 1000], [1, 1000], [2, 1080], [3, 1020]]) c.meter({ id, elo, desde: id });
    assert.deepEqual(c.siguientePareja(10).map((j) => j.id), [1, 3]);
  });
});

describe('Árbitro', () => {
  test('gana el envío correcto que llegó antes, aunque se corrija después', () => {
    assert.equal(ganadorPorSolucion([envio(1, 'a', 0, true), envio(2, 'b', 100)]), null);
    assert.equal(ganadorPorSolucion([envio(2, 'b', 100), envio(1, 'a', 100)]), 'a');
    assert.equal(ganadorPorSolucion([envio(1, 'a', 50), envio(2, 'b', 100), envio(3, 'a', 0, true)]), 'b');
  });
  test('por tiempo gana el mejor porcentaje y, si empatan, quien llegó antes a él', () => {
    assert.equal(ganadorPorPorcentaje([envio(1, 'a', 25), envio(2, 'b', 50)], ['a', 'b']), 'b');
    assert.equal(ganadorPorPorcentaje([envio(1, 'a', 25), envio(2, 'b', 50), envio(3, 'a', 50), envio(4, 'b', 50)], ['a', 'b']), 'b');
    assert.equal(ganadorPorPorcentaje([envio(1, 'a', 0), envio(2, 'b', 0)], ['a', 'b']), null);
    assert.deepEqual(mejorMarca([], 'a'), { porcentaje: 0, orden: Infinity });
  });
});

test('los códigos de sala tienen 6 caracteres sin letras que se confundan', () => {
  for (let i = 0; i < 500; i += 1) assert.match(generarCodigo(), /^[A-HJKMNP-Z2-9]{6}$/);
  assert.equal(leerCodigo(' abc234 '), 'ABC234');
  for (const malo of ['ABC10O', 'ABC', null, {}, 'ABC2345']) assert.equal(leerCodigo(malo), null);
});
