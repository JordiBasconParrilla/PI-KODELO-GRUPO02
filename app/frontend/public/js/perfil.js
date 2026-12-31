import { api, exigirSesion, guardarSesion, leerSesion } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import { iniciarCabecera } from './cabecera.js';
import { formatoNumero } from './formato.js';
import { sigla } from './lenguajes.js';

const MAX_BIO = 280;
const MARGEN_BASE = 50;
const FRASE = 'Así vas esta temporada.';

const $ = (id) => document.getElementById(id);

const estado = {
  perfil: null,
  lenguajes: [],
  cosmeticos: [],
  seleccionado: null,
  cantidad: 5,
};

function fechaRegistro(texto) {
  const fecha = new Date(texto.replace(' ', 'T'));
  return fecha.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
}

function duracion(segundos) {
  if (segundos === null) return '—';
  const minutos = Math.floor(segundos / 60);
  return `${minutos}:${String(segundos % 60).padStart(2, '0')}`;
}

function conSigno(numero) {
  if (numero > 0) return `+${formatoNumero(numero)}`;
  if (numero < 0) return `−${formatoNumero(Math.abs(numero))}`;
  return '±0';
}

function alturaBarras() {
  return window.matchMedia('(min-width: 1100px)').matches ? 270 : 200;
}

function datosDe(nombre) {
  return estado.perfil.lenguajes.find((l) => l.lenguaje === nombre);
}

function pintarAvatar() {
  const { avatar, nick } = estado.perfil;
  const caja = $('perfil-avatar');
  if (avatar) {
    const imagen = document.createElement('img');
    imagen.src = `/${avatar}`;
    imagen.alt = '';
    imagen.width = 104;
    imagen.height = 104;
    caja.replaceChildren(imagen);
    caja.classList.add('perfil__avatar--imagen');
  } else {
    const kody = document.createElement('img');
    kody.src = '/img/kody.svg';
    kody.alt = '';
    kody.width = 70;
    kody.height = 70;
    caja.replaceChildren(kody);
    caja.classList.remove('perfil__avatar--imagen');
  }
  caja.setAttribute('aria-label', `Avatar de ${nick}`);
}

function equipado(tipo) {
  return estado.cosmeticos.find((item) => item.equipado && item.tipo === tipo);
}

function pintarCosmeticos() {
  const marco = equipado('MARCO');
  const marcoImagen = $('perfil-marco');
  marcoImagen.hidden = !marco;
  if (marco) marcoImagen.src = `/${marco.imagen}`;

  const fondo = equipado('FONDO');
  const fondoCaja = $('perfil-fondo');
  fondoCaja.hidden = !fondo;
  const cuadricula = Boolean(fondo) && /cuadr/i.test(fondo.nombre);
  fondoCaja.classList.toggle('perfil-jugador__fondo--cuadricula', cuadricula);
  fondoCaja.style.backgroundImage = fondo && !cuadricula ? `url("/${fondo.imagen}")` : '';
}

function pintarCabecera() {
  const { nick, bio, rango, lenguajeFavorito, fechaRegistro: alta, duelos, victorias, derrotas, empates, tiempoMedioVictorias } = estado.perfil;
  document.title = `${nick} · Perfil · KODELO`;
  $('perfil-frase').textContent = FRASE;
  pintarAvatar();
  pintarCosmeticos();
  $('perfil-nick').textContent = nick;
  $('perfil-rango').textContent = rango ?? '';
  $('perfil-rango').hidden = !rango;
  $('perfil-bio').textContent = bio || 'Todavía no has escrito tu biografía.';
  $('perfil-bio').classList.toggle('perfil__bio--vacia', !bio);
  const partes = [];
  if (lenguajeFavorito) partes.push(`Favorito: ${lenguajeFavorito}`);
  partes.push(`Miembro desde ${fechaRegistro(alta)}`);
  $('perfil-meta').textContent = partes.join(' · ');

  $('valor-duelos').textContent = formatoNumero(duelos);
  $('detalle-duelos').textContent = duelos ? `${victorias} V · ${empates ? `${empates} E · ` : ''}${derrotas} D` : 'Aún no has jugado ninguno';
  $('valor-tiempo').textContent = duracion(tiempoMedioVictorias);
  $('detalle-tiempo').textContent = tiempoMedioVictorias === null ? 'Sin victorias todavía' : 'en victorias';
}

function etiquetaDeBarra(hace) {
  if (hace === 0) return 'Ahora';
  return `Hace ${hace}`;
}

