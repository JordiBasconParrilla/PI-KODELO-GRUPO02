import json
import math
import os
import re
import secrets
import selectors
import shutil
import signal
import subprocess
import sys
import threading
import time

TRABAJO = os.environ.get('JUEZ_TRABAJO', '/trabajo')
LECTURA = ['/usr', '/bin', '/lib', '/lib64', '/etc/ld.so.cache', '/etc/alternatives', '/etc/localtime', '/etc/java-21-openjdk', '/etc/php']
ENTORNO = {'PATH': '/usr/bin:/bin', 'LANG': 'C.UTF-8', 'HOME': '/nonexistent', 'TZ': 'Europe/Madrid', 'OPENSSL_CONF': '/dev/null'}
MB = 1024 * 1024
MAX_SALIDA = 64 * 1024
MAX_ERROR = 64 * 1024
MAX_MENSAJE = 2000
MAX_HILOS = 64
MAX_PROCESOS_USUARIO = 180
PAUSA = 0.004
SIN_HILOS = re.compile(r'unable to create (?:new )?native thread|Resource temporarily unavailable|can\'t start new thread|EAGAIN')


class FalloInterno(Exception):
    pass


class Abusos:
    def __init__(self):
        self.cerrojo = threading.Lock()
        self.ultimo = {}

    def anotar(self, carpeta):
        with self.cerrojo:
            ahora = time.monotonic()
            self.ultimo = {c: t for c, t in self.ultimo.items() if ahora - t < 60}
            self.ultimo[carpeta] = ahora

    def de_otro(self, carpeta, desde):
        with self.cerrojo:
            return any(c != carpeta and t >= desde for c, t in self.ultimo.items())


abusos = Abusos()


def crear_carpeta():
    carpeta = os.path.join(TRABAJO, secrets.token_hex(16))
    os.mkdir(carpeta, 0o700)
    return carpeta


def borrar_carpeta(carpeta):
    shutil.rmtree(carpeta, ignore_errors=True)


def vaciar_trabajo():
    for nombre in os.listdir(TRABAJO):
        ruta = os.path.join(TRABAJO, nombre)
        shutil.rmtree(ruta, ignore_errors=True) if os.path.isdir(ruta) else os.unlink(ruta)


def abrir_entrada(texto):
    ruta = os.path.join(TRABAJO, secrets.token_hex(16))
    with open(ruta, 'w', encoding='utf-8', newline='') as archivo:
        archivo.write(texto)
    entrada = open(ruta, 'rb')
    os.unlink(ruta)
    return entrada


def consumo(pid):
    memoria = hilos = 0
    try:
        with open(f'/proc/{pid}/status') as archivo:
            for linea in archivo:
                if linea.startswith(('RssAnon:', 'RssShmem:')):
                    memoria += int(linea.split()[1])
                elif linea.startswith('Threads:'):
                    hilos = int(linea.split()[1])
    except (OSError, ValueError):
        pass
    return memoria, hilos


def procesos_de_sesion(sesion):
    for nombre in os.listdir('/proc'):
        if not nombre.isdigit():
            continue
        try:
            with open(f'/proc/{nombre}/stat') as archivo:
                campos = archivo.read().rpartition(')')[2].split()
            if int(campos[3]) == sesion and campos[0] != 'Z':
                yield int(nombre)
        except (OSError, ValueError, IndexError):
            continue


