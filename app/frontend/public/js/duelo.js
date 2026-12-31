import { api } from './api.js';
import { abrirEditor, avisar, corregir, iniciarAyudas, pintarProblema } from './arena-comun.js';
import { dejarAviso, mostrarAviso, quitarAviso } from './aviso-duelo.js';
import { conectarDuelo } from './conexion-duelo.js';
import { $ } from './dom.js';
import { claseColor, conSigno } from './duelo-comun.js';
import { formatoNumero } from './formato.js';
import { KODY } from './kody.js';
import { pararPantalla, pintarBusqueda, pintarEncuentro, pintarEspera, pintarResultado, pintarSala } from './pantallas-duelo.js';

const CLAVE_BORRADOR = 'kodelo.borrador.duelo.';
const CANCELADO = {
  JUEZ_NO_DISPONIBLE: 'La corrección ha fallado. Tu ELO y tus monedas no cambian.',
  REINICIO: 'El servidor se ha reiniciado. Tu ELO y tus monedas no cambian.',
  SIN_JUGADORES: 'Os habéis ido los dos. Tu ELO y tus monedas no cambian.',
};
const NO_EMPIEZA = {
  JUEZ_NO_DISPONIBLE: ['Corrección no disponible', 'Ahora no se pueden empezar duelos. Prueba dentro de un rato.'],
  RIVAL_NO_DISPONIBLE: ['Tu rival se ha ido', 'El duelo no ha llegado a empezar.'],
};
const SIN_REVANCHA = {
  RECHAZADA: (nick) => `${nick} no quiere la revancha`,
  CADUCADA: () => 'Se ha pasado el tiempo de la revancha',
  RIVAL_OCUPADO: (nick) => `${nick} ya está en otra partida`,
  RIVAL_AUSENTE: (nick) => `${nick} se ha ido`,
};

const estado = { perfil: null, objetivo: null, duelo: null, final: null, vista: null, oculto: { valor: false }, saliendo: false, reloj: null };
let conexion = null;

const direccion = (ruta) => history.replaceState(null, '', ruta);

function salir(ruta, aviso) {
  if (estado.saliendo) return;
  estado.saliendo = true;
  if (aviso) dejarAviso(aviso);
  conexion?.cerrar();
  location.replace(ruta);
}

function verFlujo() {
  $('flujo').hidden = false;
  $('arena-cabecera').hidden = true;
  $('arena-cuerpo').hidden = true;
  document.body.classList.remove('arena');
}

function verArena() {
  pararPantalla();
  $('arena-cabecera').after($('avisos-duelo'));
  $('flujo').hidden = true;
  $('flujo').replaceChildren();
  $('arena-cabecera').hidden = false;
  $('arena-cuerpo').hidden = false;
  $('arena-cuerpo').removeAttribute('aria-busy');
  document.body.classList.add('arena');
}

function buscar(lenguaje) {
  estado.objetivo = { tipo: 'buscar', lenguaje };
  estado.final = null;
  estado.oculto = { valor: false };
  quitarAviso('revancha');
  direccion(`/arena?buscar=${encodeURIComponent(lenguaje)}`);
  conexion.enviar('buscar', { lenguaje });
}

function verBusqueda(datos) {
  estado.objetivo = { tipo: 'buscar', lenguaje: datos.lenguaje };
  direccion(`/arena?buscar=${encodeURIComponent(datos.lenguaje)}`);
  document.title = 'Buscando rival · KODELO';
  verFlujo();
  const dejar = (ruta) => {
    conexion.enviar('cancelar_busqueda');
    estado.destino = ruta;
    setTimeout(() => salir(ruta), 800);
  };
  pintarBusqueda(datos, { nick: estado.perfil.nick, oculto: estado.oculto, alCancelar: () => dejar('/inicio'), alPracticar: () => dejar('/practica') });
}

function verSala(datos) {
  estado.objetivo = null;
  direccion('/arena');
  document.title = 'Sala privada · KODELO';
  verFlujo();
  pintarSala(datos, { nick: estado.perfil.nick, alCerrar: () => conexion.enviar('cerrar_sala') || salir('/inicio') });
}

function verEncuentro(datos) {
  estado.objetivo = null;
  estado.final = null;
  quitarAviso('revancha');
  direccion('/arena');
  document.title = 'Rival encontrado · KODELO';
  verFlujo();
  pintarEncuentro(datos);
}

