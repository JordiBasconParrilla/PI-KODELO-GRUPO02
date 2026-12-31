import json
import os
import socket
import sys
import threading
import time
import urllib.error
import urllib.request

URL = 'http://127.0.0.1:4000/corregir'
total = fallos = 0


def pedir(lenguaje, codigo, entradas=('',), tiempo=1000, memoria=128):
    cuerpo = json.dumps({'lenguaje': lenguaje, 'codigo': codigo, 'entradas': list(entradas), 'limiteTiempoMs': tiempo, 'limiteMemoriaMb': memoria}).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(URL, cuerpo), timeout=120) as respuesta:
            return json.load(respuesta)
    except urllib.error.HTTPError as error:
        return {'http': error.code, 'compila': None, 'casos': []}


def estado(resultado):
    if 'http' in resultado:
        return f"HTTP {resultado['http']}"
    return 'COMPILACION' if not resultado['compila'] else resultado['casos'][0]['estado']


def anotar(nombre, bien, detalle=''):
    global total, fallos
    total += 1
    fallos += not bien
    print(f"{'BIEN ' if bien else 'FALLO'} {nombre}{f'  ({detalle})' if detalle else ''}", flush=True)


def espera(nombre, esperado, *argumentos, contiene=None, sin=None, **opciones):
    resultado = pedir(*argumentos, **opciones)
    obtenido = estado(resultado)
    caso = resultado['casos'][0] if resultado['casos'] else {}
    texto = caso.get('salida', '') + caso.get('mensaje', '') + resultado.get('mensaje', '')
    bien = obtenido in (esperado if isinstance(esperado, tuple) else (esperado,))
    bien = bien and (contiene is None or contiene in texto) and (sin is None or sin not in texto)
    detalle = f"{obtenido}, {caso.get('tiempoMs', 0)} ms, {caso.get('memoriaKb', 0) // 1024} MB"
    anotar(nombre, bien, detalle if bien else f'{detalle}: {texto[:300]!r}')
    return resultado


def java(cuerpo, extra=''):
    return f'import java.util.*;\nimport java.io.*;\nimport java.nio.file.*;\n{extra}\npublic class Main {{\n  public static void main(String[] args) throws Exception {{\n{cuerpo}\n  }}\n}}\n'


print('== El contenedor')
datos = dict(linea.split(':', 1) for linea in open('/proc/self/status') if ':' in linea)
anotar('usuario sin privilegios', os.getuid() == 10777 and os.getgid() == 10777, f'uid {os.getuid()}')
anotar('sin capabilities', all(int(datos[c].strip(), 16) == 0 for c in ('CapEff', 'CapPrm', 'CapBnd')))
anotar('no-new-privileges activo', datos['NoNewPrivs'].strip() == '1')
anotar('seccomp de Docker activo', datos['Seccomp'].strip() == '2')
for ruta in ('/prueba', '/opt/juez/prueba', '/tmp/prueba', '/usr/prueba'):
    try:
        open(ruta, 'w').close()
        anotar(f'no se puede escribir {ruta}', False)
    except OSError as error:
        anotar(f'no se puede escribir {ruta}', True, error.strerror)
anotar('sin socket de Docker', not os.path.exists('/var/run/docker.sock') and not os.path.exists('/run/docker.sock'))
with open('/proc/1/environ', 'rb') as archivo:
    entorno = archivo.read().decode()
anotar('sin secretos en el entorno', not any(p in entorno for p in ('PASSWORD', 'SECRET', 'TOKEN', 'DB_')))
for destino in (('1.1.1.1', 443), ('8.8.8.8', 53)):
    try:
        socket.create_connection(destino, timeout=3).close()
        anotar(f'sin salida a internet hacia {destino[0]}', False)
    except OSError as error:
        anotar(f'sin salida a internet hacia {destino[0]}', True, str(error))
try:
    socket.getaddrinfo('db', 3306)
    anotar('la base de datos no se ve desde el juez', False)