def matar_todo(proceso):
    for _ in range(20):
        vivos = list(procesos_de_sesion(proceso.pid))
        if not vivos:
            break
        for pid in vivos:
            try:
                os.kill(pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
        time.sleep(0.002)
    if proceso.poll() is None:
        proceso.kill()
    proceso.wait()


def limpiar(datos, carpeta):
    return datos.decode('utf-8', 'replace').replace(f'file://{carpeta}/', '').replace(f'{carpeta}/', '').replace('\x00', '')


def lanzar(comando, carpeta, entrada, limite_ms, limite_mb, reserva_mb, compilando=False):
    limites = {
        'CORE': 0,
        'CPU': math.ceil(limite_ms / 1000) * 4 + 2,
        'DATA': (limite_mb + reserva_mb) * MB,
        'FSIZE': 8 * MB if compilando else 0,
        'NOFILE': 256,
        'NPROC': MAX_PROCESOS_USUARIO,
        'MEMLOCK': 0,
        'MSGQUEUE': 0,
    }
    orden = {
        'comando': comando,
        'entorno': ENTORNO,
        'limites': limites,
        'lectura': [*LECTURA, carpeta],
        'escritura': [carpeta] if compilando else [],
        'compilando': compilando,
    }
    lee_aviso, escribe_aviso = os.pipe()
    fuente = abrir_entrada(entrada)
    lanzador = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lanzador.py')
    try:
        proceso = subprocess.Popen(
            [sys.executable, '-I', '-B', lanzador, str(escribe_aviso), json.dumps(orden)],
            stdin=fuente, stdout=subprocess.PIPE, stderr=subprocess.PIPE, cwd=carpeta, env=ENTORNO,
            pass_fds=(escribe_aviso,), start_new_session=True,
        )
    except OSError as error:
        os.close(lee_aviso)
        raise FalloInterno(f'No se puede lanzar: {error}') from error
    finally:
        os.close(escribe_aviso)
        fuente.close()

    textos = {'salida': bytearray(), 'error': bytearray(), 'aviso': bytearray()}
    topes = {'salida': MAX_SALIDA, 'error': MAX_ERROR, 'aviso': 500}
    motivo = None
    pico = 0
    creado = inicio = time.monotonic()
    arrancado = False
    try:
        with selectors.DefaultSelector() as selector:
            for fd, nombre in ((proceso.stdout.fileno(), 'salida'), (proceso.stderr.fileno(), 'error'), (lee_aviso, 'aviso')):
                os.set_blocking(fd, False)
                selector.register(fd, selectors.EVENT_READ, nombre)
            while motivo is None:
                for clave, _ in selector.select(PAUSA):
                    try:
                        datos = os.read(clave.fd, 65536)
                    except BlockingIOError:
                        continue
                    if not datos:
                        selector.unregister(clave.fd)
                        if clave.data == 'aviso' and not textos['aviso']:
                            arrancado = True
                            inicio = time.monotonic()
                        continue
                    textos[clave.data] += datos
                    if len(textos[clave.data]) > topes[clave.data]:
                        motivo = 'SALIDA'
                memoria, hilos = consumo(proceso.pid)
                pico = max(pico, memoria)
                if motivo is None and memoria > limite_mb * 1024:
                    motivo = 'MEMORIA'
                if hilos > MAX_HILOS:
                    abusos.anotar(carpeta)
                    motivo = 'PROCESOS'
                if motivo is None and (time.monotonic() - inicio) * 1000 > (limite_ms if arrancado else 10_000):
                    motivo = 'TIEMPO'
                if proceso.poll() is not None and not selector.get_map():
                    break
                if not selector.get_map():
                    time.sleep(PAUSA)
        final = time.monotonic()
        codigo = proceso.poll()
    finally:
        matar_todo(proceso)
        proceso.stdout.close()
        proceso.stderr.close()
        os.close(lee_aviso)
    if textos['aviso'] or not arrancado:
        raise FalloInterno(textos['aviso'].decode('utf-8', 'replace') or 'El programa no ha arrancado')
    return {
        'motivo': motivo,
        'codigo': codigo,
        'salida': limpiar(bytes(textos['salida'][:MAX_SALIDA]), carpeta),
        'error': limpiar(bytes(textos['error'][:MAX_ERROR]), carpeta),
        'tiempoMs': round((final - inicio) * 1000),
        'memoriaKb': pico,
        'creado': creado,
    }


def lanzar_estable(*argumentos, **opciones):
    carpeta = argumentos[1]
    resultado = lanzar(*argumentos, **opciones)
    if resultado['motivo'] is None and resultado['codigo'] != 0 and SIN_HILOS.search(resultado['error']) and abusos.de_otro(carpeta, resultado['creado'] - 1):
        time.sleep(0.1)
        resultado = lanzar(*argumentos, **opciones)
    return resultado


def mensaje_de(resultado):
    texto = resultado['error'].strip()
    return texto if len(texto) <= MAX_MENSAJE else f'{texto[:MAX_MENSAJE]}…'


def clasificar(resultado, lenguaje):
    if resultado['motivo'] in ('TIEMPO', 'MEMORIA'):
        return resultado['motivo'], ''
    if resultado['motivo'] == 'SALIDA':
        return 'ERROR', 'Tu programa ha escrito demasiado texto y se ha detenido.'
    if resultado['motivo'] == 'PROCESOS':
        return 'ERROR', 'Tu programa ha abierto demasiados hilos y se ha detenido.'
    codigo = resultado['codigo']
    if codigo == 0:
        return 'OK', ''
    if any(pista in resultado['error'] for pista in lenguaje.memoria) or codigo == -signal.SIGKILL:
        return 'MEMORIA', ''
    if codigo == -signal.SIGXCPU:
        return 'TIEMPO', ''
    return 'ERROR', mensaje_de(resultado) or f'El programa ha terminado con el código {codigo}.'


def compilar(lenguaje, carpeta):
    resultado = lanzar_estable(lenguaje.comprobar, carpeta, '', 15_000, 420, 640, compilando=True)
    if resultado['motivo'] is None and resultado['codigo'] == 0:
        return None
    if resultado['motivo'] is not None:
        return 'El código es demasiado grande o complejo para compilarlo.'
    return (mensaje_de(resultado) or resultado['salida'].strip()[:MAX_MENSAJE]) or 'El código no compila.'


def corregir(lenguaje, codigo, entradas, limite_ms, limite_mb):
    carpeta = crear_carpeta()
    try:
        with open(os.path.join(carpeta, lenguaje.archivo), 'w', encoding='utf-8', newline='') as archivo:
            archivo.write(codigo)
        if lenguaje.comprobar:
            problema = compilar(lenguaje, carpeta)
            if problema:
                return {'compila': False, 'mensaje': problema, 'casos': []}
        casos = []
        cortes = 0
        for entrada in entradas:
            if cortes >= 2:
                casos.append({'estado': 'SIN_PROBAR'})
                continue
            resultado = lanzar_estable(
                lenguaje.ejecutar(limite_mb), carpeta, entrada,
                limite_ms + lenguaje.arranque_ms, limite_mb + lenguaje.margen_mb, lenguaje.reserva_mb,
            )
            if lenguaje.archivo == 'solucion.sql' and resultado['codigo'] == 3:
                return {'compila': False, 'mensaje': mensaje_de(resultado), 'casos': []}
            if lenguaje.archivo == 'solucion.sql' and resultado['codigo'] == 4:
                raise FalloInterno(mensaje_de(resultado))
            estado, mensaje = clasificar(resultado, lenguaje)
            cortes += estado in ('TIEMPO', 'MEMORIA')
            casos.append({
                'estado': estado,
                'mensaje': mensaje,
                'salida': resultado['salida'],
                'tiempoMs': resultado['tiempoMs'],
                'memoriaKb': resultado['memoriaKb'],
            })
        return {'compila': True, 'mensaje': '', 'casos': casos}
    finally:
        borrar_carpeta(carpeta)
