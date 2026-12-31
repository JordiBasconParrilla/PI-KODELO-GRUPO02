import { api } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import { $, bajarAlDetalle, h, prepararAdmin, numero, fechaHora, fechaLarga, prepararPestanas } from './admin-comun.js';
import { claseColor, fechaRelativa } from './duelo-comun.js';

const sesion = prepararAdmin(['ADMIN', 'MODERADOR']);
const soyAdmin = sesion?.usuario.rol === 'ADMIN';

const ROLES = { JUGADOR: 'Jugador', MODERADOR: 'Moderador', ADMIN: 'Administrador' };
const ESTADOS = { ACTIVO: ['Activa', 'ok'], BLOQUEADO: ['Bloqueada', 'ko'], SIN_VERIFICAR: ['Sin verificar', 'aviso'] };
const DURACIONES = [['24h', '24 horas'], ['7d', '7 días'], ['30d', '30 días'], ['permanente', 'Permanente']];

const CUENTAS_POR_TANDA = 20;

const estado = { rol: '', estadoFiltro: '', buscar: '', cuentas: [], seleccionada: null, pestana: 'BLOQUEAR', visibles: CUENTAS_POR_TANDA };
let temporizador;

function chip(clave) {
  const [texto, color] = ESTADOS[clave];
  return h('span', { clase: `ap-chip ap-chip--${color}` }, texto);
}

function parametros() {
  const p = new URLSearchParams();
  if (estado.buscar.trim()) p.set('buscar', estado.buscar.trim());
  if (estado.rol) p.set('rol', estado.rol);
  if (estado.estadoFiltro) p.set('estado', estado.estadoFiltro);
  const texto = p.toString();
  return texto ? `?${texto}` : '';
}

function pintarLista() {
  const contenedor = $('tabla');
  if (!estado.cuentas.length) {
    contenedor.replaceChildren(h('p', { clase: 'ap-vacio' }, 'No hay ninguna cuenta con esos filtros.'));
    return;
  }
  const restantes = estado.cuentas.length - estado.visibles;
  contenedor.replaceChildren(...estado.cuentas.slice(0, estado.visibles).map((cuenta) =>
    h('button', {
      clase: 'ap-fila ap-fila--cuenta',
      type: 'button',
      'aria-pressed': String(estado.seleccionada?.id === cuenta.id),
      alClick: () => {
        seleccionar(cuenta.id);
        bajarAlDetalle($('detalle'));
      },
    },
      h('span', { clase: `ap-inicial ${claseColor(cuenta.nick)}`, 'aria-hidden': 'true' }, cuenta.nick.charAt(0).toUpperCase()),
      h('span', { clase: 'ap-fila__texto' },
        h('span', { clase: 'ap-fila__nombre' }, cuenta.nick, cuenta.id === sesion.usuario.id ? ' · Tú' : ''),
        h('span', { clase: 'ap-fila__dato ap-fila__dato--ancho' }, `${ROLES[cuenta.rol]}, ${cuenta.email}`),
        h('span', { clase: 'ap-fila__dato ap-fila__dato--movil' }, cuenta.estado === 'ACTIVO' ? ROLES[cuenta.rol] : `${ROLES[cuenta.rol]}, ${ESTADOS[cuenta.estado][0].toLowerCase()}`)),
      chip(cuenta.estado),
      h('span', { clase: 'ap-fila__flecha', 'aria-hidden': 'true' }, '›')
    )
  ), restantes > 0 ? h('button', {
    clase: 'ap-ver-mas',
    type: 'button',
    alClick: () => {
      const primera = estado.visibles;
      estado.visibles += CUENTAS_POR_TANDA;
      pintarLista();
      contenedor.children[primera].focus();
    },
  }, 'Ver más') : '');
}

function estadistica(etiqueta, valor) {
  return h('div', {}, h('dt', {}, etiqueta), h('dd', {}, valor));
}

