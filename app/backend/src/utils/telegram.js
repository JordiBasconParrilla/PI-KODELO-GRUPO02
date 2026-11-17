import { config } from '../config/env.js';
import { HttpError } from './http-error.js';

export function telegramConfigurado() {
  return Boolean(config.telegram.token && config.telegram.chatId);
}

export async function enviarATelegram(texto) {
  if (!telegramConfigurado()) {
    throw new HttpError(503, 'Los avisos todavía no están configurados. Inténtalo más tarde.');
  }
  let respuesta;
  try {
    respuesta = await fetch(`https://api.telegram.org/bot${config.telegram.token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: config.telegram.chatId, text: texto }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new HttpError(503, 'No se ha podido enviar el hilo. Inténtalo dentro de un rato.');
  }
  const datos = await respuesta.json().catch(() => ({}));
  if (!datos.ok) {
    console.error(`Telegram ha rechazado el mensaje: ${datos.description ?? respuesta.status}`);
    throw new HttpError(503, 'No se ha podido enviar el hilo. Inténtalo dentro de un rato.');
  }
}
