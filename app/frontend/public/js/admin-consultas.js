import { api, exigirSesion } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import { bajarAlDetalle } from './dom.js';
import { claseColor } from './duelo-comun.js';

const $ = (id) => document.getElementById(id);
const ROLES = ['ADMIN', 'MODERADOR'];
const INTERVALO_MS = 15000;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const ETIQUETA_ESTADO = { ABIERTO: 'Sin responder', RESPONDIDO: 'Respondida', CERRADO: 'Cerrada' };

const estado = {
  filtro: 'ABIERTO',
  busqueda: '',
  lista: [],
  seleccionado: null,
  firma: '',
  detalle: null,
  temporizador: null,
  buscarTemporal: null,
};

function fechaChat(fechaSql) {
  if (!fechaSql) return '';
  const [dia, hora] = fechaSql.split(' ');
  const [anio, mes, numero] = dia.split('-').map(Number);
  const hoy = new Date();
  const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1);
  if (anio === hoy.getFullYear() && mes === hoy.getMonth() + 1 && numero === hoy.getDate()) {
    return `Hoy, ${hora.slice(0, 5)}`;
  }
  if (anio === ayer.getFullYear() && mes === ayer.getMonth() + 1 && numero === ayer.getDate()) {
    return `Ayer, ${hora.slice(0, 5)}`;
  }
  return `${numero} ${MESES[mes - 1]}, ${hora.slice(0, 5)}`;
}

function formatoEspera(minutos) {
  if (minutos === null || minutos === undefined) return '';
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 48) return `${horas} h`;
  return `${Math.floor(horas / 24)} d`;
}

function inicialDe(texto) {
  return (texto ?? '?').trim().charAt(0).toUpperCase() || '?';
}

function claseEstado(valor) {
  return { ABIERTO: 'ac-estado--sin', RESPONDIDO: 'ac-estado--respondida', CERRADO: 'ac-estado--cerrada' }[valor] ?? '';
}

function pintarIndicador() {
  const lista = document.getElementById('menu-admin');
  const activa = lista.querySelector('[aria-current="page"]');
  const indicador = lista.querySelector('.d-menu__activa');
  if (!activa) return;
  indicador.style.width = `${activa.offsetWidth}px`;
  indicador.style.transform = `translateX(${activa.offsetLeft}px)`;
  if (lista.scrollWidth > lista.clientWidth) {
    const inicio = activa.offsetLeft;
    const fin = inicio + activa.offsetWidth;
    if (fin > lista.scrollLeft + lista.clientWidth) {
      lista.scrollLeft = fin - lista.clientWidth;
    } else if (inicio < lista.scrollLeft) {
      lista.scrollLeft = inicio;
    }
  }
}

function moverIndicadorFiltro() {
  const activa = document.querySelector('.ac-pestanas .d-pestanas__activa');
  const boton = document.querySelector(`.ac-pestanas .d-pestana[data-estado="${estado.filtro}"]`);
  if (!activa || !boton) return;
  activa.style.width = `${boton.offsetWidth}px`;
  activa.style.transform = `translateX(${boton.offsetLeft}px)`;
}

function pintarCifras(contadores, masEsperando) {
  $('cifra-sin-responder').textContent = contadores.ABIERTO;
  $('cifra-respondidas').textContent = contadores.RESPONDIDO;
  $('cifra-cerradas').textContent = contadores.CERRADO;
  $('cifra-espera').textContent = masEsperando ? formatoEspera(masEsperando.minutosEspera) : '—';
  $('frase-consultas').textContent = contadores.ABIERTO > 0 ? 'Hay gente esperando respuesta.' : 'Todo respondido. Buen trabajo.';

  const tarjeta = $('tarjeta-mas-espera');
  tarjeta.hidden = !masEsperando;
  if (masEsperando) {
    $('mas-inicial').textContent = inicialDe(masEsperando.jugador);
    $('mas-inicial').className = `ac-mas-espera__inicial ${claseColor(masEsperando.jugador)}`;
    $('mas-etiqueta').textContent = `La que más espera, de ${masEsperando.jugador}`;
    $('mas-consulta').textContent = masEsperando.primerTexto ?? masEsperando.nombre;
    $('abrir-mas-espera').dataset.id = String(masEsperando.id);
  }
  $('aviso-consultas').hidden = !(contadores.ABIERTO > 0);
}

