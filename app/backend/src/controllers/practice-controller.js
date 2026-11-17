import * as practica from '../services/practice-service.js';

export async function listar(req, res) {
  res.json(await practica.listar(req.usuario.id));
}
