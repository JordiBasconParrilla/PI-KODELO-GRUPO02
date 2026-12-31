import { cerrarSesion, leerSesion } from './api.js';

const REINTENTO_MS = 1000;
const SIN_REINTENTO = { 4409: 'PESTANAS', 4400: 'ERROR' };

export function conectarDuelo(alRecibir) {
  let socket = null;
  let cerrada = false;
  let identificada = false;
  let espera = null;

  function abrir() {
    const protocolo = location.protocol === 'https:' ? 'wss:' : 'ws:';
    socket = new WebSocket(`${protocolo}//${location.host}/ws`);
    identificada = false;
    socket.addEventListener('open', () => {
      socket.send(JSON.stringify({ tipo: 'entrar', token: leerSesion()?.token ?? '' }));
    });
    socket.addEventListener('message', ({ data }) => {
      const mensaje = JSON.parse(data);
      if (mensaje.tipo === 'bienvenida') identificada = true;
      alRecibir(mensaje);
    });
    socket.addEventListener('close', ({ code }) => {
      if (cerrada) return;
      if (code === 4401 || code === 4403) {
        cerrada = true;
        cerrarSesion();
        return;
      }
      if (SIN_REINTENTO[code]) {
        cerrada = true;
        alRecibir({ tipo: 'sin_conexion', motivo: SIN_REINTENTO[code] });
        return;
      }
      alRecibir({ tipo: 'conexion_perdida', estaba: identificada });
      espera = setTimeout(abrir, REINTENTO_MS);
    });
  }

  abrir();

  return {
    enviar(tipo, datos = {}) {
      if (socket.readyState !== WebSocket.OPEN || !identificada) return false;
      socket.send(JSON.stringify({ tipo, ...datos }));
      return true;
    },
    cerrar() {
      cerrada = true;
      clearTimeout(espera);
      socket.close();
    },
  };
}
