import { api } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import {
  $, h, prepararAdmin, numero, pintarError, prepararPestanas, normalizar,
} from './admin-comun.js';

const sesion = prepararAdmin(['ADMIN']);
const ANIO = new Date().getFullYear();
const DIA_MS = 86_400_000;
const NOMBRES_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const LETRAS_DIA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const TEXTO_MINIMO = 3;
const TEXTO_MAXIMO = 280;

const estado = { frases: [], hoy: 0, mes: 0, dia: 0, buscar: '' };

function fechaDeDia(dia) {
  return new Date(Date.UTC(ANIO, 0, dia));
}

function diaDeFecha(diaMes, mes) {
  const fecha = new Date(Date.UTC(ANIO, mes - 1, diaMes));
  if (fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== diaMes) {
    return null;
  }
  return Math.round((fecha - Date.UTC(ANIO, 0, 1)) / DIA_MS) + 1;
}

function nombreDia(dia) {
  return fechaDeDia(dia).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', timeZone: 'UTC' });
}

function fraseDeDia(dia) {
  return estado.frases.find((f) => f.diaDelAnio === dia) ?? null;
}

function mesDeDia(dia) {
  return fechaDeDia(dia).getUTCMonth() + 1;
}

function pintarMeses() {
  const actual = mesDeDia(estado.hoy);
  const meses = [-1, 0, 1].map((salto) => ((actual - 1 + salto + 12) % 12) + 1);
  const contenedor = $('filtro-mes');
  contenedor.replaceChildren(h('span', { clase: 'd-pestanas__activa', 'aria-hidden': 'true' }), ...meses.map((mes) =>
    h('button', { clase: 'd-pestana', type: 'button', 'data-valor': String(mes), 'aria-pressed': String(mes === estado.mes) },
      h('span', { clase: 'd-pestana__texto' }, NOMBRES_MES[mes - 1]))
  ));
  prepararPestanas(contenedor, (valor) => {
    estado.mes = Number(valor);
    pintarCalendario();
  });
}

function pintarCalendario() {
  const primero = new Date(Date.UTC(ANIO, estado.mes - 1, 1));
  const desplazamiento = (primero.getUTCDay() + 6) % 7;
  const diasDelMes = new Date(Date.UTC(ANIO, estado.mes, 0)).getUTCDate();
  const texto = normalizar(estado.buscar.trim());
  const celdas = [];
  for (let i = 0; i < desplazamiento; i += 1) {
    celdas.push(h('span', { clase: 'at-dia at-dia--vacio', 'aria-hidden': 'true' }));
  }
  for (let dia = 1; dia <= diasDelMes; dia += 1) {
    const numeroDia = diaDeFecha(dia, estado.mes);
    const frase = fraseDeDia(numeroDia);
    const esHoy = numeroDia === estado.hoy;
    const coincide = !texto || (frase && normalizar(frase.texto).includes(texto));
    const clases = ['at-dia'];
    if (frase) clases.push('at-dia--con');
    else clases.push('at-dia--sin');
    if (esHoy) clases.push('at-dia--hoy');
    if (numeroDia === estado.dia) clases.push('at-dia--elegido');
    if (!coincide) clases.push('at-dia--atenuado');
    celdas.push(h('button', {
      clase: clases.join(' '),
      type: 'button',
      'aria-label': `${nombreDia(numeroDia)}${frase ? ', con frase' : ', sin frase'}${esHoy ? ', hoy' : ''}`,
      'aria-pressed': String(numeroDia === estado.dia),
      alClick: () => elegirDia(numeroDia),
    }, String(dia)));
  }
  $('calendario').replaceChildren(
    ...LETRAS_DIA.map((letra) => h('span', { clase: 'at-dia-letra', 'aria-hidden': 'true' }, letra)),
    ...celdas
  );
}

function elegirDia(dia) {
  estado.dia = dia;
  pintarCalendario();
  pintarDetalle();
}

