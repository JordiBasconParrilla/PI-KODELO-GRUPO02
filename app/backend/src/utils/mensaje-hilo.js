const ZONA = 'Europe/Madrid';
const formatoFecha = new Intl.DateTimeFormat('es-ES', { timeZone: ZONA, day: '2-digit', month: '2-digit', year: 'numeric' });
const formatoHora = new Intl.DateTimeFormat('es-ES', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false });

export function formatearMensaje({ email, nombre, consulta, fecha }) {
  return [
    `Usuario: ${email}`,
    `Nombre: ${nombre}`,
    `Consulta: ${consulta}`,
    `Fecha: ${formatoFecha.format(fecha)} - Hora: ${formatoHora.format(fecha)}`,
  ].join('\n');
}
