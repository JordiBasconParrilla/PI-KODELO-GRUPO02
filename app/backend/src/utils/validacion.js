import { HttpError } from './http-error.js';

export const PATRON_NICK = /^[A-Za-z0-9_]{3,30}$/;
const PATRON_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MAX_BYTES_BCRYPT = 72;

export function validarRegistro({ nick, email, password }) {
  if (typeof nick !== 'string' || !PATRON_NICK.test(nick)) {
    throw new HttpError(400, 'El nick debe tener entre 3 y 30 caracteres: letras, números o guion bajo');
  }
  const emailLimpio = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (emailLimpio.length > 255 || !PATRON_EMAIL.test(emailLimpio)) {
    throw new HttpError(400, 'El email no tiene un formato válido');
  }
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > MAX_BYTES_BCRYPT) {
    throw new HttpError(400, 'La contraseña debe tener entre 8 y 72 caracteres (las letras con tilde y la ñ cuentan doble)');
  }
  return { nick, email: emailLimpio, password };
}

export function validarLogin({ identificador, password }) {
  if (typeof identificador !== 'string' || !identificador.trim() || typeof password !== 'string' || !password) {
    throw new HttpError(400, 'Escribe tu email o nick y tu contraseña');
  }
  return { identificador: identificador.trim(), password };
}

export function validarId(valor) {
  const id = Number(valor);
  if (!Number.isInteger(id) || id < 1) {
    throw new HttpError(400, 'Identificador no válido');
  }
  return id;
}

export const LIMITES_HILO = { nombreMin: 2, nombreMax: 60, consultaMin: 10, consultaMax: 1000 };

export function validarHilo({ nombre, consulta }) {
  const nombreLimpio = typeof nombre === 'string' ? nombre.trim().replace(/\s+/g, ' ') : '';
  const consultaLimpia = typeof consulta === 'string' ? consulta.trim() : '';
  if (nombreLimpio.length < LIMITES_HILO.nombreMin || nombreLimpio.length > LIMITES_HILO.nombreMax) {
    throw new HttpError(400, `Escribe tu nombre (entre ${LIMITES_HILO.nombreMin} y ${LIMITES_HILO.nombreMax} caracteres)`);
  }
  if (consultaLimpia.length < LIMITES_HILO.consultaMin || consultaLimpia.length > LIMITES_HILO.consultaMax) {
    throw new HttpError(400, `La consulta debe tener entre ${LIMITES_HILO.consultaMin} y ${LIMITES_HILO.consultaMax} caracteres`);
  }
  return { nombre: nombreLimpio, consulta: consultaLimpia };
}

export function validarMensaje(datos) {
  const texto = typeof datos?.texto === 'string' ? datos.texto.trim() : '';
  if (texto.length < 1 || texto.length > 1000) {
    throw new HttpError(400, 'El mensaje debe tener entre 1 y 1000 caracteres');
  }
  return texto;
}
