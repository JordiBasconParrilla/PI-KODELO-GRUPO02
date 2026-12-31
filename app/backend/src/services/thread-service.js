import { enTransaccion } from '../db/pool.js';
import * as hilos from '../models/thread-model.js';
import * as auditoria from '../models/audit-model.js';
import { HttpError } from '../utils/http-error.js';
import { formatearMensaje } from '../utils/mensaje-hilo.js';
import { enviarAviso } from '../utils/telegram.js';
import { validarHilo, validarMensaje } from '../utils/validacion.js';
import { frenarConsulta, frenarMensaje } from './limits-service.js';

export const MAX_HILOS_POR_HORA = 5;
export const MAX_MENSAJES_POR_HORA = 20;
const ESTADOS = ['ABIERTO', 'RESPONDIDO', 'CERRADO'];
const LIMITE_LISTA_EQUIPO = 50;
const NOMBRE_EQUIPO = 'Equipo de KODELO';

async function avisarNuevoMensaje({ usuarioId, nombre, consulta }) {
  try {
    const email = await hilos.emailDe(usuarioId);
    if (!email) return;
    const { enviado, motivo } = await enviarAviso(formatearMensaje({ email, nombre, consulta, fecha: new Date() }));
    if (!enviado && motivo !== 'no configurado') {
      console.error(`Aviso de Telegram no enviado: ${motivo}`);
    }
  } catch {
    console.error('Aviso de Telegram no enviado: error interno');
  }
}

function programarAviso(datos) {
  setImmediate(() => {
    avisarNuevoMensaje(datos).catch(() => console.error('Aviso de Telegram no enviado: error interno'));
  });
}

function hiloNoEncontrado() {
  return new HttpError(404, 'Ese hilo no existe');
}

function hiloCerrado(mensaje) {
  return new HttpError(409, mensaje);
}

export async function abrir(usuarioId, datos, ip) {
  const { nombre, consulta } = validarHilo(datos);
  frenarConsulta(ip);
  const id = await enTransaccion(async (conexion) => {
    await hilos.bloquearUsuario(conexion, usuarioId);
    if ((await hilos.contarHilosRecientes(conexion, usuarioId, 60)) >= MAX_HILOS_POR_HORA) {
      throw new HttpError(429, `Solo puedes abrir ${MAX_HILOS_POR_HORA} hilos por hora. Espera un poco antes de enviar otro.`);
    }
    const hiloId = await hilos.crearHilo(conexion, usuarioId, { nombre, consulta });
    await hilos.insertarMensaje(conexion, hiloId, { autorTipo: 'JUGADOR', autorId: usuarioId, texto: consulta });
    return hiloId;
  });
  programarAviso({ usuarioId, nombre, consulta });
  return { id };
}

export async function misHilos(usuarioId) {
  return hilos.listaDelUsuario(usuarioId);
}

export async function detalle(usuarioId, hiloId) {
  const hilo = await hilos.hiloDelUsuario(usuarioId, hiloId);
  if (!hilo) throw hiloNoEncontrado();
  const mensajes = await hilos.mensajesDe(hiloId);
  return {
    ...hilo,
    sinLeer: Boolean(hilo.sin_leer),
    mensajes: mensajes.map((m) => ({
      id: m.id,
      autor: m.autorTipo === 'JUGADOR' ? 'Tú' : NOMBRE_EQUIPO,
      esEquipo: m.autorTipo === 'EQUIPO',
      texto: m.texto,
      fecha: m.fecha,
    })),
  };
}

export async function escribir(usuarioId, hiloId, datos, ip) {
  const texto = validarMensaje(datos);
  frenarMensaje(ip);
  const { mensajeId, nombre } = await enTransaccion(async (conexion) => {
    const hilo = await hilos.bloquearHilo(conexion, hiloId);
    if (!hilo || hilo.usuario_id !== usuarioId) throw hiloNoEncontrado();
    if (hilo.estado === 'CERRADO') {
      throw hiloCerrado('Este hilo está cerrado. Abre una consulta nueva si lo necesitas.');
    }
    if ((await hilos.contarMensajesJugador(conexion, usuarioId, 60)) >= MAX_MENSAJES_POR_HORA) {
      throw new HttpError(429, `Solo puedes enviar ${MAX_MENSAJES_POR_HORA} mensajes por hora. Espera un poco antes de escribir otro.`);
    }
    const id = await hilos.insertarMensaje(conexion, hiloId, { autorTipo: 'JUGADOR', autorId: usuarioId, texto });
    await hilos.marcarAbiertoJugador(conexion, hiloId);
    return { mensajeId: id, nombre: hilo.nombre };
  });
  programarAviso({ usuarioId, nombre, consulta: texto });
  return { id: mensajeId };
}

