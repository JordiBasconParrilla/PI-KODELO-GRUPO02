import sqlite3
import sys

SINTAXIS = ('syntax error', 'incomplete input', 'unrecognized token')
PERMITIDAS = {sqlite3.SQLITE_SELECT, sqlite3.SQLITE_READ, sqlite3.SQLITE_FUNCTION, sqlite3.SQLITE_RECURSIVE}


def autorizar(accion, primero, segundo, base, origen):
    if accion == sqlite3.SQLITE_FUNCTION and segundo == 'load_extension':
        return sqlite3.SQLITE_DENY
    return sqlite3.SQLITE_OK if accion in PERMITIDAS else sqlite3.SQLITE_DENY


def texto(valor):
    if valor is None:
        return 'NULL'
    if isinstance(valor, bytes):
        return valor.hex()
    if isinstance(valor, float) and valor.is_integer():
        return str(int(valor))
    return str(valor)


def principal():
    conexion = sqlite3.connect(':memory:')
    conexion.execute('PRAGMA temp_store = MEMORY')
    try:
        conexion.executescript(sys.stdin.read())
        conexion.commit()
    except sqlite3.Error as error:
        sys.stderr.write(f'Los datos del caso no se pueden cargar: {error}')
        return 4
    with open('solucion.sql', encoding='utf-8') as archivo:
        consulta = archivo.read()
    conexion.set_authorizer(autorizar)
    try:
        cursor = conexion.execute(consulta)
        if cursor.description is None:
            sys.stderr.write('La solución tiene que ser una consulta SELECT.')
            return 1
        for fila in cursor:
            sys.stdout.write(' '.join(texto(valor) for valor in fila) + '\n')
    except MemoryError:
        sys.stderr.write('MemoryError')
        return 1
    except (sqlite3.Error, sqlite3.Warning) as error:
        mensaje = str(error)
        if 'not authorized' in mensaje:
            mensaje = 'Solo se permiten consultas SELECT.'
        sys.stderr.write(mensaje)
        return 3 if any(pista in mensaje for pista in SINTAXIS) else 1
    return 0


sys.exit(principal())