function caraDeFondo() {
  const { duelo } = estado;
  if (!duelo) return;
  const queda = duelo.fin - performance.now();
  let cara = 'feliz';
  if (queda <= 0) cara = 'agotado';
  else if (queda < 60_000) cara = 'apuro';
  else if (duelo.rival.porcentaje > duelo.tu.porcentaje) cara = 'reojo';
  KODY.poner($('kody-ayudas'), cara);
}

function pintarProgreso() {
  const { tu, rival } = estado.duelo;
  for (const [quien, { porcentaje }] of [['propio', tu], ['rival', rival]]) {
    $(`progreso-${quien}-texto`).textContent = `${porcentaje} %`;
    $(`progreso-${quien}`).style.width = `${porcentaje}%`;
  }
  caraDeFondo();
}

function pintarReloj() {
  const queda = Math.max(0, estado.duelo.fin - performance.now());
  const segundos = Math.ceil(queda / 1000);
  const reloj = $('reloj');
  reloj.textContent = `${String(Math.floor(segundos / 60)).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`;
  reloj.classList.toggle('reloj--urgente', segundos <= 60);
  if (queda === 0 && !$('codigo').readOnly) {
    $('codigo').readOnly = true;
    $('boton-ejecutar').disabled = true;
    $('boton-enviar').disabled = true;
    avisar('Se acabó el tiempo. Esperando el resultado…');
  }
  caraDeFondo();
}

function pintarJugador(quien, { nick, elo }) {
  const avatar = $(`avatar-${quien}`);
  avatar.className = `jugador__avatar ${claseColor(nick)}`;
  avatar.textContent = nick.charAt(0).toUpperCase();
  $(`nick-${quien}`).textContent = nick;
  $(`elo-${quien}`).textContent = formatoNumero(elo);
}

function avisarAusencia(nick, esperaMs) {
  mostrarAviso('rival', { nick, titulo: `${nick} se ha desconectado`, texto: 'Si no vuelve a tiempo, ganas el duelo.', cuentaMs: esperaMs, tono: 'alerta' });
}

function verDuelo(datos) {
  const nuevo = estado.duelo?.dueloId !== datos.dueloId;
  estado.objetivo = null;
  estado.duelo = { ...datos, fin: performance.now() + datos.restanteMs };
  direccion(`/arena?duelo=${datos.dueloId}`);
  quitarAviso('rival');
  if (datos.rival.vuelveEnMs !== null) avisarAusencia(datos.rival.nick, datos.rival.vuelveEnMs);
  if (nuevo) {
    verArena();
    const { problema, amistoso, enJuego } = datos;
    $('nombre-duelo').textContent = `${amistoso ? 'Amistoso' : 'Duelo'} en ${datos.lenguaje}`;
    pintarJugador('propio', datos.tu);
    pintarJugador('rival', datos.rival);
    $('progreso-rival-nombre').textContent = datos.rival.nick;
    $('en-juego').hidden = amistoso;
    $('si-ganas').textContent = conSigno(enJuego.siGanas);
    $('si-pierdes').textContent = conSigno(enJuego.siPierdes);
    $('en-juego-monedas').textContent = conSigno(enJuego.monedas);
    $('en-juego-nota').textContent = amistoso ? 'Amistoso, no cambia tu ELO ni da monedas.' : `Calculado con tu ELO y el de ${datos.rival.nick}.`;
    pintarProblema({
      ...problema,
      limite_tiempo_ms: problema.limiteTiempoMs,
      limite_memoria_mb: problema.limiteMemoriaMb,
      ejemplos: problema.ejemplos.map(({ entrada, salida }) => ({ entrada, salida_esperada: salida })),
    });
    avisar('');
    $('boton-ejecutar').disabled = false;
    $('boton-enviar').disabled = false;
    abrirEditor(datos.lenguaje, `${CLAVE_BORRADOR}${datos.dueloId}`);
    KODY.momento($('kody-ayudas'), 'atento');
  }
  pintarProgreso();
  clearInterval(estado.reloj);
  pintarReloj();
  estado.reloj = setInterval(pintarReloj, 250);
}

function dejarDuelo() {
  clearInterval(estado.reloj);
  quitarAviso('rival');
  quitarAviso('progreso');
  if ($('dialogo-rendirse').open) $('dialogo-rendirse').close();
  if (!estado.duelo) return;
  try {
    localStorage.removeItem(`${CLAVE_BORRADOR}${estado.duelo.dueloId}`);
  } catch {}
  estado.duelo = null;
}

