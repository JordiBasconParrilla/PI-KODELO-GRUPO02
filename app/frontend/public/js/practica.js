import { api, exigirSesion } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import { iniciarCabecera } from './cabecera.js';
import { DIFICULTADES, sigla } from './lenguajes.js';
import { formatoNumero } from './formato.js';

const CLAVE_FILTRO = 'kodelo.practica.filtro';
const TODOS = '';
const MAX_TRAMOS = 12;

const $ = (id) => document.getElementById(id);

const estado = {
  datos: null,
  lenguaje: TODOS,
  estado: 'todos',
  seleccionado: null,
  detalles: new Map(),
};

function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

function dificultadDe(problema) {
  return DIFICULTADES[problema.dificultad] ?? [problema.dificultad, ''];
}

function pintarResumen() {
  const { total, resueltos, pendientes, monedasPorConseguir, monedasPorProblema } = estado.datos.resumen;
  $('valor-resueltos').textContent = `${resueltos} / ${total}`;
  $('detalle-resueltos').textContent = total ? `${Math.round((resueltos / total) * 100)} % completado` : 'Aún no hay problemas';
  $('valor-pendientes').textContent = pendientes;
  $('detalle-pendientes').textContent = pendientes ? 'Sin reloj ni rival: a tu ritmo' : '¡Lo has resuelto todo!';
  $('valor-monedas').textContent = formatoNumero(monedasPorConseguir);
  $('detalle-monedas').textContent = `${monedasPorProblema} por problema, la primera vez`;
}

function retoDelDia() {
  return estado.datos.problemas.find((p) => !p.resuelto) ?? null;
}

function pintarAvance() {
  const { problemas } = estado.datos;
  const total = problemas.length;
  const hechos = problemas.filter((p) => p.resuelto).length;
  $('texto-avance').textContent = total ? `${hechos} de ${total}` : '—';
  const contenedor = $('avance');
  if (total > MAX_TRAMOS) {
    const barra = crear('span', 'practica-avance__barra');
    const relleno = crear('span', 'practica-avance__relleno');
    relleno.style.width = `${Math.round((hechos / total) * 100)}%`;
    barra.append(relleno);
    contenedor.replaceChildren(barra);
    return;
  }
  contenedor.replaceChildren(...problemas.map((p, indice) => crear('i', indice < hechos ? 'practica-avance__tramo practica-avance__tramo--hecho' : 'practica-avance__tramo')));
}

function pintarReto() {
  const pendiente = retoDelDia();
  const titulo = $('reto-titulo');
  const detalle = $('reto-detalle');
  const enlace = $('reto-enlace');
  if (!estado.datos.problemas.length) {
    titulo.textContent = 'Sin retos todavía';
    detalle.textContent = 'El equipo de KODELO está preparando más problemas.';
    enlace.hidden = true;
    return;
  }
  if (!pendiente) {
    titulo.textContent = '¡Enhorabuena!';
    detalle.textContent = 'Has resuelto todos los problemas de práctica.';
    enlace.hidden = true;
    return;
  }
  const [texto] = dificultadDe(pendiente);
  titulo.textContent = pendiente.titulo;
  detalle.textContent = `${pendiente.lenguaje}, ${texto.toLowerCase()}, +${estado.datos.resumen.monedasPorProblema} monedas`;
  enlace.hidden = false;
  enlace.href = `/arena?practica=${pendiente.id}`;
}

function crearFiltro(valor, texto, cuenta) {
  const boton = crear('button', 'filtro');
  boton.type = 'button';
  boton.dataset.lenguaje = valor;
  boton.setAttribute('aria-pressed', String(valor === estado.lenguaje));
  boton.append(crear('span', '', texto));
  boton.addEventListener('click', () => filtrarLenguaje(valor));
  return boton;
}

function pintarFiltros() {
  const { problemas } = estado.datos;
  const lenguajes = [...new Set(problemas.map((p) => p.lenguaje))];
  $('filtros').replaceChildren(
    crearFiltro(TODOS, 'Todos', problemas.length),
    ...lenguajes.map((l) => crearFiltro(l, l, problemas.filter((p) => p.lenguaje === l).length))
  );
}

