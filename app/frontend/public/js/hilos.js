import { api, exigirSesion } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import { iniciarCabecera } from './cabecera.js';

const $ = (id) => document.getElementById(id);
const MAX_CONSULTA = 1000;

function fechaLegible(fechaSql) {
  const [dia, hora] = fechaSql.split(' ');
  const [anio, mes, numero] = dia.split('-');
  return `${numero}/${mes}/${anio} a las ${hora.slice(0, 5)}`;
}

function crearHilo({ nombre, consulta, fecha }) {
  const elemento = document.createElement('li');
  elemento.className = 'hilo';
  const cabecera = document.createElement('div');
  cabecera.className = 'hilo__cabecera';
  const autor = document.createElement('span');
  autor.className = 'hilo__nombre';
  autor.textContent = nombre;
  const cuando = document.createElement('time');
  cuando.dateTime = fecha.replace(' ', 'T');
  cuando.textContent = fechaLegible(fecha);
  cabecera.append(autor, cuando);
  const texto = document.createElement('p');
  texto.className = 'hilo__consulta';
  texto.textContent = consulta;
  elemento.append(cabecera, texto);
  return elemento;
}

async function cargarHilos() {
  const lista = $('lista-hilos');
  try {
    const hilos = await api('/hilos');
    lista.replaceChildren(...hilos.map(crearHilo));
    $('hilos-vacio').hidden = hilos.length > 0;
  } catch (error) {
    mostrarToast(error.message, 'error');
  } finally {
    lista.setAttribute('aria-busy', 'false');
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
  $('contador').textContent = `${$('consulta').value.length} / ${MAX_CONSULTA}`;
}

async function enviar(evento) {
  evento.preventDefault();
  const nombre = $('nombre').value.trim();
  const consulta = $('consulta').value.trim();
  if (!validar(nombre, consulta)) {
    return;
  }
  const boton = $('boton-enviar');
  boton.disabled = true;
  boton.textContent = 'Enviando…';
  try {
    await api('/hilos', { metodo: 'POST', datos: { nombre, consulta } });
    $('consulta').value = '';
    actualizarContador();
    mostrarToast('Hilo enviado. Te responderemos lo antes posible.', 'ok');
    await cargarHilos();
  } catch (error) {
    mostrarToast(error.message, 'error');
  } finally {
    boton.disabled = false;
    boton.textContent = 'Enviar';
  }
}

if (exigirSesion()) {
  iniciarCabecera();
  $('consulta').addEventListener('input', () => {
    actualizarContador();
    if ($('consulta').getAttribute('aria-invalid') === 'true') {
      marcarError('consulta', '');
    }
  });
  $('nombre').addEventListener('input', () => {
    if ($('nombre').getAttribute('aria-invalid') === 'true') {
      marcarError('nombre', '');
    }
  });
  $('formulario-hilo').addEventListener('submit', enviar);
  cargarHilos();
}
