import bcrypt from 'bcryptjs';
import { enTransaccion, pool } from '../db/pool.js';
import * as auditoria from '../models/audit-model.js';
import * as usuarios from '../models/user-model.js';
import { RONDAS_BCRYPT } from '../services/auth-service.js';
import { HttpError } from '../utils/http-error.js';
import { validarRegistro } from '../utils/validacion.js';

const MINIMO = 12;
const { stdin, stdout } = process;
let sobrante = '';

function preguntar(texto, { oculta = false } = {}) {
  stdout.write(texto);
  return new Promise((listo, fallo) => {
    let valor = '';
    const acabar = (hacer) => {
      stdin.off('data', leer);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
      hacer();
    };
    const leer = (trozo) => {
      const letras = [...trozo];
      while (letras.length) {
        const letra = letras.shift();
        if (letra === '\r' || letra === '\n') {
          sobrante = letras.join('');
          acabar(() => listo(valor));
          return;
        }
        if (letra === '\u0003' || letra === '\u0004') {
          acabar(() => fallo(new HttpError(400, 'Cancelado. No se ha creado nada.')));
          return;
        }
        if (letra === '\u007f' || letra === '\b') {
          if (valor && !oculta) stdout.write('\b \b');
          valor = [...valor].slice(0, -1).join('');
        } else if (letra >= ' ') {
          valor += letra;
          if (!oculta) stdout.write(letra);
        }
      }
    };
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.on('data', leer);
    stdin.resume();
    if (sobrante) {
      const pendiente = sobrante;
      sobrante = '';
      leer(pendiente);
    }
  });
}

async function exigirQueNoHaya(conexion) {
  const [admins] = await conexion.query("SELECT id FROM usuario WHERE rol = 'ADMIN' LIMIT 1 FOR UPDATE");
  if (admins.length) {
    throw new HttpError(409, 'Ya hay un administrador. Los demás se nombran desde Cuentas, en la web.');
  }
}

async function crearAdmin() {
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new HttpError(400, 'Este comando pide la contraseña por teclado: ejecútalo en una Terminal, sin tuberías.');
  }
  await enTransaccion(exigirQueNoHaya);
  const nick = await preguntar('Nick: ');
  const email = await preguntar('Email: ');
  const password = await preguntar(`Contraseña (${MINIMO} caracteres o más, no se ve al escribir): `, { oculta: true });
  const datos = validarRegistro({ nick: nick.trim(), email, password });
  if (password.length < MINIMO) {
    throw new HttpError(400, `La contraseña del administrador necesita ${MINIMO} caracteres o más.`);
  }
  if ((await preguntar('Repítela: ', { oculta: true })) !== password) {
    throw new HttpError(400, 'Las contraseñas no coinciden. No se ha creado nada.');
  }
  const passwordHash = await bcrypt.hash(password, RONDAS_BCRYPT);
  await enTransaccion(async (conexion) => {
    await exigirQueNoHaya(conexion);
    const id = await usuarios.crear(conexion, { nick: datos.nick, email: datos.email, passwordHash });
    await usuarios.crearEloPorLenguaje(conexion, id);
    await usuarios.darAvatarInicial(conexion, id);
    await conexion.query("UPDATE usuario SET rol = 'ADMIN' WHERE id = ?", [id]);
    await auditoria.registrar(conexion, id, 'Creó la primera cuenta de administrador');
  });
  console.log(`Administrador ${datos.nick} creado. Ya puede entrar en la web.`);
}

try {
  await crearAdmin();
} catch (error) {
  if (error instanceof HttpError) console.error(error.message);
  else if (error.code === 'ER_DUP_ENTRY') console.error('Ese nick o ese email ya están en uso.');
  else console.error(`No se ha podido crear: ${error.code ?? error.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