function crearColumna(valor, hace, base, maximo) {
  const columna = document.createElement('div');
  columna.className = 'grafica__columna';

  const cifra = document.createElement('span');
  cifra.className = 'grafica__valor';
  cifra.textContent = formatoNumero(valor);

  const barra = document.createElement('span');
  const ultima = hace === 0;
  barra.className = `grafica__barra${ultima ? ' grafica__barra--actual' : ''}`;
  const proporcion = (valor - base) / (maximo - base || 1);
  barra.style.height = `${Math.max(12, proporcion * alturaBarras())}px`;

  const etiqueta = document.createElement('span');
  etiqueta.className = 'grafica__etiqueta';
  etiqueta.textContent = etiquetaDeBarra(hace);

  columna.append(cifra, barra, etiqueta);
  return columna;
}

function pintarPestanas() {
  document.querySelectorAll('.perfil-pestanas .d-pestana').forEach((boton) => {
    boton.setAttribute('aria-pressed', String(Number(boton.dataset.cantidad) === estado.cantidad));
  });
  const activa = document.querySelector('.perfil-pestanas .d-pestanas__activa');
  const boton = document.querySelector(`.perfil-pestanas .d-pestana[aria-pressed="true"]`);
  if (!activa || !boton) return;
  activa.style.width = `${boton.offsetWidth}px`;
  activa.style.transform = `translateX(${boton.offsetLeft}px)`;
}

function pintarGrafica() {
  const datos = datosDe(estado.seleccionado);
  const serie = datos.evolucion;
  const duelos = serie.length - 1;
  const mostrados = Math.min(estado.cantidad, duelos);
  const puntos = serie.slice(serie.length - (mostrados + 1));

  $('grafica-lenguaje').textContent = datos.lenguaje;
  $('titulo-elo').textContent = `ELO ${sigla(datos.lenguaje)}`;
  $('valor-elo').textContent = formatoNumero(datos.elo);
  const maximoTexto = formatoNumero(datos.maximo);
  $('detalle-elo').innerHTML = `<span class="texto-largo">Máximo ${maximoTexto}</span><span class="texto-corto">Máx. ${maximoTexto}</span> · #${datos.posicion}`;
  pintarPestanas();

  const grafica = $('grafica');
  const vacia = $('grafica-vacia');
  const diferencia = $('grafica-diferencia');
  const solo = $('grafica-solo');
  const base$ = $('grafica-base');

  if (duelos === 0) {
    grafica.replaceChildren();
    grafica.hidden = true;
    diferencia.hidden = true;
    solo.hidden = true;
    base$.textContent = '';
    vacia.hidden = false;
    vacia.textContent = `Todavía no has jugado duelos de ${datos.lenguaje}. Cuando juegues, aquí verás cómo sube (o baja) tu ELO duelo a duelo.`;
    return;
  }

  grafica.hidden = false;
  vacia.hidden = true;

  const minimo = Math.min(...puntos);
  const maximo = Math.max(...puntos);
  const base = minimo - MARGEN_BASE;
  base$.textContent = `La altura de las barras empieza en ${formatoNumero(base)}, el ELO más bajo que se muestra menos ${MARGEN_BASE}.`;

  const cambio = puntos.at(-1) - puntos[0];
  diferencia.hidden = false;
  diferencia.textContent = `${conSigno(cambio)} ELO`;

  solo.hidden = duelos >= estado.cantidad;
  solo.textContent = `Solo has jugado ${duelos} ${duelos === 1 ? 'duelo' : 'duelos'} en ${datos.lenguaje}.`;

  grafica.replaceChildren(...puntos.map((valor, indice) => crearColumna(valor, puntos.length - 1 - indice, base, maximo)));
  grafica.setAttribute('aria-label', `ELO en ${datos.lenguaje}: empezó en ${formatoNumero(puntos[0])} y está en ${formatoNumero(datos.elo)} tras ${mostrados} ${mostrados === 1 ? 'duelo' : 'duelos'}`);
}

function pintarLenguajes() {
  const filas = estado.perfil.lenguajes.map(({ lenguaje, elo, posicion }) => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'fila-lenguaje';
    boton.dataset.lenguaje = lenguaje;
    boton.setAttribute('aria-pressed', String(lenguaje === estado.seleccionado));

    const marca = document.createElement('span');
    marca.className = 'fila-lenguaje__sigla';
    marca.textContent = sigla(lenguaje);
    const nombre = document.createElement('span');
    nombre.className = 'fila-lenguaje__nombre';
    nombre.textContent = lenguaje;
    const puesto = document.createElement('span');
    puesto.className = 'fila-lenguaje__puesto';
    puesto.textContent = `#${posicion}`;
    const valor = document.createElement('span');
    valor.className = 'fila-lenguaje__elo';
    valor.textContent = formatoNumero(elo);

    boton.append(marca, nombre, puesto, valor);
    boton.addEventListener('click', () => seleccionar(lenguaje));
    const elemento = document.createElement('li');
    elemento.append(boton);
    return elemento;
  });
  $('lista-lenguajes').replaceChildren(...filas);
}

