import { api, exigirSesion } from './api.js';
import { claseColor } from './duelo-comun.js';
import { formatoNumero } from './formato.js';
import { DIFICULTADES } from './lenguajes.js';
import { resaltar } from './resaltado.js';
import { limpiarTests, mostrarVeredicto, nombreDe, prepararTests } from './resultados.js';

const DURACION_MS = 10 * 60 * 1000;
const CLAVE_PARTIDA = 'kodelo.arena';
const CLAVE_INTENTOS = 'kodelo.practica.intentos';
const FACTOR_K = 32;

const ARCHIVOS = { Python: 'solucion.py', JavaScript: 'solucion.js', Java: 'Main.java', PHP: 'solucion.php', SQL: 'solucion.sql', HTML: 'index.html', CSS: 'estilos.css' };
const PLANTILLAS = {
  Python: 'datos = input()\n',
  JavaScript: "const entrada = require('fs').readFileSync(0, 'utf8').trim();\n",
  Java: 'import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n    }\n}\n',
  PHP: '<?php\n$entrada = trim(stream_get_contents(STDIN));\n',
  SQL: 'SELECT\n',
};

const $ = (id) => document.getElementById(id);

function animarKody() {
  const kody = $('kody-ayudas');
  kody.classList.remove('ayudas__kody--salta');
  void kody.offsetWidth;
  kody.classList.add('ayudas__kody--salta');
}

function cambioElo(propio, rival, resultado) {
  const esperado = 1 / (1 + 10 ** ((rival - propio) / 400));
  return Math.round(FACTOR_K * (resultado - esperado));
}

function leerPartida() {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE_PARTIDA));
  } catch {
    return null;
  }
}

function guardarPartida(partida) {
  sessionStorage.setItem(CLAVE_PARTIDA, JSON.stringify(partida));
}

async function obtenerProblema(lenguaje) {
  const partida = leerPartida();
  if (partida?.lenguaje === lenguaje) {
    try {
      return { problema: await api(`/problemas/${partida.problemaId}`), inicio: partida.inicio };
    } catch {
      sessionStorage.removeItem(CLAVE_PARTIDA);
    }
  }
  const problema = await api(`/problemas/aleatorio?lenguaje=${encodeURIComponent(lenguaje)}`);
  const inicio = Date.now();
  guardarPartida({ lenguaje, problemaId: problema.id, inicio });
  return { problema, inicio };
}

function crearEjemplo({ entrada, salida_esperada: salida }, indice, total) {
  const bloque = document.createElement('div');
  bloque.className = 'ejemplo';
  const titulo = document.createElement('h2');
  titulo.className = 'ejemplo__titulo';
  titulo.textContent = total > 1 ? `EJEMPLO ${indice + 1}` : 'EJEMPLO';
  const caja = document.createElement('div');
  caja.className = 'ejemplo__caja';
  for (const [etiqueta, valor] of [['Entrada', entrada], ['Salida', salida]]) {
    const fila = document.createElement('div');
    const nombre = document.createElement('span');
    nombre.className = 'ejemplo__etiqueta';
    nombre.textContent = etiqueta;
    const contenido = document.createElement('pre');
    contenido.className = 'ejemplo__valor';
    contenido.textContent = valor;
    fila.append(nombre, contenido);
    caja.append(fila);
  }
  bloque.append(titulo, caja);
  return bloque;
}

function pintarProblema(problema) {
  $('titulo-problema').textContent = problema.titulo;
  $('enunciado').textContent = problema.enunciado;
  document.title = `${problema.titulo} · Arena · KODELO`;

  const limites = $('limites');
  limites.replaceChildren(
    ...[DIFICULTADES[problema.dificultad]?.[0] ?? problema.dificultad, `${formatoNumero(problema.limite_tiempo_ms / 1000)} s`, `${problema.limite_memoria_mb} MB`].map((t) => {
      const etiqueta = document.createElement('span');
      etiqueta.textContent = t;
      return etiqueta;
    })
  );

  $('ejemplos').replaceChildren(...problema.ejemplos.map((e, i) => crearEjemplo(e, i, problema.ejemplos.length)));

  const total = problema.ejemplos.length + problema.casosOcultos;
  prepararTests(problema);
  $('progreso-propio-texto').textContent = `0/${total}`;
}

function pintarJugador(perfil, lenguaje) {
  const eloLenguaje = perfil.lenguajes.find((l) => l.lenguaje === lenguaje)?.elo ?? perfil.elo;
  $('avatar-propio').textContent = perfil.nick.charAt(0).toUpperCase();
  $('avatar-propio').classList.add(claseColor(perfil.nick));
  $('nick-propio').textContent = perfil.nick;
  $('elo-propio').textContent = formatoNumero(eloLenguaje);
  $('si-ganas').textContent = `+${cambioElo(eloLenguaje, eloLenguaje, 1)}`;
  $('si-pierdes').textContent = `−${Math.abs(cambioElo(eloLenguaje, eloLenguaje, 0))}`;
}

