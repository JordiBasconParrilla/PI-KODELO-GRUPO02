import { api, exigirSesion } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import { iniciarCabecera } from './cabecera.js';
import { $ } from './dom.js';

const DIA_MS = 86_400_000;

function victoriasDeLaSemana(duelos) {
  const limite = Date.now() - 7 * DIA_MS;
  const recientes = duelos.filter((d) => !d.amistoso && new Date(d.fechaFin.replace(' ', 'T')).getTime() >= limite);
  return [recientes.filter((d) => d.resultado === 'victoria').length, recientes.length];
}

function puntoFuerte(lenguajes, hayDuelos) {
  if (!hayDuelos || !lenguajes.length) return 'Por descubrir';
  return [...lenguajes].sort((a, b) => b.elo - a.elo)[0].lenguaje;
}

async function cargar() {
  try {
    const [usuario, historial, frase] = await Promise.all([api('/usuarios/yo'), api('/usuarios/yo/duelos?limite=50'), api('/frase-del-dia')]);
    const [ganados, jugados] = victoriasDeLaSemana(historial.duelos);
    $('racha').textContent = `${usuario.racha} ${usuario.racha === 1 ? 'victoria' : 'victorias'}`;
    $('semana').textContent = jugados ? `${ganados} de ${jugados}` : 'Sin duelos';
    $('fuerte').textContent = puntoFuerte(usuario.lenguajes, usuario.duelos > 0);
    $('frase').textContent = frase.texto || 'Hoy no hay frase guardada.';
  } catch (error) {
    $('frase').textContent = 'No se ha podido cargar la frase de hoy.';
    mostrarToast(error.message, 'error');
  } finally {
    document.querySelector('main').setAttribute('aria-busy', 'false');
  }
}

if (exigirSesion()) {
  iniciarCabecera();
  cargar();
}
