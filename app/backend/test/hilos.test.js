import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { formatearMensaje } from '../src/utils/mensaje-hilo.js';
import { validarHilo } from '../src/utils/validacion.js';

describe('Mensaje del hilo para Telegram', () => {
  test('cada dato va en su línea, con la fecha y la hora de España', () => {
    const mensaje = formatearMensaje({
      email: 'usuario@prueba.com',
      nombre: 'Ana',
      consulta: 'No me carga la Arena en Python',
      fecha: new Date('2026-11-17T13:53:00Z'),
    });
    assert.equal(
      mensaje,
      'Usuario: usuario@prueba.com\nNombre: Ana\nConsulta: No me carga la Arena en Python\nFecha: 17/11/2026 - Hora: 14:53'
    );
  });

  test('en verano usa la hora de verano', () => {
    const mensaje = formatearMensaje({ email: 'a@b.es', nombre: 'Ana', consulta: 'x', fecha: new Date('2027-07-01T07:05:00Z') });
    assert.match(mensaje, /Fecha: 01\/07\/2027 - Hora: 09:05$/);
  });
});

describe('Validación del hilo', () => {
  test('quita los espacios de más y acepta un hilo correcto', () => {
    assert.deepEqual(validarHilo({ nombre: '  Ana   García ', consulta: '  ¿Cómo se compra un marco?  ' }), {
      nombre: 'Ana García',
      consulta: '¿Cómo se compra un marco?',
    });
  });

  test('rechaza con un 400 un nombre o una consulta vacíos, cortos o demasiado largos', () => {
    const casos = [
      { nombre: '', consulta: 'Una consulta válida' },
      { nombre: 'A', consulta: 'Una consulta válida' },
      { nombre: 'A'.repeat(61), consulta: 'Una consulta válida' },
      { nombre: 'Ana', consulta: 'corta' },
      { nombre: 'Ana', consulta: 'x'.repeat(1001) },
      {},
    ];
    for (const datos of casos) {
      assert.throws(() => validarHilo(datos), (error) => error.estado === 400);
    }
  });
});
