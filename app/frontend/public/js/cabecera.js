import { cerrarSesion, leerSesion } from './api.js';
import { mostrarToast } from './barra-lateral.js';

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
}

export function iniciarCabecera() {
  pintarIndicador();
  window.addEventListener('resize', pintarIndicador);
  document.fonts?.ready.then(pintarIndicador);

  const usuario = leerSesion()?.usuario;
  if (ROLES_ADMIN.includes(usuario?.rol)) {
    document.getElementById('boton-admin').hidden = false;
  }
  if (usuario?.nick) {
    const avatar = document.getElementById('avatar');
    avatar.textContent = usuario.nick.charAt(0).toUpperCase();
    avatar.title = usuario.nick;
  }

  document.getElementById('boton-salir').addEventListener('click', cerrarSesion);

  document.querySelectorAll('[data-seccion]').forEach((elemento) => {
    elemento.addEventListener('click', (evento) => {
      evento.preventDefault();
      mostrarToast(`${elemento.dataset.seccion} llegará en una próxima versión de KODELO`);
    });
  });
}