function crearItem(hilo) {
  const elemento = document.createElement('li');
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'ac-item';
  boton.dataset.id = String(hilo.id);
  boton.setAttribute('aria-pressed', String(hilo.id === estado.seleccionado));

  const inicial = document.createElement('span');
  inicial.className = `ac-item__inicial ${claseColor(hilo.jugador)}`;
  inicial.setAttribute('aria-hidden', 'true');
  inicial.textContent = inicialDe(hilo.jugador);

  const texto = document.createElement('span');
  texto.className = 'ac-item__texto';
  const nick = document.createElement('span');
  nick.className = 'ac-item__nick';
  nick.textContent = hilo.jugador;
  const extracto = document.createElement('span');
  extracto.className = 'ac-item__extracto';
  extracto.textContent = hilo.ultimoTexto ?? hilo.nombre;
  texto.append(nick, extracto);

  const marca = document.createElement('span');
  if (hilo.estado === 'ABIERTO') {
    marca.className = 'ac-espera';
    marca.textContent = formatoEspera(hilo.minutosEspera);
  } else {
    marca.className = `ac-estado ${claseEstado(hilo.estado)}`;
    marca.textContent = ETIQUETA_ESTADO[hilo.estado];
  }

  boton.append(inicial, texto, marca);
  boton.addEventListener('click', () => seleccionar(hilo.id).then(() => bajarAlDetalle($('chat-equipo'))));
  elemento.append(boton);
  return elemento;
}

function pintarLista() {
  const lista = $('lista-consultas');
  lista.replaceChildren(...estado.lista.map(crearItem));
  lista.setAttribute('aria-busy', 'false');
  $('lista-vacia').hidden = estado.lista.length > 0;
  $('conteo-equipo').textContent = `${estado.lista.length} ${estado.lista.length === 1 ? 'consulta' : 'consultas'}`;
}

function burbuja(mensaje) {
  const elemento = document.createElement('div');
  const delEquipo = mensaje.autorTipo === 'EQUIPO';
  elemento.className = `ac-burbuja ${delEquipo ? 'ac-burbuja--equipo' : 'ac-burbuja--jugador'}`;
  const cabecera = document.createElement('div');
  cabecera.className = 'ac-burbuja__cabecera';
  const autor = document.createElement('span');
  autor.className = 'ac-burbuja__autor';
  autor.textContent = delEquipo ? `Equipo (${mensaje.autor})` : mensaje.autor;
  const cuando = document.createElement('time');
  cuando.className = 'ac-burbuja__fecha';
  cuando.dateTime = mensaje.fecha.replace(' ', 'T');
  cuando.textContent = fechaChat(mensaje.fecha);
  cabecera.append(autor, cuando);
  const texto = document.createElement('p');
  texto.className = 'ac-burbuja__texto';
  texto.textContent = mensaje.texto;
  elemento.append(cabecera, texto);
  return elemento;
}

function firmaDe(detalle) {
  return JSON.stringify([detalle.estado, detalle.mensajes.map((m) => m.id)]);
}

function pintarChat(detalle) {
  $('sin-seleccion').hidden = true;
  $('chat-equipo').hidden = false;
  $('chat-inicial').textContent = inicialDe(detalle.jugador);
  $('chat-inicial').className = `ac-chat__inicial ${claseColor(detalle.jugador)}`;
  $('chat-jugador').textContent = detalle.jugador;
  $('chat-correo').textContent = detalle.email ?? '';
  const etiqueta = $('chat-estado');
  etiqueta.textContent = ETIQUETA_ESTADO[detalle.estado];
  etiqueta.className = `ac-estado ${claseEstado(detalle.estado)}`;

  const cerrada = detalle.estado === 'CERRADO';
  $('formulario-equipo').hidden = cerrada;
  $('boton-cerrar').hidden = cerrada;
  $('boton-reabrir').hidden = !cerrada;
  $('nota-firma').hidden = cerrada;

  const contenedor = $('mensajes-equipo');
  const alFondo = contenedor.scrollHeight - contenedor.scrollTop - contenedor.clientHeight < 40;
  contenedor.replaceChildren(...detalle.mensajes.map(burbuja));
  if (alFondo || estado.firma === '') {
    contenedor.scrollTop = contenedor.scrollHeight;
  }
}

async function cargarLista() {
  try {
    const datos = await api(`/admin/hilos?${new URLSearchParams({ estado: estado.filtro, ...(estado.busqueda ? { q: estado.busqueda } : {}) })}`);
    estado.lista = datos.hilos;
    pintarLista();
    pintarCifras(datos.contadores, datos.masEsperando);
  } catch (error) {
    mostrarToast(error.message, 'error');
  }
}

