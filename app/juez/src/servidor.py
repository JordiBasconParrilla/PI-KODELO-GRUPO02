import json
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import comprobacion
import ejecutor
from cola import Cola, ColaLlena
from lenguajes import LENGUAJES

MAX_CUERPO = 3 * 1024 * 1024
MAX_CODIGO = 50_000
MAX_CASOS = 20
MEMORIA_COMPILAR = 420

cola = Cola(int(os.environ.get('JUEZ_SIMULTANEAS', '2')), int(os.environ.get('JUEZ_MEMORIA_MB', '1300')))
aviso_seguridad = 'El juez todavía no ha comprobado su aislamiento'


class PeticionInvalida(Exception):
    pass


def entero(datos, clave, minimo, maximo):
    valor = datos.get(clave)
    if not isinstance(valor, int) or isinstance(valor, bool) or not minimo <= valor <= maximo:
        raise PeticionInvalida(f'{clave} no es válido')
    return valor


def leer(cuerpo):
    try:
        datos = json.loads(cuerpo)
    except ValueError as error:
        raise PeticionInvalida('JSON no válido') from error
    if not isinstance(datos, dict) or datos.get('lenguaje') not in LENGUAJES:
        raise PeticionInvalida('lenguaje no es válido')
    codigo, entradas = datos.get('codigo'), datos.get('entradas')
    if not isinstance(codigo, str) or len(codigo) > MAX_CODIGO:
        raise PeticionInvalida('codigo no es válido')
    if not isinstance(entradas, list) or not 1 <= len(entradas) <= MAX_CASOS or not all(isinstance(e, str) for e in entradas):
        raise PeticionInvalida('entradas no es válido')
    return LENGUAJES[datos['lenguaje']], codigo, entradas, entero(datos, 'limiteTiempoMs', 100, 10_000), entero(datos, 'limiteMemoriaMb', 16, 1024)


class Manejador(BaseHTTPRequestHandler):
    timeout = 20
    server_version = 'juez'
    sys_version = ''

    def responder(self, estado, datos):
        cuerpo = json.dumps(datos, ensure_ascii=False).encode('utf-8', 'replace')
        self.send_response(estado)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)

    def do_GET(self):
        if self.path != '/salud':
            self.responder(404, {'error': 'No existe'})
        elif aviso_seguridad:
            self.responder(503, {'error': 'El juez no está listo'})
        else:
            self.responder(200, {'estado': 'ok', 'lenguajes': list(LENGUAJES)})

    def do_POST(self):
        if self.path != '/corregir':
            self.responder(404, {'error': 'No existe'})
            return
        if aviso_seguridad:
            self.responder(503, {'error': 'El juez no está listo'})
            return
        try:
            tamano = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            tamano = 0
        if not 0 < tamano <= MAX_CUERPO:
            self.responder(413, {'error': 'Petición demasiado grande'})
            return
        try:
            lenguaje, codigo, entradas, tiempo, memoria = leer(self.rfile.read(tamano))
            reserva = max(memoria + lenguaje.margen_mb, MEMORIA_COMPILAR if lenguaje.archivo == 'Main.java' else 0)
            with cola.turno(reserva):
                resultado = ejecutor.corregir(lenguaje, codigo, entradas, tiempo, memoria)
            self.responder(200, resultado)
        except PeticionInvalida as error:
            self.responder(400, {'error': str(error)})
        except ColaLlena:
            self.responder(429, {'error': 'Hay demasiadas correcciones en espera'})
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as error:
            print(f'Fallo interno: {type(error).__name__}: {str(error)[:200]}', file=sys.stderr)
            self.responder(500, {'error': 'El juez ha fallado'})

    def log_message(self, formato, *argumentos):
        pass


class Servidor(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 64


if __name__ == '__main__':
    ejecutor.vaciar_trabajo()
    aviso_seguridad = comprobacion.comprobar()
    print(f'NO SE CORRIGE NADA. {aviso_seguridad}' if aviso_seguridad else 'Juez listo: aislamiento comprobado', flush=True)
    Servidor(('0.0.0.0', int(os.environ.get('PORT', '4000'))), Manejador).serve_forever()
