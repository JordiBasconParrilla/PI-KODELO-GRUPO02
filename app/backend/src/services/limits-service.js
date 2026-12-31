import { Freno } from '../utils/freno.js';
import { HttpError } from '../utils/http-error.js';
import { redDe } from '../utils/ip.js';

const SEGUNDO = 1000;
const MINUTO = 60 * SEGUNDO;
const HORA = 60 * MINUTO;

export const frenos = {
  entrarCuenta: new Freno({ libres: 5, esperaMs: 30 * SEGUNDO, maximoMs: 15 * MINUTO }),
  entrarIp: new Freno({ libres: 20, esperaMs: 30 * SEGUNDO, maximoMs: 15 * MINUTO }),
  registroIp: new Freno({ libres: 20, esperaMs: MINUTO, maximoMs: HORA }),
  consultaIp: new Freno({ libres: 20, esperaMs: MINUTO, maximoMs: HORA }),
  mensajeIp: new Freno({ libres: 60, esperaMs: MINUTO, maximoMs: HORA }),
};

function enPalabras(ms) {
  const segundos = Math.ceil(ms / SEGUNDO);
  if (segundos < 60) return segundos === 1 ? '1 segundo' : `${segundos} segundos`;
  const minutos = Math.ceil(segundos / 60);
  if (minutos < 60) return minutos === 1 ? '1 minuto' : `${minutos} minutos`;
  return '1 hora';
}

export function frenar(que, ...reglas) {
  const espera = Math.max(...reglas.map(([freno, clave]) => freno.espera(clave)));
  if (espera > 0) {
    const error = new HttpError(429, `${que} Espera ${enPalabras(espera)} y vuelve a probar.`);
    error.esperaSegundos = Math.ceil(espera / SEGUNDO);
    throw error;
  }
  for (const [freno, clave] of reglas) freno.anotar(clave);
}

export function frenarEntrada(ip, cuenta) {
  const red = redDe(ip);
  frenar('Demasiados intentos de entrar.', [frenos.entrarIp, red], [frenos.entrarCuenta, cuenta]);
  return () => {
    frenos.entrarIp.devolver(red);
    frenos.entrarCuenta.olvidar(cuenta);
  };
}

export const frenarRegistro = (ip) => frenar('Se han creado demasiadas cuentas desde tu conexión.', [frenos.registroIp, redDe(ip)]);
export const frenarConsulta = (ip) => frenar('Se han enviado demasiadas consultas desde tu conexión.', [frenos.consultaIp, redDe(ip)]);
export const frenarMensaje = (ip) => frenar('Se han enviado demasiados mensajes desde tu conexión.', [frenos.mensajeIp, redDe(ip)]);
