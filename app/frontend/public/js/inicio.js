import { api, exigirSesion } from './api.js';
import { mostrarAviso, recogerAviso } from './aviso-duelo.js';
import { mostrarToast } from './barra-lateral.js';
import { iniciarCabecera } from './cabecera.js';
import { conectarDuelo } from './conexion-duelo.js';
import { bajarAlDetalle } from './dom.js';
import { motivoSinPartida, sigla as siglaDe } from './lenguajes.js';
import { formatoNumero } from './formato.js';
import { KODY } from './kody.js';
import { RESULTADOS, claseColor, claseInsignia, conSigno, contexto, duracion, fechaRelativa, mayuscula } from './duelo-comun.js';

const CLAVE_LENGUAJE = 'kodelo.lenguaje';
const DUELOS_CARGADOS = 50;
const DUELOS_LISTA = 5;
const RIVALES_POR_DIA = 4;
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DESPLAZAMIENTOS = [-2, -1, 0, 1];

const $ = (id) => document.getElementById(id);

const estado = {
  perfil: null,
  lenguajes: [],
  seleccionado: null,
  duelos: [],
  conteo: { todos: 0, victorias: 0, derrotas: 0 },
  filtro: 'todos',
  duelo: null,
};

function claseTendencia(numero, base) {
  if (numero > 0) return `${base}--sube`;
  if (numero < 0) return `${base}--baja`;
  return '';
}

function fechaDeDuelo(texto) {
  const [dia, hora] = texto.split(' ');
  const [anio, mes, diaMes] = dia.split('-').map(Number);
  const [h, m, s] = (hora ?? '0:0:0').split(':').map(Number);
  return new Date(anio, mes - 1, diaMes, h, m, s);
}