function seleccionar(lenguaje) {
  estado.seleccionado = lenguaje;
  document.querySelectorAll('.fila-lenguaje').forEach((fila) => {
    fila.setAttribute('aria-pressed', String(fila.dataset.lenguaje === lenguaje));
  });
  pintarGrafica();
}

function lenguajeInicial() {
  const { lenguajeFavorito, lenguajes } = estado.perfil;
  if (lenguajeFavorito && lenguajes.some((l) => l.lenguaje === lenguajeFavorito)) return lenguajeFavorito;
  return [...lenguajes].sort((a, b) => b.duelos - a.duelos)[0].lenguaje;
}

function pintarTodo() {
  pintarCabecera();
  pintarLenguajes();
  seleccionar(estado.seleccionado ?? lenguajeInicial());
}

function iniciarRangos() {
  document.querySelectorAll('.perfil-pestanas .d-pestana').forEach((boton) => {
    boton.addEventListener('click', () => {
      estado.cantidad = Number(boton.dataset.cantidad);
      pintarGrafica();
    });
  });
  window.addEventListener('resize', pintarPestanas);
  document.fonts?.ready.then(pintarPestanas);
}

function contarBio() {
  $('contador-bio').textContent = `${$('campo-bio').value.length}/${MAX_BIO}`;
}

function iniciarEdicion() {
  const dialogo = $('dialogo-perfil');
  const formulario = dialogo.querySelector('form');
  const error = $('error-perfil');
  const guardar = $('guardar-perfil');

  $('boton-editar').addEventListener('click', () => {
    const { nick, bio, lenguajeFavoritoElegido } = estado.perfil;
    $('campo-nick').value = nick;
    $('campo-nick').removeAttribute('aria-invalid');
    $('campo-bio').value = bio ?? '';
    const opciones = [['', 'Automático: el que más juegas'], ...estado.lenguajes.map((l) => [l.nombre, l.nombre])];
    $('campo-lenguaje').replaceChildren(...opciones.map(([valor, texto]) => new Option(texto, valor)));
    $('campo-lenguaje').value = lenguajeFavoritoElegido ?? '';
    error.hidden = true;
    contarBio();
    dialogo.showModal();
    $('campo-nick').focus();
  });
  $('cancelar-perfil').addEventListener('click', () => dialogo.close());
  $('campo-bio').addEventListener('input', contarBio);

  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const nick = $('campo-nick').value.trim();
    if (!/^[A-Za-z0-9_]{3,30}$/.test(nick)) {
      $('campo-nick').setAttribute('aria-invalid', 'true');
      error.textContent = 'El nick debe tener entre 3 y 30 caracteres: letras, números o guion bajo';
      error.hidden = false;
      $('campo-nick').focus();
      return;
    }
    $('campo-nick').removeAttribute('aria-invalid');
    guardar.disabled = true;
    guardar.textContent = 'Guardando…';
    try {
      const resultado = await api('/usuarios/yo', {
        metodo: 'PATCH',
        datos: { nick, bio: $('campo-bio').value, lenguajeFavorito: $('campo-lenguaje').value },
      });
      const sesion = leerSesion();
      guardarSesion({ ...sesion, usuario: { ...sesion.usuario, nick: resultado.nick } });
      estado.perfil = await api('/usuarios/yo/perfil');
      if (resultado.lenguajeFavorito) estado.seleccionado = resultado.lenguajeFavorito;
      pintarTodo();
      dialogo.close();
      mostrarToast('Perfil actualizado', 'ok');
    } catch (fallo) {
      error.textContent = fallo.message;
      error.hidden = false;
    } finally {
      guardar.disabled = false;
      guardar.textContent = 'Guardar';
    }
  });
}

async function cargar() {
  const [perfil, lenguajes, cosmeticos] = await Promise.all([api('/usuarios/yo/perfil'), api('/lenguajes'), api('/tienda')]);
  estado.perfil = perfil;
  estado.lenguajes = lenguajes;
  estado.cosmeticos = cosmeticos;
  pintarTodo();
  $('boton-editar').disabled = false;
}

if (exigirSesion()) {
  iniciarCabecera();
  iniciarEdicion();
  iniciarRangos();
  cargar()
    .catch((error) => mostrarToast(error.message, 'error'))
    .finally(() => document.querySelector('.d-principal').removeAttribute('aria-busy'));
}
