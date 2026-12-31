import { api } from './api.js';
import { $ } from './dom.js';
import { formatoNumero } from './formato.js';
import { KODY } from './kody.js';
import { DIFICULTADES } from './lenguajes.js';
import { resaltar } from './resaltado.js';
import { limpiarTests, mostrarVeredicto, nombreDe, prepararTests } from './resultados.js';

const ARCHIVOS = { Python: 'solucion.py', JavaScript: 'solucion.js', Java: 'Main.java', PHP: 'solucion.php', SQL: 'solucion.sql', HTML: 'index.html', CSS: 'estilos.css' };
const PLANTILLAS = {
  Python: 'datos = input()\n',
  JavaScript: "const entrada = require('fs').readFileSync(0, 'utf8').trim();\n",
  Java: 'import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n    }\n}\n',
  PHP: '<?php\n$entrada = trim(stream_get_contents(STDIN));\n',
  SQL: 'SELECT\n',
};

const borrador = { clave: null, lenguaje: null, preparado: false };

function animarKody() {
  const kody = $('kody-ayudas');
  kody.classList.remove('ayudas__kody--salta');
  void kody.offsetWidth;
  kody.classList.add('ayudas__kody--salta');
}

function crearEjemplo({ entrada, salida_esperada: salida }, indice, total) {
  const bloque = document.createElement('div');
  bloque.className = 'ejemplo';
  const titulo = document.createElement('h2');
  titulo.className = 'ejemplo__titulo';
  titulo.textContent = total > 1 ? `EJEMPLO ${indice + 1}` : 'EJEMPLO';
  const caja = document.createElement('div');
  caja.className = 'ejemplo__caja';
  for (const [etiqueta, valor] of [['Entrada', entrada], ['Salida', salida]]) {
    const fila = document.createElement('div');
    const nombre = document.createElement('span');
    nombre.className = 'ejemplo__etiqueta';
    nombre.textContent = etiqueta;
    const contenido = document.createElement('pre');
    contenido.className = 'ejemplo__valor';
    contenido.textContent = valor;
    fila.append(nombre, contenido);
    caja.append(fila);
  }
  bloque.append(titulo, caja);
  return bloque;
}

export function pintarProblema(problema) {
  $('titulo-problema').textContent = problema.titulo;
  $('enunciado').textContent = problema.enunciado;
  document.title = `${problema.titulo} · Arena · KODELO`;

  const limites = $('limites');
  limites.replaceChildren(
    ...[DIFICULTADES[problema.dificultad]?.[0] ?? problema.dificultad, `${formatoNumero(problema.limite_tiempo_ms / 1000)} s`, `${problema.limite_memoria_mb} MB`].map((t) => {
      const etiqueta = document.createElement('span');
      etiqueta.textContent = t;
      return etiqueta;
    })
  );

  $('ejemplos').replaceChildren(...problema.ejemplos.map((e, i) => crearEjemplo(e, i, problema.ejemplos.length)));

  prepararTests(problema);
}

function pintarEditor() {
  const editor = $('codigo');
  const lineas = editor.value.split('\n').length;
  $('numeros').textContent = Array.from({ length: lineas }, (_, i) => i + 1).join('\n');
  $('codigo-pintado').replaceChildren(...resaltar(editor.value, borrador.lenguaje));
  moverEditor();
}

function moverEditor() {
  const editor = $('codigo');
  $('codigo-pintado').style.transform = `translate(${-editor.scrollLeft}px, ${-editor.scrollTop}px)`;
  $('numeros').scrollTop = editor.scrollTop;
}

function guardarBorrador() {
  try {
    localStorage.setItem(borrador.clave, $('codigo').value);
  } catch {}
}