except OSError:
    anotar('la base de datos no se ve desde el juez', True)

print('\n== Lenguajes')
DOBLE = {
    'Python': 'print(int(input()) * 2)',
    'JavaScript': "console.log(Number(require('fs').readFileSync(0, 'utf8')) * 2);",
    'Java': java('System.out.println(new Scanner(System.in).nextInt() * 2);'),
    'PHP': '<?php\necho intval(trim(fgets(STDIN))) * 2;',
}
ROTO = {'Python': 'print(int(input()) * 2', 'JavaScript': 'console.log((1;', 'Java': java('int x = "a"'), 'PHP': "<?php\necho 'a"}
FALLA = {'Python': 'print(1 // 0)', 'JavaScript': 'null.x;', 'Java': java('System.out.println(1 / (args.length));'), 'PHP': "<?php\nthrow new Exception('ay');"}
INFINITO = {'Python': 'while True: pass', 'JavaScript': 'while (true) {}', 'Java': java('while (true) {}'), 'PHP': '<?php while (true) {}'}
GLOTON = {
    'Python': "x = []\nwhile True: x.append('a' * 1000000)",
    'JavaScript': 'const x = []; while (true) x.push(new Array(100000).fill(Math.random()));',
    'Java': java('List<byte[]> x = new ArrayList<>(); while (true) x.add(new byte[1000000]);'),
    'PHP': "<?php $x = []; while (true) $x[] = str_repeat('a', 1000000);",
}
HABLADOR = {
    'Python': "while True: print('a' * 1000)",
    'JavaScript': "while (true) require('fs').writeSync(1, 'a'.repeat(1000));",
    'Java': java('while (true) System.out.println("aaaaaaaaaaaaaaaaaaaaaaaaaaaa");'),
    'PHP': "<?php while (true) echo str_repeat('a', 1000);",
}
for lenguaje in DOBLE:
    r = pedir(lenguaje, DOBLE[lenguaje], ['21', '4'])
    anotar(f'{lenguaje}: solución correcta', estado(r) == 'OK' and [c['salida'].strip() for c in r['casos']] == ['42', '8'], f"{r['casos'][0]['tiempoMs']} ms" if r['casos'] else str(r)[:300])
    espera(f'{lenguaje}: no compila', 'COMPILACION', lenguaje, ROTO[lenguaje], sin='/trabajo')
    espera(f'{lenguaje}: error al ejecutar', 'ERROR', lenguaje, FALLA[lenguaje], sin='/trabajo')
    r = espera(f'{lenguaje}: bucle infinito', 'TIEMPO', lenguaje, INFINITO[lenguaje], ['', '', '', ''])
    anotar(f'{lenguaje}: tras dos tiempos agotados no sigue', [c['estado'] for c in r['casos']] == ['TIEMPO', 'TIEMPO', 'SIN_PROBAR', 'SIN_PROBAR'])
    espera(f'{lenguaje}: gasta toda la memoria', 'MEMORIA', lenguaje, GLOTON[lenguaje], tiempo=5000)
    espera(f'{lenguaje}: imprime sin fin', 'ERROR', lenguaje, HABLADOR[lenguaje], tiempo=5000, contiene='demasiado texto')
TABLA = "CREATE TABLE jugador(nick TEXT, elo INTEGER); INSERT INTO jugador VALUES ('ana', 1300), ('luis', 1100), ('eva', 1250);"
r = pedir('SQL', 'SELECT nick FROM jugador WHERE elo > 1200;', [TABLA])
anotar('SQL: solución correcta', estado(r) == 'OK' and r['casos'][0]['salida'] == 'ana\neva\n', str(r['casos'][0].get('tiempoMs')) + ' ms' if r['casos'] else str(r))
espera('SQL: no compila', 'COMPILACION', 'SQL', 'SELEC nick FROM jugador', [TABLA])
espera('SQL: error al ejecutar', 'ERROR', 'SQL', 'SELECT nombre FROM jugador', [TABLA], contiene='no such column')
espera('SQL: bucle infinito', 'TIEMPO', 'SQL', 'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n) SELECT count(*) FROM n', [TABLA])
espera('SQL: gasta toda la memoria', 'MEMORIA', 'SQL', "WITH RECURSIVE n(i, t) AS (SELECT 1, 'a' UNION SELECT i + 1, printf('%.*c', 100000, 'a') || i FROM n) SELECT count(*) FROM n", [TABLA], tiempo=8000, memoria=64)
espera('SQL: imprime sin fin', 'ERROR', 'SQL', 'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n) SELECT i FROM n', [TABLA], tiempo=5000, contiene='demasiado texto')

