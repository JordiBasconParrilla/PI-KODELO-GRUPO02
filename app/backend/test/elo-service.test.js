import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularCambio, ELO_INICIAL, FACTOR_K, nuevoElo, probabilidadDeGanar } from '../src/services/elo-service.js';

describe('Servicio de ELO', () => {
  test('dos jugadores con el mismo ELO tienen un 50 % de probabilidad de ganar', () => {
    assert.equal(probabilidadDeGanar(1000, 1000), 0.5);
  });

  test('entre dos jugadores con el mismo ELO, ganar da +16 y perder −16', () => {
    assert.equal(FACTOR_K, 32);
    assert.equal(calcularCambio(ELO_INICIAL, ELO_INICIAL, 1), 16);
    assert.equal(calcularCambio(ELO_INICIAL, ELO_INICIAL, 0), -16);
  });

  test('ganar a un rival con más ELO da más puntos que ganar a uno con menos', () => {
    const contraFuerte = calcularCambio(1000, 1200, 1);
    const contraDebil = calcularCambio(1200, 1000, 1);
    assert.equal(contraFuerte, 24);
    assert.equal(contraDebil, 8);
    assert.ok(contraFuerte > contraDebil);
  });

  test('lo que gana uno lo pierde el otro (suma cero)', () => {
    for (const [a, b] of [[1000, 1000], [1000, 1200], [1350, 980], [800, 1600]]) {
      assert.equal(calcularCambio(a, b, 1) + calcularCambio(b, a, 0), 0, `${a} contra ${b}`);
    }
  });

  test('un empate entre jugadores con el mismo ELO no cambia nada', () => {
    assert.equal(calcularCambio(1000, 1000, 0.5), 0);
  });

  test('un resultado que no es 1, 0.5 o 0 se rechaza', () => {
    assert.throws(() => calcularCambio(1000, 1000, 2), RangeError);
    assert.throws(() => calcularCambio(1000, 1000, '1'), RangeError);
  });

  test('el ELO nunca baja de 0', () => {
    assert.equal(nuevoElo(10, 10, 0), 0);
    assert.equal(nuevoElo(1000, 1000, 1), 1016);
  });
});
