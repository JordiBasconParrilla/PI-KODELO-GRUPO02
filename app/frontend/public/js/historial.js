import { api, exigirSesion } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import { iniciarCabecera } from './cabecera.js';
import { formatoNumero } from './formato.js';

const $ = (id) => document.getElementById(id);
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const RESULTADOS = { victoria: 'Victoria', derrota: 'Derrota' };

const estado = { filtro: '', duelos: [], seleccionado: null };

function fechaCorta(fechaSql) {
  if (!fechaSql) return '—';
  const [dia, hora = ''] = String(fechaSql).split(' ');
  const [anio, mes, numeroDia] = dia.split('-');
  return `${Number(numeroDia)} ${MESES[Number(mes) - 1]} ${anio}, ${hora.slice(0, 5)}`.trim();
}

function duracion(ms) {
  if (ms === null || ms === undefined) return '—';
  const total = Math.round(Number(ms) / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function signo(cambio) {
  const n = Number(cambio);
  return n > 0 ? `+${formatoNumero(n)}` : `${formatoNumero(n).replace('-', '−')}`;
}

function celda(texto, clase) {
  const span = document.createElement('span');
  span.className = clase;
  span.textContent = texto;
  return span;
}

function pintarCifras(conteo) {
  $('cifra-duelos').textContent = formatoNumero(conteo.todos);
  $('cifra-victorias').textContent = formatoNumero(conteo.victorias);
  $('cifra-derrotas').textContent = formatoNumero(conteo.derrotas);
}

function pintarLista() {
  const lista = $('lista');
  lista.replaceChildren();
  $('vacio').hidden = estado.duelos.length > 0;
  $('vacio').textContent = estado.filtro
    ? 'No hay duelos con ese resultado.'
    : 'Todavía no has jugado ningún duelo.';
  $('conteo').textContent = `${estado.duelos.length} ${estado.duelos.length === 1 ? 'duelo' : 'duelos'}`;

  for (const duelo of estado.duelos) {
    const item = document.createElement('li');
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'historial-fila';
    boton.setAttribute('aria-pressed', String(estado.seleccionado?.id === duelo.id));
    boton.append(
      celda((duelo.rival || '?').charAt(0).toUpperCase(), 'historial-fila__inicial'),
      celda(duelo.problema, 'historial-fila__problema'),
      celda(`${fechaCorta(duelo.fechaFin)} · ${duelo.lenguaje}`, 'historial-fila__meta'),
      celda(RESULTADOS[duelo.resultado] ?? duelo.resultado, `historial-fila__resultado historial-fila__resultado--${duelo.resultado}`),
      celda(`${signo(duelo.cambio)} ELO`, `historial-fila__cambio historial-fila__cambio--${Number(duelo.cambio) >= 0 ? 'sube' : 'baja'}`)
    );
    boton.addEventListener('click', () => {
      estado.seleccionado = duelo;
      pintarLista();
      pintarDetalle();
    });
    item.append(boton);
    lista.append(item);
  }
  if (!estado.seleccionado && estado.duelos.length) {
    estado.seleccionado = estado.duelos[0];
    pintarDetalle();
  }
}

function pintarDetalle() {
  const detalle = $('detalle');
  const duelo = estado.seleccionado;
  detalle.hidden = !duelo;
  if (!duelo) {
    detalle.replaceChildren();
    return;
  }
  const filas = [
    ['Rival', duelo.rival],
    ['Lenguaje', duelo.lenguaje],
    ['Resultado', RESULTADOS[duelo.resultado] ?? duelo.resultado],
    ['ELO', `${formatoNumero(duelo.eloAntes)} → ${formatoNumero(duelo.eloDespues)}`],
    ['Tu tiempo', duracion(duelo.tiempoMs)],
    ['Envíos', formatoNumero(duelo.envios ?? 0)],
    ['Mejor resultado', duelo.mejorPorcentaje === null || duelo.mejorPorcentaje === undefined ? '—' : `${Math.round(duelo.mejorPorcentaje)} %`],
  ];
  const cabecera = document.createElement('header');
  cabecera.className = 'historial-detalle__cabecera';
  cabecera.append(celda(duelo.problema, 'historial-detalle__titulo'), celda(fechaCorta(duelo.fechaFin), 'historial-detalle__fecha'));
  const lista = document.createElement('dl');
  lista.className = 'historial-detalle__datos';
  for (const [etiqueta, valor] of filas) {
    const grupo = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = etiqueta;
    const dd = document.createElement('dd');
    dd.textContent = valor ?? '—';
    grupo.append(dt, dd);
    lista.append(grupo);
  }
  detalle.replaceChildren(cabecera, lista);
}

async function cargar() {
  try {
    const consulta = estado.filtro ? `&resultado=${estado.filtro}` : '';
    const datos = await api(`/usuarios/yo/duelos?limite=50${consulta}`);
    estado.duelos = datos.duelos;
    if (!estado.seleccionado || !datos.duelos.some((d) => d.id === estado.seleccionado.id)) {
      estado.seleccionado = null;
    }
    pintarCifras(datos.conteo);
    pintarLista();
    if (!estado.duelos.length) pintarDetalle();
    document.querySelector('main').setAttribute('aria-busy', 'false');
  } catch (error) {
    mostrarToast(error.message, 'error');
    document.querySelector('main').setAttribute('aria-busy', 'false');
  }
}

function pintarPildora(boton) {
  const activa = document.querySelector('.historial-pestanas .d-pestanas__activa');
  activa.style.width = `${boton.offsetWidth}px`;
  activa.style.transform = `translateX(${boton.offsetLeft}px)`;
}

function prepararPestanas() {
  const botones = document.querySelectorAll('.historial-pestanas .d-pestana');
  botones.forEach((boton) => {
    boton.addEventListener('click', () => {
      botones.forEach((otro) => otro.setAttribute('aria-pressed', String(otro === boton)));
      pintarPildora(boton);
      estado.filtro = boton.dataset.filtro;
      estado.seleccionado = null;
      cargar();
    });
  });
  const inicial = document.querySelector('.historial-pestanas [aria-pressed="true"]');
  pintarPildora(inicial);
  window.addEventListener('resize', () => pintarPildora(document.querySelector('.historial-pestanas [aria-pressed="true"]')));
  document.fonts?.ready.then(() => pintarPildora(document.querySelector('.historial-pestanas [aria-pressed="true"]')));
}

if (exigirSesion()) {
  iniciarCabecera();
  prepararPestanas();
  cargar();
}
