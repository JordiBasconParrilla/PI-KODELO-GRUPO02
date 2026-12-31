LIB = '/usr/local/lib/juez'
JAVA = '/usr/bin/java'
COMUN_JAVA = ['-XX:+UseSerialGC', '-XX:-UsePerfData', '-XX:-UseContainerSupport', '-XX:ActiveProcessorCount=1', '-Xshare:auto', '-Xss16m', '-XX:MaxMetaspaceSize=96m', '-XX:ReservedCodeCacheSize=48m']


class Lenguaje:
    def __init__(self, archivo, ejecutar, comprobar=None, arranque_ms=300, margen_mb=0, reserva_mb=48, memoria=()):
        self.archivo = archivo
        self.ejecutar = ejecutar
        self.comprobar = comprobar
        self.arranque_ms = arranque_ms
        self.margen_mb = margen_mb
        self.reserva_mb = reserva_mb
        self.memoria = memoria


def php(limite):
    return ['/usr/bin/php8.3', '-d', 'display_errors=stderr', '-d', 'log_errors=0', '-d', 'html_errors=0', '-d', 'opcache.enable_cli=0', '-d', f'memory_limit={limite}M']


LENGUAJES = {
    'Python': Lenguaje(
        'solucion.py',
        lambda mb: ['/usr/bin/python3', '-I', '-B', '-X', 'utf8', 'solucion.py'],
        ['/usr/bin/python3', '-I', '-B', f'{LIB}/comprobar_python.py'],
        memoria=('MemoryError',),
    ),
    'JavaScript': Lenguaje(
        'solucion.js',
        lambda mb: ['/usr/bin/node', f'--max-old-space-size={mb}', 'solucion.js'],
        ['/usr/bin/node', '--check', 'solucion.js'],
        margen_mb=64,
        reserva_mb=512,
        memoria=('JavaScript heap out of memory', 'Array buffer allocation failed'),
    ),
    'Java': Lenguaje(
        'Main.java',
        lambda mb: [JAVA, *COMUN_JAVA, f'-Xmx{mb}m', '-XX:MaxDirectMemorySize=16m', '-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-Dstderr.encoding=UTF-8', '-cp', '.', 'Main'],
        ['/usr/bin/javac', *(f'-J{opcion}' for opcion in COMUN_JAVA), '-J-Xmx256m', '-J-Duser.language=en', '-J-Dstderr.encoding=UTF-8', '-proc:none', '-nowarn', '-encoding', 'UTF-8', '-d', '.', 'Main.java'],
        arranque_ms=1500,
        margen_mb=160,
        reserva_mb=640,
        memoria=('java.lang.OutOfMemoryError',),
    ),
    'PHP': Lenguaje(
        'solucion.php',
        lambda mb: [*php(mb), 'solucion.php'],
        [*php(128), '-l', 'solucion.php'],
        memoria=('Allowed memory size of', 'Out of memory'),
    ),
    'SQL': Lenguaje(
        'solucion.sql',
        lambda mb: ['/usr/bin/python3', '-I', '-B', '-X', 'utf8', f'{LIB}/consulta_sql.py'],
        memoria=('MemoryError', 'out of memory'),
    ),
}
