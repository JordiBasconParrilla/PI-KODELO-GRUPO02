export const LENGUAJES_CON_JUEZ = ['Python', 'JavaScript', 'Java', 'PHP', 'SQL'];

export function motivoSinJuez(lenguaje) {
  return LENGUAJES_CON_JUEZ.includes(lenguaje)
    ? null
    : `${lenguaje} describe cómo se ve una página: no lee datos ni da un resultado que se pueda comprobar con tests. Por eso no tiene problemas ni partidas.`;
}
