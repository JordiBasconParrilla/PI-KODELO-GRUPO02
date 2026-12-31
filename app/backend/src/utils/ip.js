import { isIPv4, isIPv6 } from 'node:net';

export function redDe(ip) {
  const direccion = String(ip ?? '').split('%')[0].toLowerCase();
  if (isIPv4(direccion)) return direccion;
  if (!isIPv6(direccion)) return 'desconocida';
  const incrustada = direccion.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (incrustada) return incrustada[1];
  const [inicio, fin = ''] = direccion.split('::');
  const grupos = (parte) => (parte ? parte.split(':') : []);
  const izquierda = grupos(inicio);
  const derecha = grupos(fin);
  const ceros = direccion.includes('::') ? Array(Math.max(0, 8 - izquierda.length - derecha.length)).fill('0') : [];
  const completa = [...izquierda, ...ceros, ...derecha];
  return `${completa.slice(0, 4).map((grupo) => Number.parseInt(grupo, 16).toString(16)).join(':')}::/64`;
}
