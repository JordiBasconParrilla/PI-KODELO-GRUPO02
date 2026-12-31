import { api } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import {
  $, h, prepararAdmin, numero, pintarError, prepararPestanas, normalizar,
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

function nombreLenguaje(id) {
  return estado.lenguajes.find((l) => l.id === id)?.nombre ?? '';
}

function chipVigente(activo) {
  return h('span', { clase: `ap-chip ${activo ? 'ap-chip--ok' : 'at-chip--retirado'}` }, activo ? 'Activo' : 'Desactivado');
}

function filasFiltradas() {
  const texto = normalizar(estado.texto.trim());
  return estado.problemas.filter((p) =>
    (!texto || normalizar(p.titulo).includes(texto))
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
      clase: 'ap-fila at-fila',
      type: 'button',
      'aria-pressed': String(!estado.nuevo && estado.seleccionado?.id === problema.id),
      alClick: () => seleccionar(problema),
    },
      h('span', { clase: 'ap-fila__inicial', 'aria-hidden': 'true' }, siglas(problema.lenguaje)),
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

function campoTexto(etiqueta, { multilinea = false, contadorMaximo, ...atributos }) {
  const contador = h('span', { clase: 'ap-contador' }, `${(atributos.value ?? '').length} / ${contadorMaximo}`);
  const entrada = multilinea ? h('textarea', { ...atributos, rows: '5' }) : h('input', atributos);
  entrada.value = atributos.value ?? '';
  entrada.addEventListener('input', () => { contador.textContent = `${entrada.value.length} / ${contadorMaximo}`; });
  return h('label', { clase: 'ap-campo' }, h('span', { clase: 'ap-etiqueta' }, etiqueta), entrada, contador);
}

function pintarCasos(contenedor, error) {
  const bloques = estado.casos.map((caso, indice) => {
    const entrada = h('textarea', { clase: 'at-codigo', name: `entrada-${indice}`, rows: '3', spellcheck: 'false', maxlength: '10000', 'aria-label': `Entrada del caso ${indice + 1}` });
    entrada.value = caso.entrada;
    entrada.addEventListener('input', () => { caso.entrada = entrada.value; });
    const salida = h('textarea', { clase: 'at-codigo', name: `salida-${indice}`, rows: '3', spellcheck: 'false', maxlength: '10000', 'aria-label': `Salida del caso ${indice + 1}` });
    salida.value = caso.salida;
    salida.addEventListener('input', () => { caso.salida = salida.value; });
    const visibilidad = h('button', {
      clase: `at-visibilidad ${caso.oculto ? 'at-visibilidad--oculto' : ''}`,
      type: 'button',
      'aria-pressed': String(!caso.oculto),
      alClick: () => {
        caso.oculto = !caso.oculto;
        pintarCasos(contenedor, error);
      },
    }, caso.oculto ? 'Oculto' : 'Visible');
    const quitar = h('button', {
      clase: 'at-quitar',
      type: 'button',
      'aria-label': `Quitar el caso ${indice + 1}`,
      title: 'Quitar caso',
      disabled: estado.casos.length === 1,
      alClick: () => {
        estado.casos.splice(indice, 1);
        pintarCasos(contenedor, error);
      },
    }, '×');
    return h('div', { clase: 'at-caso' },
      h('div', { clase: 'at-caso__cabecera' }, h('span', { clase: 'at-caso__numero' }, `Caso ${indice + 1}`), visibilidad, quitar),
      h('div', { clase: 'at-caso__campos' },
        h('label', { clase: 'ap-campo' }, h('span', { clase: 'ap-etiqueta' }, 'Entrada'), entrada),
        h('label', { clase: 'ap-campo' }, h('span', { clase: 'ap-etiqueta' }, 'Salida'), salida)));
  });
  contenedor.replaceChildren(...bloques);
}

function pintarFormulario(detalle) {
  const error = h('p', { clase: 'ap-error', role: 'alert' });
  const titulo = campoTexto('Título', { name: 'titulo', maxlength: '120', autocomplete: 'off', contadorMaximo: 120, value: detalle?.titulo ?? '' });
  const lenguajes = grupoOpciones('lenguaje', 'Lenguaje', estado.lenguajes.map((l) => [l.id, l.nombre]), detalle?.lenguaje_id ?? estado.lenguaje ?? estado.lenguajes[0]?.id);
  const dificultad = grupoOpciones('dificultad', 'Dificultad', DIFICULTADES, detalle?.dificultad ?? 'FACIL');
  const tiempo = h('input', { name: 'tiempo', type: 'number', min: '100', max: '10000', step: '100', inputmode: 'numeric', value: String(detalle?.limite_tiempo_ms ?? 2000) });
  const memoria = h('input', { name: 'memoria', type: 'number', min: '16', max: '1024', step: '16', inputmode: 'numeric', value: String(detalle?.limite_memoria_mb ?? 256) });
  const enunciado = campoTexto('Enunciado', { name: 'enunciado', maxlength: '5000', multilinea: true, contadorMaximo: 5000, value: detalle?.enunciado ?? '' });
  const activo = h('input', { type: 'checkbox', name: 'activo' });
  activo.checked = detalle?.activo ?? true;
  const casosContenedor = h('div', { clase: 'at-casos' });
  const anadir = h('button', {
    clase: 'ap-accion',
    type: 'button',
    alClick: () => {
      estado.casos.push({ entrada: '', salida: '', oculto: true });
      pintarCasos(casosContenedor, error);
      casosContenedor.querySelector('.at-caso:last-child textarea')?.focus();
    },
  }, 'Añadir caso');
  const boton = h('button', { clase: 'ap-boton', type: 'submit' }, detalle ? 'Guardar' : 'Crear problema');
  const acciones = h('div', { clase: 'at-acciones' });
  if (detalle) {
    acciones.append(h('button', { clase: 'ap-accion ap-accion--peligro', type: 'button', alClick: () => pedirEliminar(detalle, acciones, error) }, 'Eliminar'));
  }
  acciones.append(h('label', { clase: 'at-toggle' }, activo, h('span', { clase: 'at-toggle__pista', 'aria-hidden': 'true' }), h('span', {}, 'En la Arena')), boton);

  pintarCasos(casosContenedor, error);

  const formulario = h('form', {
    clase: 'at-form',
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
    titulo,
    lenguajes,
    h('div', { clase: 'at-fila-campos' },
      dificultad,
      h('label', { clase: 'ap-campo' }, h('span', { clase: 'ap-etiqueta' }, 'Tiempo máx. (ms)'), tiempo),
      h('label', { clase: 'ap-campo' }, h('span', { clase: 'ap-etiqueta' }, 'Memoria (MB)'), memoria)),
    enunciado,
    h('div', { clase: 'at-casos__cabecera' }, h('h3', { clase: 'at-casos__titulo' }, 'Casos de prueba'), anadir),
    h('p', { clase: 'ap-aviso' }, 'Los casos visibles se muestran como ejemplo al jugador. Los ocultos solo los usa el juez al corregir.'),
    casosContenedor,
    error,
    acciones
  );
  return formulario;
}

function pintarDetalle(detalle) {
  const contenedor = $('detalle');
  if (!detalle && !estado.nuevo) {
    contenedor.replaceChildren(h('p', { clase: 'ap-vacio' }, 'Elige un problema de la lista o crea uno nuevo.'));
    return;
  }
  const cabecera = h('header', { clase: 'ap-detalle__cabecera' },
    h('div', {}, h('h3', { clase: 'ap-detalle__nombre' }, detalle ? 'Editar problema' : 'Nuevo problema')),
    detalle ? h('span', { clase: 'ap-detalle__dato' }, `${numero(detalle.duelos ?? 0)} ${detalle.duelos === 1 ? 'duelo' : 'duelos'}`) : null
  );
  contenedor.replaceChildren(cabecera, pintarFormulario(detalle));
}

function pedirEliminar(detalle, acciones, error) {
  const mensaje = detalle.duelos > 0
    ? `Ya se ha jugado en ${detalle.duelos === 1 ? '1 duelo' : `${detalle.duelos} duelos`}, así que no se puede borrar sin romper el historial. Desactívalo en su lugar.`
    : 'Se borrarán también sus casos de prueba. Esta acción no se puede deshacer.';
  acciones.replaceChildren(
    h('p', { clase: 'at-confirmar' }, mensaje),
    h('button', { clase: 'ap-accion', type: 'button', alClick: () => seleccionarId(detalle.id) }, 'Cancelar'),
    h('button', { clase: 'ap-boton ap-boton--peligro', type: 'button', alClick: () => eliminar(detalle, error) }, 'Eliminar')
  );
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

async function seleccionarId(id) {
  const problema = estado.problemas.find((p) => p.id === id);
  if (problema) {
    seleccionar(problema);
  }
}

async function seleccionar(problema) {
  estado.seleccionado = problema;
  estado.nuevo = false;
  pintarLista();
  $('detalle').replaceChildren(h('p', { clase: 'ap-vacio' }, 'Cargando problema…'));
  try {
    const detalle = await api(`/admin/problemas/${problema.id}`);
    estado.casos = detalle.casos.map((c) => ({ entrada: c.entrada, salida: c.salida_esperada, oculto: c.oculto }));
    pintarDetalle(detalle);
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
}

async function cargar(idSeleccionar) {
  try {
    const datos = await api('/admin/problemas');
    estado.problemas = datos.problemas;
    $('estadisticas').replaceChildren(...[
      ['Activos en la Arena', datos.resumen.activos],
      ['Desactivados', datos.resumen.desactivados],
      ['Casos de prueba', datos.resumen.casos],
      ['Duelos jugados', datos.resumen.duelos],
    ].map(([etiqueta, valor]) => h('div', {}, h('p', { clase: 'd-tarjeta-oscura__titulo' }, etiqueta), h('p', { clase: 'd-cifra__valor' }, numero(valor)))));
    pintarLista();
    const buscado = idSeleccionar ?? estado.seleccionado?.id;
    const problema = buscado ? estado.problemas.find((p) => p.id === buscado) : null;
    if (problema) {
      await seleccionar(problema);
    } else if (!estado.nuevo) {
      estado.seleccionado = null;
      pintarDetalle(null);
    }
  } catch (error) {
    pintarError($('tabla'), error.message, () => cargar());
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
