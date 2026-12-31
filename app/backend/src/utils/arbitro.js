export function mejorMarca(envios, usuarioId) {
  let mejor = { porcentaje: 0, orden: Infinity };
  for (const envio of envios) {
    if (envio.usuarioId !== usuarioId || envio.pendiente) continue;
    if (envio.porcentaje > mejor.porcentaje || (envio.porcentaje === mejor.porcentaje && envio.porcentaje > 0 && envio.orden < mejor.orden)) {
      mejor = { porcentaje: envio.porcentaje, orden: envio.orden };
    }
  }
  return mejor;
}

export function ganadorPorSolucion(envios) {
  for (const envio of [...envios].sort((a, b) => a.orden - b.orden)) {
    if (envio.pendiente) return null;
    if (envio.porcentaje === 100) return envio.usuarioId;
  }
  return null;
}

export function ganadorPorPorcentaje(envios, [uno, otro]) {
  const a = mejorMarca(envios, uno);
  const b = mejorMarca(envios, otro);
  if (a.porcentaje === 0 && b.porcentaje === 0) return null;
  if (a.porcentaje !== b.porcentaje) return a.porcentaje > b.porcentaje ? uno : otro;
  return a.orden < b.orden ? uno : otro;
}
