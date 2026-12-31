import { api, exigirSesion } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import { iniciarCabecera, pintarMonedasCabecera } from './cabecera.js';
import { formatoNumero } from './formato.js';
import { KODY } from './kody.js';

const TODO = 'TODO';
const INVENTARIO = 'INVENTARIO';
const RAREZAS = {
  COMUN: 'Común',
  RARO: 'Raro',
  EPICO: 'Épico',
  LEGENDARIO: 'Legendario',
};
const TIPOS = {
  AVATAR: 'Avatar',
  MARCO: 'Marco',
  TEMA_EDITOR: 'Tema',
  FONDO: 'Fondo',
};
const VACIOS = {
  TODO: 'No hay cosméticos a la venta ahora mismo.',
  AVATAR: 'No hay avatares a la venta ahora mismo.',
  MARCO: 'No hay marcos a la venta ahora mismo.',
  TEMA_EDITOR: 'No hay temas del editor a la venta ahora mismo.',
  FONDO: 'No hay fondos a la venta ahora mismo.',
  INVENTARIO: 'Todavía no tienes ningún cosmético. ¡Compra el primero!',
};

const $ = (id) => document.getElementById(id);

const estado = {
  items: [],
  monedas: 0,
  ilimitadas: false,
  filtro: TODO,
  seleccionado: null,
};

function enVenta() {
  return estado.items.filter((item) => item.activo || item.comprado);
}

function filtrados() {
  if (estado.filtro === INVENTARIO) {
    return estado.items.filter((item) => item.comprado);
  }
  if (estado.filtro === TODO) {
    return enVenta();
  }
  return enVenta().filter((item) => item.tipo === estado.filtro);
}

function textoEstado(item) {
  if (item.equipado) return 'Equipado';
  if (item.comprado) return 'Comprado';
  if (!item.activo) return 'Retirado';
  return item.precio === 0 ? 'Gratis' : `${formatoNumero(item.precio)} monedas`;
}

function textoTarjeta(item) {
  if (item.equipado || item.comprado || !item.activo) return textoEstado(item);
  return item.precio === 0 ? 'Gratis' : formatoNumero(item.precio);
}

function crearVista(item, tamano) {
  const vista = document.createElement('div');
  vista.className = 'tienda-vista';
  const imagen = document.createElement('img');
  imagen.src = `/${item.imagen ?? 'img/kody.svg'}`;
  imagen.width = tamano;
  imagen.height = tamano;
  imagen.alt = '';
  vista.append(imagen);
  return vista;
}

function crearItem(item, seleccionado) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = `tienda-item${seleccionado ? ' tienda-item--activo' : ''}`;
  boton.setAttribute('aria-pressed', String(seleccionado));
  boton.addEventListener('click', () => {
    estado.seleccionado = item.id;
    pintarRejilla();
    if (window.matchMedia('(max-width: 1099px)').matches) {
      const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      $('detalle').scrollIntoView({ behavior: reducir ? 'auto' : 'smooth', block: 'start' });
    }
  });

  const nombre = document.createElement('span');
  nombre.className = 'tienda-item__nombre';
  nombre.textContent = item.nombre;

  const pie = document.createElement('span');
  pie.className = 'tienda-item__pie';
  const rareza = document.createElement('span');
  rareza.textContent = RAREZAS[item.rareza] ?? item.rareza;
  const estadoItem = document.createElement('strong');
  estadoItem.textContent = textoTarjeta(item);
  pie.append(rareza, estadoItem);

  boton.append(crearVista(item, 72), nombre, pie);
  return boton;
}

function pintarRejilla() {
  const visibles = filtrados();
  if (!visibles.some((item) => item.id === estado.seleccionado)) {
    estado.seleccionado = visibles[0]?.id ?? null;
  }
  $('rejilla').replaceChildren(...visibles.map((item) => crearItem(item, item.id === estado.seleccionado)));
  $('conteo').textContent = `${visibles.length} ${visibles.length === 1 ? 'artículo' : 'artículos'}`;
  $('vacia').textContent = VACIOS[estado.filtro];
  $('vacia').hidden = visibles.length > 0;
  pintarDetalle(visibles.find((item) => item.id === estado.seleccionado));
}