function avisoCancelado(motivo, lenguaje, amistoso) {
  return { cara: 'mareado', titulo: 'Duelo cancelado', texto: CANCELADO[motivo] ?? 'Tu ELO y tus monedas no cambian.', buscar: amistoso ? null : lenguaje };
}

function verFinal(fin) {
  dejarDuelo();
  if (fin.resultado === 'cancelado') {
    salir('/inicio', avisoCancelado(fin.motivo, fin.lenguaje, fin.amistoso));
    return;
  }
  estado.final = fin;
  direccion(`/arena?duelo=${fin.dueloId}`);
  document.title = 'Duelo terminado · KODELO';
  verFlujo();
  window.scrollTo(0, 0);
  estado.vista = pintarResultado(fin, {
    monedasIlimitadas: estado.perfil.monedasIlimitadas,
    alPedirRevancha: pedirRevancha,
    alBuscar: () => buscar(fin.lenguaje),
  });
}

function pedirRevancha() {
  quitarAviso('revancha');
  if (!conexion.enviar('revancha', { dueloId: estado.final.dueloId })) return;
  KODY.momento(estado.vista.kody, 'decidido');
  estado.vista.esperar();
}

function cerrarRevancha(motivo) {
  quitarAviso('revancha');
  estado.vista.cerrarRevancha();
  const { nick } = estado.final.rival;
  mostrarAviso('revancha', { nick, titulo: (SIN_REVANCHA[motivo] ?? SIN_REVANCHA.RIVAL_AUSENTE)(nick), texto: 'Puedes buscar otro rival cuando quieras.', duraMs: 6000 });
}

function alConectar(mensaje, parametros) {
  quitarAviso('conexion');
  const pedido = Number(parametros.get('duelo')) || null;
  const propio = estado.duelo?.dueloId ?? pedido;
  if (mensaje.situacion === 'BUSCANDO') return verBusqueda(mensaje.busqueda);
  if (mensaje.situacion === 'SALA') return verSala(mensaje.sala);
  if (mensaje.situacion === 'ENCONTRADO') return verEncuentro(mensaje.encuentro);
  if (mensaje.situacion === 'DUELO') return verDuelo(mensaje.duelo);
  if (mensaje.situacion === 'PREPARANDO') return undefined;
  if (estado.final) return estado.vista.cerrarRevancha();
  if (propio && mensaje.ultimoFin?.dueloId === propio) return verFinal(mensaje.ultimoFin);
  if (propio && mensaje.ultimoDuelo?.dueloId === propio && mensaje.ultimoDuelo.resultado === 'cancelado') {
    dejarDuelo();
    return salir('/inicio', avisoCancelado('REINICIO', null, mensaje.ultimoDuelo.amistoso));
  }
  if (estado.objetivo?.tipo === 'buscar') return buscar(estado.objetivo.lenguaje);
  if (estado.objetivo?.tipo === 'crear') return conexion.enviar('crear_sala', { lenguaje: estado.objetivo.lenguaje });
  return salir('/inicio');
}

function alPerder({ estaba }) {
  if (estado.saliendo) return;
  if (estado.duelo) {
    if (!document.querySelector('[data-aviso="conexion"]')) {
      mostrarAviso('conexion', { cara: 'apuro', titulo: 'Volviendo a conectar', texto: 'Tu código está guardado. No cierres la página.', cuentaMs: estado.duelo.graciaMs });
    }
  } else if (estaba || !document.querySelector('[data-aviso="conexion"]')) {
    mostrarAviso('conexion', { cara: 'apuro', titulo: 'Volviendo a conectar', texto: 'No cierres la página.' });
  }
}

function alError({ codigo, mensaje, en }) {
  if (en === 'revancha' || en === 'rechazar_revancha') return estado.final && cerrarRevancha(codigo);
  if (en === 'buscar' || en === 'crear_sala') return codigo === 'YA_OCUPADO' ? undefined : salir('/inicio', { cara: 'mareado', titulo: 'No se ha podido empezar', texto: mensaje });
  if (en === 'cancelar_busqueda' || en === 'cerrar_sala') {
    estado.destino = null;
    return undefined;
  }
  return avisar(mensaje);
}