function formularioAccion({ hijos, texto, peligro = false, alEnviar }) {
  const error = h('p', { clase: 'ap-error', role: 'alert' });
  const boton = h('button', { clase: `ap-boton${peligro ? ' ap-boton--peligro' : ''}`, type: 'submit' }, texto);
  const formulario = h('form', {
    clase: 'ap-form',
    novalidate: true,
    alSubmit: async (evento) => {
      evento.preventDefault();
      error.textContent = '';
      boton.disabled = true;
      try {
        await alEnviar(formulario);
      } catch (fallo) {
        error.textContent = fallo.message;
        boton.disabled = false;
      }
    },
  }, ...hijos, error, boton);
  return formulario;
}

function grupoRadios(nombre, titulo, opciones, marcado) {
  return h('fieldset', { clase: 'ap-opciones' },
    h('legend', {}, titulo),
    opciones.map(([valor, texto]) =>
      h('label', { clase: 'ap-opcion' },
        h('input', { type: 'radio', name: nombre, value: valor, checked: valor === marcado }),
        h('span', {}, texto))));
}

function campoMotivo(maximo) {
  return h('label', { clase: 'ap-campo' }, h('span', { clase: 'ap-etiqueta' }, 'Motivo'),
    h('input', { name: 'motivo', maxlength: String(maximo), autocomplete: 'off', placeholder: 'Por qué se bloquea' }));
}

function exigirMotivo(formulario, minimo) {
  const boton = formulario.querySelector('button[type="submit"]');
  const revisar = () => { boton.disabled = formulario.motivo.value.trim().length < minimo; };
  formulario.motivo.addEventListener('input', revisar);
  revisar();
  return formulario;
}

function panelBloqueo(cuenta) {
  if (cuenta.estado === 'BLOQUEADO') {
    const hasta = cuenta.bloqueado_hasta ? `hasta el ${fechaHora(cuenta.bloqueado_hasta)}` : 'de forma permanente';
    return formularioAccion({
      hijos: [h('p', { clase: 'ap-aviso' }, `Bloqueada ${hasta}. Motivo: ${cuenta.motivo_bloqueo ?? 'sin motivo'}.`)],
      texto: 'Desbloquear',
      alEnviar: async () => {
        await api(`/admin/cuentas/${cuenta.id}/bloqueo`, { metodo: 'DELETE' });
        await recargar(`${cuenta.nick} ya puede volver a jugar`);
      },
    });
  }
  return exigirMotivo(formularioAccion({
    hijos: [
      grupoRadios('duracion', 'Duración', DURACIONES, '7d'),
      campoMotivo(200),
    ],
    texto: 'Bloquear cuenta',
    peligro: true,
    alEnviar: async (formulario) => {
      const resultado = await api(`/admin/cuentas/${cuenta.id}/bloqueo`, {
        metodo: 'POST',
        datos: { duracion: formulario.duracion.value, motivo: formulario.motivo.value },
      });
      await recargar(resultado.bloqueadoHasta
        ? `${cuenta.nick} bloqueado hasta el ${fechaHora(resultado.bloqueadoHasta)}`
        : `${cuenta.nick} bloqueado de forma permanente`);
    },
  }), 5);
}

function panelRol(cuenta) {
  return formularioAccion({
    hijos: [
      grupoRadios('rol', 'Nuevo rol', Object.entries(ROLES), cuenta.rol),
      h('p', { clase: 'ap-aviso' }, 'Un moderador puede bloquear y desbloquear jugadores. Un administrador puede gestionarlo todo.'),
    ],
    texto: 'Guardar rol',
    alEnviar: async (formulario) => {
      const resultado = await api(`/admin/cuentas/${cuenta.id}/rol`, { metodo: 'PATCH', datos: { rol: formulario.rol.value } });
      await recargar(`${resultado.nick} ahora es ${ROLES[resultado.rol].toLowerCase()}`);
    },
  });
}

