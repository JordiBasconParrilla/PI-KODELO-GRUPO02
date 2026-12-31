import { api } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import {
  $, bajarAlDetalle, h, prepararAdmin, numero, pintarError, prepararPestanas, normalizar,
} from './admin-comun.js';

const sesion = prepararAdmin(['ADMIN']);

const DIFICULTADES = [['FACIL', 'Fácil'], ['MEDIA', 'Media'], ['DIFICIL', 'Difícil']];
const ETIQUETA_DIFICULTAD = Object.fromEntries(DIFICULTADES);
const SIGLAS = { python: 'PY', javascript: 'JS', java: 'JAVA', sql: 'SQL', php: 'PHP' };
const MAXIMO_CASOS = 20;

const estado = {
  problemas: [],
  lenguajes: [],
  lenguaje: '',
  activo: '',
  texto: '',
  seleccionado: null,
  nuevo: false,
  casos: [],
};

function siglas(nombre) {
  return SIGLAS[nombre.toLowerCase()] ?? nombre.slice(0, 2).toUpperCase();
}

function chipVigente(activo) {
  return h('span', { clase: `ap-chip${activo ? ' ap-chip--ok' : ''}` }, activo ? 'Activo' : 'Desactivado');
}

function filasFiltradas() {
  const texto = normalizar(estado.texto.trim());
  return estado.problemas.filter((p) =>
    (!texto || normalizar(`${p.titulo} ${ETIQUETA_DIFICULTAD[p.dificultad]}`).includes(texto))
    && (!estado.lenguaje || String(p.lenguaje_id) === estado.lenguaje)
    && (!estado.activo || String(Number(p.activo)) === estado.activo)
  );
}

function pintarLista() {
  const visibles = filasFiltradas();
  $('conteo').textContent = `${visibles.length} ${visibles.length === 1 ? 'problema' : 'problemas'}`;
  if (!visibles.length) {
    $('tabla').replaceChildren(h('p', { clase: 'ap-vacio' }, 'No hay ningún problema con esos filtros.'));
    return;
  }
  $('tabla').replaceChildren(...visibles.map((problema) => {
    const casos = problema.visibles + problema.ocultos;
    return h('button', {
      clase: 'ap-fila ap-fila--problema',
      type: 'button',
      'aria-pressed': String(!estado.nuevo && estado.seleccionado?.id === problema.id),
      alClick: () => seleccionar(problema).then(() => bajarAlDetalle($('detalle'))),
    },
      h('span', { clase: 'ap-siglas', 'aria-hidden': 'true' }, siglas(problema.lenguaje)),
      h('span', { clase: 'ap-fila__texto' },
        h('span', { clase: 'ap-fila__nombre' }, problema.titulo),
        h('span', { clase: 'ap-fila__dato' }, `${ETIQUETA_DIFICULTAD[problema.dificultad]}, ${casos} ${casos === 1 ? 'caso' : 'casos'}`)),
      chipVigente(problema.activo)
    );
  }));
}

function grupoOpciones(nombre, titulo, opciones, marcado) {
  return h('fieldset', { clase: 'ap-opciones' },
    h('legend', {}, titulo),
    opciones.map(([valor, texto]) =>
      h('label', { clase: 'ap-opcion' },
        h('input', { type: 'radio', name: nombre, value: String(valor), checked: String(valor) === String(marcado) }),
        h('span', {}, texto))));
}

function campo(etiqueta, entrada) {
  return h('label', { clase: 'ap-campo' }, h('span', { clase: 'ap-etiqueta' }, etiqueta), entrada);
}

function areaCaso(caso, clave, etiqueta, indice) {
  const area = h('textarea', { spellcheck: 'false', maxlength: '10000', 'aria-label': `${etiqueta} del caso ${indice + 1}` });
  area.value = caso[clave];
  area.addEventListener('input', () => { caso[clave] = area.value; });
  return campo(etiqueta, area);
}

function pintarCasos(contenedor, anadir) {
  anadir.disabled = estado.casos.length >= MAXIMO_CASOS;
  contenedor.replaceChildren(...estado.casos.map((caso, indice) => {
    const visible = h('button', {
      clase: 'ap-caso__visible',
      type: 'button',
      'aria-pressed': String(!caso.oculto),
      title: 'Los visibles se enseñan al jugador; los ocultos solo los usa el juez',
      alClick: () => {
        caso.oculto = !caso.oculto;
        visible.setAttribute('aria-pressed', String(!caso.oculto));
        visible.textContent = caso.oculto ? 'Oculto' : 'Visible';
      },
    }, caso.oculto ? 'Oculto' : 'Visible');
    const quitar = h('button', {
      clase: 'ap-caso__quitar',
      type: 'button',
      'aria-label': `Quitar el caso ${indice + 1}`,
      disabled: estado.casos.length === 1,
      alClick: () => {
        estado.casos.splice(indice, 1);
        pintarCasos(contenedor, anadir);
      },
    }, '✕');
    return h('div', { clase: 'ap-caso' },
      h('div', { clase: 'ap-caso__cabecera' }, h('span', { clase: 'ap-caso__numero' }, `Caso ${indice + 1}`), visible, quitar),
      h('div', { clase: 'ap-caso__campos' }, areaCaso(caso, 'entrada', 'Entrada', indice), areaCaso(caso, 'salida', 'Salida', indice)));
  }));
}

