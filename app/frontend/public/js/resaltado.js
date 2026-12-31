const lista = (texto) => new Set(texto.split(' '));

const COMILLAS = String.raw`"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?`;
const BLOQUE = String.raw`\/\*[\s\S]*?(?:\*\/|$)`;
const PLANTILLA = '`(?:\\\\[\\s\\S]|[^`\\\\])*`?';

const LENGUAJES = {
  Python: {
    comentario: '#.*',
    texto: String.raw`[rbfuRBFU]{0,2}(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|${COMILLAS})`,
    claves: lista('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda match case nonlocal not or pass raise return try while with yield'),
    propias: lista('abs all any bin bool chr dict divmod enumerate filter float format frozenset hex input int isinstance iter len list map max min next oct open ord pow print range repr reversed round set sorted str sum tuple type zip'),
  },
  JavaScript: {
    comentario: String.raw`\/\/.*|${BLOQUE}`,
    texto: `${COMILLAS}|${PLANTILLA}`,
    claves: lista('async await break case catch class const continue default delete do else export extends false finally for function if import in instanceof let new null of return static super switch this throw true try typeof undefined var void while yield'),
    propias: lista('Array BigInt Boolean Date Infinity JSON Map Math NaN Number Object Promise RegExp Set String Symbol console isNaN parseFloat parseInt process require'),
  },
  Java: {
    comentario: String.raw`\/\/.*|${BLOQUE}`,
    texto: String.raw`"""[\s\S]*?(?:"""|$)|${COMILLAS}`,
    claves: lista('abstract boolean break byte case catch char class continue default do double else enum extends false final finally float for if implements import instanceof int interface long new null package private protected public record return short static super switch this throw throws true try var void while'),
    propias: lista('ArrayList Arrays Boolean BufferedReader Character Collections Deque Double HashMap HashSet InputStreamReader Integer List Long Map Math Object Scanner Set String StringBuilder System'),
  },
  PHP: {
    comentario: String.raw`\/\/.*|#(?!\[).*|${BLOQUE}`,
    texto: COMILLAS,
    claves: lista('abstract and array as break case catch class const continue default do echo else elseif extends false final finally fn for foreach function global if implements instanceof interface isset list match namespace new null or php print private protected public return static switch throw true try unset use while'),
    propias: lista('STDIN array_filter array_keys array_map array_pop array_push array_reverse array_shift array_slice array_sum array_values count explode fgets floatval implode in_array intdiv intval max mb_strlen mb_strtolower mb_substr min preg_match preg_replace preg_split range sort str_repeat str_replace str_split stream_get_contents strlen strrev strtolower strtoupper substr trim ucfirst usort'),
  },
  SQL: {
    comentario: String.raw`--.*|${BLOQUE}`,
    texto: String.raw`'(?:''|[^'\n])*'?|"[^"\n]*"?`,
    claves: lista('ALL AND AS ASC BETWEEN BY CASE CROSS DESC DISTINCT ELSE END EXCEPT EXISTS FROM FULL GROUP HAVING IN INNER INTERSECT IS JOIN LEFT LIKE LIMIT NOT NULL OFFSET ON OR ORDER OUTER OVER PARTITION RECURSIVE RIGHT SELECT THEN UNION USING WHEN WHERE WITH'),
    propias: lista('ABS AVG CAST COALESCE CONCAT COUNT DENSE_RANK IFNULL LENGTH LOWER MAX MIN NULLIF RANK REPLACE ROUND ROW_NUMBER SUBSTR SUM TRIM UPPER'),
    mayusculas: true,
  },
};

const expresiones = new Map();

function expresion(lenguaje) {
  if (!expresiones.has(lenguaje)) {
    const { comentario, texto } = LENGUAJES[lenguaje];
    expresiones.set(lenguaje, new RegExp(`(?<comentario>${comentario})|(?<texto>${texto})|(?<numero>\\b\\d[\\w.]*)|(?<palabra>[A-Za-z_]\\w*)`, 'g'));
  }
  return expresiones.get(lenguaje);
}

function claseDe(grupos, reglas) {
  if (grupos.comentario !== undefined) return 'comentario';
  if (grupos.texto !== undefined) return 'texto';
  if (grupos.numero !== undefined) return 'numero';
  const palabra = reglas.mayusculas ? grupos.palabra.toUpperCase() : grupos.palabra;
  if (reglas.claves.has(palabra)) return 'clave';
  return reglas.propias.has(palabra) ? 'propia' : null;
}

export function trozos(codigo, lenguaje) {
  const reglas = LENGUAJES[lenguaje];
  if (!reglas) return [[null, codigo]];
  const partes = [];
  let desde = 0;
  for (const hallazgo of codigo.matchAll(expresion(lenguaje))) {
    const clase = claseDe(hallazgo.groups, reglas);
    if (!clase) continue;
    if (hallazgo.index > desde) partes.push([null, codigo.slice(desde, hallazgo.index)]);
    partes.push([clase, hallazgo[0]]);
    desde = hallazgo.index + hallazgo[0].length;
  }
  if (desde < codigo.length) partes.push([null, codigo.slice(desde)]);
  return partes;
}

export function resaltar(codigo, lenguaje) {
  return trozos(codigo, lenguaje).map(([clase, texto]) => {
    if (!clase) return texto;
    const trozo = document.createElement('span');
    trozo.className = `codigo-${clase}`;
    trozo.textContent = texto;
    return trozo;
  });
}
