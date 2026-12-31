import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { motivoSinJuez } from '../src/utils/lenguajes-juez.js';
import { Limitador } from '../src/utils/limitador.js';
import { crearTablaDeEntrada } from '../src/utils/sql-entrada.js';
import { componerVeredicto, mismaSalida } from '../src/utils/veredicto.js';

const ok = (salida) => ({ estado: 'OK', salida, mensaje: '', tiempoMs: 5, memoriaKb: 1 });
const casos = [
  { entrada: '1', salida_esperada: '2', oculto: false },
  { entrada: 'SECRETO', salida_esperada: 'ESPERADA', oculto: true },
];

describe('Comparación de salidas', () => {
  test('ignora espacios y saltos de línea finales', () => {
    assert.ok(mismaSalida('1 2  \n3\r\n\n', '1 2\n3'));
  });
  test('no ignora los espacios de delante ni las líneas del medio', () => {
    assert.ok(!mismaSalida(' 1', '1'));
    assert.ok(!mismaSalida('1\n\n2', '1\n2'));
    assert.ok(!mismaSalida('true', 'True'));
  });
});

describe('Veredicto', () => {
  test('todo bien', () => {
    const v = componerVeredicto(casos, { compila: true, casos: [ok('2\n'), ok('ESPERADA')] });
    assert.equal(v.estado, 'CORRECTO');
    assert.equal(v.superados, 2);
  });
  test('de un caso oculto solo se sabe si pasa', () => {
    for (const resultado of [ok('IMPRESO'), { estado: 'ERROR', salida: 'IMPRESO', mensaje: 'SECRETO', tiempoMs: 1 }, { estado: 'TIEMPO', salida: 'IMPRESO', mensaje: '', tiempoMs: 9 }, { estado: 'MEMORIA', salida: '', mensaje: '' }]) {
      const v = componerVeredicto(casos, { compila: true, casos: [ok('2'), resultado] });
      assert.equal(v.estado, 'FALLA_CASO_OCULTO');
      assert.deepEqual(v.casos[1], { numero: 2, oculto: true, pasa: false });
      assert.doesNotMatch(JSON.stringify(v), /SECRETO|IMPRESO|ESPERADA/);
    }
  });
  test('distingue cada fallo en los casos visibles', () => {
    const uno = [casos[0]];
    const estado = (r) => componerVeredicto(uno, { compila: true, casos: [r] }).estado;
    assert.equal(estado(ok('3')), 'RESPUESTA_INCORRECTA');
    assert.equal(estado({ estado: 'ERROR', salida: '', mensaje: 'x' }), 'ERROR_EJECUCION');
    assert.equal(estado({ estado: 'TIEMPO', salida: '', mensaje: '' }), 'TIEMPO_AGOTADO');
    assert.equal(estado({ estado: 'MEMORIA', salida: '', mensaje: '' }), 'MEMORIA_AGOTADA');
    assert.equal(componerVeredicto(uno, { compila: false, mensaje: 'x', casos: [] }).estado, 'ERROR_COMPILACION');
  });
});

describe('Tablas de SQL', () => {
  test('crea la tabla con el enunciado y las filas', () => {
    assert.equal(
      crearTablaDeEntrada('Dada la tabla jugador(nick, elo), escribe...', "ana 1300\no'neil 1100"),
      `CREATE TABLE "jugador" ("nick" TEXT, "elo" INTEGER);\nINSERT INTO "jugador" VALUES ('ana', 1300);\nINSERT INTO "jugador" VALUES ('o''neil', 1100);`
    );
  });
  test('admite SQL directo y rechaza filas que no encajan', () => {
    assert.equal(crearTablaDeEntrada('x', 'CREATE TABLE a(b);'), 'CREATE TABLE a(b);');
    assert.equal(crearTablaDeEntrada('tabla jugador(nick, elo)', 'ana'), null);
    assert.equal(crearTablaDeEntrada('sin tabla', 'ana 1'), null);
  });
});

test('límite de envíos por usuario', () => {
  let ahora = 0;
  const limitador = new Limitador({ porMinuto: 3, aLaVez: 2, reloj: () => ahora });
  assert.equal(limitador.entrar(1), null);
  assert.equal(limitador.entrar(1), null);
  assert.equal(limitador.entrar(1), 'EN_CURSO');
  assert.equal(limitador.entrar(2), null);
  limitador.salir(1);
  assert.equal(limitador.entrar(1), null);
  limitador.salir(1);
  assert.equal(limitador.entrar(1), 'POR_MINUTO');
  ahora = 61_000;
  assert.equal(limitador.entrar(1), null);
});

test('HTML y CSS explican por qué no tienen juez', () => {
  assert.equal(motivoSinJuez('Python'), null);
  assert.match(motivoSinJuez('CSS'), /^CSS describe/);
});
