import { h } from './dom.js';

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIA_MS = 86_400_000;
const COLORES = 5;

export const RESULTADOS = { victoria: 'Victoria', derrota: 'Derrota', empate: 'Empate' };

export function contexto(fecha, duelo) {
  return `${fecha}, ${duelo.lenguaje}${duelo.amistoso ? ', amistoso' : ''}`;
}

export function claseInsignia(resultado) {
  return `d-insignia${{ victoria: ' d-insignia--gana', empate: ' d-insignia--empate' }[resultado] ?? ''}`;
}

export function conSigno(numero) {
  if (numero > 0) return `+${numero}`;
  if (numero < 0) return `−${Math.abs(numero)}`;
  return '0';
}

export function duracion(segundos) {
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
}

export function claseColor(nick) {
  const suma = [...nick].reduce((total, letra) => total + letra.charCodeAt(0), 0);
  return `d-inicial--color-${(suma % COLORES) + 1}`;
}

export function inicial(nick, clase = '') {
  return h('span', { clase: `d-inicial ${claseColor(nick)} ${clase}`.trim(), 'aria-hidden': 'true' }, nick.charAt(0).toUpperCase());
}

export function fechaRelativa(fechaSql, ahora = new Date()) {
  const [anio, mes, dia] = fechaSql.slice(0, 10).split('-').map(Number);
  const fecha = new Date(anio, mes - 1, dia);
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const dias = Math.round((hoy - fecha) / DIA_MS);
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias > 1 && dias < 7) return DIAS[fecha.getDay()];
  return `${dia} ${MESES[mes - 1]}${anio === hoy.getFullYear() ? '' : ` ${anio}`}`;
}

export function mayuscula(texto) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
