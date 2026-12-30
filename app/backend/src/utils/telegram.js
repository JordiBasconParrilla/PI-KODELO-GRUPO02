import { config } from '../config/env.js';

export function telegramConfigurado() {
  return Boolean(config.telegram.token && config.telegram.chatId);
}

export async function enviarAviso(texto) {
  if (!telegramConfigurado()) {
    return { enviado: false, motivo: 'no configurado' };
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
    return { enviado: false, motivo: 'sin respuesta' };
  }
  const datos = await respuesta.json().catch(() => ({}));
  if (!datos.ok) {
    return { enviado: false, motivo: `rechazado (${respuesta.status})` };
  }
  return { enviado: true };
}