async function cargarDetalle() {
  if (!estado.seleccionado) return;
  const id = estado.seleccionado;
  const detalle = await api(`/admin/hilos/${id}`);
  if (id !== estado.seleccionado) return;
  const firma = firmaDe(detalle);
  if (firma !== estado.firma) {
    estado.firma = firma;
    estado.detalle = detalle;
    pintarChat(detalle);
  }
}

function marcarSeleccionado() {
  document.querySelectorAll('.ac-item').forEach((boton) => {
    boton.setAttribute('aria-pressed', String(Number(boton.dataset.id) === estado.seleccionado));
  });
}

async function seleccionar(id) {
  estado.seleccionado = id;
  estado.firma = '';
  marcarSeleccionado();
  try {
    await cargarDetalle();
  } catch (error) {
    mostrarToast(error.message, 'error');
  }
}

function filtrar(valor) {
  estado.filtro = valor;
  document.querySelectorAll('.ac-pestanas .d-pestana').forEach((boton) => {
    boton.setAttribute('aria-pressed', String(boton.dataset.estado === valor));
  });
  moverIndicadorFiltro();
  estado.seleccionado = null;
  estado.firma = '';
  $('chat-equipo').hidden = true;
  $('sin-seleccion').hidden = false;
  cargarLista();
}

async function enviarRespuesta(evento) {
  evento.preventDefault();
  const entrada = $('respuesta-equipo');
  const texto = entrada.value.trim();
  if (!texto || !estado.seleccionado) return;
  const boton = $('boton-responder-equipo');
  boton.disabled = true;
  try {
    await api(`/admin/hilos/${estado.seleccionado}/mensajes`, { metodo: 'POST', datos: { texto } });
    entrada.value = '';
    estado.firma = '';
    await cargarDetalle();
    await cargarLista();
  } catch (error) {
    mostrarToast(error.message, 'error');
  } finally {
    boton.disabled = false;
  }
}

async function cambiarEstado(accion) {
  if (!estado.seleccionado) return;
  try {
    await api(`/admin/hilos/${estado.seleccionado}`, { metodo: 'PATCH', datos: { accion } });
    estado.firma = '';
    if (accion === 'cerrar' && estado.filtro !== 'CERRADO') {
      mostrarToast('Consulta cerrada', 'ok');
    }
    await cargarDetalle();
    await cargarLista();
  } catch (error) {
    mostrarToast(error.message, 'error');
  }
}

function sondear() {
  if (document.visibilityState !== 'visible') return;
  cargarLista();
  if (estado.seleccionado) cargarDetalle().catch(() => {});
}

function prepararMenu(rol) {
  if (rol === 'MODERADOR') {
    document.querySelectorAll('[data-solo-admin]').forEach((opcion) => opcion.remove());
  }
  pintarIndicador();
  window.addEventListener('resize', pintarIndicador);
  document.fonts?.ready.then(pintarIndicador);
}

const sesion = exigirSesion();
if (sesion) {
  const rol = sesion.usuario?.rol;
  if (!ROLES.includes(rol)) {
    window.location.replace('/inicio');
  } else {
    prepararMenu(rol);
    moverIndicadorFiltro();
    window.addEventListener('resize', moverIndicadorFiltro);
    document.fonts?.ready.then(moverIndicadorFiltro);

    document.querySelectorAll('.ac-pestanas .d-pestana').forEach((boton) => {
      boton.addEventListener('click', () => filtrar(boton.dataset.estado));
    });
    $('buscar').addEventListener('input', () => {
      clearTimeout(estado.buscarTemporal);
      estado.buscarTemporal = setTimeout(() => {
        estado.busqueda = $('buscar').value.trim();
        cargarLista();
      }, 250);
    });
    $('formulario-equipo').addEventListener('submit', enviarRespuesta);
    $('boton-cerrar').addEventListener('click', () => cambiarEstado('cerrar'));
    $('boton-reabrir').addEventListener('click', () => cambiarEstado('reabrir'));
    $('abrir-mas-espera').addEventListener('click', () => {
      const id = Number($('abrir-mas-espera').dataset.id);
      if (!id) return;
      if (estado.filtro !== 'ABIERTO') {
        filtrar('ABIERTO');
      }
      seleccionar(id).then(() => bajarAlDetalle($('chat-equipo')));
    });
    cargarLista();
    estado.temporizador = setInterval(sondear, INTERVALO_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') sondear();
    });
  }
}
