import { api } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import {
  $, bajarAlDetalle, h, prepararAdmin, numero, pintarError, prepararPestanas, normalizar,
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

function imagenProducto(imagen) {
  return imagen ? h('img', { src: `/${imagen}`, alt: '' }) : 'Sin imagen';
}

function miniatura(imagen) {
  return h('span', { clase: 'ap-miniatura', 'aria-hidden': 'true' }, imagen ? imagenProducto(imagen) : '?');
}

function precioTexto(valor) {
  return valor === 0 ? 'Gratis' : numero(valor);
}

function chipVenta(activo) {
  return h('span', { clase: `ap-chip${activo ? ' ap-chip--ok' : ''}` }, activo ? 'A la venta' : 'Retirado');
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
      clase: 'ap-fila ap-fila--producto',
      type: 'button',
      'aria-pressed': String(!estado.nuevo && estado.seleccionado?.id === item.id),
      alClick: () => {
        seleccionar(item);
        bajarAlDetalle($('detalle'));
      },
    },
      miniatura(item.imagen),
      h('span', { clase: 'ap-fila__texto' },
        h('span', { clase: 'ap-fila__nombre' }, item.nombre),
        h('span', { clase: 'ap-fila__dato ap-fila__dato--ancho' }, `${etiquetaTipo[item.tipo]}, ${etiquetaRareza[item.rareza].toLowerCase()}`),
        h('span', { clase: 'ap-fila__dato ap-fila__dato--movil' }, `${etiquetaTipo[item.tipo]}, ${item.activo ? 'a la venta' : 'retirado'}`)),
      chipVenta(item.activo),
      h('span', { clase: 'ap-fila__precio' }, precioTexto(item.precio))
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

function selectorImagen(marcada) {
  const select = h('select', { name: 'imagen', 'aria-label': 'Cambiar imagen' },
    h('option', { value: '' }, 'Sin imagen'),
    IMAGENES.map(([archivo, nombre]) => h('option', { value: `img/tienda/${archivo}.svg` }, nombre)));
  select.value = marcada ?? '';
  return select;
}

function campo(etiqueta, entrada) {
  return h('label', { clase: 'ap-campo' }, h('span', { clase: 'ap-etiqueta' }, etiqueta), entrada);
}

function formulario(item) {
  const nombre = h('input', { name: 'nombre', maxlength: '60', autocomplete: 'off', placeholder: 'Por ejemplo, Marco lunar', value: item?.nombre ?? '' });
  const precio = h('input', { name: 'precio', type: 'number', min: '0', max: '100000', step: '10', inputmode: 'numeric', value: String(item?.precio ?? 100) });
  const descripcion = h('textarea', { name: 'descripcion', maxlength: '140', placeholder: 'Una frase corta' });
  descripcion.value = item?.descripcion ?? '';
  const imagen = selectorImagen(item?.imagen);
  const vista = h('div', { clase: 'ap-producto__imagen' }, imagenProducto(imagen.value));
  imagen.addEventListener('change', () => vista.replaceChildren(imagenProducto(imagen.value)));
  const venta = h('input', { type: 'checkbox', name: 'activo' });
  venta.checked = item?.activo ?? true;
  const error = h('p', { clase: 'ap-error', role: 'alert' });
  const boton = h('button', { clase: 'ap-boton', type: 'submit' }, item ? 'Guardar' : 'Crear producto');
  const pie = h('div', { clase: 'ap-pie' },
    h('label', { clase: 'ap-interruptor' }, venta, h('span', { 'aria-hidden': 'true' }), 'A la venta'),
    h('div', { clase: 'ap-pie__botones' },
      item ? h('button', { clase: 'ap-boton ap-boton--texto ap-boton--eliminar', type: 'button', alClick: () => pedirEliminar(item, pie, error) }, 'Eliminar') : null,
      boton));

  const form = h('form', {
    clase: 'ap-form',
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
    h('div', { clase: 'ap-producto' },
      h('div', { clase: 'ap-producto__vista' }, vista, h('label', { clase: 'ap-producto__cambiar' }, 'Cambiar imagen', imagen)),
      h('div', { clase: 'ap-producto__datos' },
        campo('Nombre', nombre),
        h('div', { clase: 'ap-producto__precio' },
          campo('Precio en monedas', precio),
          item ? h('span', { clase: 'ap-producto__vendidos' }, `${numero(item.vendidos)} ${item.vendidos === 1 ? 'vendido' : 'vendidos'}`) : null))),
    grupoOpciones('tipo', 'Categoría', TIPOS, item?.tipo ?? 'AVATAR'),
    grupoOpciones('rareza', 'Rareza', RAREZAS, item?.rareza ?? 'COMUN'),
    campo('Descripción', descripcion),
    error,
    pie);
  return form;
}

function pedirEliminar(item, pie, error) {
  if (item.vendidos > 0) {
    error.textContent = `${item.vendidos === 1 ? 'Lo tiene 1 jugador' : `Lo tienen ${item.vendidos} jugadores`}, así que no se puede borrar. Retíralo de la venta en su lugar.`;
    return;
  }
  pie.replaceChildren(
    h('p', { clase: 'ap-pie__pregunta' }, `¿Eliminar «${item.nombre}»? Desaparecerá de la tienda para siempre. Si solo quieres ocultarlo, retíralo de la venta.`),
    h('div', { clase: 'ap-pie__botones' },
      h('button', { clase: 'ap-boton ap-boton--texto', type: 'button', alClick: () => pintarDetalle(item) }, 'Cancelar'),
      h('button', { clase: 'ap-boton ap-boton--peligro', type: 'button', alClick: () => eliminar(item, error) }, 'Eliminar')));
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
  if (!item && !estado.nuevo) {
    $('detalle').replaceChildren(h('p', { clase: 'ap-vacio' }, 'Elige un producto de la lista o crea uno nuevo.'));
    return;
  }
  $('detalle').replaceChildren(
    h('h3', { clase: 'ap-detalle__nombre ap-detalle__nombre--editor' }, item ? 'Editar producto' : 'Nuevo producto'),
    formulario(item));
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
    estado.seleccionado = estado.items.find((item) => item.id === buscado) ?? (estado.nuevo ? null : estado.items[0] ?? null);
    if (estado.seleccionado) {
      estado.nuevo = false;
    }
    pintarLista();
    pintarDetalle(estado.seleccionado);
  } catch (error) {
    pintarError($('tabla'), error.message, () => cargar());
  } finally {
    document.querySelector('main').setAttribute('aria-busy', 'false');
  }
}

if (sesion) {
  prepararPestanas($('filtro-tipo'), (valor) => { estado.tipo = valor; pintarLista(); });
  prepararPestanas($('filtro-estado'), (valor) => { estado.venta = valor; pintarLista(); });
  $('buscar').addEventListener('input', (evento) => { estado.texto = evento.target.value; pintarLista(); });
  $('boton-nuevo').addEventListener('click', () => {
    estado.nuevo = true;
    estado.seleccionado = null;
    pintarLista();
    pintarDetalle(null);
    $('detalle').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    $('detalle').querySelector('input').focus({ preventScroll: true });
  });
  cargar();
}
