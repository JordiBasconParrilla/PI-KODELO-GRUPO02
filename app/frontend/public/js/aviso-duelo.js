import { $, h } from './dom.js';
import { claseColor, duracion } from './duelo-comun.js';
import { KODY } from './kody.js';

const CLAVE = 'kodelo.aviso';
const relojes = new Map();

export function quitarAviso(id) {
  clearInterval(relojes.get(id)?.cuenta);
  clearTimeout(relojes.get(id)?.fin);
  relojes.delete(id);
  document.querySelector(`[data-aviso="${id}"]`)?.remove();
}

export function mostrarAviso(id, { nick, cara, titulo, texto, cuentaMs = null, tono = '', acciones = [], duraMs = null }) {
  quitarAviso(id);
  const dibujo = nick
    ? h('span', { clase: `aviso-duelo__inicial ${claseColor(nick)}`, 'aria-hidden': 'true' }, nick.charAt(0).toUpperCase())
    : h('span', { clase: 'aviso-duelo__kody' }, KODY.cara(cara, 50));
  const reloj = cuentaMs === null ? null : h('span', { clase: `aviso-duelo__reloj${tono ? ` aviso-duelo__reloj--${tono}` : ''}`, role: 'timer' });
  const botones = acciones.map(({ rotulo, clase, al }) => h('button', {
    clase: `duelo-boton duelo-boton--${clase}`,
    type: 'button',
    alClick: () => {
      quitarAviso(id);
      al();
    },
  }, rotulo));
  const aviso = h('div', { clase: 'aviso-duelo', role: 'status', 'data-aviso': id },
    dibujo,
    h('span', { clase: 'aviso-duelo__texto' }, h('b', {}, titulo), h('span', {}, texto)),
    reloj,
    botones.length ? h('span', { clase: 'aviso-duelo__botones' }, ...botones) : null);
  const datos = {};
  if (reloj) {
    const fin = performance.now() + cuentaMs;
    const pintar = () => { reloj.textContent = duracion(Math.max(0, Math.ceil((fin - performance.now()) / 1000))); };
    pintar();
    datos.cuenta = setInterval(pintar, 250);
  }
  if (duraMs) datos.fin = setTimeout(() => quitarAviso(id), duraMs);
  relojes.set(id, datos);
  $('avisos-duelo').append(aviso);
}

export function dejarAviso(aviso) {
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify(aviso));
  } catch {}
}

export function recogerAviso() {
  try {
    const aviso = JSON.parse(sessionStorage.getItem(CLAVE));
    sessionStorage.removeItem(CLAVE);
    return aviso;
  } catch {
    return null;
  }
}
