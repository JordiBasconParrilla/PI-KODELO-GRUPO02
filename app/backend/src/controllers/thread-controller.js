import * as hilos from '../services/thread-service.js';

export async function abrir(req, res) {
  res.status(201).json(await hilos.abrir(req.usuario.id, req.body ?? {}));
}

export async function mios(req, res) {
  res.json(await hilos.misHilos(req.usuario.id));
}
