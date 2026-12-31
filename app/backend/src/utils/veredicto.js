const MAX_VISIBLE = 2000;

const ESTADOS = {
  ERROR: 'ERROR_EJECUCION',
  TIEMPO: 'TIEMPO_AGOTADO',
  MEMORIA: 'MEMORIA_AGOTADA',
  SIN_PROBAR: 'SIN_PROBAR',
};

export function normalizarSalida(texto) {
  return texto.replace(/\r\n?/g, '\n').split('\n').map((linea) => linea.trimEnd()).join('\n').trimEnd();
}

export function mismaSalida(obtenida, esperada) {
  return normalizarSalida(obtenida) === normalizarSalida(esperada);
}

function recortar(texto) {
  return texto.length > MAX_VISIBLE ? `${texto.slice(0, MAX_VISIBLE)}…` : texto;
}

function estadoDe(caso, resultado) {
  if (resultado.estado !== 'OK') {
    return ESTADOS[resultado.estado] ?? 'ERROR_EJECUCION';
  }
  return mismaSalida(resultado.salida, caso.salida_esperada) ? 'CORRECTO' : 'RESPUESTA_INCORRECTA';
}

export function componerVeredicto(casos, correccion) {
  if (!correccion.compila) {
    return {
      estado: 'ERROR_COMPILACION',
      mensaje: correccion.mensaje,
      superados: 0,
      total: casos.length,
      casos: casos.map((caso, i) => (caso.oculto ? { numero: i + 1, oculto: true, pasa: null } : { numero: i + 1, oculto: false, estado: 'SIN_PROBAR' })),
    };
  }

  const estados = casos.map((caso, i) => estadoDe(caso, correccion.casos[i]));
  const visiblesCortan = casos.filter((caso, i) => !caso.oculto && ['TIEMPO_AGOTADO', 'MEMORIA_AGOTADA'].includes(estados[i])).length >= 2;
  const detalle = casos.map((caso, i) => {
    if (caso.oculto) {
      const pasa = estados[i] === 'CORRECTO';
      return { numero: i + 1, oculto: true, pasa: estados[i] === 'SIN_PROBAR' && visiblesCortan ? null : pasa };
    }
    const resultado = correccion.casos[i];
    if (estados[i] === 'SIN_PROBAR') {
      return { numero: i + 1, oculto: false, estado: 'SIN_PROBAR' };
    }
    return {
      numero: i + 1,
      oculto: false,
      estado: estados[i],
      salida: recortar(resultado.salida),
      esperada: recortar(caso.salida_esperada),
      mensaje: resultado.mensaje,
      tiempoMs: resultado.tiempoMs,
    };
  });

  const superados = estados.filter((e) => e === 'CORRECTO').length;
  const falloVisible = detalle.find((c) => !c.oculto && c.estado !== 'CORRECTO');
  let estado = 'CORRECTO';
  if (falloVisible) {
    estado = falloVisible.estado;
  } else if (superados < casos.length) {
    estado = 'FALLA_CASO_OCULTO';
  }
  return { estado, mensaje: '', superados, total: casos.length, casos: detalle };
}