function panelMonedas(cuenta) {
  return formularioAccion({
    hijos: [
      h('label', { clase: 'ap-campo' }, h('span', { clase: 'ap-etiqueta' }, `Nuevo saldo (ahora ${numero(cuenta.monedas)})`),
        h('input', { name: 'monedas', type: 'number', min: '0', max: '1000000', step: '1', inputmode: 'numeric', value: String(cuenta.monedas) })),
      h('label', { clase: 'ap-campo' }, h('span', { clase: 'ap-etiqueta' }, 'Motivo'),
        h('input', { name: 'motivo', maxlength: '150', autocomplete: 'off', placeholder: 'Queda guardado en el registro de acciones' })),
    ],
    texto: 'Guardar saldo',
    alEnviar: async (formulario) => {
      const resultado = await api(`/admin/cuentas/${cuenta.id}/monedas`, {
        metodo: 'PUT',
        datos: { monedas: Number(formulario.monedas.value), motivo: formulario.motivo.value },
      });
      await recargar(`${resultado.nick} tiene ahora ${numero(resultado.monedas)} monedas`);
    },
  });
}

function panelEliminar(cuenta) {
  const formulario = formularioAccion({
    hijos: [
      h('p', { clase: 'ap-aviso' }, `Esta acción no se puede deshacer. Escribe «${cuenta.nick}» para confirmar.`),
      h('label', { clase: 'ap-campo' }, h('span', { clase: 'ap-etiqueta' }, 'Nombre de usuario'),
        h('input', { name: 'confirmacion', autocomplete: 'off', spellcheck: 'false' })),
    ],
    texto: 'Eliminar cuenta',
    peligro: true,
    alEnviar: async (f) => {
      await api(`/admin/cuentas/${cuenta.id}`, { metodo: 'DELETE', datos: { confirmacion: f.confirmacion.value.trim() } });
      await recargar(`Cuenta de ${cuenta.nick} eliminada`);
    },
  });
  const entrada = formulario.querySelector('[name="confirmacion"]');
  const boton = formulario.querySelector('button[type="submit"]');
  boton.disabled = true;
  entrada.addEventListener('input', () => { boton.disabled = entrada.value.trim() !== cuenta.nick; });
  return formulario;
}

function pintarDetalle() {
  const detalle = $('detalle');
  const cuenta = estado.seleccionada;
  detalle.hidden = !cuenta;
  if (!cuenta) {
    detalle.replaceChildren();
    return;
  }
  const cabecera = h('header', { clase: 'ap-detalle__cabecera' },
    h('span', { clase: `ap-inicial ap-inicial--grande ${claseColor(cuenta.nick)}`, 'aria-hidden': 'true' }, cuenta.nick.charAt(0).toUpperCase()),
    h('div', {},
      h('p', { clase: 'ap-detalle__dato' }, `${ROLES[cuenta.rol]}, desde el ${fechaLarga(cuenta.fecha_registro)}`),
      h('h3', { clase: 'ap-detalle__nombre' }, cuenta.nick)),
    chip(cuenta.estado));
  const cuerpo = [cabecera, h('dl', { clase: 'ap-stats' },
    estadistica('ELO', numero(cuenta.elo)),
    estadistica('Monedas', numero(cuenta.monedas)),
    estadistica('Duelos', numero(cuenta.duelos)))];

  if (cuenta.id === sesion.usuario.id) {
    cuerpo.push(h('p', { clase: 'ap-aviso' }, 'Es tu cuenta: no puedes bloquearla, cambiar su rol ni eliminarla.'));
  } else if (!soyAdmin && cuenta.rol !== 'JUGADOR') {
    cuerpo.push(h('p', { clase: 'ap-aviso' }, 'Solo un administrador puede gestionar esta cuenta.'));
  } else {
    const pestanas = [{ clave: 'BLOQUEAR', texto: 'Bloquear' }];
    if (soyAdmin) {
      pestanas.push({ clave: 'ROL', texto: 'Rol' }, { clave: 'MONEDAS', texto: 'Monedas' }, { clave: 'ELIMINAR', texto: 'Eliminar' });
    }
    if (!pestanas.some((p) => p.clave === estado.pestana)) estado.pestana = 'BLOQUEAR';
    cuerpo.push(h('div', { clase: 'ap-acciones', role: 'group', 'aria-label': 'Acciones de la cuenta' },
      pestanas.map((p) => h('button', {
        clase: 'ap-accion',
        type: 'button',
        'aria-pressed': String(estado.pestana === p.clave),
        alClick: () => { estado.pestana = p.clave; pintarDetalle(); },
      }, p.texto))));
    const paneles = { BLOQUEAR: panelBloqueo, ROL: panelRol, MONEDAS: panelMonedas, ELIMINAR: panelEliminar };
    cuerpo.push(paneles[estado.pestana](cuenta));
  }
  detalle.replaceChildren(...cuerpo);
}

