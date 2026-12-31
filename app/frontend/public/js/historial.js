import { api, exigirSesion } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import { iniciarCabecera } from './cabecera.js';
import { $, bajarAlDetalle, h, prepararPestanas } from './dom.js';
import { RESULTADOS, conSigno, duracion, fechaRelativa, inicial, mayuscula } from './duelo-comun.js';
import { formatoNumero } from './formato.js';

const LIMITE = 50;
const DURACION_DUELO = 600;
const TITULOS = { '': 'Todos tus duelos', victoria: 'Tus victorias', derrota: 'Tus derrotas' };
const ARCHIVOS = { Python: 'solucion.py', JavaScript: 'solucion.js', Java: 'Main.java', PHP: 'solucion.php', SQL: 'solucion.sql', HTML: 'solucion.html', CSS: 'solucion.css' };

const estado = { filtro: '', duelos: [], elegido: null, detalles: new Map() };

function pintarCifras(conteo) {
  $('cifra-duelos').textContent = formatoNumero(conteo.todos);
  $('cifra-victorias').textContent = formatoNumero(conteo.victorias);
  $('cifra-derrotas').textContent = formatoNumero(conteo.derrotas);
  $('cifra-racha').textContent = formatoNumero(conteo.mejorRacha);
}

function pintarLista() {
  $('lista').replaceChildren(...estado.duelos.map((duelo) => {
    const fecha = fechaRelativa(duelo.fechaFin);
    return h('button', {
      clase: 'd-lista__fila hi-fila',
      type: 'button',
      'aria-pressed': String(duelo.id === estado.elegido?.id),
      alClick: () => elegir(duelo).then(() => bajarAlDetalle($('detalle'))),
    },
      inicial(duelo.rival.nick),
      h('span', { clase: 'd-lista__texto' },
        h('b', {}, duelo.problema),
        h('span', { clase: 'hi-solo-ancho' }, `${mayuscula(fecha)}, ${duelo.lenguaje}`),
        h('span', { clase: 'hi-solo-movil' }, `${RESULTADOS[duelo.resultado]}, ${fecha}, ${duelo.lenguaje}`)),
      h('span', { clase: `d-insignia${duelo.resultado === 'victoria' ? ' d-insignia--gana' : ''}${duelo.resultado === 'empate' ? ' d-insignia--empate' : ''}` }, RESULTADOS[duelo.resultado]),
      h('span', { clase: 'd-lista__cambio' }, conSigno(duelo.cambio)));
  }));
}

function barra(nombre, texto, porcentaje, propia) {
  const relleno = h('div', { clase: `hi-barra__relleno${propia ? ' hi-barra__relleno--tuyo' : ''}` });
  relleno.style.width = `${Math.max(0, Math.min(100, porcentaje ?? 0))}%`;
  return h('div', {},
    h('div', { clase: 'hi-barra__texto' }, h('span', {}, nombre), h('b', {}, texto)),
    h('div', { clase: 'hi-barra', 'aria-hidden': 'true' }, relleno));
}

function barraTiempo(nombre, segundos, propia) {
  const hay = Number.isFinite(segundos);
  return barra(nombre, hay ? duracion(segundos) : 'Sin entrega', hay ? (segundos / DURACION_DUELO) * 100 : 0, propia);
}

function barraTests(nombre, porcentaje, propia) {
  const hay = Number.isFinite(porcentaje);
  return barra(nombre, hay ? `${porcentaje} %` : 'Sin entrega', hay ? porcentaje : 0, propia);
}