function prepararEditor() {
  if (borrador.preparado) return;
  borrador.preparado = true;
  const editor = $('codigo');
  const cambiar = () => {
    pintarEditor();
    guardarBorrador();
    KODY.momento($('kody-ayudas'), 'abajo', 1500);
  };
  editor.addEventListener('input', cambiar);
  editor.addEventListener('scroll', moverEditor);
  editor.addEventListener('keydown', (evento) => {
    const { selectionStart: inicio, selectionEnd: fin, value } = editor;
    if (evento.key === 'Tab') {
      evento.preventDefault();
      editor.setRangeText('    ', inicio, fin, 'end');
    } else if (evento.key === 'Enter') {
      evento.preventDefault();
      const lineaActual = value.slice(value.lastIndexOf('\n', inicio - 1) + 1, inicio);
      const sangria = lineaActual.match(/^\s*/)[0];
      const extra = /[:{([]\s*$/.test(lineaActual) ? '    ' : '';
      editor.setRangeText(`\n${sangria}${extra}`, inicio, fin, 'end');
    } else {
      return;
    }
    cambiar();
  });

}

export function abrirEditor(lenguaje, clave) {
  const editor = $('codigo');
  let guardado = null;
  try {
    guardado = localStorage.getItem(clave);
  } catch {}
  Object.assign(borrador, { clave, lenguaje });
  editor.readOnly = false;
  editor.value = guardado ?? PLANTILLAS[lenguaje] ?? '';
  $('nombre-archivo').textContent = ARCHIVOS[lenguaje] ?? 'solucion.txt';
  prepararEditor();
  pintarEditor();
  editor.focus();
  editor.setSelectionRange(editor.value.length, editor.value.length);
}

export function avisar(texto) {
  $('aviso-tests').textContent = texto;
}

function codigoVacio() {
  const codigo = $('codigo').value.trim();
  return !codigo || Object.values(PLANTILLAS).some((p) => p.trim() === codigo);
}

export function iniciarAyudas(practica) {
  if (practica) {
    $('contador-ayudas').textContent = 'Ilimitadas';
    $('puntos-ayudas').hidden = true;
    $('mensaje-kody').textContent = 'En práctica no hay límite de ayudas. Pídeme una pista o que revise tu código cuando quieras.';
  }
  document.querySelectorAll('[data-ayuda]').forEach((boton) => {
    boton.addEventListener('click', () => {
      const pista = boton.dataset.ayuda === 'pista';
      animarKody();
      if (pista) KODY.momento($('kody-ayudas'), 'intriga');
      $('mensaje-kody').textContent = pista
        ? 'Las pistas con IA llegan en la siguiente revisión. De momento: vuelve a leer el ejemplo y piensa en los casos límite.'
        : 'La revisión de código con IA llega en la siguiente revisión. De momento: comprueba que lees la entrada y escribes la salida exactamente como en el ejemplo.';
    });
  });
}

function superadosDe({ superados, total }, soloEjemplos) {
  const que = soloEjemplos ? 'ejemplo' : 'test';
  return total === 1 ? `${superados} de 1 ${que}` : `${superados} de ${total} ${que}s`;
}

export async function corregir({ boton, ruta, soloEjemplos, alTerminar, alFallar }) {
  if (codigoVacio()) {
    avisar(`Escribe tu solución antes de ${soloEjemplos ? 'ejecutarla' : 'enviarla'}.`);
    return;
  }
  const botones = [$('boton-ejecutar'), $('boton-enviar')];
  const rotulo = boton.textContent;
  botones.forEach((b) => { b.disabled = true; });
  boton.textContent = soloEjemplos ? 'Ejecutando…' : 'Corrigiendo…';
  limpiarTests();
  const kody = $('kody-ayudas');
  KODY.ocupar(kody, 'esfuerzo');
  const espera = soloEjemplos ? 'Probando tu código con los ejemplos…' : 'Probando tu código con todos los tests…';
  avisar(espera);
  $('correccion').textContent = espera;
  try {
    const veredicto = await api(ruta, { metodo: 'POST', datos: { codigo: $('codigo').value } });
    mostrarVeredicto(veredicto, soloEjemplos);
    avisar('');
    $('correccion').textContent = `${nombreDe(veredicto.estado)}. Superas ${superadosDe(veredicto, soloEjemplos)}.`;
    animarKody();
    KODY.desocupar(kody);
    if (veredicto.estado === 'ERROR_COMPILACION') KODY.momento(kody, 'harto');
    if (veredicto.estado === 'CORRECTO' && !soloEjemplos) KODY.momento(kody, 'contento');
    alTerminar?.(veredicto);
  } catch (error) {
    avisar(error.message);
    $('correccion').textContent = error.message;
    KODY.desocupar(kody);
    if (error.estado === 0 || error.estado >= 500) KODY.momento(kody, 'mareado');
    alFallar?.(error);
  } finally {
    boton.textContent = rotulo;
    botones.forEach((b) => { b.disabled = $('codigo').readOnly; });
  }
}

