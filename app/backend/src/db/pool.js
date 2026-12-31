import mysql from 'mysql2/promise';
import { config } from '../config/env.js';

export const pool = mysql.createPool({
  ...config.db,
  allowPublicKeyRetrieval: true,
  charset: 'utf8mb4',
  dateStrings: true,
  connectionLimit: 10,
  waitForConnections: true,
});

export async function enTransaccion(trabajo) {
  const conexion = await pool.getConnection();
  try {
    await conexion.beginTransaction();
    const resultado = await trabajo(conexion);
    await conexion.commit();
    return resultado;
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }
}

export async function sinInterbloqueo(trabajo, intentos = 6) {
  for (let intento = 1; ; intento += 1) {
    try {
      return await trabajo();
    } catch (error) {
      if (!['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(error.code) || intento >= intentos) {
        throw error;
      }
      await new Promise((listo) => setTimeout(listo, 10 * intento + Math.random() * 20));
    }
  }
}
