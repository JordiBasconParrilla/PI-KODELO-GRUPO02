const DEFINICION = /\b([A-Za-z_]\w*)\s*\(\s*([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*)\s*\)/;
const NUMERO = /^-?\d+(\.\d+)?$/;

function partir(fila, columnas) {
  for (const separador of ['\t', '|', ';', ',']) {
    if (fila.includes(separador)) {
      const valores = fila.split(separador).map((v) => v.trim());
      if (valores.length === columnas) return valores;
    }
  }
  const valores = fila.trim().split(/\s+/);
  return valores.length === columnas ? valores : null;
}

function literal(valor) {
  if (valor.toUpperCase() === 'NULL') return 'NULL';
  return NUMERO.test(valor) ? valor : `'${valor.replaceAll("'", "''")}'`;
}

export function crearTablaDeEntrada(enunciado, entrada) {
  if (/^\s*(CREATE|INSERT)\s/i.test(entrada)) {
    return entrada;
  }
  const tabla = enunciado.match(DEFINICION);
  if (!tabla) {
    return null;
  }
  const [, nombre, lista] = tabla;
  const columnas = lista.split(',').map((c) => c.trim());
  const filas = entrada.split(/\r?\n/).filter((f) => f.trim()).map((f) => partir(f, columnas.length));
  if (filas.some((f) => f === null)) {
    return null;
  }
  const tipos = columnas.map((_, i) => {
    const valores = filas.map((f) => f[i]).filter((v) => v.toUpperCase() !== 'NULL');
    if (!valores.length || !valores.every((v) => NUMERO.test(v))) return 'TEXT';
    return valores.some((v) => v.includes('.')) ? 'REAL' : 'INTEGER';
  });
  const crear = `CREATE TABLE "${nombre}" (${columnas.map((c, i) => `"${c}" ${tipos[i]}`).join(', ')});`;
  const insertar = filas.map((f) => `INSERT INTO "${nombre}" VALUES (${f.map(literal).join(', ')});`);
  return [crear, ...insertar].join('\n');
}
