import { api, exigirSesion } from './api.js';
import { formatoNumero } from './formato.js';
import { $, h } from './dom.js';

export { $, bajarAlDetalle, h, icono, pintarPildora, prepararPestanas } from './dom.js';

export function prepararAdmin(rolesPermitidos) {
  const sesion = exigirSesion();
  if (!sesion) {
    return null;
  }
  if (!rolesPermitidos.includes(sesion.usuario?.rol)) {
    window.location.replace('/inicio');
    return null;
  }
  prepararMenuAdmin(sesion.usuario.rol);
  pintarAvisosAdmin();
  const avatar = document.getElementById('avatar');
  if (avatar) avatar.textContent = sesion.usuario.nick.charAt(0).toUpperCase();
  const rol = document.getElementById('rol-actual');
  if (rol) rol.textContent = sesion.usuario.rol === 'ADMIN' ? 'Administrador' : 'Moderador';
  return sesion;
}

export function prepararMenuAdmin(rol) {
  if (rol === 'MODERADOR') {
    document.querySelectorAll('[data-solo-admin]').forEach((opcion) => opcion.remove());
  }
  const pintar = () => {
    const lista = document.getElementById('menu-admin');
    const activa = lista?.querySelector('[aria-current="page"]');
    const indicador = lista?.querySelector('.d-menu__activa');
    if (!activa || !indicador) return;
    indicador.style.width = `${activa.offsetWidth}px`;
    indicador.style.transform = `translateX(${activa.offsetLeft}px)`;
  };
  pintar();
  window.addEventListener('resize', pintar);
  document.fonts?.ready.then(pintar);
}

export function pintarAvisosAdmin() {
  api('/usuarios/yo')
    .then((datos) => {
      const ayuda = document.getElementById('aviso-ayuda');
      const consultas = document.getElementById('aviso-consultas');
      if (ayuda) ayuda.hidden = !(datos.hilosSinLeer > 0);
      if (consultas) consultas.hidden = !(datos.hilosSinResponder > 0);
    })
    .catch(() => {});
}

export function numero(valor) {
  return formatoNumero(valor);
}

export function fechaCorta(fechaSql) {
  if (!fechaSql) {
    return '—';
  }
  const [dia] = fechaSql.split(' ');
  const [anio, mes, numeroDia] = dia.split('-');
  return `${numeroDia}/${mes}/${anio}`;
}

export function fechaHora(fechaSql) {
  if (!fechaSql) {
    return '—';
  }
  return `${fechaCorta(fechaSql)} ${fechaSql.split(' ')[1].slice(0, 5)}`;
}

export function pintarError(contenedor, mensaje, reintentar) {
  contenedor.replaceChildren(
    h('div', { clase: 'ap-vacio', role: 'alert' },
      h('p', {}, mensaje),
      reintentar ? h('button', { clase: 'ap-boton', type: 'button', alClick: reintentar }, 'Reintentar') : null));
}

export function normalizar(texto) {
  return String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function fechaLarga(fechaSql) {
  if (!fechaSql) return '—';
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const [dia] = String(fechaSql).split(' ');
  const [anio, mes, numeroDia] = dia.split('-');
  return `${Number(numeroDia)} ${meses[Number(mes) - 1]} ${anio}`;
}
