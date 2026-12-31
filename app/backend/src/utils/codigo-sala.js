import { randomInt } from 'node:crypto';

const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const PATRON = new RegExp(`^[${LETRAS}]{6}$`);

export function generarCodigo() {
  return Array.from({ length: 6 }, () => LETRAS[randomInt(LETRAS.length)]).join('');
}

export function leerCodigo(texto) {
  const codigo = typeof texto === 'string' ? texto.trim().toUpperCase() : '';
  return PATRON.test(codigo) ? codigo : null;
}
