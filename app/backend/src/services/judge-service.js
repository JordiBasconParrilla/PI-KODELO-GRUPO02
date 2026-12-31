import { config } from '../config/env.js';
import * as problemas from '../models/problem-model.js';
import { HttpError } from '../utils/http-error.js';
import { motivoSinJuez } from '../utils/lenguajes-juez.js';
import { Limitador } from '../utils/limitador.js';
import { crearTablaDeEntrada } from '../utils/sql-entrada.js';
import { componerVeredicto } from '../utils/veredicto.js';

const MAX_CODIGO = 50_000;
const ESPERA_MS = 280_000;
const ENVIOS_POR_MINUTO = 12;
const ENVIOS_A_LA_VEZ = 2;
const NO_DISPONIBLE = 'Corrección no disponible';

const limitador = new Limitador({ porMinuto: ENVIOS_POR_MINUTO, aLaVez: ENVIOS_A_LA_VEZ });

function noDisponible(motivo) {
  console.error(`[juez] ${motivo}`);
  return new HttpError(503, NO_DISPONIBLE);
}

function validarCodigo(codigo) {
  if (typeof codigo !== 'string' || !codigo.trim()) {
    throw new HttpError(400, 'Escribe tu solución antes de probarla');
  }
  if (codigo.length > MAX_CODIGO) {
    throw new HttpError(400, 'Tu solución es demasiado larga (máximo 50 000 caracteres)');
  }
  return codigo;
}

async function pedirAlJuez(peticion) {
  if (!config.juez.url) {
    throw noDisponible('sin dirección configurada');
  }
  let respuesta;
  let cuerpo;
  try {
    respuesta = await fetch(`${config.juez.url}/corregir`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(peticion),
      signal: AbortSignal.timeout(ESPERA_MS),
    });
    cuerpo = await respuesta.json();
  } catch (error) {
    throw noDisponible(`no responde (${error.name})`);
  }
  if (respuesta.status === 429) {
    throw new HttpError(503, 'Hay muchas correcciones en espera. Prueba dentro de unos segundos.');
  }
  if (!respuesta.ok) {
    throw noDisponible(`ha respondido ${respuesta.status}`);
  }
  if (typeof cuerpo?.compila !== 'boolean' || (cuerpo.compila && cuerpo.casos?.length !== peticion.entradas.length)) {
    throw noDisponible('ha respondido algo que no se entiende');
  }
  return cuerpo;
}

function prepararEntradas(problema, casos) {
  if (problema.lenguaje !== 'SQL') {
    return casos.map((caso) => caso.entrada);
  }
  const entradas = casos.map((caso) => crearTablaDeEntrada(problema.enunciado, caso.entrada));
  if (entradas.includes(null)) {
    throw noDisponible(`el problema ${problema.id} no define bien su tabla`);
  }
  return entradas;
}

export async function corregir(usuarioId, problemaId, codigo, { soloEjemplos }) {
  validarCodigo(codigo);
  const problema = await problemas.buscarPorId(problemaId);
  if (!problema) {
    throw new HttpError(404, 'Ese problema no existe');
  }
  const motivo = motivoSinJuez(problema.lenguaje);
  if (motivo) {
    throw new HttpError(409, motivo);
  }
  const rechazo = limitador.entrar(usuarioId);
  if (rechazo) {
    throw new HttpError(429, rechazo === 'EN_CURSO'
      ? 'Todavía se están corrigiendo tus envíos anteriores. Espera a que terminen.'
      : `Solo puedes probar tu código ${ENVIOS_POR_MINUTO} veces por minuto. Espera un momento.`);
  }
  try {
    const casos = await problemas.casosParaCorregir(problemaId, soloEjemplos);
    if (!casos.length) {
      throw noDisponible(`el problema ${problemaId} no tiene casos`);
    }
    const correccion = await pedirAlJuez({
      lenguaje: problema.lenguaje,
      codigo,
      entradas: prepararEntradas(problema, casos),
      limiteTiempoMs: problema.limite_tiempo_ms,
      limiteMemoriaMb: problema.limite_memoria_mb,
    });
    return componerVeredicto(casos, correccion);
  } finally {
    limitador.salir(usuarioId);
  }
}
