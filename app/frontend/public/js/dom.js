export const $ = (id) => document.getElementById(id);

export function h(etiqueta, atributos = {}, ...hijos) {
  const elemento = document.createElement(etiqueta);
  for (const [clave, valor] of Object.entries(atributos)) {
    if (valor === false || valor === null || valor === undefined) {
      continue;
    }
    if (clave === 'clase') {
      elemento.className = valor;
    } else if (/^al[A-Z]/.test(clave)) {
      elemento.addEventListener(clave.slice(2).toLowerCase(), valor);
    } else if (valor === true) {
      elemento.setAttribute(clave, '');
    } else {
      elemento.setAttribute(clave, valor);
    }
  }
  elemento.append(...hijos.flat().filter((hijo) => hijo !== null && hijo !== undefined && hijo !== false));
  return elemento;
}

export function icono(nombre) {
  return h('span', { clase: `icono icono--${nombre}`, 'aria-hidden': 'true' });
}

export function pintarPildora(contenedor) {
  const activa = contenedor?.querySelector('[aria-pressed="true"]');
  const pildora = contenedor?.querySelector('.d-pestanas__activa');
  if (!activa || !pildora) return;
  pildora.style.width = `${activa.offsetWidth}px`;
  pildora.style.transform = `translateX(${activa.offsetLeft}px)`;
}

export function prepararPestanas(contenedor, alElegir) {
  const botones = [...contenedor.querySelectorAll('button')];
  botones.forEach((boton) => {
    boton.addEventListener('click', () => {
      botones.forEach((otro) => otro.setAttribute('aria-pressed', String(otro === boton)));
      pintarPildora(contenedor);
      alElegir(boton.dataset.valor ?? '');
    });
  });
  const repintar = () => pintarPildora(contenedor);
  window.addEventListener('resize', repintar);
  document.fonts?.ready.then(repintar);
  repintar();
}

export function bajarAlDetalle(elemento) {
  if (!elemento || !window.matchMedia('(max-width: 1099px)').matches) return;
  const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  elemento.scrollIntoView({ behavior: reducir ? 'auto' : 'smooth', block: 'start' });
}