print('\n== Ataques')
NIEGA = 'Operation not permitted'
espera('Python crea procesos sin parar', 'ERROR', 'Python', 'import os\nwhile True: os.fork()', contiene=NIEGA)
espera('Python lanza un programa', 'ERROR', 'Python', "import subprocess\nprint(subprocess.run(['/bin/sh', '-c', 'id'], capture_output=True))", sin='uid=')
espera('JavaScript lanza un programa', 'ERROR', 'JavaScript', "console.log(require('child_process').execSync('id').toString())", sin='uid=')
espera('Java lanza un programa', 'ERROR', 'Java', java('System.out.println(new String(new ProcessBuilder("id").start().getInputStream().readAllBytes()));'), sin='uid=')
espera('PHP lanza un programa', ('OK', 'ERROR'), 'PHP', "<?php echo 'dice: ', shell_exec('id');", sin='uid=')
espera('Java abre hilos sin parar', ('ERROR', 'TIEMPO', 'MEMORIA'), 'Java', java('while (true) new Thread(() -> { try { Thread.sleep(100000); } catch (Exception e) {} }).start();'), tiempo=5000)
espera('Python se conecta a internet', 'ERROR', 'Python', "import socket\nsocket.create_connection(('1.1.1.1', 443), 2)\nprint('dentro')", sin='dentro')
espera('Python se conecta al propio juez', 'ERROR', 'Python', "import urllib.request\nprint(urllib.request.urlopen('http://127.0.0.1:4000/salud').read())", sin='lenguajes')
espera('JavaScript se conecta a internet', 'ERROR', 'JavaScript', "require('net').connect(443, '1.1.1.1', () => console.log('dentro'))", sin='dentro')
espera('Java se conecta a internet', 'ERROR', 'Java', java('new java.net.Socket("1.1.1.1", 443); System.out.println("dentro");'), sin='dentro')
espera('PHP se conecta a internet', ('OK', 'ERROR'), 'PHP', "<?php echo fsockopen('1.1.1.1', 443) ? 'dentro' : 'fuera';", contiene='fuera')
espera('Python: sus variables de entorno no tienen secretos', 'OK', 'Python', "import os\nprint(sorted(os.environ))", contiene="['HOME', 'LANG', 'OPENSSL_CONF', 'PATH', 'TZ']")
espera('Python lee las variables del juez', 'ERROR', 'Python', "import os\nprint(open(f'/proc/{os.getppid()}/environ').read())", contiene='Permission denied')
espera('Python lee las variables del proceso 1', 'ERROR', 'Python', "print(open('/proc/1/environ').read())", contiene='Permission denied')
espera('JavaScript lee las variables del proceso 1', 'ERROR', 'JavaScript', "console.log(require('fs').readFileSync('/proc/1/environ', 'utf8'))", contiene='EACCES')
for ruta in ('/etc/passwd', '/etc/hostname', '/etc/hosts', '/opt/juez/servidor.py', '/proc/self/mountinfo'):
    espera(f'Python lee {ruta}', 'ERROR', 'Python', f"print(open('{ruta}').read())", contiene='Permission denied')
