// Conexión a MySQL mediante un pool (reutiliza conexiones entre peticiones)
import mysql from "mysql2/promise";

export const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  waitForConnections: true,
  connectionLimit: 10,
  charset: "utf8mb4",
  timezone: "Z",
});

export async function pingDb() {
  try {
    await pool.query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}
