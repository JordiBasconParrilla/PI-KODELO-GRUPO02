import { config } from '../config/env.js';
import * as problemas from '../models/problem-model.js';
import { HttpError } from '../utils/http-error.js';
import { motivoSinJuez } from '../utils/lenguajes-juez.js';
import { Limitador } from '../utils/limitador.js';
import { crearTablaDeEntrada } from '../utils/sql-entrada.js';
import { componerVeredicto } from '../utils/veredicto.js';

const MAX_CODIGO = 50_000;
const ESPERA_MS = 280_000;
const ESPERA_SALUD_MS = 3000;
const ENVIOS_POR_MINUTO = 12;
const ENVIOS_A_LA_VEZ = 2;
const NO_DISPONIBLE = 'Corrección no disponible';

const limitador = new Limitador({ porMinuto: ENVIOS_POR_MINUTO, aLaVez: ENVIOS_A_LA_VEZ });

export class ErrorJuez extends HttpError {
  constructor(tipo, mensaje = NO_DISPONIBLE) {
    super(503, mensaje);
    this.tipo = tipo;
  }
}

function noDisponible(tipo, motivo) {
  console.error(`[juez] ${motivo}`);
  return new ErrorJuez(tipo);
}

export function validarCodigo(codigo) {
  if (typeof codigo !== 'string' || !codigo.trim()) {
    throw new HttpError(400, 'Escribe tu solución antes de probarla');
  }
  if (codigo.length > MAX_CODIGO) {
    throw new HttpError(400, 'Tu solución es demasiado larga (máximo 50 000 caracteres)');
  }
  return codigo;
}

export async function disponible() {
  if (!config.juez.url) {
    return false;
  }
  try {
    const respuesta = await fetch(`${config.juez.url}/salud`, { signal: AbortSignal.timeout(ESPERA_SALUD_MS) });
    await respuesta.arrayBuffer();
    return respuesta.ok;
  } catch {
    return false;
  }
}

async function pedirAlJuez(peticion) {
  if (!config.juez.url) {
    throw noDisponible('CAIDO', 'sin dirección configurada');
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
    throw noDisponible('CAIDO', `no responde (${error.name})`);
  }
  if (respuesta.status === 429) {
    throw new ErrorJuez('OCUPADO', 'Hay muchas correcciones en espera. Prueba dentro de unos segundos.');
  }
  if (!respuesta.ok) {
    throw noDisponible(respuesta.status === 503 ? 'CAIDO' : 'FALLO', `ha respondido ${respuesta.status}`);
  }
  if (typeof cuerpo?.compila !== 'boolean' || (cuerpo.compila && cuerpo.casos?.length !== peticion.entradas.length)) {
    throw noDisponible('FALLO', 'ha respondido algo que no se entiende');
  }
  return cuerpo;
}

function prepararEntradas(problema, casos) {
  if (problema.lenguaje !== 'SQL') {
    return casos.map((caso) => caso.entrada);
  }
  const entradas = casos.map((caso) => crearTablaDeEntrada(problema.enunciado, caso.entrada));
  if (entradas.includes(null)) {
    throw noDisponible('PROBLEMA', `el problema ${problema.id} no define bien su tabla`);
  }
  return entradas;
}

export async function prepararCasos(problema, { soloEjemplos }) {
  const casos = await problemas.casosParaCorregir(problema.id, soloEjemplos);
  if (!casos.length) {
    throw noDisponible('PROBLEMA', `el problema ${problema.id} no tiene casos`);
  }
  return { casos, entradas: prepararEntradas(problema, casos) };
}

export async function evaluar(problema, { casos, entradas }, codigo) {
  const correccion = await pedirAlJuez({
    lenguaje: problema.lenguaje,
    codigo,
    entradas,
    limiteTiempoMs: problema.limite_tiempo_ms,
    limiteMemoriaMb: problema.limite_memoria_mb,
  });
  const maximo = (campo) => (correccion.compila ? Math.max(0, ...correccion.casos.map((c) => c[campo] ?? 0)) : null);
  return { veredicto: componerVeredicto(casos, correccion), tiempoMs: maximo('tiempoMs'), memoriaKb: maximo('memoriaKb') };
}

export function reservarEnvio(usuarioId) {
  const rechazo = limitador.entrar(usuarioId);
  if (rechazo) {
    throw new HttpError(429, rechazo === 'EN_CURSO'
      ? 'Todavía se están corrigiendo tus envíos anteriores. Espera a que terminen.'
      : `Solo puedes probar tu código ${ENVIOS_POR_MINUTO} veces por minuto. Espera un momento.`);
  }
  return () => limitador.salir(usuarioId);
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
  const liberar = reservarEnvio(usuarioId);
  try {
    return (await evaluar(problema, await prepararCasos(problema, { soloEjemplos }), codigo)).veredicto;
  } finally {
    liberar();
  }
}
