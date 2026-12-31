import { exigirSecretos } from '../config/secretos.js';

exigirSecretos(process.env);
console.log('Contraseñas de producción correctas');
