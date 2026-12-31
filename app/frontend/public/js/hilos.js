import { api, exigirSesion } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import { actualizarAvisos, iniciarCabecera } from './cabecera.js';
import { bajarAlDetalle } from './dom.js';
import { formatoNumero } from './formato.js';
import { KODY } from './kody.js';

const $ = (id) => document.getElementById(id);
const MAX_CONSULTA = 1000;
const INTERVALO_MS = 15000;
const ESTADO_JUGADOR = { ABIERTO: 'Enviada', RESPONDIDO: 'Respondida', CERRADO: 'Cerrada' };
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const estado = { vista: 'nueva', lista: [], seleccionado: null, firma: '', detalle: null, sondeo: null };

function partirFecha(fechaSql) {
  const [dia, hora] = fechaSql.split(' ');
  const [anio, mes, numero] = dia.split('-').map(Number);
  return { anio, mes, dia: numero, hora: hora.slice(0, 5) };
}

function fechaChat(fechaSql) {
  if (!fechaSql) return '';
  const f = partirFecha(fechaSql);
  const hoy = new Date();
  const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1);
  if (f.anio === hoy.getFullYear() && f.mes === hoy.getMonth() + 1 && f.dia === hoy.getDate()) {
    return `Hoy, ${f.hora}`;
  }
  if (f.anio === ayer.getFullYear() && f.mes === ayer.getMonth() + 1 && f.dia === ayer.getDate()) {
    return `Ayer, ${f.hora}`;
  }
  return `${f.dia} ${MESES[f.mes - 1]}, ${f.hora}`;
}

function pastilla(texto, clase) {
  const elemento = document.createElement('span');
  elemento.className = `ayuda-estado ${clase}`;
  elemento.textContent = texto;
  return elemento;
}

function claseEstado(valor) {
  return { ABIERTO: 'ayuda-estado--enviada', RESPONDIDO: 'ayuda-estado--respondida', CERRADO: 'ayuda-estado--cerrada' }[valor] ?? '';
}

function pintarVistaTabs(vista) {
  estado.vista = vista;
  const esNueva = vista === 'nueva';
  $('vista-nueva').hidden = !esNueva;
  $('vista-mis').hidden = esNueva;
  $('pestana-nueva').setAttribute('aria-pressed', String(esNueva));
  $('pestana-mis').setAttribute('aria-pressed', String(!esNueva));
  $('titulo-vista').textContent = esNueva ? 'Nueva consulta' : 'Mis consultas';
  $('conteo-consultas').hidden = esNueva || estado.lista.length === 0;
  moverIndicador();
}

function moverIndicador() {
  const activa = document.querySelector('.ayuda-pestanas .d-pestanas__activa');
  const boton = document.querySelector(`.ayuda-pestanas .d-pestana[data-vista="${estado.vista}"]`);
  if (!activa || !boton) return;
  activa.style.width = `${boton.offsetWidth}px`;
  activa.style.transform = `translateX(${boton.offsetLeft}px)`;
}

function crearItem(hilo) {
  const elemento = document.createElement('li');
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'ayuda-item';
  boton.dataset.id = String(hilo.id);
  boton.setAttribute('aria-pressed', String(hilo.id === estado.seleccionado));

  const icono = document.createElement('span');
  icono.className = 'ayuda-item__icono';
  icono.setAttribute('aria-hidden', 'true');
  icono.innerHTML = '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 9.6a7.1 7.1 0 0 1-10.2 6.3L2.5 17.5l1.6-4.7a7.1 7.1 0 1 1 13.4-3.2z"></path></svg>';

  const texto = document.createElement('span');
  texto.className = 'ayuda-item__texto';
  const titulo = document.createElement('span');
  titulo.className = 'ayuda-item__titulo';
  titulo.textContent = hilo.asunto || hilo.nombre;
  const cuando = document.createElement('span');
  cuando.className = 'ayuda-item__fecha';
  cuando.textContent = fechaChat(hilo.ultimoMensajeEn ?? hilo.fecha);
  texto.append(titulo, cuando);

  boton.append(icono, texto, pastilla(ESTADO_JUGADOR[hilo.estado] ?? '', claseEstado(hilo.estado)));
  boton.addEventListener('click', () => seleccionar(hilo.id).then(() => bajarAlDetalle($('chat'))));
  elemento.append(boton);
  return elemento;
}