function crearBoton(texto, clase, alPulsar) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = `d-boton ${clase}`;
  boton.textContent = texto;
  if (alPulsar) {
    boton.addEventListener('click', () => alPulsar(boton));
  } else {
    boton.disabled = true;
    boton.setAttribute('aria-disabled', 'true');
  }
  return boton;
}

function pintarDetalle(item) {
  const detalle = $('detalle');
  detalle.replaceChildren();
  if (!item) return;

  const rareza = document.createElement('p');
  rareza.className = 'tienda-detalle__rareza';
  rareza.textContent = `${TIPOS[item.tipo] ?? 'Cosmético'}, ${(RAREZAS[item.rareza] ?? item.rareza).toLowerCase()}`;

  const nombre = document.createElement('h2');
  nombre.className = 'tienda-detalle__nombre';
  nombre.textContent = item.nombre;

  const descripcion = document.createElement('p');
  descripcion.className = 'tienda-detalle__texto';
  descripcion.textContent = item.descripcion ?? '';

  const pie = document.createElement('div');
  pie.className = 'tienda-detalle__pie';
  const precio = document.createElement('div');
  precio.className = 'tienda-detalle__precio';
  const cifra = document.createElement('strong');
  if (item.comprado) {
    cifra.textContent = 'En tu inventario';
    precio.append(cifra);
  } else if (item.activo) {
    cifra.textContent = item.precio === 0 ? 'Gratis' : `${formatoNumero(item.precio)} monedas`;
    precio.append(cifra);
    if (item.precio > 0 && !estado.ilimitadas && item.precio > estado.monedas) {
      const falta = document.createElement('span');
      falta.textContent = `Te faltan ${formatoNumero(item.precio - estado.monedas)}`;
      precio.append(falta);
    }
  } else {
    cifra.textContent = 'Retirado';
    precio.append(cifra);
  }

  if (item.equipado) {
    pie.append(precio);
  } else if (item.comprado) {
    pie.append(precio, crearBoton('Equipar', '', (boton) => equipar(item, boton)));
  } else if (item.activo) {
    const sePuede = estado.ilimitadas || item.precio === 0 || item.precio <= estado.monedas;
    pie.append(precio, sePuede
      ? crearBoton('Comprar', 'd-boton--principal', (boton) => comprar(item, boton))
      : crearBoton('Comprar', '', null));
  } else {
    pie.append(precio, crearBoton('Retirado de la venta', '', null));
  }

  detalle.append(crearVista(item, 150), rareza, nombre, descripcion, pie);
}

function pintarResumen() {
  const visibles = enVenta();
  $('valor-monedas').textContent = estado.ilimitadas ? '∞' : formatoNumero(estado.monedas);
  const total = document.createElement('span');
  total.className = 'tienda-total';
  total.textContent = ` de ${visibles.length}`;
  $('valor-inventario').replaceChildren(String(estado.items.filter((item) => item.comprado).length), total);
  $('valor-venta').textContent = estado.items.filter((item) => item.activo).length;
  pintarObjetivo();
  pintarEquipado();
}

function pintarObjetivo() {
  const pendientes = estado.items.filter((item) => item.activo && !item.comprado);
  const texto = $('texto-objetivo');
  const progresoTexto = $('progreso-texto');
  const barra = $('progreso-barra');

  if (pendientes.length === 0) {
    texto.textContent = 'Tienes todos los cosméticos a la venta';
    progresoTexto.textContent = '';
    barra.style.width = '100%';
    return null;
  }

  const porPrecio = [...pendientes].sort((a, b) => a.precio - b.precio);
  const sinPagar = estado.ilimitadas ? undefined : porPrecio.find((item) => item.precio > estado.monedas);

  if (sinPagar) {
    texto.textContent = `Tu próximo objetivo: ${sinPagar.nombre}`;
    progresoTexto.textContent = `${formatoNumero(estado.monedas)} / ${formatoNumero(sinPagar.precio)}`;
    barra.style.width = `${Math.min(100, (estado.monedas / sinPagar.precio) * 100)}%`;
    return sinPagar;
  }
  const masCaro = porPrecio.at(-1);
  texto.textContent = `Ya puedes comprarlo: ${masCaro.nombre}`;
  progresoTexto.textContent = masCaro.precio === 0 ? 'Gratis' : `${formatoNumero(masCaro.precio)} monedas`;
  barra.style.width = '100%';
  return masCaro;
}