function visibles() {
  return estado.datos.problemas.filter((p) => {
    if (estado.lenguaje && p.lenguaje !== estado.lenguaje) return false;
    if (estado.estado === 'pendiente') return !p.resuelto;
    if (estado.estado === 'resuelto') return p.resuelto;
    return true;
  });
}

function crearFila(problema) {
  const boton = crear('button', 'practica-item');
  boton.type = 'button';
  boton.dataset.id = String(problema.id);
  boton.setAttribute('aria-pressed', String(problema.id === estado.seleccionado));
  if (problema.resuelto) boton.classList.add('practica-item--resuelto');

  const marca = crear('b', 'practica-item__sigla', sigla(problema.lenguaje));
  const texto = crear('span', 'practica-item__texto');
  const dificultad = crear('span', 'practica-item__dificultad', dificultadDe(problema)[0]);
  if (problema.resuelto) dificultad.append(crear('span', 'practica-item__sufijo', ', resuelto'));
  texto.append(crear('b', 'practica-item__titulo', problema.titulo), dificultad);
  const estadoFila = problema.resuelto
    ? crear('span', 'practica-item__pildora practica-item__pildora--resuelto', 'Resuelto')
    : crear('span', 'practica-item__pildora practica-item__pildora--premio', `+${estado.datos.resumen.monedasPorProblema}`);

  boton.append(marca, texto, estadoFila);
  boton.addEventListener('click', () => seleccionar(problema.id, true));
  return boton;
}

function pintarLista() {
  const lista = visibles();
  const { problemas } = estado.datos;
  $('conteo').textContent = `${lista.length} ${lista.length === 1 ? 'problema' : 'problemas'}`;
  $('problemas').replaceChildren(...lista.map(crearFila));

  const sinProblemas = !problemas.length;
  const sinResultados = !sinProblemas && !lista.length;
  $('vacio').hidden = !(sinProblemas || sinResultados);
  $('vacio').textContent = sinProblemas
    ? 'Todavía no hay problemas de práctica. Vuelve pronto: el equipo de KODELO está preparando más.'
    : 'No queda ninguno aquí. Prueba con otro lenguaje.';
  $('detalle').hidden = !lista.length;

  if (!lista.some((p) => p.id === estado.seleccionado)) {
    const reto = retoDelDia();
    estado.seleccionado = (lista.some((p) => p.id === reto?.id) ? reto.id : lista[0]?.id) ?? null;
    if (estado.seleccionado) cargarDetalle(estado.seleccionado);
  }
  marcarSeleccion();
}

function marcarSeleccion() {
  document.querySelectorAll('.practica-item').forEach((boton) => {
    boton.setAttribute('aria-pressed', String(Number(boton.dataset.id) === estado.seleccionado));
  });
}

async function cargarDetalle(id) {
  if (!estado.detalles.has(id)) {
    estado.detalles.set(id, api(`/problemas/${id}`));
  }
  try {
    const problema = await estado.detalles.get(id);
    if (estado.seleccionado === id) pintarDetalle(problema);
  } catch (error) {
    estado.detalles.delete(id);
    mostrarToast(error.message, 'error');
  }
}

