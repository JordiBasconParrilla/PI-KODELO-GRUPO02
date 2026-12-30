import { api, exigirSesion, guardarSesion, leerSesion } from './api.js';
import { mostrarToast } from './barra-lateral.js';
import { iniciarCabecera } from './cabecera.js';
import { KODY } from './kody.js';
import { sigla } from './lenguajes.js';

const MAX_BIO = 280;

const $ = (id) => document.getElementById(id);

const estado = {
  perfil: null,
  lenguajes: [],
  seleccionado: null,
  kody: null,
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
  if (numero > 0) return `+${numero}`;
  if (numero < 0) return `−${Math.abs(numero)}`;
  return '±0';
}

function datosDe(nombre) {
  return estado.perfil.lenguajes.find((l) => l.lenguaje === nombre);
}

function pintarAvatar() {
  const { avatar, nick } = estado.perfil;
  const caja = $('perfil-avatar');
  caja.classList.toggle('perfil__avatar--imagen', Boolean(avatar));
  if (avatar) {
    const imagen = document.createElement('img');
    imagen.src = `/${avatar}`;
    imagen.alt = '';
    imagen.width = 112;
    imagen.height = 112;
    caja.replaceChildren(imagen);
  } else {
    caja.textContent = nick.charAt(0).toUpperCase();
  }
}

function pintarCabecera() {
  const { nick, bio, rango, lenguajeFavorito, fechaRegistro: alta, duelos, victorias, derrotas, tiempoMedioVictorias } = estado.perfil;
  document.title = `${nick} · Perfil · KODELO`;
  pintarAvatar();
  $('perfil-nick').textContent = nick;
  $('perfil-rango').textContent = rango;
  $('perfil-rango').hidden = false;
  $('perfil-bio').textContent = bio || 'Todavía no has escrito tu biografía.';
  $('perfil-bio').classList.toggle('perfil__bio--vacia', !bio);
  const partes = [];
  if (lenguajeFavorito) partes.push(`Favorito: ${lenguajeFavorito}`);
  partes.push(`Miembro desde ${fechaRegistro(alta)}`);
  $('perfil-meta').textContent = partes.join(' · ');

  $('valor-duelos').textContent = duelos;
  $('detalle-duelos').textContent = duelos ? `${victorias} V · ${derrotas} D` : 'Aún no has jugado ninguno';
  $('valor-tiempo').textContent = duracion(tiempoMedioVictorias);
  $('detalle-tiempo').textContent = tiempoMedioVictorias === null ? 'cuando ganes tu primer duelo' : 'en victorias';
}

function crearBarra(valor, indice, serie) {
  const barra = document.createElement('span');
  const anterior = serie[indice - 1];
  const ultima = indice === serie.length - 1;
  barra.className = 'grafica__barra';
  if (ultima) barra.classList.add('grafica__barra--actual');
  const cambio = anterior === undefined ? null : valor - anterior;
  barra.title = indice === 0 ? `Antes del primer duelo: ${valor}` : `Duelo ${indice}: ${valor} (${conSigno(cambio)})`;
  barra.style.animationDelay = `${indice * 25}ms`;
  return barra;
}

function pintarGrafica() {
  const datos = datosDe(estado.seleccionado);
  const serie = datos.evolucion;
  const duelos = serie.length - 1;
  $('grafica-titulo').textContent = `Evolución del ELO · ${datos.lenguaje}`;
  $('grafica-subtitulo').textContent = duelos > 0
    ? `${duelos === 1 ? 'Último duelo' : `Últimos ${duelos} duelos`} · máximo ${Math.max(...serie)}`
    : 'Sin duelos todavía';

  $('titulo-elo').textContent = `ELO en ${datos.lenguaje}`;
  $('valor-elo').textContent = datos.elo;
  $('detalle-elo').textContent = `Máximo: ${datos.maximo} · #${datos.posicion} de ${datos.jugadores}`;

  const grafica = $('grafica');
  const vacia = $('grafica-vacia');
  if (duelos === 0) {
    grafica.replaceChildren();
    grafica.hidden = true;
    vacia.hidden = false;
    vacia.textContent = `Todavía no has jugado duelos de ${datos.lenguaje}. Cuando juegues, aquí verás cómo sube (o baja) tu ELO duelo a duelo.`;
    return;
  }
  grafica.hidden = false;
  vacia.hidden = true;
  const minimo = Math.min(...serie);
  const maximo = Math.max(...serie);
  const suelo = minimo - Math.max(20, (maximo - minimo) * 0.6);
  const techo = maximo;
  const barras = serie.map((valor, indice) => {
    const barra = crearBarra(valor, indice, serie);
    barra.style.height = `${12 + ((valor - suelo) / (techo - suelo || 1)) * 88}%`;
    return barra;
  });
  grafica.replaceChildren(...barras);
  grafica.setAttribute('aria-label', `ELO en ${datos.lenguaje}: empezó en ${serie[0]} y está en ${datos.elo} tras ${duelos} ${duelos === 1 ? 'duelo' : 'duelos'}`);
}

function pintarLenguajes() {
  const elos = estado.perfil.lenguajes.map((l) => l.elo);
  const suelo = Math.min(1000, Math.min(...elos) - 50);
  const techo = Math.max(1400, Math.max(...elos) + 50);
  const filas = estado.perfil.lenguajes.map(({ lenguaje, elo, duelos }) => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'fila-lenguaje';
    boton.dataset.lenguaje = lenguaje;
    boton.setAttribute('aria-pressed', String(lenguaje === estado.seleccionado));
    boton.title = `${duelos} ${duelos === 1 ? 'duelo' : 'duelos'} de ${lenguaje}`;

    const marca = document.createElement('span');
    marca.className = 'fila-lenguaje__sigla';
    marca.textContent = sigla(lenguaje);
    const nombre = document.createElement('span');
    nombre.className = 'fila-lenguaje__nombre';
    nombre.textContent = lenguaje;
    const pista = document.createElement('span');
    pista.className = 'fila-lenguaje__pista';
    pista.setAttribute('aria-hidden', 'true');
    const relleno = document.createElement('span');
    relleno.className = 'fila-lenguaje__relleno';
    relleno.style.width = `${Math.max(4, ((elo - suelo) / (techo - suelo)) * 100)}%`;
    pista.append(relleno);
    const valor = document.createElement('span');
    valor.className = 'fila-lenguaje__elo';
    valor.textContent = elo;

    boton.append(marca, nombre, pista, valor);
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

function montarKody() {
  const banner = $('perfil-banner');
  estado.kody = KODY.montar(banner, {
    modo: 'libre',
    escala: 0.7,
    zonaIzq: 0.35,
    id: 'Perfil',
    saludo: () => `¡Hola, ${estado.perfil?.nick ?? 'campeón'}!`,
  });
  setTimeout(() => estado.kody.hacer('saludar'), 600);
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
      estado.kody?.hacer('celebrar', '¡Perfil al día!');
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
  const [perfil, lenguajes] = await Promise.all([api('/usuarios/yo/perfil'), api('/lenguajes')]);
  estado.perfil = perfil;
  estado.lenguajes = lenguajes;
  pintarTodo();
  $('boton-editar').disabled = false;
}

if (exigirSesion()) {
  iniciarCabecera();
  iniciarEdicion();
  montarKody();
  cargar()
    .catch((error) => mostrarToast(error.message, 'error'))
    .finally(() => document.querySelector('.contenido').removeAttribute('aria-busy'));
}
