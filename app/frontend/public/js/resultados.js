import { $, h } from './dom.js';
import { formatoNumero } from './formato.js';

const VEREDICTOS = {
  CORRECTO: 'Correcto',
  RESPUESTA_INCORRECTA: 'Respuesta incorrecta',
  ERROR_COMPILACION: 'Error de compilación',
  ERROR_EJECUCION: 'Error al ejecutar',
  TIEMPO_AGOTADO: 'Tiempo agotado',
  MEMORIA_AGOTADA: 'Memoria agotada',
  FALLA_CASO_OCULTO: 'Falla en un caso oculto',
};

const EXPLICACIONES = {
  TIEMPO_AGOTADO: 'El programa ha superado el límite de tiempo del problema.',
  MEMORIA_AGOTADA: 'El programa ha superado el límite de memoria del problema.',
  FALLA_CASO_OCULTO: 'Superas los ejemplos, pero no todos los casos ocultos. Piensa en los casos límite.',
};

const MARCAS = { bien: ' ✓', mal: ' ✕', pendiente: '' };
const DICHO = { bien: 'superado', mal: 'no superado', pendiente: 'sin probar' };

let problema = null;
let veredicto = null;
let elegido = null;

export const nombreDe = (estado) => VEREDICTOS[estado] ?? 'Sin resultado';

const casoDe = (numero) => veredicto?.casos.find((c) => c.numero === numero);

function situacion(caso) {
  if (!caso || caso.estado === 'SIN_PROBAR' || caso.pasa === null) return 'pendiente';
  return (caso.oculto ? caso.pasa : caso.estado === 'CORRECTO') ? 'bien' : 'mal';
}

function pintarTests() {
  const visibles = problema.ejemplos.length;
  $('lista-tests').replaceChildren(...Array.from({ length: visibles + problema.casosOcultos }, (_, i) => {
    const numero = i + 1;
    const oculto = i >= visibles;
    const caso = casoDe(numero);
    const como = situacion(caso);
    const contenido = [h('span', { clase: 'prueba__palabra' }, 'Test '), `${numero}${MARCAS[como]}`];
    const conDetalle = !oculto && como !== 'pendiente';
    const atributos = {
      clase: `prueba prueba--${como}${conDetalle && elegido === numero ? ' prueba--elegida' : ''}`,
      title: oculto ? 'Caso oculto: solo se dice si pasa' : `El ejemplo ${numero} del enunciado`,
      'aria-label': `Test ${numero}${oculto ? ', oculto' : ''}, ${DICHO[como]}`,
    };
    if (!conDetalle) return h('li', {}, h('span', { ...atributos, role: 'img' }, ...contenido));
    return h('li', {}, h('button', {
      ...atributos,
      type: 'button',
      'aria-pressed': String(elegido === numero),
      alClick: () => {
        elegido = numero;
        pintarTests();
        pintarDetalle();
        document.querySelector('.prueba--elegida').focus();
      },
    }, ...contenido));
  }));
}

function bloque(titulo, texto) {
  return h('div', { clase: 'resultado__bloque' },
    h('span', { clase: 'resultado__etiqueta' }, titulo),
    h('pre', { clase: 'resultado__texto', tabindex: '0', 'aria-label': titulo }, texto));
}

function pintarDetalle() {
  const caja = $('resultado');
  caja.hidden = !veredicto;
  if (!veredicto) return;
  const caso = casoDe(elegido);
  const estado = caso?.estado ?? veredicto.estado;
  const bloques = [];
  if (!caso && veredicto.mensaje) {
    bloques.push(bloque('Mensaje', veredicto.mensaje));
  } else if (caso?.mensaje) {
    bloques.push(bloque('Mensaje', caso.mensaje));
  } else if (['CORRECTO', 'RESPUESTA_INCORRECTA'].includes(caso?.estado)) {
    bloques.push(bloque('Esperado', caso.esperada), bloque('Tu salida', caso.salida.trimEnd() || '(vacía)'));
  }
  caja.className = `resultado resultado--${estado === 'CORRECTO' ? 'bien' : 'mal'}`;
  caja.replaceChildren(
    h('div', { clase: 'resultado__cabecera' },
      h('b', { clase: 'resultado__titulo' }, caso ? `Test ${elegido}: ${nombreDe(estado).toLowerCase()}` : nombreDe(estado)),
      caso ? h('span', { clase: 'resultado__tiempo' }, `${formatoNumero(caso.tiempoMs)} ms`) : ''),
    EXPLICACIONES[estado] ? h('p', { clase: 'resultado__nota' }, EXPLICACIONES[estado]) : '',
    bloques.length ? h('div', { clase: 'resultado__bloques' }, ...bloques) : '');
}

export function limpiarTests() {
  veredicto = null;
  elegido = null;
  $('contador-tests').textContent = `0 de ${problema.ejemplos.length + problema.casosOcultos} superados`;
  pintarTests();
  pintarDetalle();
}

export function prepararTests(datos) {
  problema = datos;
  limpiarTests();
}

export function mostrarVeredicto(datos, soloEjemplos) {
  veredicto = datos;
  const probados = datos.casos.filter((c) => !c.oculto && c.estado !== 'SIN_PROBAR');
  const fallo = probados.find((c) => c.estado !== 'CORRECTO');
  elegido = fallo?.numero ?? (datos.estado === 'CORRECTO' ? probados[0]?.numero ?? null : null);
  $('contador-tests').textContent = soloEjemplos
    ? `${datos.superados} de ${datos.total} ${datos.total === 1 ? 'ejemplo superado' : 'ejemplos superados'}`
    : `${datos.superados} de ${datos.total} superados`;
  pintarTests();
  pintarDetalle();
}
