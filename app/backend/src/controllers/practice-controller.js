import * as practica from '../services/practice-service.js';
import { validarId } from '../utils/validacion.js';

export async function listar(req, res) {
  res.json(await practica.listar(req.usuario.id));
}

export async function enviar(req, res) {
  res.json(await practica.enviar(req.usuario.id, validarId(req.params.id), req.body?.codigo));
}