function mismoDia(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function pintarMonedas({ monedas, monedasIlimitadas }) {
  const texto = monedasIlimitadas ? '∞' : formatoNumero(monedas);
  document.querySelectorAll('.js-monedas').forEach((elemento) => {
    elemento.textContent = texto;
  });
  document.querySelectorAll('.d-monedero').forEach((monedero) => {
    monedero.title = monedasIlimitadas ? 'Monedas ilimitadas: eres administrador y puedes probar todos los cosméticos' : '';
  });
}

function pintarCabecera() {
  const { nick, racha, duelos, victorias, fraseDelDia } = estado.perfil;

  $('saludo').textContent = fraseDelDia ? `Hola, ${nick}. ${fraseDelDia}` : `Hola, ${nick}. ¿Listo para el siguiente duelo?`;

  pintarMonedas(estado.perfil);
  $('avatar').textContent = nick.charAt(0).toUpperCase();
  $('avatar').title = nick;

  $('valor-victorias').textContent = duelos > 0 ? `${Math.round((victorias / duelos) * 100)} %` : '—';
  $('detalle-victorias').textContent = `${victorias} de ${duelos} duelos${racha > 0 ? `, racha de ${racha}` : ''}`;
}

function datosDe(nombre) {
  const stats = estado.perfil.lenguajes.find((l) => l.lenguaje === nombre);
  const info = estado.lenguajes.find((l) => l.nombre === nombre);
  return { ...stats, problemas: info?.problemas ?? 0 };
}

function pintarBarrasLenguajes() {
  const nombres = estado.perfil.lenguajes.map((l) => l.lenguaje);
  const indice = nombres.indexOf(estado.seleccionado);
  const visibles = [...new Set([-1, 0, 1].map((paso) => nombres[(indice + paso + nombres.length) % nombres.length]))];
  const elos = visibles.map((nombre) => datosDe(nombre).elo);
  const minimo = Math.min(...elos);
  const maximo = Math.max(...elos);

  $('barras-lenguajes').replaceChildren(...visibles.map((nombre) => {
    const elo = datosDe(nombre).elo;
    const proporcion = maximo === minimo ? 1 : (elo - minimo) / (maximo - minimo);
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = `d-barra${nombre === estado.seleccionado ? ' d-barra--activa' : ''}`;
    boton.style.height = `${Math.round(74 + proporcion * 26)}px`;
    boton.setAttribute('aria-pressed', String(nombre === estado.seleccionado));
    boton.setAttribute('aria-label', `${nombre}, ELO ${formatoNumero(elo)}`);
    const sigla = document.createElement('span');
    sigla.className = 'd-barra__sigla';
    sigla.textContent = siglaDe(nombre);
    const valor = document.createElement('span');
    valor.className = 'd-barra__elo';
    valor.textContent = formatoNumero(elo);
    boton.append(sigla, valor);
    boton.addEventListener('click', () => seleccionar(nombre));
    return boton;
  }));
}

function pintarSeleccion() {
  const nombre = estado.seleccionado;
  const datos = datosDe(nombre);
  const sinPartida = motivoSinPartida(nombre);
  const hayProblemas = datos.problemas > 0 && !sinPartida;
  const enlace = `/arena?buscar=${encodeURIComponent(nombre)}`;

  $('titulo-elo').textContent = `ELO en ${nombre}`;
  $('titulo-elo-corto').textContent = `ELO ${siglaDe(nombre)}`;
  $('valor-elo').textContent = formatoNumero(datos.elo);
  const detalleElo = $('detalle-elo');
  detalleElo.textContent = `${conSigno(datos.eloSemana)} esta semana`;
  detalleElo.className = `d-cifra__detalle ${claseTendencia(datos.eloSemana, 'd-cifra__detalle')}`.trim();

  $('titulo-posicion').textContent = `Posición en ${nombre}`;
  $('valor-posicion').textContent = `#${datos.posicion}`;
  $('detalle-posicion').textContent = `de ${datos.jugadores} jugadores`;

  const boton = $('boton-buscar');
  if (hayProblemas) {
    boton.href = enlace;
    boton.removeAttribute('aria-disabled');
    boton.textContent = 'Buscar partida';
  } else {
    boton.removeAttribute('href');
    boton.setAttribute('aria-disabled', 'true');
    boton.textContent = sinPartida ? 'Sin partidas' : 'Sin problemas todavía';
  }
  $('estado-duelo').textContent = hayProblemas
    ? `${datos.problemas} ${datos.problemas === 1 ? 'problema disponible' : 'problemas disponibles'} en ${nombre}`
    : sinPartida ?? `Todavía no hay problemas de ${nombre}`;

  pintarBarrasLenguajes();
  document.querySelectorAll('.lenguaje').forEach((pastilla) => {
    const activo = pastilla.dataset.lenguaje === nombre;
    pastilla.setAttribute('aria-checked', String(activo));
    pastilla.tabIndex = activo ? 0 : -1;
  });
}

function seleccionar(nombre, enfocar = false) {
  estado.seleccionado = nombre;
  try {
    localStorage.setItem(CLAVE_LENGUAJE, nombre);
  } catch {}
  pintarSeleccion();
  if (enfocar) {
    document.querySelector(`.lenguaje[data-lenguaje="${nombre}"]`).focus();
  }
}

function pintarLenguajes() {
  const lista = $('lista-lenguajes');
  const pastillas = estado.perfil.lenguajes.map(({ lenguaje }) => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'lenguaje';
    boton.setAttribute('role', 'radio');
    boton.dataset.lenguaje = lenguaje;
    boton.textContent = lenguaje;
    boton.addEventListener('click', () => seleccionar(lenguaje));
    return boton;
  });
  lista.replaceChildren(...pastillas);
  lista.addEventListener('keydown', (evento) => {
    const orden = estado.perfil.lenguajes.map((l) => l.lenguaje);
    const actual = orden.indexOf(estado.seleccionado);
    const pasos = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    if (evento.key in pasos) {
      evento.preventDefault();
      seleccionar(orden.at((actual + pasos[evento.key] + orden.length) % orden.length), true);
    }
  });
}

