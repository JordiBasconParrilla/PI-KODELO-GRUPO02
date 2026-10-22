// KODELO API — punto de entrada
// Express sirve la API REST en /api y el mismo servidor HTTP acepta WebSockets en /ws.
import http from "node:http";
import express from "express";
import { WebSocketServer } from "ws";
import { pool, pingDb } from "./db.js";

const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));

// Comprobación de salud: la usan Docker y Nginx para saber si la API está viva
app.get("/api/health", async (_req, res) => {
  const db = await pingDb();
  res.status(200).json({ status: "ok", db: db ? "up" : "down", time: new Date().toISOString() });
});

// Ejemplo de endpoint real contra MySQL: catálogo de la tienda
app.get("/api/tienda", async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, nombre, tipo, precio, imagen FROM item_tienda WHERE disponible = 1 ORDER BY precio"
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

app.use("/api", (_req, res) => res.status(404).json({ error: "No encontrado" }));

// Manejo de errores: nunca devolvemos detalles internos al cliente
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Error interno" });
});

const server = http.createServer(app);

// WebSockets: base para el duelo en tiempo real (por ahora, eco + ping)
const wss = new WebSocketServer({ server, path: "/ws" });
wss.on("connection", (socket) => {
  socket.isAlive = true;
  socket.on("pong", () => (socket.isAlive = true));
  socket.send(JSON.stringify({ type: "bienvenida", msg: "Conectado a KODELO" }));
  socket.on("message", (raw) => {
    let data;
    try {
      data = JSON.parse(raw.toString());
    } catch {
      return socket.send(JSON.stringify({ type: "error", msg: "JSON inválido" }));
    }
    socket.send(JSON.stringify({ type: "eco", data }));
  });
});

// Cierra conexiones muertas cada 30 s (base para el margen de reconexión, RNF-F.1)
const heartbeat = setInterval(() => {
  for (const socket of wss.clients) {
    if (!socket.isAlive) { socket.terminate(); continue; }
    socket.isAlive = false;
    socket.ping();
  }
}, 30_000);

server.listen(PORT, () => console.log(`KODELO API escuchando en el puerto ${PORT}`));

// Parada limpia cuando Docker detiene el contenedor
function shutdown() {
  console.log("Cerrando KODELO API…");
  clearInterval(heartbeat);
  wss.close();
  server.close(() => pool.end().finally(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
