import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rangoDeElo } from '../src/utils/rangos.js';

test('rangoDeElo asigna el rango por ELO', () => {
  assert.equal(rangoDeElo(1750), 'Diamante');
  assert.equal(rangoDeElo(1000), 'Bronce II');
  assert.equal(rangoDeElo(0), 'Bronce I');
});

test('rangoDeElo no revienta sin ELO y devuelve null', () => {
  assert.equal(rangoDeElo(-Infinity), null);
  assert.equal(rangoDeElo(NaN), null);
});
