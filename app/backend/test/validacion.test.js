import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { HttpError } from '../src/utils/http-error.js';
import { validarId, validarLogin, validarRegistro } from '../src/utils/validacion.js';

const datosValidos = { nick: 'ana_dev', email: 'Ana@Prueba.com', password: 'kodelo123' };

function errorDe(funcion) {
  try {
    funcion();
  } catch (error) {
    return error;
  }
  assert.fail('Tenía que lanzar un error');
}

describe('Validación del registro', () => {
  test('un registro correcto se acepta y el email se guarda en minúsculas', () => {
    assert.deepEqual(validarRegistro(datosValidos), {
      nick: 'ana_dev',
      email: 'ana@prueba.com',
      password: 'kodelo123',
    });
  });

  test('un nick con espacios, con símbolos o de menos de 3 caracteres se rechaza con un 400', () => {
    for (const nick of ['ana dev', 'ana-dev!', 'an', '', 'a'.repeat(31)]) {
      const error = errorDe(() => validarRegistro({ ...datosValidos, nick }));
      assert.ok(error instanceof HttpError, nick);
      assert.equal(error.estado, 400, nick);
    }
  });

  test('la contraseña tiene que tener entre 8 y 72 caracteres', () => {
    assert.equal(errorDe(() => validarRegistro({ ...datosValidos, password: '1234567' })).estado, 400);
    assert.equal(errorDe(() => validarRegistro({ ...datosValidos, password: 'x'.repeat(73) })).estado, 400);
    assert.doesNotThrow(() => validarRegistro({ ...datosValidos, password: '12345678' }));
    assert.doesNotThrow(() => validarRegistro({ ...datosValidos, password: 'x'.repeat(72) }));
  });

  test('un email sin @ o sin dominio se rechaza', () => {
    for (const email of ['anaprueba.com', 'ana@', 'ana@prueba', 'ana @prueba.com']) {
      assert.equal(errorDe(() => validarRegistro({ ...datosValidos, email })).estado, 400, email);
    }
  });

  test('un email con espacios al principio o al final se acepta y se guarda sin ellos', () => {
    assert.equal(validarRegistro({ ...datosValidos, email: '  ana@prueba.com ' }).email, 'ana@prueba.com');
  });

  test('una contraseña de más de 72 bytes se rechaza aunque tenga 72 caracteres o menos', () => {
    assert.equal(errorDe(() => validarRegistro({ ...datosValidos, password: 'ñ'.repeat(40) })).estado, 400);
    assert.doesNotThrow(() => validarRegistro({ ...datosValidos, password: 'ñ'.repeat(36) }));
  });

  test('si falta un campo o no es texto, se rechaza sin romper el servidor', () => {
    assert.equal(errorDe(() => validarRegistro({})).estado, 400);
    assert.equal(errorDe(() => validarRegistro({ ...datosValidos, password: 12345678 })).estado, 400);
  });
});

describe('Validación del inicio de sesión', () => {
  test('quita los espacios del usuario y acepta email o nick', () => {
    assert.deepEqual(validarLogin({ identificador: '  ana_dev ', password: 'x' }), { identificador: 'ana_dev', password: 'x' });
  });

  test('sin usuario o sin contraseña se rechaza con un 400', () => {
    for (const datos of [{ identificador: '   ', password: 'x' }, { identificador: 'ana', password: '' }, {}]) {
      const error = errorDe(() => validarLogin(datos));
      assert.equal(error.estado, 400);
      assert.equal(error.message, 'Escribe tu email o nick y tu contraseña');
    }
  });
});

describe('Validación de identificadores', () => {
  test('solo acepta números enteros positivos', () => {
    assert.equal(validarId('42'), 42);
    for (const valor of ['abc', '0', '-3', '1.5', '']) {
      assert.equal(errorDe(() => validarId(valor)).estado, 400, valor);
    }
  });
});
