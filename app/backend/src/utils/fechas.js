const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function nombreDelDia(diaDelAnio, anio = new Date().getFullYear()) {
  const fecha = new Date(Date.UTC(anio, 0, diaDelAnio));
  if (fecha.getUTCFullYear() !== anio) {
    return '31 de diciembre';
  }
  return `${fecha.getUTCDate()} de ${MESES[fecha.getUTCMonth()]}`;
}

export function conFechasLegibles(accion) {
  return accion.replace(/\bdel día (\d{1,3})\b/, (_, dia) => `del ${nombreDelDia(Number(dia))}`);
}
