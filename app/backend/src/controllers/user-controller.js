import * as usuarios from '../services/user-service.js';

export async function yo(req, res) {
  res.json(await usuarios.perfilPropio(req.usuario.id));
}

export async function perfil(req, res) {
  res.json(await usuarios.perfilCompleto(req.usuario.id));
}

export async function editarPerfil(req, res) {
  res.json(await usuarios.editarPerfil(req.usuario.id, req.body ?? {}));
}
