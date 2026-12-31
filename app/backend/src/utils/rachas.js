export function mejorRacha(resultados) {
  let mejor = 0;
  let actual = 0;
  for (const resultado of resultados) {
    actual = resultado === 'victoria' ? actual + 1 : 0;
    mejor = Math.max(mejor, actual);
  }
  return mejor;
}

export function resumirResultados(resultados) {
  const victorias = resultados.filter((r) => r.ganado).length;
  const corte = resultados.findIndex((r) => !r.ganado);
  return { duelos: resultados.length, victorias, racha: corte === -1 ? resultados.length : corte };
}
