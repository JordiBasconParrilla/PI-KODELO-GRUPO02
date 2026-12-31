import { api, cerrarSesion, leerSesion } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import { formatoNumero } from './formato.js';
import { KODY } from './kody.js';

const ROLES_ADMIN = ['ADMIN', 'MODERADOR'];

function pintarIndicador() {
  const lista = document.querySelector('.d-menu__lista');
  const activa = lista.querySelector('[aria-current="page"]');
  const indicador = lista.querySelector('.d-menu__activa');
  if (!activa) {
    indicador.style.width = '0px';
    return;
  }
  indicador.style.width = `${activa.offsetWidth}px`;
  indicador.style.transform = `translateX(${activa.offsetLeft}px)`;
  mostrarActiva(lista, activa);
}

function mostrarActiva(lista, activa) {
  if (lista.scrollWidth <= lista.clientWidth) return;
  const inicio = activa.offsetLeft;
  const fin = inicio + activa.offsetWidth;
  if (fin > lista.scrollLeft + lista.clientWidth) {
    lista.scrollLeft = fin - lista.clientWidth;
  } else if (inicio < lista.scrollLeft) {
    lista.scrollLeft = inicio;
  }
}

export function pintarMonedasCabecera({ monedas, monedasIlimitadas }) {
  document.querySelectorAll('.js-monedas').forEach((elemento) => {
    elemento.textContent = monedasIlimitadas ? '∞' : formatoNumero(monedas);
  });
}

export function pintarAvisos({ hilosSinLeer = 0 }) {
  const aviso = document.getElementById('aviso-ayuda');
  if (aviso) aviso.hidden = !(hilosSinLeer > 0);
}

export function actualizarAvisos() {
  return api('/usuarios/yo').then(pintarAvisos).catch(() => {});
}

export function iniciarCabecera() {
  pintarIndicador();
  window.addEventListener('resize', pintarIndicador);
  document.fonts?.ready.then(pintarIndicador);

  const usuario = leerSesion()?.usuario;
  if (ROLES_ADMIN.includes(usuario?.rol)) {
    const escudo = document.getElementById('boton-admin');
    escudo.hidden = false;
    escudo.href = '/admin-consultas';
  }
  if (usuario?.nick) {
    const avatar = document.getElementById('avatar');
    avatar.textContent = usuario.nick.charAt(0).toUpperCase();
    avatar.title = usuario.nick;
  }

  document.getElementById('boton-salir').addEventListener('click', cerrarSesion);

  api('/usuarios/yo')
    .then((datos) => {
      pintarMonedasCabecera(datos);
      pintarAvisos(datos);
      KODY.modelo(datos.avatar);
    })
    .catch(() => {});

  document.querySelectorAll('.d-monedero').forEach((monedero) => {
    monedero.addEventListener('pointerenter', () => KODY.momento(document.getElementById('kody-titulo'), 'arriba'));
  });

  document.querySelectorAll('[data-seccion]').forEach((elemento) => {
    elemento.addEventListener('click', (evento) => {
      evento.preventDefault();
      mostrarToast(`${elemento.dataset.seccion} llegará en una próxima versión de KODELO`);
    });
  });
}
