import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_HOST ??= '127.0.0.1';
process.env.DB_NAME ??= 'kodelo_unitaria';
process.env.DB_USER ??= 'unitaria';
process.env.DB_PASSWORD ??= 'unitaria';
process.env.JWT_SECRET ??= 'unitaria-secreto-largo';

const { config } = await import('../src/config/env.js');
const { enviarAviso } = await import('../src/utils/telegram.js');

const TOKEN = 'TOKEN-SECRETO-123456';
const fetchOriginal = globalThis.fetch;
const logOriginal = console.error;
let registros = [];

describe('Aviso de Telegram', () => {
  before(() => {
    config.telegram.token = TOKEN;
    config.telegram.chatId = '42';
    console.error = (...args) => registros.push(args.join(' '));
  });

  after(() => {
    globalThis.fetch = fetchOriginal;
    console.error = logOriginal;
    config.telegram.token = '';
    config.telegram.chatId = '';
  });

  test('si Telegram no responde, devuelve un resultado sin lanzar error', async () => {
    globalThis.fetch = async () => {
      throw new TypeError(`fetch failed https://api.telegram.org/bot${TOKEN}/sendMessage`);
    };
    const resultado = await enviarAviso('hola');
    assert.deepEqual(resultado, { enviado: false, motivo: 'sin respuesta' });
  });

  test('ni el log ni el resultado contienen el token', async () => {
    registros = [];
    globalThis.fetch = async () => {
      throw new TypeError(`fetch failed https://api.telegram.org/bot${TOKEN}/sendMessage`);
    };
    const resultado = await enviarAviso('hola');
    assert.ok(!JSON.stringify(resultado).includes(TOKEN));
    assert.ok(!registros.join('\n').includes(TOKEN));
  });

  test('si Telegram rechaza el mensaje, indica el código HTTP', async () => {
    globalThis.fetch = async () => new Response(JSON.stringify({ ok: false }), { status: 401 });
    const resultado = await enviarAviso('hola');
    assert.deepEqual(resultado, { enviado: false, motivo: 'rechazado (401)' });
  });

  test('sin token configurado no es un error', async () => {
    const tokenAnterior = config.telegram.token;
    config.telegram.token = '';
    let llamado = false;
    globalThis.fetch = async () => {
      llamado = true;
      return new Response('{}');
    };
    const resultado = await enviarAviso('hola');
    config.telegram.token = tokenAnterior;
    assert.deepEqual(resultado, { enviado: false, motivo: 'no configurado' });
    assert.equal(llamado, false);
  });
});
