import { WebSocketServer } from 'ws';
import { verificarToken } from '../middlewares/auth-middleware.js';
import * as modelo from '../models/duel-model.js';
import { duelos } from '../services/duel-service.js';
import { HttpError } from '../utils/http-error.js';

const OPCIONES = {
  latidoMs: 10_000,
  esperaEntrarMs: 5000,
  tamanoMaximo: 2048,
  mensajesPorSegundo: 10,
  rafaga: 20,
  conexionesPorUsuario: 5,
  sinIdentificar: 200,
};

export const CIERRES = {
  SESION: [4401, 'Sesión no válida'],
  BLOQUEADA: [4403, 'Cuenta bloqueada'],
  ESPERA: [4408, 'No has enviado tu sesión a tiempo'],
  PESTANAS: [4409, 'Demasiadas pestañas abiertas'],
  RAPIDO: [4429, 'Demasiados mensajes'],
  TOKEN_EN_URL: [4400, 'La sesión no puede ir en la dirección'],
  LLENO: [1013, 'Servidor ocupado'],
};

const ACCIONES = {
  ping: (gestor, usuario, datos, enviar) => enviar('pong'),
  buscar: (gestor, usuario, { lenguaje }) => gestor.buscar(usuario, lenguaje),
  cancelar_busqueda: (gestor, usuario) => gestor.cancelarBusqueda(usuario),
  crear_sala: (gestor, usuario, { lenguaje }) => gestor.crearSala(usuario, lenguaje),
  cerrar_sala: (gestor, usuario) => gestor.salirDeSala(usuario),
  entrar_sala: (gestor, usuario, { codigo }) => gestor.entrarEnSala(usuario, codigo),
  rendirse: (gestor, usuario) => gestor.rendirse(usuario),
  revancha: (gestor, usuario, { dueloId }) => gestor.pedirRevancha(usuario, dueloId),
  rechazar_revancha: (gestor, usuario, { dueloId }) => gestor.rechazarRevancha(usuario, dueloId),
};

function leer(mensaje, binario) {
  if (binario) return null;
  try {
    const datos = JSON.parse(mensaje.toString());
    return datos && typeof datos === 'object' && !Array.isArray(datos) && typeof datos.tipo === 'string' ? datos : null;
  } catch {
    return null;
  }
}

export function iniciarSocketDuelos(servidor, gestor = duelos, opciones = {}) {
  const limites = { ...OPCIONES, ...opciones };
  const wss = new WebSocketServer({ server: servidor, path: '/ws', maxPayload: limites.tamanoMaximo, perMessageDeflate: false });
  const porUsuario = new Map();
  let sinIdentificar = 0;

  async function identificar(socket, datos, enviar) {
    let usuario;
    try {
      usuario = verificarToken(typeof datos.token === 'string' ? datos.token : '');
    } catch {
      socket.close(...CIERRES.SESION);
      return;
    }
    const [bloqueados, ultimoDuelo] = await Promise.all([modelo.sinPermiso([usuario.id]), modelo.ultimoReciente(usuario.id)]);
    if (socket.readyState !== socket.OPEN) return;
    if (bloqueados.length) {
      socket.close(...CIERRES.BLOQUEADA);
      return;
    }
    const propios = porUsuario.get(usuario.id) ?? [];
    porUsuario.set(usuario.id, [...propios, socket]);
    socket.usuario = usuario;
    clearTimeout(socket.espera);
    sinIdentificar -= 1;
    gestor.conectar(usuario.id, enviar);
    if (propios.length >= limites.conexionesPorUsuario) propios[0].close(...CIERRES.PESTANAS);
    enviar('bienvenida', { usuarioId: usuario.id, ...gestor.situacionDe(usuario.id), ultimoDuelo });
  }

  function salir(socket, enviar) {
    clearTimeout(socket.espera);
    if (!socket.usuario) {
      sinIdentificar -= 1;
      return;
    }
    const { id } = socket.usuario;
    const quedan = (porUsuario.get(id) ?? []).filter((otro) => otro !== socket);
    if (quedan.length) porUsuario.set(id, quedan);
    else porUsuario.delete(id);
    gestor.desconectar(id, enviar);
  }

  wss.on('connection', (socket, peticion) => {
    socket.on('error', () => {});
    if (peticion.url.includes('?')) {
      socket.close(...CIERRES.TOKEN_EN_URL);
      return;
    }
    if (sinIdentificar >= limites.sinIdentificar) {
      socket.close(...CIERRES.LLENO);
      return;
    }
    sinIdentificar += 1;
    socket.vivo = true;
    socket.espera = setTimeout(() => socket.close(...CIERRES.ESPERA), limites.esperaEntrarMs);
    const enviar = (tipo, datos = {}) => {
      if (socket.readyState !== socket.OPEN) return;
      socket.send(JSON.stringify({ tipo, ...datos }));
      if (tipo === 'expulsado') socket.close(...CIERRES.BLOQUEADA);
    };
    const cupo = { quedan: limites.rafaga, momento: performance.now() };

    socket.on('pong', () => { socket.vivo = true; });
    socket.on('close', () => salir(socket, enviar));
    socket.on('message', async (mensaje, binario) => {
      if (socket.readyState !== socket.OPEN) return;
      const ahora = performance.now();
      cupo.quedan = Math.min(limites.rafaga, cupo.quedan + ((ahora - cupo.momento) / 1000) * limites.mensajesPorSegundo) - 1;
      cupo.momento = ahora;
      if (cupo.quedan < 0) {
        socket.close(...CIERRES.RAPIDO);
        return;
      }
      const datos = leer(mensaje, binario);
      const tipo = datos?.tipo;
      try {
        if (!datos) throw Object.assign(new HttpError(400, 'El mensaje no es válido'), { codigo: 'MENSAJE_NO_VALIDO' });
        if (!socket.usuario) {
          if (tipo !== 'entrar' || socket.entrando) throw Object.assign(new HttpError(401, 'Envía primero tu sesión'), { codigo: 'SIN_SESION' });
          socket.entrando = true;
          await identificar(socket, datos, enviar);
          return;
        }
        if (!Object.hasOwn(ACCIONES, tipo)) throw Object.assign(new HttpError(400, 'Ese mensaje no existe'), { codigo: 'MENSAJE_DESCONOCIDO' });
        await ACCIONES[tipo](gestor, socket.usuario, datos, enviar);
      } catch (error) {
        if (error instanceof HttpError) {
          enviar('error', { codigo: error.codigo ?? 'ERROR', mensaje: error.message, en: tipo });
          return;
        }
        console.error(`[socket] ${error.code ?? error.message}`);
        enviar('error', { codigo: 'ERROR', mensaje: 'Ha ocurrido un error. Inténtalo otra vez.', en: tipo });
        if (!socket.usuario) socket.close(1011, 'Error del servidor');
      }
    });
  });

  const latido = setInterval(() => {
    for (const socket of wss.clients) {
      if (!socket.vivo) {
        socket.terminate();
        continue;
      }
      socket.vivo = false;
      socket.ping();
    }
  }, limites.latidoMs);

  wss.on('close', () => clearInterval(latido));
  return wss;
}
