import os

import ejecutor
from lenguajes import LENGUAJES

SONDA = '''
import os, socket
fallos = []

def probar(nombre, accion):
    try:
        accion()
        fallos.append(nombre)
    except OSError:
        pass

probar('leer /etc/passwd', lambda: open('/etc/passwd').read())
probar('leer el código del juez', lambda: open('/opt/juez/servidor.py').read())
probar('leer el entorno del juez', lambda: open(f'/proc/{os.getppid()}/environ').read())
probar('listar otras ejecuciones', lambda: os.listdir('TRABAJO'))
probar('escribir en disco', lambda: open('nuevo.txt', 'w'))
probar('abrir una conexión', lambda: socket.socket())
probar('crear un proceso', lambda: os.fork() or os._exit(0))
probar('enviar señales', lambda: os.kill(os.getppid(), 0))
print(';'.join(fallos))
'''


def comprobar():
    if os.getuid() == 0:
        return 'El juez no puede funcionar como administrador'
    try:
        resultado = ejecutor.corregir(LENGUAJES['Python'], SONDA.replace('TRABAJO', ejecutor.TRABAJO), [''], 4000, 128)
    except Exception as error:
        return f'El aislamiento no se puede activar: {error}'
    if not resultado['compila'] or resultado['casos'][0]['estado'] != 'OK':
        return f'La comprobación no ha terminado bien: {resultado}'
    permitido = resultado['casos'][0]['salida'].strip()
    return f'El aislamiento deja pasar: {permitido}' if permitido else None