function pintarDetalle() {
  const contenedor = $('detalle');
  const frase = fraseDeDia(estado.dia);
  const esHoy = estado.dia === estado.hoy;
  const vista = h('div', { clase: 'at-frase-vista' },
    h('img', { src: '/img/kody.svg', width: 96, height: 96, alt: '' }),
    h('p', { clase: 'at-frase-vista__bocadillo', id: 'vista-texto' }, frase?.texto ?? 'Sin frase para este día.')
  );
  const error = h('p', { clase: 'ap-error', role: 'alert' });
  const area = h('textarea', { name: 'texto', maxlength: String(TEXTO_MAXIMO), rows: '3', 'aria-describedby': 'contador-frase' });
  area.value = frase?.texto ?? '';
  const contador = h('span', { clase: 'ap-contador', id: 'contador-frase' }, `${area.value.length} / ${TEXTO_MAXIMO}`);
  area.addEventListener('input', () => {
    contador.textContent = `${area.value.length} / ${TEXTO_MAXIMO}`;
    vista.querySelector('#vista-texto').textContent = area.value.trim() || 'Sin frase para este día.';
  });
  const boton = h('button', { clase: 'ap-boton', type: 'submit' }, frase ? 'Guardar' : 'Crear frase');
  const acciones = h('div', { clase: 'at-acciones' });
  if (frase) {
    acciones.append(h('button', { clase: 'ap-accion ap-accion--peligro', type: 'button', alClick: () => pedirEliminar(frase, acciones, error) }, 'Eliminar'));
  }
  acciones.append(boton);
  const formulario = h('form', {
    clase: 'at-form',
    novalidate: true,
    alSubmit: async (evento) => {
      evento.preventDefault();
      error.textContent = '';
      boton.disabled = true;
      try {
        await guardar(area.value, frase);
      } catch (fallo) {
        error.textContent = fallo.message;
        boton.disabled = false;
      }
    },
  },
    h('label', { clase: 'ap-campo' }, h('span', { clase: 'ap-etiqueta' }, 'Texto de la frase'), area, contador),
    error,
    acciones
  );
  contenedor.replaceChildren(
    h('header', { clase: 'ap-detalle__cabecera' },
      h('div', {},
        h('p', { clase: 'ap-detalle__dato' }, 'Frase del día'),
        h('h3', { clase: 'ap-detalle__nombre' }, nombreDia(estado.dia))),
      esHoy ? h('span', { clase: 'ap-chip ap-chip--acento' }, 'Hoy') : null
    ),
    h('div', { clase: 'at-vista-caja' }, vista),
    formulario
  );
}

async function guardar(textoEscrito, frase) {
  const texto = textoEscrito.trim();
  if (texto.length < TEXTO_MINIMO || texto.length > TEXTO_MAXIMO) {
    throw new Error(`La frase debe tener entre ${TEXTO_MINIMO} y ${TEXTO_MAXIMO} caracteres`);
  }
  const datos = { texto, diaDelAnio: estado.dia };
  if (frase) {
    await api(`/admin/frases/${frase.id}`, { metodo: 'PUT', datos });
    mostrarToast(`Frase del ${nombreDia(estado.dia)} actualizada`, 'ok');
  } else {
    await api('/admin/frases', { metodo: 'POST', datos });
    mostrarToast(`Frase añadida para el ${nombreDia(estado.dia)}`, 'ok');
  }
  await cargar();
}

function pedirEliminar(frase, acciones, error) {
  acciones.replaceChildren(
    h('p', { clase: 'at-confirmar' }, `¿Eliminar «${frase.texto}»?`),
    h('button', { clase: 'ap-accion', type: 'button', alClick: pintarDetalle }, 'Cancelar'),
    h('button', { clase: 'ap-boton ap-boton--peligro', type: 'button', alClick: () => eliminar(frase, error) }, 'Eliminar')
  );
}

async function eliminar(frase, error) {
  try {
    await api(`/admin/frases/${frase.id}`, { metodo: 'DELETE' });
    mostrarToast('Frase eliminada', 'ok');
    await cargar();
  } catch (fallo) {
    error.textContent = fallo.message;
  }
}

function pintarEstadisticas() {
  const diasDelAnio = diaDeFecha(31, 12);
  const mesActual = mesDeDia(estado.hoy);
  const proximos = [1, 2, 3, 4, 5, 6, 7].filter((salto) => fraseDeDia(estado.hoy + salto)).length;
  const valores = [
    ['Frases guardadas', numero(estado.frases.length)],
    ['Días sin frase', numero(diasDelAnio - estado.frases.filter((f) => f.diaDelAnio <= diasDelAnio).length)],
    ['Próximos 7 días', `${proximos} de 7`],
    ['Este mes', numero(estado.frases.filter((f) => mesDeDia(f.diaDelAnio) === mesActual).length)],
  ];
  $('estadisticas').replaceChildren(...valores.map(([etiqueta, valor]) =>
    h('div', {}, h('p', { clase: 'd-tarjeta-oscura__titulo' }, etiqueta), h('p', { clase: 'd-cifra__valor' }, valor))
  ));
}

function pintarFraseDeHoy() {
  const deHoy = fraseDeDia(estado.hoy);
  $('frase-hoy-etiqueta').textContent = `Frase de hoy, ${nombreDia(estado.hoy)}`;
  $('frase-hoy-texto').textContent = deHoy ? deHoy.texto : 'Hoy no hay frase. KODY mostrará la de respaldo: añade una para este día.';
  $('frase-hoy-texto').classList.toggle('at-hoy__frase--vacia', !deHoy);
}

async function cargar() {
  try {
    const datos = await api('/admin/frases');
    estado.frases = datos.frases;
    estado.hoy = datos.hoy;
    if (!estado.mes) {
      estado.mes = mesDeDia(estado.hoy);
      estado.dia = estado.hoy;
      pintarMeses();
    }
    $('anios').textContent = mesDeDia(estado.hoy) === 12 ? `${ANIO} y ${ANIO + 1}` : `${ANIO}`;
    pintarEstadisticas();
    pintarFraseDeHoy();
    pintarCalendario();
    pintarDetalle();
  } catch (error) {
    pintarError($('calendario'), error.message, cargar);
  }
}

if (sesion) {
  $('buscar').addEventListener('input', (evento) => {
    estado.buscar = evento.target.value;
    pintarCalendario();
  });
  cargar();
}
