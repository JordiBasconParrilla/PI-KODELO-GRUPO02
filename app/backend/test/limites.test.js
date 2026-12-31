import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Freno } from '../src/utils/freno.js';
import { redDe } from '../src/utils/ip.js';

function crear(opciones = {}) {
  const reloj = { ahora: 1_000_000 };
  const freno = new Freno({ libres: 3, esperaMs: 1000, maximoMs: 5000, olvidoMs: 60_000, reloj: () => reloj.ahora, ...opciones });
  return { freno, reloj };
}

describe('Freno de intentos', () => {
  test('la espera se dobla hasta el máximo', () => {
    const { freno, reloj } = crear();
    const esperas = [];
    for (let i = 0; i < 7; i += 1) {
      freno.anotar('a');
      esperas.push(freno.espera('a'));
      reloj.ahora += freno.espera('a');
    }
    assert.deepEqual(esperas, [0, 0, 1000, 2000, 4000, 5000, 5000]);
  });

  test('cada clave va por su cuenta', () => {
    const { freno } = crear();
    for (let i = 0; i < 3; i += 1) freno.anotar('a');
    assert.equal(freno.espera('a'), 1000);
    assert.equal(freno.espera('b'), 0);
  });

  test('acertar borra la cuenta y devuelve solo un intento de la IP', () => {
    const { freno } = crear();
    freno.anotar('cuenta');
    freno.anotar('cuenta');
    freno.olvidar('cuenta');
    assert.equal(freno.leer('cuenta'), null);
    for (let i = 0; i < 3; i += 1) freno.anotar('ip');
    freno.devolver('ip');
    assert.equal(freno.leer('ip').intentos, 2);
    freno.anotar('ip');
    assert.equal(freno.espera('ip'), 1000);
  });

  test('se olvida pasado el tiempo sin intentos', () => {
    const { freno, reloj } = crear();
    for (let i = 0; i < 3; i += 1) freno.anotar('a');
    reloj.ahora += 1000 + 59_999;
    assert.equal(freno.leer('a').intentos, 3);
    reloj.ahora += 1;
    assert.equal(freno.leer('a'), null);
  });

  test('la memoria tiene tope y conserva a quien está esperando', () => {
    const { freno } = crear({ maximoClaves: 50 });
    for (let i = 0; i < 3; i += 1) freno.anotar('esperando');
    for (let i = 0; i < 500; i += 1) freno.anotar(`x${i}`);
    assert.equal(freno.claves.size, 50);
    assert.equal(freno.espera('esperando'), 1000);
  });
});

describe('Red de una IP', () => {
  test('IPv4 entera e IPv6 por bloque de 64 bits', () => {
    assert.equal(redDe('203.0.113.7'), '203.0.113.7');
    assert.equal(redDe('::ffff:203.0.113.7'), '203.0.113.7');
    assert.equal(redDe('2001:db8:1:2:aaaa::1'), '2001:db8:1:2::/64');
    assert.equal(redDe('2001:0DB8:1:2:ffff:1:2:3'), redDe('2001:db8:1:2::9'));
    assert.notEqual(redDe('2001:db8:1:3::1'), redDe('2001:db8:1:2::1'));
    assert.equal(redDe('::1'), '0:0:0:0::/64');
    assert.equal(redDe(undefined), 'desconocida');
    assert.equal(redDe('hola'), 'desconocida');
  });
});
