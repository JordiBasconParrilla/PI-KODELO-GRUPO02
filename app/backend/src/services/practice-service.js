import { enTransaccion } from '../db/pool.js';
import * as practica from '../models/practice-model.js';
import { HttpError } from '../utils/http-error.js';
import { duelos } from './duel-service.js';
import * as juez from './judge-service.js';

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

export function premiar(usuarioId, problemaId) {
  return enTransaccion(async (conexion) => {
    await practica.bloquearUsuario(conexion, usuarioId);
    const primeraVez = await practica.guardarResuelta(conexion, usuarioId, problemaId);
    if (primeraVez) {
      await practica.sumarMonedas(conexion, usuarioId, MONEDAS_POR_PROBLEMA);
    }
    return { monedasGanadas: primeraVez ? MONEDAS_POR_PROBLEMA : 0, monedas: await practica.monedasDe(conexion, usuarioId) };
  });
}

export async function enviar(usuarioId, problemaId, codigo) {
  if (duelos.estaJugando(usuarioId, problemaId)) {
    throw new HttpError(409, 'Estás jugando un duelo con este problema. Podrás practicarlo cuando termine.');
  }
  const veredicto = await juez.corregir(usuarioId, problemaId, codigo, { soloEjemplos: false });
  if (veredicto.estado !== 'CORRECTO') {
    return { ...veredicto, monedasGanadas: 0 };
  }
  return { ...veredicto, ...(await premiar(usuarioId, problemaId)) };
}
