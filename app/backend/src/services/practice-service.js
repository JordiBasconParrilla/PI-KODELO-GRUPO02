import * as practica from '../models/practice-model.js';

export const MONEDAS_POR_PROBLEMA = 10;

export async function listar(usuarioId) {
  const problemas = await practica.listar(usuarioId);
  const resueltos = problemas.filter((p) => p.resuelto).length;
  return {
    resumen: {
      total: problemas.length,
      resueltos,
      pendientes: problemas.length - resueltos,
      monedasPorConseguir: (problemas.length - resueltos) * MONEDAS_POR_PROBLEMA,
      monedasPorProblema: MONEDAS_POR_PROBLEMA,
    },
    problemas,
  };
}
