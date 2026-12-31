import { api, exigirSesion } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import { iniciarCabecera } from './cabecera.js';

const $ = (id) => document.getElementById(id);

async function cargar() {
  try {
    const [frase, usuario] = await Promise.all([api('/frase-del-dia'), api('/usuarios/yo')]);
    $('frase').textContent = frase.texto || 'Hoy no hay frase guardada.';
    $('racha').textContent = `${usuario.racha ?? 0}`;
  } catch (error) {
    $('frase').textContent = 'No se pudo cargar la frase de hoy.';
    mostrarToast(error.message, 'error');
  } finally {
    document.querySelector('main').setAttribute('aria-busy', 'false');
  }
}

if (exigirSesion()) {
  iniciarCabecera();
  cargar();
}
