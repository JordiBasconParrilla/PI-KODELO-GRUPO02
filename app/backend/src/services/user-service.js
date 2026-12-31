import { mejorRacha } from '../utils/rachas.js';
import { rangoDeElo } from '../utils/rangos.js';
import * as catalogo from '../models/catalog-model.js';
import * as usuarios from '../models/user-model.js';
import * as hilos from '../models/thread-model.js';
import { HttpError } from '../utils/http-error.js';
import { PATRON_NICK } from '../utils/validacion.js';

const MAX_BIO = 280;
const DUELOS_GRAFICA = 20;


export function contarRacha(ultimosGanadores, usuarioId) {
  let racha = 0;
  for (const { ganadorId } of ultimosGanadores) {
    if (ganadorId !== usuarioId) {
      break;
    }
    racha += 1;
  }
  return racha;
}


export function evolucionElo(eloActual, cambiosRecientes) {
  const serie = [eloActual];
  let elo = eloActual;
  for (const cambio of cambiosRecientes) {
    elo -= cambio;
    serie.unshift(elo);
  }
  return serie;
}

export async function perfilPropio(usuarioId) {
  const perfil = await usuarios.buscarPerfil(usuarioId);
  if (!perfil) {
    throw new HttpError(404, 'El usuario no existe');
  }
  const [lenguajes, ultimos, frase] = await Promise.all([
    usuarios.estadisticasPorLenguaje(usuarioId),
    usuarios.ultimosGanadores(usuarioId),
    catalogo.fraseDelDia(),
  ]);
  const esEquipo = perfil.rol === 'ADMIN' || perfil.rol === 'MODERADOR';
  const [hilosSinLeer, hilosSinResponder] = await Promise.all([
    hilos.sinLeerDelUsuario(usuarioId),
    esEquipo ? hilos.sinResponder() : null,
  ]);
  return {
    ...perfil,
    hilosSinLeer,
    hilosSinResponder,
    monedasIlimitadas: perfil.rol === 'ADMIN',
    racha: contarRacha(ultimos, usuarioId),
    eloSemana: lenguajes.reduce((total, l) => total + l.eloSemana, 0),
    lenguajes,
    fraseDelDia: frase,
  };
}

export async function perfilCompleto(usuarioId) {
  const perfil = await usuarios.buscarPerfil(usuarioId);
  if (!perfil) {
    throw new HttpError(404, 'El usuario no existe');
  }
  const [lenguajes, duelos] = await Promise.all([
    usuarios.estadisticasPorLenguaje(usuarioId),
    usuarios.duelosPorLenguaje(usuarioId),
  ]);

  const porLenguaje = lenguajes.map((l) => {
    const propios = duelos.filter((d) => d.lenguaje === l.lenguaje);
    const evolucion = evolucionElo(l.elo, propios.slice(0, DUELOS_GRAFICA).map((d) => d.cambio));
    const todos = evolucionElo(l.elo, propios.map((d) => d.cambio));
    return {
      lenguaje: l.lenguaje,
      elo: l.elo,
      posicion: Number(l.posicion),
      jugadores: Number(l.jugadores),
      duelos: propios.length,
      maximo: Math.max(...todos),
      evolucion,
    };
  });

  const victorias = duelos.filter((d) => d.resultado === 'victoria');
  const masJugado = [...porLenguaje].sort((a, b) => b.duelos - a.duelos || b.elo - a.elo)[0];
  const mejorElo = Math.max(...porLenguaje.map((l) => l.elo));

  return {
    id: perfil.id,
    nick: perfil.nick,
    bio: perfil.bio,
    rol: perfil.rol,
    avatar: perfil.avatar,
    fechaRegistro: perfil.fecha_registro,
    monedas: perfil.monedas,
    monedasIlimitadas: perfil.rol === 'ADMIN',
    rango: porLenguaje.length > 0 ? rangoDeElo(mejorElo) : null,
    lenguajeFavorito: perfil.lenguajeFavorito ?? (masJugado?.duelos > 0 ? masJugado.lenguaje : null),
    lenguajeFavoritoElegido: perfil.lenguajeFavorito,
    duelos: duelos.length,
    victorias: victorias.length,
    derrotas: duelos.filter((d) => d.resultado === 'derrota').length,
    empates: duelos.filter((d) => d.resultado === 'empate').length,
    tiempoMedioVictorias: victorias.length
      ? Math.round(victorias.reduce((total, d) => total + d.segundos, 0) / victorias.length)
      : null,
    lenguajes: porLenguaje,
  };
}

export async function editarPerfil(usuarioId, datos) {
  const nick = typeof datos.nick === 'string' ? datos.nick.trim() : '';
  if (!PATRON_NICK.test(nick)) {
    throw new HttpError(400, 'El nick debe tener entre 3 y 30 caracteres: letras, números o guion bajo');
  }
  const bio = typeof datos.bio === 'string' ? datos.bio.trim() : '';
  if (bio.length > MAX_BIO) {
    throw new HttpError(400, `La biografía no puede pasar de ${MAX_BIO} caracteres`);
  }
  let lenguaje = null;
  if (datos.lenguajeFavorito) {
    lenguaje = await usuarios.buscarLenguaje(String(datos.lenguajeFavorito));
    if (!lenguaje) {
      throw new HttpError(400, 'Ese lenguaje no existe en KODELO');
    }
  }
  if (await usuarios.nickEnUso(nick, usuarioId)) {
    throw new HttpError(409, 'Ese nick ya está en uso');
  }
  await usuarios.actualizarPerfil(usuarioId, { nick, bio: bio || null, lenguajeFavoritoId: lenguaje?.id ?? null });
  return { nick, bio: bio || null, lenguajeFavorito: lenguaje?.nombre ?? null };
}

async function duelosConElo(usuarioId) {
  const [lenguajes, todos] = await Promise.all([
    usuarios.estadisticasPorLenguaje(usuarioId),
    usuarios.duelosFinalizados(usuarioId),
  ]);
  const eloPorLenguaje = new Map(lenguajes.map((l) => [l.lenguaje, l.elo]));
  return todos.map(({ titulo, ...duelo }) => {
    const eloDespues = eloPorLenguaje.get(duelo.lenguaje);
    const eloAntes = eloDespues - duelo.cambio;
    eloPorLenguaje.set(duelo.lenguaje, eloAntes);
    return { ...duelo, problema: titulo, eloAntes, eloDespues };
  });
}

export async function duelosPropios(usuarioId, { resultado = null, limite = 5 } = {}) {
  const todos = await duelosConElo(usuarioId);
  const filtrados = resultado ? todos.filter((d) => d.resultado === resultado) : todos;
  return {
    conteo: {
      todos: todos.length,
      victorias: todos.filter((d) => d.resultado === 'victoria').length,
      derrotas: todos.filter((d) => d.resultado === 'derrota').length,
      empates: todos.filter((d) => d.resultado === 'empate').length,
      mejorRacha: mejorRacha(todos.filter((d) => !d.amistoso).map((d) => d.resultado)),
    },
    duelos: filtrados.slice(0, limite),
  };
}

export async function dueloPropio(usuarioId, dueloId) {
  const duelo = (await duelosConElo(usuarioId)).find((d) => d.id === dueloId);
  if (!duelo) {
    throw new HttpError(404, 'Ese duelo no está en tu historial');
  }
  const [codigo, marca] = await Promise.all([
    usuarios.codigoPropio(dueloId, usuarioId),
    usuarios.marcaDelRival(dueloId, usuarioId),
  ]);
  return { ...duelo, codigo, rival: { ...duelo.rival, ...marca } };
}
