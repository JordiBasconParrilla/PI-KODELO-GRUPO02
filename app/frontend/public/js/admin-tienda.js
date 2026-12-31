import { api } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import {
  $, h, icono, prepararAdmin, numero, pintarError, prepararPestanas, prepararCierreDialogos,
  prepararContadores, normalizar,
} from './admin-comun.js';

const sesion = prepararAdmin(['ADMIN']);

const TIPOS = [['AVATAR', 'Avatar'], ['MARCO', 'Marco'], ['TEMA_EDITOR', 'Tema'], ['FONDO', 'Fondo']];
const RAREZAS = [['COMUN', 'Común'], ['RARO', 'Raro'], ['EPICO', 'Épico'], ['LEGENDARIO', 'Legendario']];
const IMAGENES = [
  ['kody-clasico', 'KODY clásico'],
  ['kody-neon', 'KODY neón'],
  ['marco-indigo', 'Marco índigo'],
  ['marco-dorado', 'Marco dorado'],
  ['marco-halloween', 'Marco Halloween'],
  ['tema-medianoche', 'Tema medianoche'],
  ['tema-retro', 'Tema retro'],
  ['fondo-cuadricula', 'Fondo cuadrícula'],
  ['fondo-constelacion', 'Fondo constelación'],
];

const etiquetaTipo = Object.fromEntries(TIPOS);
const etiquetaRareza = Object.fromEntries(RAREZAS);

const estado = { items: [], tipo: '', venta: '', texto: '', seleccionado: null, nuevo: false, resumen: null };

function miniatura(imagen, tamano = 44) {
  if (!imagen) {
    return h('span', { clase: 'at-miniatura at-miniatura--vacia', 'aria-hidden': 'true' }, '?');
  }
  return h('img', { clase: 'at-miniatura', src: `/${imagen}`, width: tamano, height: tamano, alt: '' });
}

function precioTexto(valor) {
  return valor === 0 ? 'Gratis' : numero(valor);
}

function chipVenta(activo) {
  return h('span', { clase: `ap-chip ${activo ? 'ap-chip--ok' : 'at-chip--retirado'}` }, activo ? 'A la venta' : 'Retirado');
}

function filasFiltradas() {
  const texto = normalizar(estado.texto.trim());
  return estado.items.filter((item) =>
    (!texto || normalizar(`${item.nombre} ${item.descripcion ?? ''}`).includes(texto))
    && (!estado.tipo || item.tipo === estado.tipo)
    && (!estado.venta || String(Number(item.activo)) === estado.venta)
  );
}

function pintarLista() {
  const visibles = filasFiltradas();
  $('conteo').textContent = `${visibles.length} ${visibles.length === 1 ? 'producto' : 'productos'}`;
  if (!visibles.length) {
    $('tabla').replaceChildren(h('p', { clase: 'ap-vacio' }, 'No hay ningún producto con esos filtros.'));
    return;
  }
  $('tabla').replaceChildren(...visibles.map((item) =>
    h('button', {
      clase: 'ap-fila at-fila',
      type: 'button',
      'aria-pressed': String(!estado.nuevo && estado.seleccionado?.id === item.id),
      alClick: () => seleccionar(item),
    },
      miniatura(item.imagen),
      h('span', { clase: 'ap-fila__texto' },
        h('span', { clase: 'ap-fila__nombre' }, item.nombre),
        h('span', { clase: 'ap-fila__dato' }, `${etiquetaTipo[item.tipo]}, ${etiquetaRareza[item.rareza].toLowerCase()}`)),
      chipVenta(item.activo),
      h('span', { clase: 'at-precio' }, precioTexto(item.precio))
    )
  ));
}

function grupoOpciones(nombre, titulo, opciones, marcado) {
  return h('fieldset', { clase: 'ap-opciones' },
    h('legend', {}, titulo),
    opciones.map(([valor, texto]) =>
      h('label', { clase: 'ap-opcion' },
        h('input', { type: 'radio', name: nombre, value: valor, checked: valor === marcado }),
        h('span', {}, texto))));
}

