import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HASH_DE_EJEMPLO, revisarSecretos } from '../src/config/secretos.js';

const BUENOS = {
  JWT_SECRET: '3f9a1c7be2d84056aa19c3e7f0b2d5846e1f7a90c2b3d4e5',
  DB_PASSWORD: '9f3b2c7de1a84056bb12cc90',
  DB_ROOT_PASSWORD: '1c7e5a90d3b2f4867a0e4d21',
};

describe('Contraseñas de producción', () => {
  test('acepta las generadas por kodelo.sh', () => {
    assert.deepEqual(revisarSecretos(BUENOS), []);
  });

  for (const nombre of Object.keys(BUENOS)) {
    for (const [caso, valor] of [['vacía', ''], ['espacios', '   '], ['corta', '9f3b2c7d'], ['de ejemplo', 'cambiar'], ['disfrazada', 'mi-Contraseña-de-kodelo-2026-larga-larga'], ['repetida', 'ab'.repeat(30)]]) {
      test(`rechaza ${nombre} ${caso} sin enseñar el valor`, () => {
        const fallos = revisarSecretos({ ...BUENOS, [nombre]: valor });
        assert.equal(fallos.length, 1);
        assert.ok(fallos[0].startsWith(nombre));
        if (valor.trim()) assert.ok(!fallos[0].includes(valor));
      });
    }
  }

  test('rechaza la misma contraseña en dos sitios', () => {
    assert.equal(revisarSecretos({ ...BUENOS, DB_ROOT_PASSWORD: BUENOS.DB_PASSWORD }).length, 1);
  });

  test('los archivos de ejemplo no sirven para producción', { skip: !existe('../../.env.produccion.example') }, () => {
    for (const archivo of ['.env.example', '.env.produccion.example']) {
      const texto = readFileSync(new URL(`../../${archivo}`, import.meta.url), 'utf8');
      const valores = Object.fromEntries(texto.split('\n').filter(Boolean).map((linea) => linea.split('=')));
      assert.ok(revisarSecretos(valores).length >= 3);
    }
  });

  test('las cuentas de ejemplo no están en los datos base', { skip: !existe('../../db/init/02-datos-base.sql') }, () => {
    const base = readFileSync(new URL('../../db/init/02-datos-base.sql', import.meta.url), 'utf8');
    const ejemplo = readFileSync(new URL('../../db/init/03-datos-ejemplo.sql', import.meta.url), 'utf8');
    assert.doesNotMatch(base, /INSERT INTO (usuario|duelo|entrega|inventario|auditoria_admin)\b|\$2b\$/);
    assert.doesNotMatch(readFileSync(new URL('../../db/init/04-problemas.sql', import.meta.url), 'utf8'), /\b(DELETE|DROP|UPDATE|REPLACE|TRUNCATE)\b/);
    assert.equal(ejemplo.match(/\$2b\$[^']+/g).every((hash) => hash === HASH_DE_EJEMPLO), true);
  });
});

function existe(ruta) {
  try {
    readFileSync(new URL(ruta, import.meta.url));
    return true;
  } catch {
    return false;
  }
}