function pintarFormulario(detalle) {
  const error = h('p', { clase: 'ap-error', role: 'alert' });
  const titulo = h('input', { name: 'titulo', maxlength: '120', autocomplete: 'off', placeholder: 'Nombre del reto', value: detalle?.titulo ?? '' });
  const tiempo = h('input', { name: 'tiempo', type: 'number', min: '100', max: '10000', step: '100', inputmode: 'numeric', value: String(detalle?.limite_tiempo_ms ?? 2000) });
  const memoria = h('input', { name: 'memoria', type: 'number', min: '16', max: '1024', step: '16', inputmode: 'numeric', value: String(detalle?.limite_memoria_mb ?? 256) });
  const enunciado = h('textarea', { clase: 'ap-campo__alto', name: 'enunciado', maxlength: '5000', placeholder: 'Qué se recibe y qué hay que escribir' });
  enunciado.value = detalle?.enunciado ?? '';
  const activo = h('input', { type: 'checkbox', name: 'activo' });
  activo.checked = detalle?.activo ?? true;
  const casos = h('div', { clase: 'ap-casos__lista' });
  const anadir = h('button', {
    clase: 'ap-boton ap-boton--gris',
    type: 'button',
    alClick: () => {
      estado.casos.push({ entrada: '', salida: '', oculto: true });
      pintarCasos(casos, anadir);
      casos.querySelector('.ap-caso:last-child textarea').focus();
    },
  }, 'Añadir caso');
  const boton = h('button', { clase: 'ap-boton', type: 'submit' }, detalle ? 'Guardar' : 'Crear problema');
  const pie = h('div', { clase: 'ap-pie' },
    h('label', { clase: 'ap-interruptor' }, activo, h('span', { 'aria-hidden': 'true' }), 'En la Arena'),
    h('div', { clase: 'ap-pie__botones' },
      detalle ? h('button', { clase: 'ap-boton ap-boton--texto ap-boton--eliminar', type: 'button', alClick: () => pedirEliminar(detalle, pie, error) }, 'Eliminar') : null,
      boton));
  pintarCasos(casos, anadir);

  const formulario = h('form', {
    clase: 'ap-form',
    novalidate: true,
    alSubmit: async (evento) => {
      evento.preventDefault();
      error.textContent = '';
      boton.disabled = true;
      try {
        await guardar(formulario, detalle);
      } catch (fallo) {
        error.textContent = fallo.message;
        boton.disabled = false;
      }
    },
  },
    campo('Título', titulo),
    grupoOpciones('lenguaje', 'Lenguaje', estado.lenguajes.map((l) => [l.id, l.nombre]), detalle?.lenguaje_id ?? (estado.lenguaje || estado.lenguajes[0]?.id)),
    h('div', { clase: 'ap-limites' },
      grupoOpciones('dificultad', 'Dificultad', DIFICULTADES, detalle?.dificultad ?? 'FACIL'),
      campo('Tiempo máx. (ms)', tiempo),
      campo('Memoria (MB)', memoria)),
    campo('Enunciado', enunciado),
    h('section', { clase: 'ap-casos', 'aria-label': 'Casos de prueba' },
      h('div', { clase: 'ap-casos__cabecera' }, h('h4', { clase: 'ap-casos__titulo' }, 'Casos de prueba'), anadir),
      casos),
    error,
    pie);
  return formulario;
}

function pintarDetalle(detalle) {
  if (!detalle && !estado.nuevo) {
    $('detalle').replaceChildren(h('p', { clase: 'ap-vacio' }, 'Elige un problema de la lista o crea uno nuevo.'));
    return;
  }
  $('detalle').replaceChildren(
    h('header', { clase: 'ap-detalle__cabecera' },
      h('div', {}, h('h3', { clase: 'ap-detalle__nombre ap-detalle__nombre--editor' }, detalle ? 'Editar problema' : 'Nuevo problema')),
      detalle ? h('span', { clase: 'ap-detalle__aparte' }, `${numero(detalle.duelos)} ${detalle.duelos === 1 ? 'duelo' : 'duelos'}`) : null),
    pintarFormulario(detalle));
}

