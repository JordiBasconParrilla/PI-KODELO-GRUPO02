import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conFechasLegibles, nombreDelDia } from '../src/utils/fechas.js';

test('nombreDelDia convierte el día del año en una fecha', () => {
  assert.equal(nombreDelDia(1, 2026), '1 de enero');
  assert.equal(nombreDelDia(365, 2026), '31 de diciembre');
  assert.equal(nombreDelDia(60, 2028), '29 de febrero');
  assert.equal(nombreDelDia(366, 2026), '31 de diciembre');
});

test('las acciones antiguas del registro también se leen con fecha', () => {
  assert.equal(conFechasLegibles('Editó la frase de KODY del día 1'), 'Editó la frase de KODY del 1 de enero');
  assert.equal(conFechasLegibles('Cerró la consulta de ana'), 'Cerró la consulta de ana');
});
