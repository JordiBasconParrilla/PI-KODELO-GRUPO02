const SIGLAS = { Python: 'PY', JavaScript: 'JS', Java: 'JAVA', PHP: 'PHP', SQL: 'SQL', HTML: 'HTML', CSS: 'CSS' };

export const DIFICULTADES = {
  FACIL: ['Fácil', 'dificultad--facil'],
  MEDIA: ['Media', 'dificultad--media'],
  DIFICIL: ['Difícil', 'dificultad--dificil'],
};

export function sigla(lenguaje) {
  return SIGLAS[lenguaje] ?? lenguaje.slice(0, 4).toUpperCase();
}

const SIN_JUEZ = ['HTML', 'CSS'];

export function motivoSinPartida(lenguaje) {
  return SIN_JUEZ.includes(lenguaje) ? `${lenguaje} no da un resultado que se pueda corregir con tests` : null;
}
