import * as usuarios from '../services/user-service.js';
import { HttpError } from '../utils/http-error.js';

const RESULTADOS = ['victoria', 'derrota', 'empate'];
const LIMITE_MAXIMO = 50;

export async function yo(req, res) {
  res.json(await usuarios.perfilPropio(req.usuario.id));
}

export async function perfil(req, res) {
  res.json(await usuarios.perfilCompleto(req.usuario.id));
}

export async function editarPerfil(req, res) {
  res.json(await usuarios.editarPerfil(req.usuario.id, req.body ?? {}));
}

export async function duelos(req, res) {
  const resultado = req.query.resultado ?? null;
  if (resultado !== null && !RESULTADOS.includes(resultado)) {
    throw new HttpError(400, 'El resultado debe ser victoria, derrota o empate');
  }
  const limite = req.query.limite === undefined ? 5 : Number(req.query.limite);
  if (!Number.isInteger(limite) || limite < 1 || limite > LIMITE_MAXIMO) {
    throw new HttpError(400, `El límite debe ser un número entre 1 y ${LIMITE_MAXIMO}`);
  }
  res.json(await usuarios.duelosPropios(req.usuario.id, { resultado, limite }));
}

export async function duelo(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    throw new HttpError(400, 'El duelo no es válido');
  }
  res.json(await usuarios.dueloPropio(req.usuario.id, id));
}
