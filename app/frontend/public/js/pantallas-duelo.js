import { $, h } from './dom.js';
import { claseColor, conSigno, duracion } from './duelo-comun.js';
import { formatoNumero } from './formato.js';
import { KODY } from './kody.js';
import { DIFICULTADES } from './lenguajes.js';

const LOGO = 'M832 304H890C922 304 942 330 936 368L878 676C870 712 890 739 920 739C948 739 966 718 982 688L1018 616C1040 572 1076 548 1130 548H1236C1262 548 1274 572 1262 600L1214 696C1192 742 1162 766 1112 766H1060C1042 766 1036 780 1046 796L1140 944C1152 964 1168 974 1190 976C1210 980 1217 1000 1212 1030C1204 1086 1176 1112 1116 1112C1050 1112 1008 1084 990 1026C972 972 948 908 930 858C918 820 876 816 852 856C846 866 843 874 841 886L812 1046C804 1088 782 1109 748 1109H684C650 1109 634 1082 638 1046L766 362C774 324 798 304 832 304Z';
const SIN_RIVALES_MS = 60_000;
const VENTANA_ELO = 900;
const PASOS = ['1', '2', '3', '+'];

let reloj = null;

function cadaPoco(pintar, ms = 200) {
  clearInterval(reloj);
  pintar();
  reloj = setInterval(pintar, ms);
}

export function pararPantalla() {
  clearInterval(reloj);
}

function marca() {
  const enlace = h('a', { clase: 'd-marca', href: '/inicio', 'aria-label': 'KODELO, ir a Inicio' });
  enlace.innerHTML = `<svg viewBox="636 302 632 812" aria-hidden="true"><path fill="#8E88FF" d="${LOGO}"></path></svg><span>KODELO</span>`;
  return enlace;
}

function cabecera(centro, derecha) {
  return h('header', { clase: 'duelo__cabecera' }, marca(), h('div', { clase: 'duelo__estado', role: 'status' }, ...centro), h('div', { clase: 'duelo__salida' }, derecha));
}

function mostrar(clase, ...partes) {
  const flujo = $('flujo');
  flujo.className = `duelo duelo--${clase}`;
  const [arriba, ...resto] = partes;
  flujo.replaceChildren(arriba, $('avisos-duelo'), ...resto);
}

function panel(rotulo, clase, etiqueta, ...contenido) {
  return h('section', { clase: `duelo-panel ${clase}`, 'aria-label': etiqueta },
    h('div', { clase: 'd-panel__capa', 'aria-hidden': 'true' },
      h('div', { clase: 'd-panel__fila-capa' },
        h('span', { clase: 'd-panel__blanco d-panel__blanco--izq' }),
        h('div', { clase: 'd-panel__hueco' },
          h('span', { clase: 'd-panel__curva d-panel__curva--izq' }),
          h('span', { clase: 'd-panel__curva d-panel__curva--der' }),
          h('span', { clase: 'duelo-panel__pestana' }, rotulo)),
        h('span', { clase: 'd-panel__blanco d-panel__blanco--der' })),
      h('div', { clase: 'd-panel__base' })),
    ...contenido);
}

function inicial(nick, clase) {
  return h('b', { clase: `duelo-inicial ${clase} ${claseColor(nick)}`, 'aria-hidden': 'true' }, nick.charAt(0).toUpperCase());
}