function lenguajeInicial() {
  let guardado = null;
  try {
    guardado = localStorage.getItem(CLAVE_LENGUAJE);
  } catch {}
  const nombres = estado.perfil.lenguajes.map((l) => l.lenguaje);
  return nombres.includes(guardado) ? guardado : nombres[0];
}

function pintarSemana() {
  const hoy = new Date();
  const dias = DESPLAZAMIENTOS.map((desplazamiento) => {
    const fecha = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + desplazamiento);
    const esHoy = desplazamiento === 0;
    const futuro = desplazamiento > 0;
    const duelosDelDia = estado.duelos
      .filter((d) => mismoDia(fechaDeDuelo(d.fechaFin), fecha))
      .sort((a, b) => fechaDeDuelo(a.fechaFin) - fechaDeDuelo(b.fechaFin));
    const victorias = duelosDelDia.filter((d) => !d.amistoso && d.resultado === 'victoria').length;
    const derrotas = duelosDelDia.filter((d) => !d.amistoso && d.resultado === 'derrota').length;
    const total = victorias + derrotas;
    const proporcion = total ? victorias / total : 0;

    const dia = document.createElement('div');
    dia.className = `d-dia${futuro ? ' d-dia--futuro' : ''}`;

    const cabecera = document.createElement('div');
    cabecera.className = 'd-dia__cabecera';
    const titulo = document.createElement('b');
    titulo.textContent = esHoy ? 'Hoy' : DIAS[fecha.getDay()];
    const marcador = document.createElement('span');
    marcador.textContent = total ? `${victorias} a ${derrotas}` : '';
    cabecera.append(titulo, marcador);

    const barra = document.createElement('div');
    barra.className = 'd-dia__barra';
    if (total) {
      const relleno = document.createElement('div');
      relleno.className = 'd-dia__relleno';
      relleno.style.width = `${proporcion * 100}%`;
      barra.append(relleno);
      if (proporcion > 0 && proporcion < 1) {
        const punto = document.createElement('i');
        punto.className = 'd-dia__punto';
        punto.style.left = `${proporcion * 100}%`;
        barra.append(punto);
      }
    }

    const rivales = document.createElement('div');
    rivales.className = 'd-dia__rivales';
    if (duelosDelDia.length) {
      const visibles = duelosDelDia.length > RIVALES_POR_DIA ? duelosDelDia.slice(0, RIVALES_POR_DIA - 1) : duelosDelDia;
      rivales.append(...visibles.map((d) => {
        const inicial = document.createElement('span');
        inicial.className = `d-inicial ${claseColor(d.rival.nick)}`;
        inicial.textContent = d.rival.nick.charAt(0).toUpperCase();
        inicial.title = `${d.rival.nick}: ${d.resultado}`;
        return inicial;
      }));
      if (visibles.length < duelosDelDia.length) {
        const resto = document.createElement('span');
        resto.className = 'd-inicial';
        resto.textContent = `+${duelosDelDia.length - visibles.length}`;
        rivales.append(resto);
      }
    } else {
      const texto = document.createElement('span');
      texto.className = 'd-dia__vacio';
      texto.textContent = futuro ? 'Por jugar' : 'Sin duelos';
      rivales.append(texto);
    }

    dia.append(cabecera, barra, rivales);
    return dia;
  });

  $('semana').replaceChildren(...dias);
}