function pintarDetalle(problema) {
  const resumen = estado.datos.problemas.find((p) => p.id === problema.id);
  const [texto] = dificultadDe(problema);
  const detalle = $('detalle');
  const tests = resumen?.casos ?? problema.ejemplos.length + problema.casosOcultos;
  const segundos = (resumen?.limiteTiempoMs ?? problema.limite_tiempo_ms) / 1000;

  const cabecera = crear('div', 'practica-detalle__cabecera');
  cabecera.append(crear('span', 'practica-detalle__lenguaje', problema.lenguaje), crear('span', 'practica-detalle__lenguaje', texto));

  const titulo = crear('h3', 'practica-detalle__titulo', problema.titulo);
  const enunciado = crear('p', 'practica-detalle__enunciado', problema.enunciado);

  const ejemplos = crear('div', 'practica-detalle__ejemplos');
  problema.ejemplos.forEach((ejemplo) => {
    const caja = crear('div', 'practica-detalle__ejemplo');
    const entrada = crear('div', 'practica-detalle__campo');
    entrada.append(crear('span', 'practica-detalle__etiqueta', 'Entrada'), crear('pre', '', ejemplo.entrada));
    const salida = crear('div', 'practica-detalle__campo');
    salida.append(crear('span', 'practica-detalle__etiqueta', 'Salida'), crear('pre', '', ejemplo.salida_esperada));
    caja.append(entrada, salida);
    ejemplos.append(caja);
  });

  const datos = crear('div', 'practica-detalle__datos');
  datos.append(
    crear('span', 'dato', `${tests} ${tests === 1 ? 'test' : 'tests'}`),
    crear('span', 'dato', `${segundos} s por test`)
  );

  const pie = crear('div', 'practica-detalle__pie');
  const dato = crear('div', 'practica-detalle__dato');
  dato.append(
    crear('span', 'practica-detalle__etiqueta', resumen?.resuelto ? 'Estado' : 'Recompensa'),
    crear('span', 'practica-detalle__valor', resumen?.resuelto ? 'Resuelto' : `${estado.datos.resumen.monedasPorProblema} monedas`)
  );
  const enlace = crear('a', 'd-boton d-boton--principal practica-detalle__boton', resumen?.resuelto ? 'Repetir' : 'Practicar');
  enlace.href = `/arena?practica=${problema.id}`;
  enlace.setAttribute('aria-label', `${resumen?.resuelto ? 'Repetir' : 'Practicar'} «${problema.titulo}»`);
  pie.append(dato, enlace);

  detalle.replaceChildren(cabecera, titulo, enunciado, ejemplos, datos, pie);
}

function seleccionar(id, desplazar) {
  estado.seleccionado = id;
  marcarSeleccion();
  cargarDetalle(id);
  if (desplazar && window.matchMedia('(max-width: 1099px)').matches) {
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('detalle').scrollIntoView({ behavior: reducir ? 'auto' : 'smooth', block: 'start' });
  }
}

function filtrarLenguaje(valor) {
  estado.lenguaje = valor;
  try {
    localStorage.setItem(CLAVE_FILTRO, valor);
  } catch {}
  document.querySelectorAll('.filtro').forEach((boton) => {
    boton.setAttribute('aria-pressed', String(boton.dataset.lenguaje === valor));
  });
  estado.seleccionado = null;
  pintarLista();
}

function moverIndicador() {
  const boton = document.querySelector(`.practica-pestanas .d-pestana[data-estado="${estado.estado}"]`);
  const activa = document.querySelector('.practica-pestanas .d-pestanas__activa');
  if (!boton || !activa) return;
  activa.style.width = `${boton.offsetWidth}px`;
  activa.style.transform = `translateX(${boton.offsetLeft}px)`;
}

function filtrarEstado(valor) {
  estado.estado = valor;
  document.querySelectorAll('.practica-pestanas .d-pestana').forEach((boton) => {
    boton.setAttribute('aria-pressed', String(boton.dataset.estado === valor));
  });
  moverIndicador();
  if (!estado.datos) return;
  estado.seleccionado = null;
  pintarLista();
}

function lenguajeGuardado() {
  try {
    const guardado = localStorage.getItem(CLAVE_FILTRO) ?? TODOS;
    return estado.datos.problemas.some((p) => p.lenguaje === guardado) ? guardado : TODOS;
  } catch {
    return TODOS;
  }
}

function iniciarPestanas() {
  document.querySelectorAll('.practica-pestanas .d-pestana').forEach((boton) => {
    boton.addEventListener('click', () => filtrarEstado(boton.dataset.estado));
  });
  window.addEventListener('resize', moverIndicador);
  document.fonts?.ready.then(moverIndicador);
}

async function cargar() {
  const datos = await api('/practica');
  estado.datos = datos;
  estado.lenguaje = lenguajeGuardado();
  pintarResumen();
  pintarAvance();
  pintarReto();
  pintarFiltros();
  filtrarLenguaje(estado.lenguaje);
}

if (exigirSesion()) {
  iniciarCabecera();
  iniciarPestanas();
  cargar()
    .catch((error) => mostrarToast(error.message, 'error'))
    .finally(() => document.querySelector('.d-principal').removeAttribute('aria-busy'));
}