function incognita(clase) {
  return h('span', { clase: `duelo-incognita ${clase}`, 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('b', {}, '?'));
}

function bocadillo(cara, tamano, texto, clase = '') {
  return h('div', { clase: `duelo-kody ${clase}`.trim() }, h('span', { clase: 'duelo-kody__cara' }, KODY.cara(cara, tamano)), h('p', { clase: 'duelo-kody__texto' }, texto));
}

export function pintarEspera(texto) {
  pararPantalla();
  mostrar('espera', cabecera([texto], ''));
}

export function pintarBusqueda({ lenguaje, elo, rango, esperaMs, ampliaCadaMs, duracionMs, monedas }, { nick, oculto, alCancelar, alPracticar, alSeguir }) {
  const desde = performance.now() - esperaMs;
  const tiempo = h('span', { clase: 'duelo__reloj', role: 'timer' });
  const minimo = elo - VENTANA_ELO / 2;
  const recorte = (valor) => Math.max(0, Math.min(100, ((valor - minimo) / VENTANA_ELO) * 100));
  const [izquierda, derecha] = [recorte(elo - rango), recorte(elo + rango)];
  const relleno = h('span', { clase: 'duelo-rango__relleno' });
  relleno.style.left = `${izquierda}%`;
  relleno.style.width = `${derecha - izquierda}%`;
  const titulos = h('div', { clase: 'duelo-busca__titulos' });
  let sinRivales = null;

  const pintarTitulos = (solo) => {
    if (sinRivales === solo) return;
    sinRivales = solo;
    titulos.replaceChildren(
      h('div', { clase: 'duelo-busca__saludo' },
        h('span', { clase: 'duelo-busca__kody' }, KODY.cara(solo ? 'dormido' : 'busca')),
        h('div', {},
          h('h1', {}, solo ? 'Ahora no hay nadie libre' : 'Buscando rival'),
          h('p', {}, solo ? 'Sigo buscando. Si prefieres practicar, dejo la búsqueda.' : `Te busco a alguien de tu nivel en ${lenguaje}.`))),
      ...(solo ? [h('div', { clase: 'duelo-busca__botones' },
        h('button', { clase: 'duelo-boton duelo-boton--blanco', type: 'button', alClick: alPracticar }, 'Practicar'),
        h('button', { clase: 'duelo-boton duelo-boton--gris', type: 'button', alClick: () => { oculto.valor = true; pintarTitulos(false); alSeguir?.(); } }, 'Seguir buscando'))] : []));
  };

  mostrar('busqueda',
    cabecera([`Buscando en ${lenguaje}`, tiempo], h('button', { clase: 'duelo__salir', type: 'button', alClick: alCancelar }, 'Cancelar')),
    h('main', { clase: 'duelo__cuerpo' },
      h('section', { clase: 'duelo-busca', 'aria-label': 'Buscando rival' },
        titulos,
        h('div', { clase: 'duelo-busca__pareja' },
          h('div', { clase: 'duelo-busca__jugador' }, inicial(nick, 'duelo-inicial--busca'), h('span', {}, h('b', {}, nick), h('span', {}, formatoNumero(elo)))),
          h('div', { clase: 'duelo-busca__linea', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i')),
          h('div', { clase: 'duelo-busca__jugador' }, incognita('duelo-incognita--busca'), h('span', {}, h('b', {}, 'Tu rival'), h('span', {}, `${formatoNumero(Math.max(0, elo - rango))} a ${formatoNumero(elo + rango)}`)))),
        h('div', { clase: 'duelo-rango' },
          h('div', { clase: 'duelo-rango__texto' }, h('b', {}, 'ELO que buscamos'), h('span', {}, `Se amplía cada ${ampliaCadaMs / 1000} s`)),
          h('div', { clase: 'duelo-rango__barra', role: 'img', 'aria-label': `De ${Math.max(0, elo - rango)} a ${elo + rango} de ELO` }, relleno, h('i')))),
      panel(lenguaje, 'duelo-panel--reglas', 'Cómo se gana',
        h('h2', { clase: 'duelo-panel__titulo' }, 'Cómo se gana'),
        h('ul', { clase: 'duelo-reglas' }, ...['El mismo problema para los dos', `${duracionMs / 60_000} minutos de reloj`, 'Gana quien supere antes todos los tests', `${monedas} monedas para el ganador`]
          .map((texto, i) => h('li', {}, h('b', { 'aria-hidden': 'true' }, PASOS[i]), h('span', {}, texto)))))));

  cadaPoco(() => {
    const pasado = performance.now() - desde;
    tiempo.textContent = duracion(Math.floor(pasado / 1000));
    pintarTitulos(pasado >= SIN_RIVALES_MS && !oculto.valor);
  });
}

function victoriasDe(valor) {
  return valor === null ? 'Nuevo' : `${valor} %`;
}

function contendiente({ nick, elo, victorias }, lenguaje, clase) {
  const dato = (titulo, valor) => h('span', {}, h('span', {}, titulo), h('b', {}, valor));
  return h('section', { clase: `duelo-lado duelo-lado--${clase}`, 'aria-label': nick },
    inicial(nick, 'duelo-inicial--lado'),
    h('div', { clase: 'duelo-lado__datos' },
      h('h2', {}, nick),
      h('div', { clase: 'duelo-lado__cifras' }, dato(`ELO en ${lenguaje}`, formatoNumero(elo)), dato('Victorias', victoriasDe(victorias)))));
}

export function pintarEncuentro({ lenguaje, amistoso, empiezaEnMs, duracionMs, tu, rival, enJuego }) {
  const fin = performance.now() + empiezaEnMs;
  const minutos = `${Math.round(duracionMs / 60_000)} min`;
  const numero = h('b');
  const dato = (titulo, valor, clase = '') => h('div', {}, h('span', {}, titulo), h('b', { clase }, valor));
  const datos = amistoso
    ? [dato('Duración', minutos), dato('Duelo', 'Amistoso'), dato('Tu ELO', 'No cambia')]
    : [dato('Duración', minutos), dato('Si ganas', `${conSigno(enJuego.siGanas)} ELO`, 'duelo-juego__sube'), dato('Si pierdes', `${conSigno(enJuego.siPierdes)} ELO`, 'duelo-juego__baja'), dato('Para el ganador', `${enJuego.monedas} monedas`)];
  mostrar('encuentro',
    cabecera(['Rival encontrado', h('span', { clase: 'duelo__lenguaje' }, lenguaje)], h('span', { clase: 'duelo__minutos' }, minutos)),
    h('main', { clase: 'duelo__cuerpo duelo__cuerpo--columna' },
      h('div', { clase: 'duelo-lados' },
        contendiente(tu, lenguaje, 'tuyo'),
        contendiente(rival, lenguaje, 'rival'),
        h('div', { clase: 'duelo-cuenta', role: 'timer', 'aria-label': 'Cuenta atrás' }, numero)),
      h('section', { clase: 'duelo-juego', 'aria-label': 'En juego' }, ...datos),
      bocadillo('sorpresa', 60, 'El problema aparece cuando la cuenta llegue a cero.', 'duelo-kody--centro')));
  let visto = null;
  cadaPoco(() => {
    const queda = Math.max(0, Math.ceil((fin - performance.now()) / 1000));
    if (queda === visto) return;
    visto = queda;
    numero.className = queda ? '' : 'duelo-cuenta__ya';
    numero.replaceChildren(h('span', {}, queda || '¡Ya!'));
  }, 50);
}

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    const campo = h('textarea', { readonly: true, clase: 'oculto-accesible' }, texto);
    document.body.append(campo);
    campo.select();
    const hecho = document.execCommand('copy');
    campo.remove();
    return hecho;
  }
}

export function pintarSala({ codigo, lenguaje, caducaEnMs, duracionMs }, { nick, alCerrar }) {
  const fin = performance.now() + caducaEnMs;
  const caduca = h('span', { clase: 'duelo-panel__nota' });
  let vuelta = null;
  const boton = h('button', {
    clase: 'duelo-boton duelo-boton--acento duelo-sala__copiar',
    type: 'button',
    alClick: async () => {
      const hecho = await copiar(codigo);
      boton.textContent = hecho ? 'Código copiado' : 'No se ha podido copiar';
      clearTimeout(vuelta);
      vuelta = setTimeout(() => { boton.textContent = 'Copiar código'; }, 2000);
    },
  }, 'Copiar código');
  mostrar('sala',
    cabecera(['Esperando a tu rival'], h('button', { clase: 'duelo__salir duelo__salir--peligro', type: 'button', alClick: alCerrar }, 'Cerrar sala')),
    h('main', { clase: 'duelo__cuerpo' },
      panel('Sala privada', 'duelo-panel--sala', 'Tu código',
        h('div', { clase: 'duelo-panel__cabecera' }, h('h2', { clase: 'duelo-panel__titulo' }, 'Tu código'), caduca),
        h('div', { clase: 'duelo-sala' },
          h('p', {}, 'Pásale este código a tu rival. Tiene que escribirlo en Inicio.'),
          h('div', { clase: 'duelo-sala__codigo', role: 'img', 'aria-label': `Código de la sala: ${[...codigo].join(' ')}` }, ...[...codigo].map((letra) => h('span', {}, letra))),
          boton)),
      h('section', { clase: 'duelo-jugadores', 'aria-label': 'Jugadores' },
        h('div', { clase: 'duelo-jugadores__lista' },
          h('h2', {}, 'Jugadores'),
          h('div', { clase: 'duelo-jugador duelo-jugador--tuyo' }, inicial(nick, 'duelo-inicial--sala'), h('span', {}, h('b', {}, nick), h('span', {}, 'Dentro de la sala'))),
          h('div', { clase: 'duelo-jugador' }, incognita('duelo-incognita--sala'), h('span', {}, h('b', {}, 'Tu rival'), h('span', {}, 'Esperando a que entre')))),
        h('div', { clase: 'duelo-jugadores__pie' },
          h('div', { clase: 'duelo-etiquetas' }, ...[lenguaje, `${duracionMs / 60_000} min`, 'Amistoso'].map((texto) => h('span', {}, texto))),
          bocadillo('atento', 60, 'Es un amistoso: no cambia tu ELO ni da monedas.')))));
  cadaPoco(() => { caduca.textContent = `Caduca en ${duracion(Math.max(0, Math.ceil((fin - performance.now()) / 1000)))}`; });
}

function frase({ resultado, motivo, rival: { nick }, segundos, porcentaje }) {
  const gana = resultado === 'victoria';
  if (resultado === 'empate') return 'Se acabó el tiempo y nadie superó ningún test.';
  if (motivo === 'SOLUCION') {
    return gana
      ? `Superaste todos los tests en ${duracion(segundos.tu)}, antes que ${nick}.`
      : `${nick} superó todos los tests en ${duracion(segundos.rival)}, antes que tú.`;
  }
  if (motivo === 'TIEMPO') {
    if (porcentaje.tu === porcentaje.rival) {
      return gana ? `Se acabó el tiempo. Llegaste antes que ${nick} al ${porcentaje.tu} % de los tests.` : `Se acabó el tiempo. ${nick} llegó antes que tú al ${porcentaje.tu} % de los tests.`;
    }
    return gana ? `Se acabó el tiempo y superaste más tests que ${nick}.` : `Se acabó el tiempo y ${nick} superó más tests que tú.`;
  }
  if (motivo === 'RENDICION') return gana ? `${nick} se ha rendido.` : 'Te has rendido.';
  if (motivo === 'ABANDONO') return gana ? `${nick} perdió la conexión y no volvió a tiempo.` : 'Perdiste la conexión y no volviste a tiempo.';
  return gana ? `${nick} ya no puede seguir jugando.` : 'Ya no puedes seguir jugando.';
}

const RESULTADO = {
  victoria: { titulo: 'Victoria', cara: 'estrellas', dice: () => '¡Así se hace! ¿Le damos la revancha?' },
  derrota: { titulo: 'Derrota', cara: 'triste', dice: ({ porcentaje }) => (porcentaje.tu > 0 ? 'Estabas cerca. Mira qué test te faltó y vuelve.' : 'La próxima es nuestra.') },
  empate: { titulo: 'Empate', cara: 'serio', dice: () => 'Este era duro. Os merecéis otra ronda.' },
};

function barra(nombre, texto, porcentaje, propia) {
  const relleno = h('div', { clase: `duelo-barra__relleno${propia ? ' duelo-barra__relleno--tuyo' : ''}` });
  relleno.style.width = `${Math.min(100, porcentaje)}%`;
  return h('div', { clase: 'duelo-barra' }, h('div', { clase: 'duelo-barra__texto' }, h('b', {}, nombre), h('span', {}, texto)), h('div', { clase: 'duelo-barra__fondo', 'aria-hidden': 'true' }, relleno));
}

export function pintarResultado(fin, { monedasIlimitadas, alPedirRevancha, alBuscar }) {
  pararPantalla();
  const { resultado, lenguaje, amistoso, elo, rival, segundos, porcentaje, envios, problema } = fin;
  const { titulo, cara, dice } = RESULTADO[resultado];
  const kody = h('span', { clase: 'duelo-final__kody' });
  KODY.poner(kody, cara);
  const revancha = h('button', { clase: 'duelo-boton duelo-boton--acento duelo-final__revancha', type: 'button', disabled: !fin.revanchaMs, alClick: () => alPedirRevancha() }, 'Revancha');
  const cifra = (nombre, valor, detalle) => h('div', {}, h('span', {}, nombre), h('b', {}, valor), h('span', {}, detalle));
  const tiempo = (valor) => [valor === null ? '—' : duracion(valor), valor === null ? 0 : (valor / fin.duracion) * 100];
  mostrar(`final duelo--${resultado}`,
    cabecera(['Duelo terminado'], h('a', { clase: 'duelo__salir', href: '/inicio' }, 'Ir a Inicio')),
    h('main', { clase: 'duelo__cuerpo' },
      h('section', { clase: 'duelo-final', 'aria-label': titulo },
        h('div', {}, h('h1', {}, titulo), h('p', {}, frase(fin))),
        h('div', { clase: 'duelo-final__saludo' }, kody, h('p', {}, dice(fin))),
        amistoso
          ? h('p', { clase: 'duelo-final__amistoso' }, 'Amistoso, no cambia tu ELO')
          : h('div', { clase: 'duelo-final__cifras' },
            cifra(`ELO en ${lenguaje}`, conSigno(elo.cambio), `${formatoNumero(elo.antes)} → ${formatoNumero(elo.despues)}`),
            cifra('Monedas', conSigno(fin.monedasGanadas), `Tienes ${monedasIlimitadas ? '∞' : formatoNumero(fin.monedas)}`))),
      panel('Resumen', 'duelo-panel--resumen', 'El duelo',
        h('div', { clase: 'duelo-panel__cabecera' },
          h('h2', { clase: 'duelo-panel__titulo' }, 'El duelo'),
          h('span', { clase: 'duelo-panel__nota' }, fin.terminoEn >= fin.duracion ? `Se agotaron los ${Math.round(fin.duracion / 60)} minutos` : `Terminó a los ${duracion(fin.terminoEn)}`)),
        h('div', { clase: 'duelo-resumen__problema' },
          h('span', {}, h('b', {}, problema.titulo), h('span', {}, `${lenguaje}, ${(DIFICULTADES[problema.dificultad]?.[0] ?? '').toLowerCase()}`)),
          h('span', { clase: 'duelo-resumen__rival' }, inicial(rival.nick, 'duelo-inicial--resumen'), h('span', {}, h('b', {}, rival.nick), h('span', {}, `${formatoNumero(rival.elo)} ELO`)))),
        h('div', { clase: 'duelo-resumen__marcas' },
          h('div', {}, h('h3', {}, 'Tiempo'), barra('Tú', ...tiempo(segundos.tu), true), barra(rival.nick, ...tiempo(segundos.rival))),
          h('div', {}, h('h3', {}, 'Tests'), barra('Tú', `${porcentaje.tu} %`, porcentaje.tu, true), barra(rival.nick, `${porcentaje.rival} %`, porcentaje.rival))),
        h('div', { clase: 'duelo-resumen__envios' }, h('b', {}, 'Envíos'), h('span', {}, `Tú ${envios.tu}, ${rival.nick} ${envios.rival}`)),
        h('div', { clase: 'duelo-resumen__botones' },
          revancha,
          h('div', {},
            h('button', { clase: 'duelo-boton duelo-boton--negro', type: 'button', alClick: alBuscar }, 'Buscar otro rival'),
            h('a', { clase: 'duelo-boton duelo-boton--claro', href: '/historial' }, 'Ver historial'))))));
  return {
    kody,
    esperar() {
      revancha.disabled = true;
      revancha.classList.add('duelo-final__revancha--espera');
      revancha.textContent = `Esperando a ${rival.nick}…`;
    },
    cerrarRevancha() {
      revancha.disabled = true;
      revancha.classList.remove('duelo-final__revancha--espera');
      revancha.textContent = 'Revancha';
    },
  };
}
