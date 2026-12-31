import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mejorRacha } from '../src/services/user-service.js';
import { resumirResultados } from '../src/services/ranking-service.js';

describe('mejorRacha', () => {
  test('sin duelos es cero', () => {
    assert.equal(mejorRacha([]), 0);
  });

  test('cuenta la serie más larga, no la última', () => {
    assert.equal(mejorRacha(['victoria', 'derrota', 'victoria', 'victoria', 'victoria', 'derrota']), 3);
  });

  test('un empate corta la racha', () => {
    assert.equal(mejorRacha(['victoria', 'victoria', 'empate', 'victoria']), 2);
  });
});

describe('resumirResultados', () => {
  const lista = (texto) => [...texto].map((letra) => ({ ganado: letra === 'V' }));

  test('sin duelos', () => {
    assert.deepEqual(resumirResultados([]), { duelos: 0, victorias: 0, racha: 0 });
  });

  test('la racha empieza en el duelo más reciente', () => {
    assert.deepEqual(resumirResultados(lista('VVDVVV')), { duelos: 6, victorias: 5, racha: 2 });
    assert.deepEqual(resumirResultados(lista('DVV')), { duelos: 3, victorias: 2, racha: 0 });
    assert.deepEqual(resumirResultados(lista('VV')), { duelos: 2, victorias: 2, racha: 2 });
  });
});