function duelosFiltrados() {
  if (estado.filtro === 'todos') return estado.duelos;
  return estado.duelos.filter((d) => d.resultado === estado.filtro);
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

function pintarConteos() {
  $('conteo-todos').textContent = estado.conteo.todos;
  $('conteo-victorias').textContent = estado.conteo.victorias;
  $('conteo-derrotas').textContent = estado.conteo.derrotas;
}

function pintarMensajeVacio(texto) {
  const lista = $('lista-duelos');
  const vacio = document.createElement('div');
  vacio.className = 'd-vacio d-animado';
  const parrafo = document.createElement('p');
  parrafo.textContent = texto;
  vacio.append(parrafo);
  if (estado.conteo.todos === 0) {
    const enlace = document.createElement('a');
    enlace.className = 'd-boton d-boton--principal';
    enlace.href = '/arena';
    enlace.textContent = 'Buscar partida';
    vacio.append(enlace);
  }
  lista.replaceChildren(vacio);
}

function pintarLista() {
  const lista = $('lista-duelos');
  const cuerpo = document.querySelector('.d-panel__cuerpo');
  const visibles = duelosFiltrados().slice(0, DUELOS_LISTA);
  const sinDuelos = estado.conteo.todos === 0;
  cuerpo.classList.toggle('d-panel__cuerpo--vacio', sinDuelos);
  $('detalle-duelo').hidden = sinDuelos;

  if (sinDuelos) {
    pintarMensajeVacio('Todavía no has jugado ningún duelo. Busca tu primera partida y aparecerá aquí.');
    return;
  }
  if (!visibles.length) {
    pintarMensajeVacio(estado.filtro === 'victoria' ? 'Todavía no tienes victorias en el historial.' : 'No tienes derrotas. ¡Sigue así!');
    estado.duelo = null;
    $('detalle-duelo').replaceChildren();
    return;
  }

  if (!visibles.some((d) => d.id === estado.duelo?.id)) {
    estado.duelo = visibles[0];
  }

  lista.replaceChildren(...visibles.map((duelo, orden) => {
    const fila = document.createElement('button');
    fila.type = 'button';
    fila.className = 'd-lista__fila d-animado';
    fila.style.animationDelay = `${orden * 40}ms`;
    fila.setAttribute('aria-pressed', String(duelo.id === estado.duelo.id));

    const inicial = document.createElement('span');
    inicial.className = `d-inicial ${claseColor(duelo.rival.nick)}`;
    inicial.textContent = duelo.rival.nick.charAt(0).toUpperCase();
    inicial.setAttribute('aria-hidden', 'true');

    const texto = document.createElement('span');
    texto.className = 'd-lista__texto';
    const titulo = document.createElement('b');
    titulo.textContent = duelo.problema;
    const detalle = document.createElement('span');
    const fecha = fechaRelativa(duelo.fechaFin);
    const ancho = document.createElement('span');
    ancho.className = 'd-lista__texto-ancho';
    ancho.textContent = contexto(mayuscula(fecha), duelo);
    const movil = document.createElement('span');
    movil.className = 'd-lista__resultado-movil';
    movil.textContent = contexto(`${RESULTADOS[duelo.resultado]}, ${fecha}`, duelo);
    detalle.append(ancho, movil);
    texto.append(titulo, detalle);

    const insignia = document.createElement('span');
    insignia.className = claseInsignia(duelo.resultado);
    insignia.textContent = RESULTADOS[duelo.resultado];

    const cambio = document.createElement('span');
    cambio.className = 'd-lista__cambio';
    cambio.textContent = conSigno(duelo.cambio);

    fila.append(inicial, texto, insignia, cambio);
    fila.addEventListener('click', () => {
      estado.duelo = duelo;
      pintarLista();
      bajarAlDetalle($('detalle-duelo'));
    });
    return fila;
  }));

  pintarDetalle(estado.duelo);
}

function celda(valor, etiqueta) {
  const caja = document.createElement('div');
  caja.className = 'd-celda';
  const numero = document.createElement('span');
  numero.className = 'd-celda__valor';
  numero.textContent = valor;
  const nombre = document.createElement('span');
  nombre.className = 'd-celda__etiqueta';
  nombre.textContent = etiqueta;
  caja.append(numero, nombre);
  return caja;
}

function pintarDetalle(duelo) {
  const detalle = $('detalle-duelo');
  const cabecera = document.createElement('div');
  cabecera.className = 'd-detalle__cabecera';

  const titulos = document.createElement('div');
  const antetitulo = document.createElement('p');
  antetitulo.className = 'd-detalle__antetitulo';
  antetitulo.textContent = duelo.amistoso ? 'Detalle del duelo amistoso' : 'Detalle del duelo';
  const titulo = document.createElement('h3');
  titulo.className = 'd-detalle__titulo';
  titulo.textContent = duelo.problema;
  titulos.append(antetitulo, titulo);

  const rival = document.createElement('div');
  rival.className = 'd-rival';
  const inicial = document.createElement('span');
  inicial.className = `d-inicial ${claseColor(duelo.rival.nick)}`;
  inicial.textContent = duelo.rival.nick.charAt(0).toUpperCase();
  inicial.setAttribute('aria-hidden', 'true');
  const nombre = document.createElement('div');
  nombre.className = 'd-rival__nombre';
  const nick = document.createElement('b');
  nick.textContent = duelo.rival.nick;
  const elo = document.createElement('span');
  elo.textContent = `${formatoNumero(duelo.rival.elo)} ELO`;
  nombre.append(nick, elo);
  rival.append(inicial, nombre);
  cabecera.append(titulos, rival);

  const cifras = document.createElement('div');
  cifras.className = 'd-detalle__cifras';
  cifras.append(
    celda(duelo.segundos === null ? '—' : duracion(duelo.segundos), 'Tu tiempo'),
    celda(duelo.mejorPorcentaje === null ? '—' : `${duelo.mejorPorcentaje} %`, 'Tests'),
    celda(String(duelo.envios), 'Envíos')
  );
  const proximamente = document.createElement('button');
  proximamente.type = 'button';
  proximamente.className = 'd-celda d-celda--proximamente';
  proximamente.setAttribute('aria-disabled', 'true');
  proximamente.dataset.seccion = 'Repasar con KODY';
  const etiquetaPronto = document.createElement('span');
  etiquetaPronto.className = 'd-celda__etiqueta';
  etiquetaPronto.textContent = 'Repasar con KODY';
  const pronto = document.createElement('small');
  pronto.textContent = 'Próximamente';
  proximamente.append(etiquetaPronto, pronto);
  cifras.append(proximamente);

  const pie = document.createElement('div');
  pie.className = 'd-detalle__pie';
  const datos = document.createElement('dl');
  [
    ['ELO antes', formatoNumero(duelo.eloAntes)],
    ['ELO después', formatoNumero(duelo.eloDespues)],
    ['Cambio', conSigno(duelo.cambio)],
  ].forEach(([etiqueta, valor]) => {
    const par = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = etiqueta;
    const dd = document.createElement('dd');
    dd.textContent = valor;
    par.append(dt, dd);
    datos.append(par);
  });
  const revancha = document.createElement('button');
  revancha.type = 'button';
  revancha.className = 'd-boton d-boton--principal';
  revancha.setAttribute('aria-disabled', 'true');
  revancha.dataset.seccion = 'La revancha';
  revancha.dataset.aviso = 'La revancha se pide al terminar el duelo';
  revancha.textContent = 'Revancha';
  pie.append(datos, revancha);

  detalle.replaceChildren(cabecera, cifras, pie);
  detalle.querySelectorAll('[data-seccion]').forEach((elemento) => {
    elemento.addEventListener('click', (evento) => {
      evento.preventDefault();
      mostrarToast(elemento.dataset.aviso ?? `${elemento.dataset.seccion} llegará en una próxima versión de KODELO`);
    });
  });
}

function iniciarPestanas() {
  document.querySelectorAll('.d-pestana').forEach((pestana) => {
    pestana.addEventListener('click', () => {
      estado.filtro = pestana.dataset.filtro;
      pintarPestanas();
      pintarLista();
    });
  });
  window.addEventListener('resize', pintarPestanas);
  document.fonts?.ready.then(pintarPestanas);
}

function avisoDeCodigo() {
  mostrarAviso('sala', { cara: 'duda', titulo: 'Ese código no existe o ha caducado', texto: 'Pídele uno nuevo a tu rival.', duraMs: 8000 });
}

function entrarEnSala(codigo, boton) {
  boton.disabled = true;
  const terminar = (conexion) => {
    boton.disabled = false;
    conexion.cerrar();
  };
  const conexion = conectarDuelo((mensaje) => {
    if (mensaje.tipo === 'bienvenida' && mensaje.situacion === 'LIBRE') {
      conexion.enviar('entrar_sala', { codigo });
    } else if (mensaje.tipo === 'error') {
      terminar(conexion);
      if (mensaje.codigo === 'SALA_NO_EXISTE') avisoDeCodigo();
      else mostrarAviso('sala', { cara: 'duda', titulo: 'No se puede entrar en la sala', texto: mensaje.mensaje, duraMs: 8000 });
    } else if (mensaje.tipo === 'duelo_no_empieza') {
      terminar(conexion);
      mostrarAviso('sala', { cara: 'mareado', titulo: 'No se ha podido empezar', texto: 'Prueba otra vez dentro de un momento.', duraMs: 8000 });
    } else if (['conexion_perdida', 'sin_conexion'].includes(mensaje.tipo)) {
      terminar(conexion);
      mostrarAviso('sala', { cara: 'mareado', titulo: 'Sin conexión', texto: 'No se ha podido entrar en la sala. Prueba otra vez.', duraMs: 8000 });
    } else {
      window.location.assign('/arena');
    }
  });
}

function iniciarSala() {
  $('boton-crear-sala').addEventListener('click', () => {
    const motivo = motivoSinPartida(estado.seleccionado);
    if (motivo) mostrarToast(motivo, 'error');
    else if (estado.seleccionado) window.location.assign(`/arena?sala=${encodeURIComponent(estado.seleccionado)}`);
  });
  $('formulario-sala').addEventListener('submit', (evento) => {
    evento.preventDefault();
    const codigo = $('codigo-sala').value.trim().toUpperCase();
    if (codigo.length !== 6) avisoDeCodigo();
    else entrarEnSala(codigo, evento.submitter ?? evento.target.querySelector('[type="submit"]'));
  });
}

function mostrarAvisoPendiente() {
  const aviso = recogerAviso();
  if (!aviso) return;
  const acciones = aviso.buscar ? [{ rotulo: 'Buscar otro', clase: 'negro', al: () => window.location.assign(`/arena?buscar=${encodeURIComponent(aviso.buscar)}`) }] : [];
  mostrarAviso('duelo', { ...aviso, acciones, duraMs: acciones.length ? null : 10_000 });
  if (aviso.cara === 'mareado') KODY.momento($('kody-titulo'), 'mareado');
}

async function cargar() {
  const [perfil, lenguajes, historial] = await Promise.all([
    api('/usuarios/yo'),
    api('/lenguajes'),
    api(`/usuarios/yo/duelos?limite=${DUELOS_CARGADOS}`),
  ]);
  estado.perfil = perfil;
  estado.lenguajes = lenguajes;
  estado.duelos = historial.duelos;
  estado.conteo = historial.conteo;
  estado.seleccionado = lenguajeInicial();
  pintarCabecera();
  pintarLenguajes();
  seleccionar(estado.seleccionado);
  pintarSemana();
  pintarConteos();
  pintarPestanas();
  pintarLista();
}

if (exigirSesion()) {
  iniciarCabecera();
  iniciarPestanas();
  iniciarSala();
  mostrarAvisoPendiente();
  cargar()
    .catch((error) => mostrarToast(error.message, 'error'))
    .finally(() => document.querySelector('.d-principal').removeAttribute('aria-busy'));
}
