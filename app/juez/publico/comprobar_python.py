import sys
import traceback

with open('solucion.py', 'rb') as archivo:
    codigo = archivo.read()
try:
    compile(codigo, 'solucion.py', 'exec')
except (SyntaxError, ValueError) as error:
    sys.stderr.write(''.join(traceback.format_exception_only(type(error), error)))
    sys.exit(1)