function pintarDetalle(duelo, detalle) {
  const { nick, elo } = duelo.rival;
  $('detalle').replaceChildren(
    h('header', { clase: 'hi-cabecera' },
      h('div', {},
        h('p', { clase: 'd-detalle__antetitulo' }, `${mayuscula(fechaRelativa(duelo.fechaFin))}, ${duelo.lenguaje}`),
        h('h3', { clase: 'd-detalle__titulo' }, duelo.problema)),
      h('div', { clase: 'd-rival' },
        inicial(nick),
        h('div', { clase: 'd-rival__nombre' }, h('b', {}, nick), h('span', { title: 'ELO actual del rival' }, `${formatoNumero(elo)} ELO`)))),
    ...(detalle ? [
      h('div', { clase: 'hi-marcas' },
        h('section', { clase: 'hi-marca' }, h('h4', {}, 'Tiempo'), barraTiempo('Tú', detalle.segundos, true), barraTiempo(nick, detalle.rival.segundos)),
        h('section', { clase: 'hi-marca' }, h('h4', {}, 'Tests'), barraTests('Tú', detalle.mejorPorcentaje, true), barraTests(nick, detalle.rival.mejorPorcentaje))),
      h('div', { clase: 'hi-codigo', tabindex: '0', role: 'region', 'aria-label': 'Tu código' },
        h('p', {}, ARCHIVOS[duelo.lenguaje] ?? 'solucion'),
        detalle.codigo ? h('pre', {}, h('code', {}, detalle.codigo)) : h('p', { clase: 'hi-codigo__vacio' }, 'No entregaste código en este duelo.')),
    ] : [h('p', { clase: 'hi-cargando' }, 'Cargando el duelo…')]),
    h('footer', { clase: 'hi-pie' },
      h('div', {}, h('span', {}, 'ELO'), h('b', {}, `${formatoNumero(duelo.eloAntes)} → ${formatoNumero(duelo.eloDespues)}`)),
      h('button', {
        clase: 'd-boton d-boton--principal',
        type: 'button',
        'aria-disabled': 'true',
        alClick: () => mostrarToast('Repasar con KODY llegará en una próxima versión de KODELO'),
      }, 'Repasar', h('span', { clase: 'hi-solo-ancho' }, ' con KODY'))));
}

async function elegir(duelo) {
  estado.elegido = duelo;
  pintarLista();
  pintarDetalle(duelo, estado.detalles.get(duelo.id));
  if (estado.detalles.has(duelo.id)) return;
  try {
    const detalle = await api(`/usuarios/yo/duelos/${duelo.id}`);
    estado.detalles.set(duelo.id, detalle);
    if (estado.elegido?.id === duelo.id) {
      pintarDetalle(duelo, detalle);
    }
  } catch (error) {
    mostrarToast(error.message, 'error');
  }
}

function pintarVacio(total) {
  const vacio = !estado.duelos.length;
  $('cuerpo').hidden = vacio;
  $('vacio').hidden = !vacio;
  if (!vacio) return;
  $('vacio').replaceChildren(
    h('img', { src: '/img/kody-grande.svg', width: 110, height: 110, alt: '' }),
    h('p', {}, total ? 'No hay duelos con ese resultado.' : 'Todavía no has jugado ningún duelo.'),
    total ? '' : h('a', { clase: 'd-boton d-boton--principal', href: '/arena' }, 'Buscar partida'));
}

async function cargar() {
  const filtro = estado.filtro;
  try {
    const datos = await api(`/usuarios/yo/duelos?limite=${LIMITE}${filtro ? `&resultado=${filtro}` : ''}`);
    if (filtro !== estado.filtro) return;
    estado.duelos = datos.duelos;
    pintarCifras(datos.conteo);
    $('titulo-duelos').textContent = TITULOS[filtro];
    const cuantos = datos.duelos.length;
    $('conteo').textContent = cuantos === LIMITE ? `Los ${LIMITE} más recientes` : `${cuantos} ${cuantos === 1 ? 'duelo' : 'duelos'}`;
    pintarVacio(datos.conteo.todos);
    if (cuantos) {
      elegir(datos.duelos.find((d) => d.id === estado.elegido?.id) ?? datos.duelos[0]);
    }
  } catch (error) {
    mostrarToast(error.message, 'error');
  } finally {
    document.querySelector('main').setAttribute('aria-busy', 'false');
  }
}

if (exigirSesion()) {
  iniciarCabecera();
  prepararPestanas($('filtro'), (valor) => {
    estado.filtro = valor;
    cargar();
  });
  cargar();
}
