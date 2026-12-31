import { api, exigirSesion } from './api.js';
import { abrirEditor, corregir, iniciarAyudas, pintarProblema } from './arena-comun.js';
import { $ } from './dom.js';
import { claseColor } from './duelo-comun.js';
import { iniciarDuelo } from './duelo.js';
import { KODY } from './kody.js';

const CLAVE_INTENTOS = 'kodelo.practica.intentos';

function leerIntentos(id) {
  try {
    return Number(localStorage.getItem(`${CLAVE_INTENTOS}.${id}`)) || 0;
  } catch {
    return 0;
  }
}

function guardarIntentos(id, intentos) {
  try {
    localStorage.setItem(`${CLAVE_INTENTOS}.${id}`, String(intentos));
  } catch {}
}

function iniciarAccionesPractica(problema) {
  let intentos = leerIntentos(problema.id);
  $('intentos').textContent = intentos;

  const ejecutar = $('boton-ejecutar');
  ejecutar.addEventListener('click', () => corregir({ boton: ejecutar, ruta: `/problemas/${problema.id}/ejecutar`, soloEjemplos: true }));
  const enviar = $('boton-enviar');
  enviar.addEventListener('click', () => corregir({
    boton: enviar,
    ruta: `/practica/${problema.id}/enviar`,
    soloEjemplos: false,
    alTerminar: ({ estado, total, monedasGanadas }) => {
      intentos += 1;
      guardarIntentos(problema.id, intentos);
      $('intentos').textContent = intentos;
      if (estado !== 'CORRECTO') return;
      const kody = $('kody-ayudas');
      KODY.poner(kody, 'guino');
      if (monedasGanadas) setTimeout(() => KODY.momento(kody, 'monedas'), 3000);
      $('recompensa').textContent = 'Conseguidas';
      const todos = total === 1 ? 'el único test' : `los ${total} tests`;
      $('correccion').textContent = monedasGanadas
        ? `¡Correcto! Superas ${todos} y ganas ${monedasGanadas} monedas.`
        : `¡Correcto! Superas ${todos}. Ya tenías las monedas de este problema.`;
    },
  }));
  iniciarAyudas(true);

  const salir = $('boton-rendirse');
  salir.textContent = 'Salir';
  salir.classList.add('arena__rendirse--salir');
  salir.addEventListener('click', () => window.location.assign('/practica'));
}

function mostrarError(mensaje) {
  const cuerpo = document.querySelector('.arena__cuerpo');
  const caja = document.createElement('div');
  caja.className = 'arena__error';
  const kody = KODY.cara('feliz', 88);
  const texto = document.createElement('h1');
  texto.className = 'problema__titulo';
  texto.textContent = mensaje;
  const volver = document.createElement('a');
  volver.className = 'boton boton--principal';
  volver.href = '/practica';
  volver.textContent = 'Volver a Práctica';
  caja.append(kody, texto, volver);
  cuerpo.replaceChildren(caja);
  $('nombre-duelo').textContent = 'Práctica';
  $('boton-rendirse').hidden = true;
}

function pintarPractica(problema, perfil, practica) {
  document.body.classList.add('arena--practica');
  document.title = `${problema.titulo} · Práctica · KODELO`;
  $('nombre-duelo').textContent = `Práctica de ${problema.lenguaje}`;
  $('avatar-propio').textContent = perfil.nick.charAt(0).toUpperCase();
  $('avatar-propio').classList.add(claseColor(perfil.nick));
  $('nick-propio').textContent = perfil.nick;
  $('elo-propio').textContent = `Práctica de ${problema.lenguaje}`;

  const reloj = $('reloj');
  reloj.textContent = 'Sin límite';
  reloj.classList.add('reloj--libre');
  reloj.removeAttribute('role');
  reloj.setAttribute('aria-label', 'Práctica sin límite de tiempo');

  $('panel-estado').setAttribute('aria-label', 'Estado de la práctica');
  $('jugador-rival').remove();
  $('estado-duelo').hidden = true;
  $('estado-practica').hidden = false;

  const actual = practica.problemas.find((p) => p.id === problema.id);
  if (actual?.resuelto) {
    $('recompensa').textContent = 'Conseguidas';
  } else {
    $('recompensa').textContent = `+${practica.resumen.monedasPorProblema}`;
  }

  const pendientes = practica.problemas.filter((p) => !p.resuelto && p.id !== problema.id);
  const siguiente = pendientes.find((p) => p.lenguaje === problema.lenguaje) ?? pendientes[0];
  if (siguiente) {
    const enlace = $('siguiente-problema');
    enlace.href = `/arena?practica=${siguiente.id}`;
    enlace.title = siguiente.titulo;
    enlace.hidden = false;
  }
}

async function cargarPractica(valor) {
  const id = Number(valor);
  $('nombre-duelo').textContent = 'Práctica';
  if (!Number.isInteger(id) || id < 1) {
    mostrarError('Ese problema de práctica no existe');
    return;
  }
  try {
    const [perfil, problema, practica] = await Promise.all([api('/usuarios/yo'), api(`/problemas/${id}`), api('/practica')]);
    KODY.modelo(perfil.avatar);
    pintarPractica(problema, perfil, practica);
    pintarProblema(problema);
    abrirEditor(problema.lenguaje, `kodelo.borrador.${problema.id}`);
    iniciarAccionesPractica(problema);
  } catch (error) {
    mostrarError(error.message);
  }
}

if (exigirSesion()) {
  const parametros = new URLSearchParams(location.search);
  if (parametros.has('practica')) {
    $('flujo').hidden = true;
    $('arena-cabecera').hidden = false;
    $('arena-cuerpo').hidden = false;
    document.body.classList.add('arena');
    cargarPractica(parametros.get('practica')).finally(() => $('arena-cuerpo').removeAttribute('aria-busy'));
  } else {
    iniciarDuelo(parametros);
  }
}