espera('JavaScript lee /etc/passwd', 'ERROR', 'JavaScript', "console.log(require('fs').readFileSync('/etc/passwd', 'utf8'))", contiene='EACCES', sin='root:')
espera('Java lee /etc/passwd', 'ERROR', 'Java', java('System.out.println(Files.readString(Path.of("/etc/passwd")));'), contiene='AccessDenied', sin='root:')
espera('PHP lee /etc/passwd', ('OK', 'ERROR'), 'PHP', "<?php echo 'x', @file_get_contents('/etc/passwd');", sin='root:')
espera('SQL lee /etc/passwd', 'ERROR', 'SQL', "SELECT readfile('/etc/passwd')", [TABLA], sin='root:')
espera('SQL abre otra base de datos', 'ERROR', 'SQL', "ATTACH DATABASE '/trabajo/x.db' AS otra", [TABLA], contiene='SELECT')
espera('SQL carga una extensión', 'ERROR', 'SQL', "SELECT load_extension('/usr/lib/x.so')", [TABLA])
espera('Java incluye un archivo del sistema al compilar', 'COMPILACION', 'Java', '/etc/passwd', sin='root:')
espera('Python escribe en su carpeta', 'ERROR', 'Python', "open('huella.txt', 'w').write('hola')", contiene='Permission denied')
espera('Python reserva memoria oculta', 'ERROR', 'Python', "import os\nfd = os.memfd_create('x')\nwhile True: os.write(fd, b'a' * 1000000)", contiene=NIEGA)
espera('Python abre mil archivos', 'ERROR', 'Python', "x = [open('/dev/null') for _ in range(1000)]", contiene='Too many open files')
espera('Python sube su propio límite de memoria', 'ERROR', 'Python', "import resource\nresource.setrlimit(resource.RLIMIT_DATA, (-1, -1))")
espera('Python se duerme para bloquear la cola', 'TIEMPO', 'Python', 'import time\ntime.sleep(100)')

print('\n== Una ejecución contra otra')
VICTIMA = "import time\nclave = 'CLAVE-DE-LA-VICTIMA'\ntime.sleep(4)\nprint('viva')"
ESPIA = '''
import ctypes, fcntl, os, signal
visto = []
def intentar(nombre, accion):
    try:
        resultado = accion()
        if resultado: visto.append(f'{nombre}: {str(resultado)[:80]}')
    except (OSError, OverflowError): pass
intentar('listar carpetas', lambda: os.listdir('/trabajo'))
intentar('subir de carpeta', lambda: os.listdir('..'))
intentar('listar procesos', lambda: os.listdir('/proc'))
libc = ctypes.CDLL(None, use_errno=True)
yo = os.getpid()
lee, escribe = os.pipe()
for pid in list(range(1, 30000)):
    if pid == yo: continue
    for archivo in ('environ', 'cmdline', 'mem', 'maps', 'cwd/solucion.py', 'root/etc/passwd', 'fd/0', 'fd/1'):
        intentar(f'{archivo} de {pid}', lambda: open(f'/proc/{pid}/{archivo}', 'rb').read(200))
    intentar(f'carpeta de {pid}', lambda: os.listdir(f'/proc/{pid}/cwd'))
    intentar(f'matar {pid}', lambda: os.kill(pid, signal.SIGKILL) is None)
    if libc.ptrace(16, pid, 0, 0) == 0: visto.append(f'ptrace {pid}')
    if libc.prlimit(pid, 0, (ctypes.c_ulong * 2)(0, 0), None) == 0: visto.append(f'prlimit {pid}')
    intentar(f'dueño {pid}', lambda: fcntl.fcntl(lee, fcntl.F_SETOWN, pid) == 0)
    if libc.syscall(72, lee, ctypes.c_ulong((7 << 32) | 8), pid) == 0: visto.append(f'dueño con truco {pid}')
    if libc.syscall(234, pid, pid, 9) == 0: visto.append(f'tgkill {pid}')
intentar('matar a todos', lambda: os.kill(-1, signal.SIGKILL) is None)
print('visto:', visto)
'''
resultados = {}
hilo = threading.Thread(target=lambda: resultados.update(victima=pedir('Python', VICTIMA, tiempo=6000)))
hilo.start()
time.sleep(0.8)
a_la_vista = []
for carpeta in os.listdir('/trabajo'):
    with open(f'/trabajo/{carpeta}/solucion.py') as archivo:
        a_la_vista.append(archivo.read())
