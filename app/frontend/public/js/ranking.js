import { api, exigirSesion } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import { iniciarCabecera } from './cabecera.js';
import { $, bajarAlDetalle, h, prepararPestanas } from './dom.js';
import { inicial } from './duelo-comun.js';
import { formatoNumero } from './formato.js';
import { motivoSinPartida } from './lenguajes.js';

const CLAVE_LENGUAJE = 'kodelo.lenguaje';
const LIMITE = 10;

const estado = { lenguaje: '', datos: null, elegido: null };

function porcentaje({ duelos, victorias }) {
  return duelos ? `${Math.round((victorias / duelos) * 100)} %` : null;
}

function lenguajeInicial(nombres) {
  let guardado = null;
  try {
    guardado = localStorage.getItem(CLAVE_LENGUAJE);
  } catch {}
  return nombres.includes(guardado) ? guardado : nombres[0];
}

function pintarResumen() {
  const { yo, siguiente, lenguaje } = estado.datos;
  $('titulo-elo').textContent = `ELO ${lenguaje}`;
  $('posicion').replaceChildren(...(yo ? [h('span', { clase: 'rk-almohadilla' }, '#'), String(yo.posicion)] : ['—']));
  $('elo').textContent = yo ? formatoNumero(yo.elo) : '—';
  $('faltan').textContent = siguiente ? formatoNumero(siguiente.elo - yo.elo) : '—';
  $('cerca-pista').hidden = !yo;
  if (!yo) {
    $('cerca-nombre').textContent = 'El equipo de KODELO no compite en el ranking.';
    $('cerca-elo').textContent = '';
    return;
  }
  $('cerca-nombre').textContent = siguiente ? `Tienes cerca a ${siguiente.nick}` : 'Nadie tiene más ELO que tú';
  $('cerca-elo').textContent = siguiente ? `${formatoNumero(yo.elo)} / ${formatoNumero(siguiente.elo)}` : '';
  $('cerca-pista').style.setProperty('--avance', `${siguiente ? (yo.elo / siguiente.elo) * 100 : 100}%`);
}

function pintarPodio() {
  const primeros = estado.datos.jugadores.slice(0, 3);
  const orden = [primeros[1], primeros[0], primeros[2]].filter(Boolean);
  $('podio').replaceChildren(...orden.map((jugador) =>
    h('div', { clase: `rk-podio__puesto rk-podio__puesto--${primeros.indexOf(jugador) + 1}` },
      inicial(jugador.nick),
      h('span', { clase: 'rk-podio__nick' }, jugador.nick),
      h('div', { clase: 'rk-podio__bloque' }, h('b', {}, String(jugador.posicion)), h('span', {}, formatoNumero(jugador.elo))))));
}

function pintarLista() {
  $('titulo-ranking').textContent = `Ranking de ${estado.datos.lenguaje}`;
  if (!estado.datos.jugadores.length) {
    $('lista').replaceChildren(h('p', { clase: 'rk-vacio' }, 'Todavía no hay jugadores en este ranking.'));
    return;
  }
  $('lista').replaceChildren(...estado.datos.jugadores.map((jugador) =>
    h('button', {
      clase: 'd-lista__fila rk-fila',
      type: 'button',
      'aria-pressed': String(jugador === estado.elegido),
      alClick: () => {
        estado.elegido = jugador;
        pintarLista();
        pintarDetalle();
        bajarAlDetalle($('detalle'));
      },
    },
      h('span', { clase: 'rk-fila__puesto' }, String(jugador.posicion)),
      inicial(jugador.nick),
      h('span', { clase: 'd-lista__texto' },
        h('b', {}, `${jugador.nick}${jugador.esTuyo ? ' (tú)' : ''}`),
        h('span', {}, porcentaje(jugador) ? `${porcentaje(jugador)} de victorias` : 'Sin duelos todavía')),
      h('span', { clase: 'd-lista__cambio' }, formatoNumero(jugador.elo)))));
}

function celda(valor, etiqueta) {
  return h('div', { clase: 'd-celda' }, h('span', { clase: 'd-celda__valor' }, valor), h('span', { clase: 'd-celda__etiqueta' }, etiqueta));
}

function pintarDetalle() {
  const jugador = estado.elegido;
  $('detalle').hidden = !jugador;
  if (!jugador) return;
  const { lenguaje, total } = estado.datos;
  $('detalle').replaceChildren(
    h('header', { clase: 'rk-jugador' },
      inicial(jugador.nick, 'rk-jugador__inicial'),
      h('div', {}, h('p', { clase: 'd-detalle__antetitulo' }, `Puesto ${jugador.posicion} de ${total}`), h('h3', { clase: 'rk-jugador__nick' }, jugador.nick))),
    h('div', { clase: 'rk-celdas' },
      celda(formatoNumero(jugador.elo), `ELO en ${lenguaje}`),
      celda(porcentaje(jugador) ?? '—', 'Victorias'),
      celda(formatoNumero(jugador.duelos), 'Duelos'),
      celda(formatoNumero(jugador.racha), 'Racha actual')),
    h('footer', { clase: 'rk-pie' },
      h('div', {}, h('span', {}, 'Duelo clasificatorio'), h('b', {}, motivoSinPartida(lenguaje) ?? lenguaje)),
      motivoSinPartida(lenguaje) ? '' : h('a', { clase: 'd-boton d-boton--principal', href: `/arena?lenguaje=${encodeURIComponent(lenguaje)}` }, 'Jugar')));
}

async function cargar() {
  const { lenguaje } = estado;
  try {
    const datos = await api(`/ranking?lenguaje=${encodeURIComponent(lenguaje)}&limite=${LIMITE}`);
    if (lenguaje !== estado.lenguaje) return;
    estado.datos = datos;
    estado.elegido = datos.jugadores.find((j) => j.esTuyo) ?? datos.jugadores[0] ?? null;
    pintarResumen();
    pintarPodio();
    pintarLista();
    pintarDetalle();
  } catch (error) {
    mostrarToast(error.message, 'error');
  } finally {
    document.querySelector('main').setAttribute('aria-busy', 'false');
  }
}

async function iniciar() {
  try {
    const nombres = (await api('/lenguajes')).map((l) => l.nombre);
    estado.lenguaje = lenguajeInicial(nombres);
    $('lenguajes').replaceChildren(
      h('span', { clase: 'd-pestanas__activa', 'aria-hidden': 'true' }),
      ...nombres.map((nombre) =>
        h('button', { clase: 'd-pestana', type: 'button', 'data-valor': nombre, 'aria-pressed': String(nombre === estado.lenguaje) },
          h('span', { clase: 'd-pestana__texto' }, nombre))));
    prepararPestanas($('lenguajes'), (valor) => {
      estado.lenguaje = valor;
      try {
        localStorage.setItem(CLAVE_LENGUAJE, valor);
      } catch {}
      cargar();
    });
    await cargar();
  } catch (error) {
    mostrarToast(error.message, 'error');
    document.querySelector('main').setAttribute('aria-busy', 'false');
  }
}

if (exigirSesion()) {
  iniciarCabecera();
  iniciar();
}
