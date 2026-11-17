import * as hilos from '../models/thread-model.js';
import { HttpError } from '../utils/http-error.js';
import { formatearMensaje } from '../utils/mensaje-hilo.js';
import { enviarATelegram } from '../utils/telegram.js';
import { validarHilo } from '../utils/validacion.js';

export const MAX_HILOS_POR_HORA = 5;

export async function abrir(usuarioId, datos) {
  const { nombre, consulta } = validarHilo(datos);

  if ((await hilos.contarRecientes(usuarioId, 60)) >= MAX_HILOS_POR_HORA) {
    throw new HttpError(429, `Solo puedes abrir ${MAX_HILOS_POR_HORA} hilos por hora. Espera un poco antes de enviar otro.`);
  }

  const email = await hilos.emailDe(usuarioId);
  if (!email) {
    throw new HttpError(404, 'El usuario no existe');
  }

  await enviarATelegram(formatearMensaje({ email, nombre, consulta, fecha: new Date() }));
  const id = await hilos.crear(usuarioId, { nombre, consulta });
  return { id };
}

export function misHilos(usuarioId) {
  return hilos.delUsuario(usuarioId);
}
