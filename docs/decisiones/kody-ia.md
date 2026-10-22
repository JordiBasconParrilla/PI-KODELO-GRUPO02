# KODY y la IA

KODY es la mascota de KODELO. Tiene su propia página en el menú y una tarjeta en la Arena.

## Funciones

| Función | Necesita IA | Dónde |
| --- | --- | --- |
| Mensaje personalizado y rachas | No (consultas SQL) | Página de KODY |
| Frase del día | No: 30 frases propias, la elige el día del año, igual para todos | Página de KODY |
| Chat de dudas de programación | Sí | Página de KODY; bloqueado en duelos clasificatorios |
| Ayudas en el duelo: *Revisar mi código* y *Dame una pista* | Revisar: ejecuta los tests; pista: pistas escritas por problema (o IA) | Arena: **3 por duelo**; en Práctica, ilimitadas |

Otras ideas propuestas para más adelante: análisis post-duelo con IA (la más vistosa para la defensa), objetivo siguiente, punto débil por tipo de problema, avisos de la tienda, estados de ánimo de KODY según la racha.

**Juego limpio:** el servidor lleva la cuenta de las ayudas (no el navegador, que se puede manipular) y avisa al rival por WebSocket. En la Arena se ve cuántas ha gastado cada uno.

## Qué API usar

Claude Pro **no incluye** acceso a la API (se paga aparte en la Claude Console). Opciones gratuitas valoradas (19/10/2026):

| Proveedor | Ventaja | Inconveniente |
| --- | --- | --- |
| **Google Gemini Flash** (AI Studio) | La mejor calidad gratis, entiende bien el código | Límites estrictos sin facturación; el plan gratuito no puede servir a usuarios reales del EEE |
| Groq | Muy rápido, modelos abiertos | Pide verificar el teléfono |
| OpenRouter | Una clave para muchos modelos | 50 peticiones al día en los gratuitos |
| Mistral | Europea, sin tarjeta | — |

**Decisión:** Gemini Flash para desarrollo y la defensa; Groq u OpenRouter como plan B. Los tres aceptan el formato de OpenAI, así que se cambia de proveedor solo con el `.env`:

```env
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
AI_API_KEY=tu_clave
AI_MODEL=gemini-flash-latest
```

```js
// app/backend/src/kody.js (propuesta)
export async function pedirPista(enunciado, codigoUsuario) {
  const res = await fetch(`${process.env.AI_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.AI_API_KEY}` },
    body: JSON.stringify({
      model: process.env.AI_MODEL,
      messages: [
        { role: "system", content: "Eres KODY, mascota de KODELO. Da UNA pista breve en español. Nunca des la solución ni código completo." },
        { role: "user", content: `Ejercicio:\n${enunciado}\n\nCódigo del alumno:\n${codigoUsuario}` },
      ],
    }),
  });
  if (!res.ok) throw new Error(`IA respondió ${res.status}`);
  const data = await res.json();
  return data.choices[0].message.content;
}
```

## Reglas

- **La clave solo en el backend**, en `.env` (que no se sube). Nunca en el frontend.
- **Límite de mensajes por usuario**, para no agotar la cuota gratuita.
- **Si la IA falla**, KODY dice «ahora no puedo ayudarte» y la partida sigue.
- Las respuestas se pintan como texto, nunca como HTML.
