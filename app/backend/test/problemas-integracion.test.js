import { describe, test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const JUEZ = process.env.KODELO_TEST_JUEZ;

if (process.env.KODELO_TEST_DB !== '1' || !JUEZ) {
  describe('Problemas con el juez real', () => {
    test('omitida: define KODELO_TEST_DB=1, una base de datos de prueba y KODELO_TEST_JUEZ', { skip: true }, () => {});
  });
} else {
  if (!String(process.env.DB_NAME).includes('prueba')) {
    throw new Error('Las pruebas de integración solo se ejecutan en una base cuyo nombre contenga "prueba"');
  }
  const { config } = await import('../src/config/env.js');
  const { pool } = await import('../src/db/pool.js');
  const { evaluar, prepararCasos } = await import('../src/services/judge-service.js');
  config.juez.url = JUEZ;
  const soluciones = JSON.parse(readFileSync(new URL('./datos/soluciones.json', import.meta.url), 'utf8'));

  describe('Problemas con el juez real', { concurrency: false }, () => {
    after(() => pool.end());

    test('hay cinco por lenguaje, con ejemplo y cuatro tests ocultos o más', async () => {
      const cuenta = {};
      for (const { lenguaje, titulo } of soluciones) {
        const [[fila]] = await pool.query(
          `SELECT COALESCE(SUM(c.oculto = FALSE), 0) AS visibles, COALESCE(SUM(c.oculto), 0) AS ocultos
             FROM problema p
             JOIN lenguaje l ON l.id = p.lenguaje_id
             LEFT JOIN caso_prueba c ON c.problema_id = p.id
            WHERE l.nombre = ? AND p.titulo = ?`,
          [lenguaje, titulo]
        );
        assert.ok(Number(fila.visibles) >= 1, `${titulo}: sin ejemplos`);
        assert.ok(Number(fila.ocultos) >= 4, `${titulo}: ${fila.ocultos} ocultos`);
        cuenta[lenguaje] = (cuenta[lenguaje] ?? 0) + 1;
      }
      assert.deepEqual(cuenta, { Python: 5, JavaScript: 5, Java: 5, PHP: 5, SQL: 5 });
    });

    for (const { lenguaje, titulo, correcta, incorrecta } of soluciones) {
      test(`${lenguaje}: ${titulo}`, async () => {
        const [[problema]] = await pool.query(
          'SELECT p.*, l.nombre AS lenguaje FROM problema p JOIN lenguaje l ON l.id = p.lenguaje_id WHERE l.nombre = ? AND p.titulo = ?',
          [lenguaje, titulo]
        );
        const casos = await prepararCasos(problema, { soloEjemplos: false });
        const { veredicto: bien } = await evaluar(problema, casos, correcta);
        assert.equal(bien.estado, 'CORRECTO', JSON.stringify(bien.casos));
        const { veredicto: mal } = await evaluar(problema, casos, incorrecta);
        assert.ok(['FALLA_CASO_OCULTO', 'RESPUESTA_INCORRECTA'].includes(mal.estado), JSON.stringify(mal));
        assert.ok(mal.superados < mal.total);
      });
    }
  });
}