function pintarLista() {
  const lista = $('lista-hilos');
  lista.replaceChildren(...estado.lista.map(crearItem));
  lista.setAttribute('aria-busy', 'false');
  $('hilos-vacio').hidden = estado.lista.length > 0;
  $('conteo-consultas').hidden = estado.vista !== 'mis' || estado.lista.length === 0;
  $('conteo-consultas').textContent = `${estado.lista.length} ${estado.lista.length === 1 ? 'consulta' : 'consultas'}`;
}

async function cargarLista() {
  try {
    estado.lista = await api('/hilos');
    pintarLista();
  } catch (error) {
    mostrarToast(error.message, 'error');
  }
}

function burbuja(mensaje) {
  const elemento = document.createElement('div');
  const tuya = !mensaje.esEquipo;
  elemento.className = `ayuda-burbuja ${tuya ? 'ayuda-burbuja--tuya' : 'ayuda-burbuja--equipo'}`;
  const cabecera = document.createElement('div');
  cabecera.className = 'ayuda-burbuja__cabecera';
  const autor = document.createElement('span');
  autor.className = 'ayuda-burbuja__autor';
  autor.textContent = mensaje.autor;
  const cuando = document.createElement('time');
  cuando.className = 'ayuda-burbuja__fecha';
  cuando.dateTime = mensaje.fecha.replace(' ', 'T');
  cuando.textContent = fechaChat(mensaje.fecha);
  cabecera.append(autor, cuando);
  const texto = document.createElement('p');
  texto.className = 'ayuda-burbuja__texto';
  texto.textContent = mensaje.texto;
  elemento.append(cabecera, texto);
  return elemento;
}

function firmaDe(detalle) {
  return JSON.stringify([detalle.estado, detalle.mensajes.map((m) => m.id)]);
}

function pintarChat(detalle) {
  $('chat').hidden = false;
  $('chat-titulo').textContent = detalle.asunto || detalle.nombre;
  $('chat-fecha').textContent = fechaChat(detalle.fecha);
  const etiqueta = $('chat-estado');
  etiqueta.textContent = ESTADO_JUGADOR[detalle.estado] ?? '';
  etiqueta.className = `ayuda-estado ${claseEstado(detalle.estado)}`;

  const cerrada = detalle.estado === 'CERRADO';
  $('formulario-respuesta').hidden = cerrada;
  $('cerrada').hidden = !cerrada;

  const contenedor = $('mensajes');
  const alFondo = contenedor.scrollHeight - contenedor.scrollTop - contenedor.clientHeight < 40;
  contenedor.replaceChildren(...detalle.mensajes.map(burbuja));
  if (alFondo || estado.firma === '') {
    contenedor.scrollTop = contenedor.scrollHeight;
  }
}

async function cargarDetalle({ marcarLeido = false } = {}) {
  if (!estado.seleccionado) return;
  const id = estado.seleccionado;
  const detalle = await api(`/hilos/${id}`);
  if (id !== estado.seleccionado) return;
  const firma = firmaDe(detalle);
  if (firma !== estado.firma) {
    estado.firma = firma;
    estado.detalle = detalle;
    pintarChat(detalle);
  }
  if (detalle.sinLeer || marcarLeido) {
    await api(`/hilos/${id}/leido`, { metodo: 'PATCH' });
    actualizarAvisos();
    cargarLista();
  }
}