function iniciarEditor(problema) {
  const editor = $('codigo');
  const numeros = $('numeros');
  const claveBorrador = `kodelo.borrador.${problema.id}`;
  let borrador = null;
  try {
    borrador = localStorage.getItem(claveBorrador);
  } catch {}
  editor.value = borrador ?? PLANTILLAS[problema.lenguaje] ?? '';
  $('nombre-archivo').textContent = ARCHIVOS[problema.lenguaje] ?? 'solucion.txt';

  const actualizarNumeros = () => {
    const lineas = editor.value.split('\n').length;
    numeros.textContent = Array.from({ length: lineas }, (_, i) => i + 1).join('\n');
  };
  const pintado = $('codigo-pintado');
  const mover = () => {
    pintado.style.transform = `translate(${-editor.scrollLeft}px, ${-editor.scrollTop}px)`;
    numeros.scrollTop = editor.scrollTop;
  };
  const pintar = () => {
    actualizarNumeros();
    pintado.replaceChildren(...resaltar(editor.value, problema.lenguaje));
    mover();
  };
  const guardar = () => {
    try {
      localStorage.setItem(claveBorrador, editor.value);
    } catch {}
  };

  editor.addEventListener('input', () => {
    pintar();
    guardar();
  });
  editor.addEventListener('scroll', mover);
  editor.addEventListener('keydown', (evento) => {
    const { selectionStart: inicio, selectionEnd: fin, value } = editor;
    if (evento.key === 'Tab') {
      evento.preventDefault();
      editor.setRangeText('    ', inicio, fin, 'end');
    } else if (evento.key === 'Enter') {
      evento.preventDefault();
      const lineaActual = value.slice(value.lastIndexOf('\n', inicio - 1) + 1, inicio);
      const sangria = lineaActual.match(/^\s*/)[0];
      const extra = /[:{([]\s*$/.test(lineaActual) ? '    ' : '';
      editor.setRangeText(`\n${sangria}${extra}`, inicio, fin, 'end');
    } else {
      return;
    }
    pintar();
    guardar();
  });

  pintar();
  editor.focus();
  editor.setSelectionRange(editor.value.length, editor.value.length);
}

function iniciarReloj(inicio, alTerminar) {
  const reloj = $('reloj');
  const pintar = () => {
    const restante = Math.max(0, DURACION_MS - (Date.now() - inicio));
    const segundos = Math.ceil(restante / 1000);
    reloj.textContent = `${String(Math.floor(segundos / 60)).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`;
    reloj.classList.toggle('reloj--urgente', segundos <= 60);
    if (restante === 0) {
      clearInterval(intervalo);
      alTerminar();
    }
  };
  const intervalo = setInterval(pintar, 1000);
  pintar();
}

function avisar(texto) {
  $('aviso-tests').textContent = texto;
}

function codigoVacio() {
  const codigo = $('codigo').value.trim();
  return !codigo || Object.values(PLANTILLAS).some((p) => p.trim() === codigo);
}

function iniciarAyudas(practica) {
  if (practica) {
    $('contador-ayudas').textContent = 'Ilimitadas';
    $('puntos-ayudas').hidden = true;
    $('mensaje-kody').textContent = 'En práctica no hay límite de ayudas. Pídeme una pista o que revise tu código cuando quieras.';
  }
  document.querySelectorAll('[data-ayuda]').forEach((boton) => {
    boton.addEventListener('click', () => {
      const pista = boton.dataset.ayuda === 'pista';
      animarKody();
      $('mensaje-kody').textContent = pista
        ? 'Las pistas con IA llegan en la siguiente revisión. De momento: vuelve a leer el ejemplo y piensa en los casos límite.'
        : 'La revisión de código con IA llega en la siguiente revisión. De momento: comprueba que lees la entrada y escribes la salida exactamente como en el ejemplo.';
    });
  });
}

function superadosDe({ superados, total }, soloEjemplos) {
  const que = soloEjemplos ? 'ejemplo' : 'test';
  return total === 1 ? `${superados} de 1 ${que}` : `${superados} de ${total} ${que}s`;
}

async function corregir({ boton, ruta, soloEjemplos, alTerminar }) {
  if (codigoVacio()) {
    avisar(`Escribe tu solución antes de ${soloEjemplos ? 'ejecutarla' : 'enviarla'}.`);
    return;
  }
  const botones = [$('boton-ejecutar'), $('boton-enviar')];
  const rotulo = boton.textContent;
  botones.forEach((b) => { b.disabled = true; });
  boton.textContent = soloEjemplos ? 'Ejecutando…' : 'Corrigiendo…';
  limpiarTests();
  const espera = soloEjemplos ? 'Probando tu código con los ejemplos…' : 'Probando tu código con todos los tests…';
  avisar(espera);
  $('correccion').textContent = espera;
  try {
    const veredicto = await api(ruta, { metodo: 'POST', datos: { codigo: $('codigo').value } });
    mostrarVeredicto(veredicto, soloEjemplos);
    avisar('');
    $('correccion').textContent = `${nombreDe(veredicto.estado)}. Superas ${superadosDe(veredicto, soloEjemplos)}.`;
    animarKody();
    alTerminar?.(veredicto);
  } catch (error) {
    avisar(error.message);
    $('correccion').textContent = error.message;
  } finally {
    boton.textContent = rotulo;
    botones.forEach((b) => { b.disabled = $('codigo').readOnly; });
  }
}

function iniciarEjecutar(problema) {
  const boton = $('boton-ejecutar');
  boton.addEventListener('click', () => corregir({ boton, ruta: `/problemas/${problema.id}/ejecutar`, soloEjemplos: true }));
}

function iniciarAcciones(problema) {
  iniciarEjecutar(problema);
  const enviar = $('boton-enviar');
  let mejor = 0;
  enviar.addEventListener('click', () => corregir({
    boton: enviar,
    ruta: `/problemas/${problema.id}/enviar`,
    soloEjemplos: false,
    alTerminar: ({ estado, superados, total }) => {
      mejor = Math.max(mejor, superados);
      $('progreso-propio-texto').textContent = `${mejor}/${total}`;
      $('progreso-propio').style.width = `${(mejor / total) * 100}%`;
      if (estado === 'CORRECTO') {
        avisar('Has superado todos los tests. Esta partida no tiene rival, así que tu ELO no cambia.');
      }
    },
  }));
  iniciarAyudas(false);

  const dialogo = $('dialogo-rendirse');
  $('boton-rendirse').addEventListener('click', () => dialogo.showModal());
  $('boton-seguir').addEventListener('click', () => dialogo.close());
  $('boton-confirmar-rendirse').addEventListener('click', () => {
    sessionStorage.removeItem(CLAVE_PARTIDA);
    window.location.replace('/inicio');
  });
}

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

  iniciarEjecutar(problema);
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

function terminarTiempo() {
  $('codigo').readOnly = true;
  $('boton-ejecutar').disabled = true;
  $('boton-enviar').disabled = true;
  avisar('Se acabó el tiempo. Tu código queda guardado.');
}

function mostrarError(mensaje) {
  const cuerpo = document.querySelector('.arena__cuerpo');
  const caja = document.createElement('div');
  caja.className = 'arena__error';
  const kody = document.createElement('img');
  kody.src = '/img/kody-grande.svg';
  kody.width = 88;
  kody.height = 88;
  kody.alt = '';
  const texto = document.createElement('h1');
  texto.className = 'problema__titulo';
  texto.textContent = mensaje;
  const volver = document.createElement('a');
  volver.className = 'boton boton--principal';
  volver.href = '/inicio';
  volver.textContent = 'Volver a inicio';
  caja.append(kody, texto, volver);
  cuerpo.replaceChildren(caja);
  $('nombre-duelo').textContent = 'Sin duelo';
  $('boton-rendirse').hidden = true;
}

function mostrarErrorPractica(mensaje) {
  mostrarError(mensaje);
  const volver = document.querySelector('.arena__error .boton');
  volver.href = '/practica';
  volver.textContent = 'Volver a Práctica';
  $('nombre-duelo').textContent = 'Práctica';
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
    mostrarErrorPractica('Ese problema de práctica no existe');
    return;
  }
  try {
    const [perfil, problema, practica] = await Promise.all([api('/usuarios/yo'), api(`/problemas/${id}`), api('/practica')]);
    pintarPractica(problema, perfil, practica);
    pintarProblema(problema);
    iniciarEditor(problema);
    iniciarAccionesPractica(problema);
  } catch (error) {
    mostrarErrorPractica(error.message);
  }
}

async function cargarDuelo(lenguaje) {
  if (!lenguaje) {
    mostrarError('Elige un lenguaje en inicio para entrar a la Arena');
    return;
  }
  $('nombre-duelo').textContent = `Duelo en ${lenguaje}`;

  try {
    const [perfil, { problema, inicio }] = await Promise.all([api('/usuarios/yo'), obtenerProblema(lenguaje)]);
    pintarJugador(perfil, problema.lenguaje);
    pintarProblema(problema);
    iniciarEditor(problema);
    iniciarAcciones(problema);
    iniciarReloj(inicio, terminarTiempo);
  } catch (error) {
    mostrarError(error.message);
  }
}

function cargar() {
  const parametros = new URLSearchParams(location.search);
  return parametros.has('practica') ? cargarPractica(parametros.get('practica')) : cargarDuelo(parametros.get('lenguaje'));
}

if (exigirSesion()) {
  cargar().finally(() => document.querySelector('.arena__cuerpo').removeAttribute('aria-busy'));
}
