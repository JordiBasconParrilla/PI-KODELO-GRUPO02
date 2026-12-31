import { rankingDeLenguaje } from '../services/ranking-service.js';
import { HttpError } from '../utils/http-error.js';

const LIMITE_MAXIMO = 50;

export async function ranking(req, res) {
  const lenguaje = req.query.lenguaje;
  if (typeof lenguaje !== 'string' || !lenguaje.trim()) {
    throw new HttpError(400, 'Indica el lenguaje del ranking');
  }
  const limite = req.query.limite === undefined ? 10 : Number(req.query.limite);
  if (!Number.isInteger(limite) || limite < 1 || limite > LIMITE_MAXIMO) {
    throw new HttpError(400, `El límite debe ser un número entre 1 y ${LIMITE_MAXIMO}`);
  }
  res.json(await rankingDeLenguaje(req.usuario.id, { lenguaje: lenguaje.trim(), limite }));
}