function marcarSeleccionado() {
  document.querySelectorAll('.ayuda-item').forEach((boton) => {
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

async function sondear() {
  if (document.visibilityState !== 'visible' || estado.vista !== 'mis' || !estado.seleccionado) return;
  try {
    await cargarDetalle();
    await cargarLista();
  } catch {
  }
}

function marcarError(campo, mensaje) {
  const entrada = $(campo);
  entrada.setAttribute('aria-invalid', mensaje ? 'true' : 'false');
  $(`error-${campo}`).textContent = mensaje;
  return !mensaje;
}

function validar(nombre, consulta) {
  const nombreBien = marcarError('nombre', nombre.length < 2 ? 'Escribe tu nombre (al menos 2 caracteres)' : '');
  const consultaBien = marcarError('consulta', consulta.length < 10 ? 'Cuéntanos un poco más (al menos 10 caracteres)' : '');
  if (!nombreBien) {
    $('nombre').focus();
  } else if (!consultaBien) {
    $('consulta').focus();
  }
  return nombreBien && consultaBien;
}

function actualizarContador() {
  $('contador').textContent = `${formatoNumero($('consulta').value.length)} / ${formatoNumero(MAX_CONSULTA)}`;
}

async function enviarConsulta(evento) {
  evento.preventDefault();
  const nombre = $('nombre').value.trim();
  const consulta = $('consulta').value.trim();
  if (!validar(nombre, consulta)) return;
  const boton = $('boton-enviar');
  boton.disabled = true;
  boton.textContent = 'Enviando…';
  try {
    const creada = await api('/hilos', { metodo: 'POST', datos: { nombre, consulta } });
    $('consulta').value = '';
    actualizarContador();
    mostrarToast('Consulta enviada. Te responderemos lo antes posible.', 'ok');
    await cargarLista();
    estado.seleccionado = creada.id;
    estado.firma = '';
    pintarVistaTabs('mis');
    marcarSeleccionado();
    await cargarDetalle();
  } catch (error) {
    mostrarToast(error.message, 'error');
  } finally {
    boton.disabled = false;
    boton.textContent = 'Enviar';
  }
}

async function enviarRespuesta(evento) {
  evento.preventDefault();
  const entrada = $('respuesta');
  const texto = entrada.value.trim();
  if (!texto || !estado.seleccionado) return;
  const boton = $('boton-responder');
  boton.disabled = true;
  try {
    await api(`/hilos/${estado.seleccionado}/mensajes`, { metodo: 'POST', datos: { texto } });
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

function prepararPestanas() {
  document.querySelectorAll('.ayuda-pestanas .d-pestana').forEach((boton) => {
    boton.addEventListener('click', () => {
      pintarVistaTabs(boton.dataset.vista);
      if (boton.dataset.vista === 'mis') cargarLista();
    });
  });
  window.addEventListener('resize', moverIndicador);
  document.fonts?.ready.then(moverIndicador);
}

if (exigirSesion()) {
  iniciarCabecera();
  prepararPestanas();
  moverIndicador();

  $('consulta').addEventListener('input', () => {
    actualizarContador();
    if ($('consulta').getAttribute('aria-invalid') === 'true') marcarError('consulta', '');
  });
  $('nombre').addEventListener('input', () => {
    if ($('nombre').getAttribute('aria-invalid') === 'true') marcarError('nombre', '');
  });
  $('formulario-hilo').addEventListener('submit', enviarConsulta);
  $('consulta').addEventListener('input', () => KODY.momento(document.querySelector('.ayuda-invitacion__kody'), 'abajo', 1500));
  $('respuesta').addEventListener('input', () => KODY.momento($('kody-titulo'), 'abajo', 1500));
  $('formulario-respuesta').addEventListener('submit', enviarRespuesta);
  $('boton-nueva').addEventListener('click', () => pintarVistaTabs('nueva'));

  cargarLista().then(() => {
    $('lista-hilos').setAttribute('aria-busy', 'false');
    if (estado.lista.length === 0) $('hilos-vacio').hidden = false;
  });
  actualizarAvisos();

  estado.sondeo = setInterval(sondear, INTERVALO_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sondear();
  });
}
