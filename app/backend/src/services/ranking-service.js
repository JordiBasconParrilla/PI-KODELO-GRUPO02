import * as ranking from '../models/ranking-model.js';
import * as usuarios from '../models/user-model.js';
import { HttpError } from '../utils/http-error.js';

export function resumirResultados(resultados) {
  const victorias = resultados.filter((r) => r.ganado).length;
  const corte = resultados.findIndex((r) => !r.ganado);
  return { duelos: resultados.length, victorias, racha: corte === -1 ? resultados.length : corte };
}

export async function rankingDeLenguaje(usuarioId, { lenguaje, limite }) {
  const elegido = await usuarios.buscarLenguaje(lenguaje);
  if (!elegido) {
    throw new HttpError(404, 'Ese lenguaje no existe en KODELO');
  }
  const [filas, total] = await Promise.all([
    ranking.clasificacion(elegido.id, usuarioId, limite),
    ranking.contarJugadores(elegido.id),
  ]);
  const resultados = await ranking.resultadosEnLenguaje(elegido.id, filas.map((f) => f.id));
  const jugadores = filas.map(({ id, nick, elo, posicion }) => ({
    posicion,
    nick,
    elo,
    esTuyo: id === usuarioId,
    ...resumirResultados(resultados.filter((r) => r.usuarioId === id)),
  }));
  const yo = jugadores.find((j) => j.esTuyo) ?? null;
  return {
    lenguaje: elegido.nombre,
    total,
    jugadores,
    yo: yo ? { posicion: yo.posicion, nick: yo.nick, elo: yo.elo } : null,
    siguiente: yo ? await ranking.siguientePorEncima(elegido.id, yo.elo) : null,
  };
}
