import * as hilos from '../services/thread-service.js';
import { validarId } from '../utils/validacion.js';

export async function abrir(req, res) {
  res.status(201).json(await hilos.abrir(req.usuario.id, req.body ?? {}, req.ip));
}

export async function mios(req, res) {
  res.json(await hilos.misHilos(req.usuario.id));
}

export async function detalle(req, res) {
  res.json(await hilos.detalle(req.usuario.id, validarId(req.params.id)));
}

export async function escribir(req, res) {
  res.status(201).json(await hilos.escribir(req.usuario.id, validarId(req.params.id), req.body ?? {}, req.ip));
}

export async function leido(req, res) {
  res.json(await hilos.marcarLeido(req.usuario.id, validarId(req.params.id)));
}

export async function listarEquipo(req, res) {
  res.json(await hilos.listarEquipo({ estado: req.query.estado ?? null, texto: req.query.q ?? '' }));
}

export async function detalleEquipo(req, res) {
  res.json(await hilos.detalleEquipo(validarId(req.params.id)));
}

export async function responderEquipo(req, res) {
  res.status(201).json(await hilos.responderEquipo(req.usuario.id, validarId(req.params.id), req.body ?? {}));
}

export async function cambiarEstadoEquipo(req, res) {
  res.json(await hilos.cambiarEstadoEquipo(req.usuario.id, validarId(req.params.id), req.body?.accion));
}
