const SIGLAS = { Python: 'PY', JavaScript: 'JS', Java: 'JAVA', PHP: 'PHP', SQL: 'SQL', HTML: 'HTML', CSS: 'CSS' };

export const DIFICULTADES = {
  FACIL: ['Fácil', 'dificultad--facil'],
  MEDIA: ['Media', 'dificultad--media'],
  DIFICIL: ['Difícil', 'dificultad--dificil'],
};

export function sigla(lenguaje) {
  return SIGLAS[lenguaje] ?? lenguaje.slice(0, 4).toUpperCase();
}