function pedirEliminar(detalle, pie, error) {
  if (detalle.duelos > 0) {
    error.textContent = `Ya se ha jugado en ${detalle.duelos === 1 ? '1 duelo' : `${detalle.duelos} duelos`}, así que no se puede borrar sin romper el historial. Desactívalo en su lugar.`;
    return;
  }
  pie.replaceChildren(
    h('p', { clase: 'ap-pie__pregunta' }, `¿Eliminar «${detalle.titulo}»? Se borrarán también sus casos de prueba. Esta acción no se puede deshacer.`),
    h('div', { clase: 'ap-pie__botones' },
      h('button', { clase: 'ap-boton ap-boton--texto', type: 'button', alClick: () => seleccionar(estado.seleccionado) }, 'Cancelar'),
      h('button', { clase: 'ap-boton ap-boton--peligro', type: 'button', alClick: () => eliminar(detalle, error) }, 'Eliminar')));
}

async function guardar(formulario, detalle) {
  const datos = {
    titulo: formulario.titulo.value,
    lenguajeId: Number(formulario.lenguaje.value),
    dificultad: formulario.dificultad.value,
    limiteTiempoMs: Number(formulario.tiempo.value),
    limiteMemoriaMb: Number(formulario.memoria.value),
    enunciado: formulario.enunciado.value,
    activo: formulario.activo.checked,
    casos: estado.casos,
  };
  if (detalle) {
    await api(`/admin/problemas/${detalle.id}`, { metodo: 'PUT', datos });
    mostrarToast(`«${datos.titulo.trim()}» actualizado`, 'ok');
    await cargar(detalle.id);
  } else {
    const creado = await api('/admin/problemas', { metodo: 'POST', datos });
    mostrarToast(`«${datos.titulo.trim()}» creado`, 'ok');
    await cargar(creado?.id);
  }
}

async function eliminar(detalle, error) {
  try {
    await api(`/admin/problemas/${detalle.id}`, { metodo: 'DELETE' });
    mostrarToast(`«${detalle.titulo}» eliminado`, 'ok');
    estado.seleccionado = null;
    estado.nuevo = false;
    await cargar();
  } catch (fallo) {
    error.textContent = fallo.message;
  }
}

async function seleccionar(problema) {
  estado.seleccionado = problema;
  estado.nuevo = false;
  pintarLista();
  $('detalle').replaceChildren(h('p', { clase: 'ap-vacio' }, 'Cargando problema…'));
  try {
    const detalle = await api(`/admin/problemas/${problema.id}`);
    if (estado.seleccionado?.id === problema.id) {
      estado.casos = detalle.casos.map((c) => ({ entrada: c.entrada, salida: c.salida_esperada, oculto: c.oculto }));
      pintarDetalle({ ...detalle, duelos: problema.duelos });
    }
  } catch (fallo) {
    mostrarToast(fallo.message, 'error');
    pintarDetalle(null);
  }
}

function abrirNuevo() {
  estado.nuevo = true;
  estado.seleccionado = null;
  estado.casos = [{ entrada: '', salida: '', oculto: false }, { entrada: '', salida: '', oculto: true }];
  pintarLista();
  pintarDetalle(null);
  $('detalle').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  $('detalle').querySelector('input').focus({ preventScroll: true });
}

async function cargar(idSeleccionar) {
  try {
    const datos = await api('/admin/problemas');
    estado.problemas = datos.problemas;
    $('estadisticas').replaceChildren(...[
      ['Activos', datos.resumen.activos],
      ['Desactivados', datos.resumen.desactivados],
      ['Casos de prueba', datos.resumen.casos],
      ['Duelos jugados', datos.resumen.duelos],
    ].map(([etiqueta, valor]) => h('div', {}, h('p', { clase: 'd-tarjeta-oscura__titulo' }, etiqueta), h('p', { clase: 'd-cifra__valor' }, numero(valor)))));
    pintarLista();
    const buscado = idSeleccionar ?? estado.seleccionado?.id;
    const problema = estado.problemas.find((p) => p.id === buscado) ?? (estado.nuevo ? null : estado.problemas[0]);
    if (problema) {
      await seleccionar(problema);
    } else if (!estado.nuevo) {
      estado.seleccionado = null;
      pintarDetalle(null);
    }
  } catch (error) {
    pintarError($('tabla'), error.message, () => cargar());
  } finally {
    document.querySelector('main').setAttribute('aria-busy', 'false');
  }
}

async function cargarLenguajes() {
  try {
    estado.lenguajes = await api('/lenguajes');
    $('filtro-lenguaje').append(...estado.lenguajes.map((l) =>
      h('button', { clase: 'ap-pildora', type: 'button', 'data-valor': String(l.id), 'aria-pressed': 'false' }, l.nombre)));
    prepararPestanas($('filtro-lenguaje'), (valor) => { estado.lenguaje = valor; pintarLista(); });
  } catch {
    mostrarToast('No se han podido cargar los lenguajes', 'error');
  }
}

if (sesion) {
  prepararPestanas($('filtro-estado'), (valor) => { estado.activo = valor; pintarLista(); });
  $('buscar').addEventListener('input', (evento) => { estado.texto = evento.target.value; pintarLista(); });
  $('boton-nuevo').addEventListener('click', abrirNuevo);
  cargarLenguajes().then(() => cargar());
}
