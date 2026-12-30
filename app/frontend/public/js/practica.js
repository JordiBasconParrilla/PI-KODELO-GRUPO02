import { api, exigirSesion } from './api.js';
import { mostrarToast, pintarMonedero } from './barra-lateral.js';
import { iniciarCabecera } from './cabecera.js';
import { DIFICULTADES, sigla } from './lenguajes.js';
import { formatoNumero } from './formato.js';

const CLAVE_FILTRO = 'kodelo.practica.filtro';
const TODOS = '';

const $ = (id) => document.getElementById(id);

const estado = {
  datos: null,
  filtro: TODOS,
};

function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

function pintarResumen() {
  const { total, resueltos, pendientes, monedasPorConseguir, monedasPorProblema } = estado.datos.resumen;
  $('valor-resueltos').textContent = `${resueltos} / ${total}`;
  $('detalle-resueltos').textContent = total ? `${Math.round((resueltos / total) * 100)}% completado` : 'Aún no hay problemas';
  $('valor-pendientes').textContent = pendientes;
  $('detalle-pendientes').textContent = pendientes ? 'Sin reloj ni rival: a tu ritmo' : '¡Lo has resuelto todo!';
  $('valor-monedas').textContent = formatoNumero(monedasPorConseguir);
  $('detalle-monedas').textContent = `${monedasPorProblema} por problema, la primera vez`;
}

function crearFiltro(valor, texto, cuenta) {
  const boton = crear('button', 'filtro');
  boton.type = 'button';
  boton.dataset.filtro = valor;
  boton.setAttribute('aria-pressed', String(valor === estado.filtro));
  boton.append(crear('span', '', texto), crear('span', 'filtro__cuenta', String(cuenta)));
  boton.addEventListener('click', () => filtrar(valor));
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

function crearTarjeta(problema, monedasPorProblema) {
  const tarjeta = crear('article', `problema-practica${problema.resuelto ? ' problema-practica--resuelto' : ''}`);

  const cabecera = crear('div', 'problema-practica__cabecera');
  const [texto, clase] = DIFICULTADES[problema.dificultad] ?? [problema.dificultad, ''];
  cabecera.append(crear('span', `dificultad ${clase}`, texto));
  if (problema.resuelto) {
    const marca = crear('span', 'resuelto', '✓ Resuelto');
    marca.title = `Resuelto el ${new Date(problema.resueltoEl.replace(' ', 'T')).toLocaleDateString('es-ES')}`;
    cabecera.append(marca);
  }

  const titulo = crear('h2', 'problema-practica__titulo', problema.titulo);

  const datos = crear('div', 'problema-practica__datos');
  datos.append(
    crear('span', 'dato', `${problema.casos} ${problema.casos === 1 ? 'test' : 'tests'}`),
    crear('span', 'dato', `${problema.limiteTiempoMs / 1000} s por test`)
  );

  const pie = crear('div', 'problema-practica__pie');
  const marcaLenguaje = crear('span', 'sigla-chip', sigla(problema.lenguaje));
  marcaLenguaje.title = problema.lenguaje;
  const recompensa = crear('span', 'problema-practica__recompensa', problema.resuelto ? '' : `+${monedasPorProblema} monedas`);
  const enlace = crear('a', `boton ${problema.resuelto ? 'boton--secundario' : 'boton--principal'} problema-practica__boton`, problema.resuelto ? 'Repetir' : 'Practicar');
  enlace.href = `/arena?practica=${problema.id}`;
  enlace.setAttribute('aria-label', `${problema.resuelto ? 'Repetir' : 'Practicar'} «${problema.titulo}»`);
  pie.append(marcaLenguaje, recompensa, enlace);

  tarjeta.append(cabecera, titulo, datos, pie);
  return tarjeta;
}

function pintarProblemas() {
  const { problemas, resumen } = estado.datos;
  const visibles = estado.filtro ? problemas.filter((p) => p.lenguaje === estado.filtro) : problemas;
  $('problemas').replaceChildren(...visibles.map((p) => crearTarjeta(p, resumen.monedasPorProblema)));
  $('vacio').hidden = visibles.length > 0;
  $('vacio').textContent = problemas.length
    ? `No hay problemas de ${estado.filtro} para practicar todavía.`
    : 'Todavía no hay problemas de práctica. Vuelve pronto: el equipo de KODELO está preparando más.';
}

function filtrar(valor) {
  estado.filtro = valor;
  try {
    localStorage.setItem(CLAVE_FILTRO, valor);
  } catch {}
  document.querySelectorAll('.filtro').forEach((boton) => {
    boton.setAttribute('aria-pressed', String(boton.dataset.filtro === valor));
  });
  pintarProblemas();
}

function filtroGuardado() {
  try {
    const guardado = localStorage.getItem(CLAVE_FILTRO) ?? TODOS;
    return estado.datos.problemas.some((p) => p.lenguaje === guardado) ? guardado : TODOS;
  } catch {
    return TODOS;
  }
}

async function cargar() {
  const [perfil, datos] = await Promise.all([api('/usuarios/yo'), api('/practica')]);
  estado.datos = datos;
  estado.filtro = filtroGuardado();
  pintarMonedero($('monedas'), perfil);
  $('avatar').textContent = perfil.nick.charAt(0).toUpperCase();
  $('avatar').title = perfil.nick;
  pintarResumen();
  pintarFiltros();
  pintarProblemas();
}

if (exigirSesion()) {
  iniciarCabecera();
  cargar()
    .catch((error) => mostrarToast(error.message, 'error'))
    .finally(() => document.querySelector('.contenido').removeAttribute('aria-busy'));
}