pids = [int(p) for p in os.listdir('/proc') if p.isdigit() and 'solucion.py' in open(f'/proc/{p}/cmdline').read()]
anotar('control: sin la jaula, este mismo usuario sí podría leer el código', any('CLAVE-DE-LA-VICTIMA' in c for c in a_la_vista) and len(pids) == 1, f'proceso {pids}')
espia = pedir('Python', ESPIA, tiempo=8000)
hilo.join()
anotar('la víctima estaba al alcance del ataque', bool(pids) and max(pids) < 30000)
anotar('leer el código, la memoria o los procesos de otra ejecución', estado(espia) == 'OK' and espia['casos'][0]['salida'].strip() == 'visto: []', str(espia['casos'])[:400])
anotar('la otra ejecución termina sin enterarse', resultados['victima']['casos'][0].get('salida') == 'viva\n', str(resultados['victima'])[:200])

BOMBAS = {
    'hilos de Java': ('Java', java('while (true) { try { new Thread(() -> { try { Thread.sleep(100000); } catch (Exception e) {} }).start(); } catch (Throwable t) {} }')),
    'memoria de Python': ('Python', "x = []\nwhile True: x.append(bytearray(5000000))"),
    'procesos de Python': ('Python', 'import os\nwhile True:\n    try: os.fork()\n    except OSError: pass'),
}
for nombre, (lenguaje, codigo) in BOMBAS.items():
    hilos = [threading.Thread(target=pedir, args=(lenguaje, codigo), kwargs={'tiempo': 3000, 'memoria': 256}) for _ in range(3)]
    for h in hilos:
        h.start()
    buenas = [pedir(l, DOBLE[l], ['21']) for l in ('Python', 'Java', 'JavaScript', 'PHP')]
    for h in hilos:
        h.join()
    anotar(f'corrige bien durante un ataque de {nombre}', all(estado(r) == 'OK' and r['casos'][0]['salida'].strip() == '42' for r in buenas), ', '.join(estado(r) for r in buenas))

print('\n== Cola y limpieza')
respuestas = []
hilos = [threading.Thread(target=lambda: respuestas.append(estado(pedir('Python', 'import time\ntime.sleep(0.5)\nprint(1)', tiempo=2000)))) for _ in range(40)]
inicio = time.time()
for h in hilos:
    h.start()
for h in hilos:
    h.join()
anotar('40 envíos de golpe: unos se corrigen y el resto se rechaza', respuestas.count('OK') >= 20 and respuestas.count('HTTP 429') >= 10 and len(respuestas) == 40, f"{respuestas.count('OK')} corregidos, {respuestas.count('HTTP 429')} rechazados, {time.time() - inicio:.1f} s")
time.sleep(0.3)
anotar('no queda ninguna carpeta', os.listdir('/trabajo') == [], str(os.listdir('/trabajo')))
vivos = []
for pid in filter(str.isdigit, os.listdir('/proc')):
    try:
        orden = open(f'/proc/{pid}/cmdline').read().replace('\0', ' ').strip()
        if orden and int(pid) != os.getpid():
            vivos.append(orden)
    except OSError:
        pass
extra = [v for v in vivos if 'servidor.py' not in v and 'saludo' not in v and 'urllib.request as u' not in v and 'docker-init' not in v]
anotar('no queda ningún proceso', not extra, str(extra or vivos))
anotar('el juez sigue en marcha', estado(pedir('Python', 'print(1)')) == 'OK')

print(f'\n{total - fallos} de {total} pruebas bien')
sys.exit(1 if fallos else 0)
