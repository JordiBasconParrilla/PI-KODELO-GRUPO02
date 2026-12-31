import http from 'node:http';
import { app } from './app.js';
import { config } from './config/env.js';
import { HASH_DE_EJEMPLO } from './config/secretos.js';
import { actualizarEsquema } from './db/migraciones.js';
import { pool } from './db/pool.js';
import { duelos } from './services/duel-service.js';
import { iniciarSocketDuelos } from './sockets/duel-socket.js';

const servidor = http.createServer(app);
const wss = iniciarSocketDuelos(servidor);

async function prepararDuelos() {
  while (!apagando) {
    try {
      const cancelados = await duelos.arrancar();
      console.log(`Duelos listos${cancelados ? `. Cancelados por el reinicio: ${cancelados}` : ''}`);
      return;
    } catch (error) {
      console.error(`Duelos sin preparar: ${error.code ?? error.message}`);
      await new Promise((listo) => setTimeout(listo, 5000));
    }
  }
}

let apagando = false;

async function rechazarCuentasDeEjemplo() {
  while (!apagando) {
    try {
      const [cuentas] = await pool.query('SELECT nick FROM usuario WHERE password_hash = ?', [HASH_DE_EJEMPLO]);
      if (!cuentas.length) return;
      console.error(`KODELO no arranca en producción: hay cuentas de ejemplo con contraseña conocida (${cuentas.map(({ nick }) => nick).join(', ')})`);
      process.exit(1);
    } catch (error) {
      console.error(`Sin conexión con la base de datos: ${error.code ?? error.message}`);
      await new Promise((listo) => setTimeout(listo, 5000));
    }
  }
}

process.on('SIGTERM', apagar);
process.on('SIGINT', apagar);

if (config.entorno === 'production') {
  await rechazarCuentasDeEjemplo();
}

servidor.listen(config.puerto, async () => {
  console.log(`API de KODELO en el puerto ${servidor.address().port} (${config.entorno})`);
  try {
    await pool.query('SELECT 1');
    console.log('Base de datos conectada');
  } catch (error) {
    console.error(`Sin conexión con la base de datos: ${error.code ?? error.message}`);
    await prepararDuelos();
    return;
  }
  try {
    const aplicadas = await actualizarEsquema();
    if (aplicadas.length) {
      console.log(`Esquema actualizado: ${aplicadas.join(', ')}`);
    }
  } catch (error) {
    console.error(`No se pudo actualizar el esquema: ${error.code ?? error.message}`);
  }
  await prepararDuelos();
});

async function apagar() {
  if (apagando) return;
  apagando = true;
  setTimeout(() => process.exit(1), 8000).unref();
  await duelos.apagar().catch((error) => console.error(`Duelos sin cerrar: ${error.code ?? error.message}`));
  wss.clients.forEach((socket) => socket.close(1012, 'El servidor se reinicia'));
  wss.close();
  servidor.close(async () => {
    await pool.end();
    process.exit(0);
  });
  servidor.closeIdleConnections();
}