function pintarEquipado() {
  const equipados = estado.items.filter((item) => item.equipado).slice(0, 3);
  const contenedor = $('equipado');
  if (equipados.length === 0) {
    const vacio = document.createElement('p');
    vacio.className = 'tienda-equipado__vacio';
    vacio.textContent = 'Nada equipado todavía.';
    contenedor.replaceChildren(vacio);
    return;
  }
  contenedor.replaceChildren(...equipados.map((item) => {
    const tarjeta = document.createElement('div');
    tarjeta.className = 'tienda-equipado__item';
    const nombre = document.createElement('span');
    nombre.textContent = item.nombre;
    tarjeta.append(crearVista(item, 56), nombre);
    return tarjeta;
  }));
}

async function recargarItems() {
  estado.items = await api('/tienda');
  pintarResumen();
  pintarRejilla();
}

async function comprar(item, boton) {
  boton.disabled = true;
  boton.textContent = 'Comprando…';
  try {
    const resultado = await api(`/tienda/${item.id}/comprar`, { metodo: 'POST' });
    estado.monedas = resultado.monedas;
    estado.ilimitadas = resultado.monedasIlimitadas;
    pintarMonedasCabecera(resultado);
    await recargarItems();
    const saldo = resultado.monedasIlimitadas ? 'Como administrador no gastas monedas.' : `Te quedan ${resultado.monedas} monedas.`;
    KODY.momento($('kody-titulo'), 'enamorado');
    mostrarToast(`¡Comprado! ${resultado.item} ya está en tu inventario. ${saldo}`, 'ok');
  } catch (error) {
    mostrarToast(error.message, 'error');
    boton.disabled = false;
    boton.textContent = 'Comprar';
  }
}

async function equipar(item, boton) {
  boton.disabled = true;
  boton.textContent = 'Equipando…';
  try {
    await api(`/tienda/${item.id}/equipar`, { metodo: 'POST' });
    await recargarItems();
    if (item.tipo === 'AVATAR') KODY.modelo(item.imagen);
    KODY.momento($('kody-titulo'), 'enamorado');
    mostrarToast(`${item.nombre} equipado`, 'ok');
  } catch (error) {
    mostrarToast(error.message, 'error');
    boton.disabled = false;
    boton.textContent = 'Equipar';
  }
}

function pintarPestanas() {
  const boton = document.querySelector(`.d-pestana[data-filtro="${estado.filtro}"]`);
  document.querySelectorAll('.d-pestana').forEach((pestana) => {
    pestana.setAttribute('aria-pressed', String(pestana === boton));
  });
  const activa = document.querySelector('.d-pestanas__activa');
  activa.style.width = `${boton.offsetWidth}px`;
  activa.style.transform = `translateX(${boton.offsetLeft}px)`;
}

function iniciarPestanas() {
  document.querySelectorAll('.d-pestana').forEach((pestana) => {
    pestana.addEventListener('click', () => {
      estado.filtro = pestana.dataset.filtro;
      estado.seleccionado = null;
      pintarPestanas();
      pintarRejilla();
    });
  });
  window.addEventListener('resize', pintarPestanas);
  document.fonts?.ready.then(pintarPestanas);
}

async function cargar() {
  const [perfil, items] = await Promise.all([api('/usuarios/yo'), api('/tienda')]);
  estado.monedas = perfil.monedas;
  estado.ilimitadas = perfil.monedasIlimitadas;
  estado.items = items;
  estado.seleccionado = pintarObjetivo()?.id ?? null;
  $('avatar').textContent = perfil.nick.charAt(0).toUpperCase();
  $('avatar').title = perfil.nick;
  pintarResumen();
  pintarRejilla();
  pintarPestanas();
}

if (exigirSesion()) {
  iniciarCabecera();
  iniciarPestanas();
  cargar()
    .catch((error) => mostrarToast(error.message, 'error'))
    .finally(() => document.querySelector('.d-principal').removeAttribute('aria-busy'));
}
