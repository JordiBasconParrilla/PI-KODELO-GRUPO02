import threading
import time
from collections import deque
from contextlib import contextmanager


class ColaLlena(Exception):
    pass


class Cola:
    def __init__(self, simultaneas, memoria_mb, espera_maxima=20, segundos=25):
        self.condicion = threading.Condition()
        self.libres = simultaneas
        self.memoria_total = memoria_mb
        self.memoria = memoria_mb
        self.espera_maxima = espera_maxima
        self.segundos = segundos
        self.turnos = deque()

    @contextmanager
    def turno(self, memoria_mb):
        memoria = min(memoria_mb, self.memoria_total)
        yo = object()
        limite = time.monotonic() + self.segundos
        with self.condicion:
            if len(self.turnos) >= self.espera_maxima:
                raise ColaLlena
            self.turnos.append(yo)
            while self.turnos[0] is not yo or self.libres < 1 or self.memoria < memoria:
                falta = limite - time.monotonic()
                if falta <= 0 or not self.condicion.wait(falta):
                    self.turnos.remove(yo)
                    self.condicion.notify_all()
                    raise ColaLlena
            self.turnos.popleft()
            self.libres -= 1
            self.memoria -= memoria
            self.condicion.notify_all()
        try:
            yield
        finally:
            with self.condicion:
                self.libres += 1
                self.memoria += memoria
                self.condicion.notify_all()