const AL_RECIBIR = {
  buscando: verBusqueda,
  busqueda_cancelada: () => salir(estado.destino ?? '/inicio'),
  sala_creada: verSala,
  sala_cerrada: ({ motivo }) => salir('/inicio', motivo === 'CERRADA' ? null : { cara: 'duda', titulo: motivo === 'CADUCADA' ? 'La sala ha caducado' : 'La sala se ha cerrado', texto: 'Crea otra cuando tu rival esté listo.' }),
  rival_encontrado: verEncuentro,
  duelo_empieza: verDuelo,
  duelo_no_empieza: ({ motivo }) => {
    const [titulo, texto] = NO_EMPIEZA[motivo] ?? ['No se ha podido empezar', 'Prueba otra vez dentro de un momento.'];
    salir('/inicio', { cara: 'mareado', titulo, texto });
  },
  progreso: ({ tu, rival }) => {
    const { duelo } = estado;
    if (!duelo) return;
    const mejora = rival > duelo.rival.porcentaje;
    duelo.tu.porcentaje = tu;
    duelo.rival.porcentaje = rival;
    pintarProgreso();
    if (mejora) mostrarAviso('progreso', { nick: duelo.rival.nick, titulo: `${duelo.rival.nick} supera el ${rival} % de los tests`, texto: `Tú llevas el ${tu} %.`, duraMs: 5000 });
  },
  rival_desconectado: ({ esperaMs }) => estado.duelo && avisarAusencia(estado.duelo.rival.nick, esperaMs),
  rival_conectado: () => quitarAviso('rival'),
  duelo_fin: verFinal,
  revancha_propuesta: ({ dueloId }) => {
    const { nick } = estado.final?.rival ?? {};
    if (!nick || estado.final.dueloId !== dueloId) return;
    mostrarAviso('revancha', {
      nick,
      titulo: `${nick} quiere la revancha`,
      texto: 'Mismo lenguaje, otro problema.',
      acciones: [
        { rotulo: 'Ahora no', clase: 'claro', al: () => { conexion.enviar('rechazar_revancha', { dueloId }); estado.rechazada = dueloId; } },
        { rotulo: 'Aceptar', clase: 'acento', al: pedirRevancha },
      ],
    });
  },
  revancha_cancelada: ({ dueloId, motivo }) => {
    if (estado.final?.dueloId !== dueloId) return;
    if (estado.rechazada === dueloId) estado.vista.cerrarRevancha();
    else cerrarRevancha(motivo);
  },
  error: alError,
  conexion_perdida: alPerder,
  sin_conexion: ({ motivo }) => mostrarAviso('conexion', motivo === 'PESTANAS'
    ? { cara: 'duda', titulo: 'KODELO está abierto en otras pestañas', texto: 'Sigue en una de ellas y cierra esta.' }
    : { cara: 'mareado', titulo: 'Sin conexión', texto: 'Recarga la página para volver a intentarlo.' }),
};

function prepararArena() {
  iniciarAyudas(false);
  const [ejecutar, enviar] = [$('boton-ejecutar'), $('boton-enviar')];
  ejecutar.addEventListener('click', () => corregir({ boton: ejecutar, ruta: `/problemas/${estado.duelo.problema.id}/ejecutar`, soloEjemplos: true }));
  enviar.addEventListener('click', () => corregir({ boton: enviar, ruta: `/problemas/${estado.duelo.problema.id}/enviar`, soloEjemplos: false }));
  const dialogo = $('dialogo-rendirse');
  $('boton-rendirse').addEventListener('click', () => dialogo.showModal());
  $('boton-seguir').addEventListener('click', () => dialogo.close());
  $('boton-confirmar-rendirse').addEventListener('click', () => {
    dialogo.close();
    if (!conexion.enviar('rendirse')) avisar('No te has rendido: ahora no hay conexión. Inténtalo cuando vuelva.');
  });
  $('reloj').addEventListener('pointerenter', () => KODY.momento($('kody-ayudas'), 'arriba'));
}

export async function iniciarDuelo(parametros) {
  verFlujo();
  pintarEspera('Conectando…');
  if (parametros.has('buscar')) estado.objetivo = { tipo: 'buscar', lenguaje: parametros.get('buscar') };
  if (parametros.has('sala')) estado.objetivo = { tipo: 'crear', lenguaje: parametros.get('sala') };
  prepararArena();
  try {
    estado.perfil = await api('/usuarios/yo');
  } catch (error) {
    salir('/inicio', { cara: 'mareado', titulo: 'No se ha podido entrar', texto: error.message });
    return;
  }
  KODY.modelo(estado.perfil.avatar);
  conexion = conectarDuelo((mensaje) => {
    if (estado.saliendo) return;
    if (mensaje.tipo === 'bienvenida') alConectar(mensaje, parametros);
    else AL_RECIBIR[mensaje.tipo]?.(mensaje);
  });
}