export async function marcarLeido(usuarioId, hiloId) {
  const hilo = await hilos.hiloDelUsuario(usuarioId, hiloId);
  if (!hilo) throw hiloNoEncontrado();
  await hilos.marcarLeido(usuarioId, hiloId);
  return { id: hiloId, sinLeer: false };
}

export async function listarEquipo({ estado, texto }) {
  if (estado && !ESTADOS.includes(estado)) {
    throw new HttpError(400, 'El estado debe ser ABIERTO, RESPONDIDO o CERRADO');
  }
  const busqueda = typeof texto === 'string' ? texto.trim() : '';
  if (busqueda.length > 60) {
    throw new HttpError(400, 'La búsqueda no puede tener más de 60 caracteres');
  }
  const [contadores, lista, mayorEspera] = await Promise.all([
    hilos.contadoresPorEstado(),
    hilos.listarEquipo({ estado: estado || null, texto: busqueda, limite: LIMITE_LISTA_EQUIPO }),
    hilos.masEsperando(),
  ]);
  return {
    contadores,
    masEsperando: mayorEspera,
    hilos: lista.map((h) => ({ ...h, sinLeer: Boolean(h.sinLeer) })),
  };
}

export async function detalleEquipo(hiloId) {
  const hilo = await hilos.detalleEquipo(hiloId);
  if (!hilo) throw hiloNoEncontrado();
  const mensajes = await hilos.mensajesDe(hiloId);
  return {
    ...hilo,
    sinLeer: Boolean(hilo.sinLeer),
    mensajes: mensajes.map((m) => ({
      id: m.id,
      autorTipo: m.autorTipo,
      autor: m.autorTipo === 'EQUIPO' ? m.nickAutor : hilo.jugador,
      texto: m.texto,
      fecha: m.fecha,
    })),
  };
}

export async function responderEquipo(adminId, hiloId, datos) {
  const texto = validarMensaje(datos);
  const id = await enTransaccion(async (conexion) => {
    const hilo = await hilos.bloquearHilo(conexion, hiloId);
    if (!hilo) throw hiloNoEncontrado();
    if (hilo.estado === 'CERRADO') {
      throw hiloCerrado('Este hilo está cerrado. Reábrelo para responder.');
    }
    const mensajeId = await hilos.insertarMensaje(conexion, hiloId, { autorTipo: 'EQUIPO', autorId: adminId, texto });
    await hilos.marcarRespondido(conexion, hiloId);
    await auditoria.registrar(conexion, adminId, `Respondió la consulta de ${hilo.nick}`);
    return mensajeId;
  });
  return { id };
}

const ACCIONES = ['cerrar', 'reabrir'];

export async function cambiarEstadoEquipo(adminId, hiloId, accion) {
  if (!ACCIONES.includes(accion)) {
    throw new HttpError(400, 'La acción debe ser cerrar o reabrir');
  }
  return enTransaccion(async (conexion) => {
    const hilo = await hilos.bloquearHilo(conexion, hiloId);
    if (!hilo) throw hiloNoEncontrado();
    if (accion === 'cerrar') {
      if (hilo.estado === 'CERRADO') throw hiloCerrado('Este hilo ya está cerrado');
      await hilos.cambiarEstado(conexion, hiloId, 'CERRADO');
      await auditoria.registrar(conexion, adminId, `Cerró la consulta de ${hilo.nick}`);
      return { estado: 'CERRADO' };
    }
    if (hilo.estado !== 'CERRADO') throw hiloCerrado('Este hilo no está cerrado');
    const ultimo = await hilos.ultimoAutor(conexion, hiloId);
    const estado = ultimo === 'EQUIPO' ? 'RESPONDIDO' : 'ABIERTO';
    await hilos.cambiarEstado(conexion, hiloId, estado);
    await auditoria.registrar(conexion, adminId, `Reabrió la consulta de ${hilo.nick}`);
    return { estado };
  });
}
