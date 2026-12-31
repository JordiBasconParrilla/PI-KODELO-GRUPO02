import { api } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import {
  $, bajarAlDetalle, h, prepararAdmin, numero, pintarError, prepararPestanas, normalizar,
} from './admin-comun.js';

const sesion = prepararAdmin(['ADMIN']);
const DIA_MS = 86_400_000;
const LETRAS_DIA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const TEXTO_MAXIMO = 280;

const estado = { frases: [], hoy: 0, anioHoy: new Date().getFullYear(), mes: null, dia: null, buscar: '' };

function fechaDe(dia, anio = estado.anioHoy) {
  return new Date(Date.UTC(anio, 0, dia));
}

function diaDelAnio(fecha) {
  return Math.round((fecha - Date.UTC(fecha.getUTCFullYear(), 0, 1)) / DIA_MS) + 1;
}

function textoFecha(fecha, opciones = { day: 'numeric', month: 'long' }) {
  return fecha.toLocaleDateString('es-ES', { ...opciones, timeZone: 'UTC' });
}

function fraseDe(fecha) {
  const dia = diaDelAnio(fecha);
  return estado.frases.find((f) => f.diaDelAnio === dia) ?? null;
}

function esMismoDia(una, otra) {
  return una.getTime() === otra.getTime();
}

function pintarMeses() {
  const hoy = fechaDe(estado.hoy);
  const meses = [-1, 0, 1].map((salto) => new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() + salto, 1)));
  estado.mes = meses[1];
  estado.dia = hoy;
  $('anios').textContent = [...new Set(meses.map((mes) => mes.getUTCFullYear()))].join(' y ');
  $('filtro-mes').replaceChildren(
    h('span', { clase: 'd-pestanas__activa', 'aria-hidden': 'true' }),
    ...meses.map((mes, indice) => {
      const nombre = textoFecha(mes, { month: 'long' });
      return h('button', { clase: 'd-pestana', type: 'button', 'data-valor': String(indice), 'aria-pressed': String(indice === 1) },
        h('span', { clase: 'd-pestana__texto' }, nombre.charAt(0).toUpperCase() + nombre.slice(1)));
    }));
  prepararPestanas($('filtro-mes'), (valor) => {
    estado.mes = meses[Number(valor)];
    pintarCalendario();
  });
}

function pintarCalendario() {
  const anio = estado.mes.getUTCFullYear();
  const mes = estado.mes.getUTCMonth();
  const vacios = (estado.mes.getUTCDay() + 6) % 7;
  const total = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  const texto = normalizar(estado.buscar.trim());
  const hoy = fechaDe(estado.hoy);
  const celdas = Array.from({ length: vacios }, () => h('span', { 'aria-hidden': 'true' }));
  for (let numeroDia = 1; numeroDia <= total; numeroDia += 1) {
    const fecha = new Date(Date.UTC(anio, mes, numeroDia));
    const frase = fraseDe(fecha);
    const esHoy = esMismoDia(fecha, hoy);
    const coincide = !texto || (frase && normalizar(frase.texto).includes(texto));
    celdas.push(h('button', {
      clase: `ap-dia${frase ? ' ap-dia--con' : ''}${esHoy ? ' ap-dia--hoy' : ''}${coincide ? '' : ' ap-dia--atenuado'}`,
      type: 'button',
      'aria-label': `${textoFecha(fecha)}, ${frase ? 'con frase' : 'sin frase'}${esHoy ? ', hoy' : ''}`,
      'aria-pressed': String(esMismoDia(fecha, estado.dia)),
      alClick: () => {
        estado.dia = fecha;
        pintarCalendario();
        pintarDetalle();
        bajarAlDetalle($('detalle'));
      },
    }, String(numeroDia)));
  }
  $('calendario').replaceChildren(
    ...LETRAS_DIA.map((letra) => h('span', { clase: 'ap-calendario__letra', 'aria-hidden': 'true' }, letra)),
    ...celdas);
}