function campoTexto(etiqueta, { multilinea = false, ...atributos }, contadorMaximo) {
  const contador = h('span', { clase: 'ap-contador' }, `${atributos.value?.length ?? 0} / ${contadorMaximo}`);
  const entrada = multilinea ? h('textarea', { ...atributos, rows: '3' }) : h('input', atributos);
  entrada.value = atributos.value ?? '';
  entrada.addEventListener('input', () => { contador.textContent = `${entrada.value.length} / ${contadorMaximo}`; });
  return { etiqueta: h('label', { clase: 'ap-campo' }, h('span', { clase: 'ap-etiqueta' }, etiqueta), entrada, contador), entrada, contador };
}

function selectorImagen(marcada) {
  const select = h('select', { clase: 'ap-campo at-imagen', name: 'imagen', 'aria-label': 'Cambiar imagen' },
    h('option', { value: '' }, 'Sin imagen'),
    ...IMAGENES.map(([archivo, nombre]) => h('option', { value: `img/tienda/${archivo}.svg` }, nombre)));
  select.value = marcada ?? '';
  return select;
}

function formulario(item) {
  const nombre = campoTexto('Nombre', { name: 'nombre', maxlength: '60', autocomplete: 'off', value: item?.nombre ?? '' }, 60);
  const precio = h('input', { name: 'precio', type: 'number', min: '0', max: '100000', step: '10', inputmode: 'numeric', value: String(item?.precio ?? 100) });
  const descripcion = campoTexto('Descripción', { name: 'descripcion', maxlength: '140', multilinea: true, value: item?.descripcion ?? '' }, 140);
  const tipo = grupoOpciones('tipo', 'Categoría', TIPOS, item?.tipo ?? 'AVATAR');
  const rareza = grupoOpciones('rareza', 'Rareza', RAREZAS, item?.rareza ?? 'COMUN');
  const imagen = selectorImagen(item?.imagen);
  const vista = h('div', { clase: 'at-vista' }, miniatura(imagen.value || null, 128), imagen);
  const venta = h('input', { type: 'checkbox', name: 'activo' });
  venta.checked = item?.activo ?? true;
  const error = h('p', { clase: 'ap-error', role: 'alert' });
  const boton = h('button', { clase: 'ap-boton', type: 'submit' }, item ? 'Guardar' : 'Crear producto');
  const acciones = h('div', { clase: 'at-acciones' });
  if (item) {
    acciones.append(h('button', { clase: 'ap-accion ap-accion--peligro', type: 'button', alClick: () => pedirEliminar(item, acciones, error) }, 'Eliminar'));
  }
  acciones.append(boton);

  const form = h('form', {
    clase: 'at-form',
    novalidate: true,
    alSubmit: async (evento) => {
      evento.preventDefault();
      error.textContent = '';
      boton.disabled = true;
      try {
        await guardar(form, item);
      } catch (fallo) {
        error.textContent = fallo.message;
        boton.disabled = false;
      }
    },
  },
    h('div', { clase: 'at-editor' },
      vista,
      h('div', { clase: 'at-datos' },
        nombre.etiqueta,
        h('div', { clase: 'at-precio-campo' },
          h('label', { clase: 'ap-campo' }, h('span', { clase: 'ap-etiqueta' }, 'Precio en monedas'), precio),
          h('span', { clase: 'at-vendidos' }, item ? `${numero(item.vendidos)} vendidos` : 'Nuevo'))
      )
    ),
    tipo,
    rareza,
    descripcion.etiqueta,
    h('label', { clase: 'at-toggle' }, venta, h('span', { clase: 'at-toggle__pista', 'aria-hidden': 'true' }), h('span', {}, 'A la venta')),
    error,
    acciones
  );

  imagen.addEventListener('change', () => {
    vista.replaceChildren(miniatura(imagen.value || null, 128), imagen);
  });
  return form;
}

function pedirEliminar(item, acciones, error) {
  const mensaje = item.vendidos > 0
    ? `${item.vendidos === 1 ? 'Lo tiene 1 jugador' : `Lo tienen ${item.vendidos} jugadores`}, así que no se puede borrar. Retíralo de la venta en su lugar.`
    : 'Desaparecerá de la tienda para siempre. Si solo quieres ocultarlo, retíralo de la venta.';
  acciones.replaceChildren(
    h('p', { clase: 'at-confirmar' }, mensaje),
    h('button', { clase: 'ap-accion', type: 'button', alClick: () => pintarDetalle(item) }, 'Cancelar'),
    h('button', { clase: 'ap-boton ap-boton--peligro', type: 'button', alClick: () => eliminar(item, error) }, 'Eliminar')
  );
}