function seleccionar(id) {
  estado.seleccionada = estado.cuentas.find((c) => c.id === id) ?? null;
  estado.pestana = 'BLOQUEAR';
  pintarLista();
  pintarDetalle();
}

async function cargarCuentas() {
  try {
    const { resumen, cuentas } = await api(`/admin/cuentas${parametros()}`);
    $('cifra-cuentas').textContent = numero(resumen.cuentas);
    $('cifra-activas').textContent = numero(resumen.activas);
    $('cifra-bloqueadas').textContent = numero(resumen.bloqueadas);
    $('cifra-equipo').textContent = numero(resumen.equipo);
    estado.cuentas = cuentas;
    $('conteo').textContent = `${cuentas.length} ${cuentas.length === 1 ? 'cuenta' : 'cuentas'}`;
    estado.seleccionada = cuentas.find((c) => c.id === estado.seleccionada?.id) ?? cuentas.find((c) => c.id !== sesion.usuario.id) ?? cuentas[0] ?? null;
    pintarLista();
    pintarDetalle();
  } catch (error) {
    $('tabla').replaceChildren(h('p', { clase: 'ap-error', role: 'alert' }, error.message));
  } finally {
    document.querySelector('main').setAttribute('aria-busy', 'false');
  }
}

async function cargarRegistro() {
  try {
    const entradas = await api('/admin/auditoria');
    $('registro').replaceChildren(...(entradas.length
      ? entradas.map((entrada) => h('li', {},
          h('span', { clase: 'ap-registro__texto' }, entrada.accion),
          h('span', { clase: 'ap-registro__meta' }, `${entrada.admin}, ${fechaRelativa(entrada.fecha)}, ${entrada.fecha.slice(11, 16)}`)))
      : [h('li', {}, h('span', { clase: 'ap-registro__texto' }, 'Todavía no hay acciones registradas.'))]));
  } catch (error) {
    $('registro').replaceChildren(h('li', {}, h('span', { clase: 'ap-registro__texto' }, error.message)));
  }
}

async function recargar(mensaje) {
  mostrarToast(mensaje, 'ok');
  await Promise.all([cargarCuentas(), cargarRegistro()]);
}

if (sesion) {
  prepararPestanas($('filtro-estado'), (valor) => { estado.estadoFiltro = valor; estado.visibles = CUENTAS_POR_TANDA; cargarCuentas(); });
  prepararPestanas($('filtro-rol'), (valor) => { estado.rol = valor; estado.visibles = CUENTAS_POR_TANDA; cargarCuentas(); });
  $('buscar').addEventListener('input', (evento) => {
    clearTimeout(temporizador);
    estado.buscar = evento.target.value;
    estado.visibles = CUENTAS_POR_TANDA;
    temporizador = setTimeout(cargarCuentas, 250);
  });
  cargarCuentas();
  cargarRegistro();
}