function pintarDetalle() {
  const fecha = estado.dia;
  const frase = fraseDe(fecha);
  const vista = h('p', {}, frase?.texto ?? 'Sin frase para este día.');
  const error = h('p', { clase: 'ap-error', role: 'alert' });
  const contador = h('span', { clase: 'ap-contador' });
  const area = h('textarea', { clase: 'ap-campo__frase', name: 'texto', maxlength: String(TEXTO_MAXIMO), placeholder: 'Escribe la frase de este día' });
  area.value = frase?.texto ?? '';
  const contar = () => { contador.textContent = `${area.value.length} / ${TEXTO_MAXIMO}`; };
  contar();
  area.addEventListener('input', () => {
    contar();
    vista.textContent = area.value.trim() || 'Sin frase para este día.';
  });
  const boton = h('button', { clase: 'ap-boton', type: 'submit' }, 'Guardar');
  const pie = h('div', { clase: 'ap-pie' },
    h('div', { clase: 'ap-pie__botones' },
      frase ? h('button', { clase: 'ap-boton ap-boton--texto ap-boton--eliminar', type: 'button', alClick: () => pedirEliminar(frase, fecha, pie, error) }, 'Eliminar') : null,
      boton));
  $('detalle').replaceChildren(
    h('header', { clase: 'ap-detalle__cabecera' },
      h('div', {},
        h('p', { clase: 'ap-detalle__dato' }, 'Frase del día'),
        h('h3', { clase: 'ap-detalle__nombre' }, textoFecha(fecha))),
      esMismoDia(fecha, fechaDe(estado.hoy)) ? h('span', { clase: 'ap-chip ap-chip--oscuro' }, 'Hoy') : null),
    h('form', {
      clase: 'ap-form ap-form--alto',
      novalidate: true,
      alSubmit: async (evento) => {
        evento.preventDefault();
        error.textContent = '';
        boton.disabled = true;
        try {
          await guardar(area.value, fecha, frase);
        } catch (fallo) {
          error.textContent = fallo.message;
          boton.disabled = false;
        }
      },
    },
      h('div', { clase: 'ap-vista' }, h('img', { src: '/img/kody-grande.svg', alt: '' }), vista),
      h('label', { clase: 'ap-campo' }, h('span', { clase: 'ap-etiqueta' }, 'Texto de la frase'), area, contador),
      error,
      pie));
}

async function guardar(texto, fecha, frase) {
  const datos = { texto, diaDelAnio: diaDelAnio(fecha) };
  if (frase) {
    await api(`/admin/frases/${frase.id}`, { metodo: 'PUT', datos });
    mostrarToast(`Frase del ${textoFecha(fecha)} actualizada`, 'ok');
  } else {
    await api('/admin/frases', { metodo: 'POST', datos });
    mostrarToast(`Frase añadida para el ${textoFecha(fecha)}`, 'ok');
  }
  await cargar();
}

function pedirEliminar(frase, fecha, pie, error) {
  pie.replaceChildren(
    h('p', { clase: 'ap-pie__pregunta' }, `¿Eliminar la frase del ${textoFecha(fecha)}?`),
    h('div', { clase: 'ap-pie__botones' },
      h('button', { clase: 'ap-boton ap-boton--texto', type: 'button', alClick: pintarDetalle }, 'Cancelar'),
      h('button', { clase: 'ap-boton ap-boton--peligro', type: 'button', alClick: () => eliminar(frase, error) }, 'Eliminar')));
}

async function eliminar(frase, error) {
  try {
    await api(`/admin/frases/${frase.id}`, { metodo: 'DELETE' });
    mostrarToast('Frase eliminada', 'ok');
    await cargar();
  } catch (fallo) {
    error.textContent = fallo.message;
  }
}

function pintarResumen() {
  const hoy = fechaDe(estado.hoy);
  const dias = diaDelAnio(new Date(Date.UTC(estado.anioHoy, 11, 31)));
  const proximos = Array.from({ length: 7 }, (_, i) => new Date(hoy.getTime() + (i + 1) * DIA_MS)).filter(fraseDe).length;
  const valores = [
    ['Frases guardadas', numero(estado.frases.length)],
    ['Días sin frase', numero(dias - estado.frases.filter((f) => f.diaDelAnio <= dias).length)],
    ['Próximos 7 días', `${proximos} de 7`],
    ['Este mes', numero(estado.frases.filter((f) => f.diaDelAnio <= dias && fechaDe(f.diaDelAnio).getUTCMonth() === hoy.getUTCMonth()).length)],
  ];
  $('estadisticas').replaceChildren(...valores.map(([etiqueta, valor]) =>
    h('div', {}, h('p', { clase: 'd-tarjeta-oscura__titulo' }, etiqueta), h('p', { clase: 'd-cifra__valor' }, valor))));
  const deHoy = fraseDe(hoy);
  $('frase-hoy-etiqueta').textContent = `Frase de hoy, ${textoFecha(hoy)}`;
  $('frase-hoy-texto').textContent = deHoy ? deHoy.texto : 'Hoy no hay frase. KODY mostrará la de respaldo.';
  $('frase-hoy-texto').classList.toggle('ap-hoy__frase--vacia', !deHoy);
}

async function cargar() {
  try {
    const datos = await api('/admin/frases');
    estado.frases = datos.frases;
    estado.hoy = datos.hoy;
    if (!estado.mes) {
      pintarMeses();
    }
    pintarResumen();
    pintarCalendario();
    pintarDetalle();
  } catch (error) {
    pintarError($('calendario'), error.message, cargar);
  } finally {
    document.querySelector('main').setAttribute('aria-busy', 'false');
  }
}

if (sesion) {
  $('buscar').addEventListener('input', (evento) => {
    estado.buscar = evento.target.value;
    pintarCalendario();
  });
  cargar();
}