async function guardar(form, item) {
  const datos = {
    nombre: form.nombre.value,
    tipo: form.tipo.value,
    rareza: form.rareza.value,
    precio: Number(form.precio.value),
    descripcion: form.descripcion.value,
    imagen: form.imagen.value || null,
    activo: form.activo.checked,
  };
  if (item) {
    await api(`/admin/tienda/${item.id}`, { metodo: 'PUT', datos });
    mostrarToast(`«${datos.nombre.trim()}» actualizado`, 'ok');
    await cargar(item.id);
  } else {
    const creado = await api('/admin/tienda', { metodo: 'POST', datos });
    mostrarToast(`«${datos.nombre.trim()}» añadido a la tienda`, 'ok');
    await cargar(creado?.id);
  }
}

async function eliminar(item, error) {
  try {
    await api(`/admin/tienda/${item.id}`, { metodo: 'DELETE' });
    mostrarToast(`«${item.nombre}» eliminado`, 'ok');
    estado.seleccionado = null;
    estado.nuevo = false;
    await cargar();
  } catch (fallo) {
    error.textContent = fallo.message;
  }
}

function pintarDetalle(item) {
  const detalle = $('detalle');
  if (!item && !estado.nuevo) {
    detalle.replaceChildren(h('p', { clase: 'ap-vacio' }, 'Elige un producto de la lista o crea uno nuevo.'));
    return;
  }
  if (!item) {
    detalle.replaceChildren(h('header', { clase: 'ap-detalle__cabecera' }, h('div', {}, h('h3', { clase: 'ap-detalle__nombre' }, 'Nuevo producto'))), formulario(null));
    return;
  }
  const cabecera = h('header', { clase: 'ap-detalle__cabecera' },
    h('div', {},
      h('h3', { clase: 'ap-detalle__nombre' }, item ? 'Editar producto' : 'Nuevo producto')),
    item ? chipVenta(item.activo) : null
  );
  detalle.replaceChildren(cabecera, formulario(item));
}

function seleccionar(item) {
  estado.seleccionado = item;
  estado.nuevo = false;
  pintarLista();
  pintarDetalle(item);
}

function pintarResumen(resumen) {
  const cifras = [
    ['A la venta', numero(resumen.aLaVenta)],
    ['Retirados', numero(resumen.ocultos)],
    ['Vendidos', numero(resumen.vendidos)],
    ['Monedas gastadas', numero(resumen.monedas)],
  ];
  $('estadisticas').replaceChildren(...cifras.map(([etiqueta, valor]) =>
    h('div', {}, h('p', { clase: 'd-tarjeta-oscura__titulo' }, etiqueta), h('p', { clase: 'd-cifra__valor' }, valor))
  ));
}

async function cargar(idSeleccionar) {
  try {
    const datos = await api('/admin/tienda');
    estado.items = datos.items;
    pintarResumen(datos.resumen);
    const buscado = idSeleccionar ?? estado.seleccionado?.id;
    estado.seleccionado = buscado ? estado.items.find((item) => item.id === buscado) ?? null : null;
    if (estado.seleccionado) {
      estado.nuevo = false;
    }
    pintarLista();
    if (estado.nuevo) {
      pintarDetalle(null);
    } else {
      pintarDetalle(estado.seleccionado);
    }
  } catch (error) {
    pintarError($('tabla'), error.message, () => cargar());
  }
}

if (sesion) {
  prepararCierreDialogos();
  prepararContadores();
  prepararPestanas($('filtro-tipo'), (valor) => { estado.tipo = valor; pintarLista(); });
  prepararPestanas($('filtro-estado'), (valor) => { estado.venta = valor; pintarLista(); });
  $('buscar').addEventListener('input', (evento) => { estado.texto = evento.target.value; pintarLista(); });
  $('boton-nuevo').addEventListener('click', () => {
    estado.nuevo = true;
    estado.seleccionado = null;
    pintarLista();
    pintarDetalle(null);
  });
  cargar();
}
