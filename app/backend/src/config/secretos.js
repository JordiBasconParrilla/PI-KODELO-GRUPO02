export const HASH_DE_EJEMPLO = '$2b$10$gnVtG7Aj3r8e9IXfvoC9feKLSskBcSUcoQVIVZEWjHcFs1YqjvsZi';

const MINIMOS = { JWT_SECRET: 32, DB_PASSWORD: 16, DB_ROOT_PASSWORD: 16 };
const DE_EJEMPLO = /cambia|ejemplo|example|changeme|change[-_ ]?me|prueba|test|secret|contrase|passw|kodelo|admin|root|qwerty|1234567|abcdef0123/i;

export function revisarSecretos(entorno, nombres = Object.keys(MINIMOS)) {
  const fallos = [];
  for (const nombre of nombres) {
    const valor = entorno[nombre] ?? '';
    if (!valor.trim()) fallos.push(`${nombre} está vacía`);
    else if (DE_EJEMPLO.test(valor)) fallos.push(`${nombre} es de ejemplo o fácil de adivinar`);
    else if (valor.length < MINIMOS[nombre]) fallos.push(`${nombre} es corta: necesita ${MINIMOS[nombre]} caracteres o más`);
    else if (new Set(valor).size < 8) fallos.push(`${nombre} repite demasiado los mismos caracteres`);
  }
  const usados = nombres.map((nombre) => entorno[nombre]).filter(Boolean);
  if (new Set(usados).size < usados.length) fallos.push('Hay contraseñas repetidas: cada una tiene que ser distinta');
  return fallos;
}

export function exigirSecretos(entorno, nombres) {
  const fallos = revisarSecretos(entorno, nombres);
  if (!fallos.length) return;
  console.error('KODELO no arranca en producción:');
  for (const fallo of fallos) console.error(`  - ${fallo}`);
  process.exit(1);
}
