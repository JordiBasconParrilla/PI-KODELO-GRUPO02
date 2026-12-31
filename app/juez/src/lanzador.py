import ctypes
import json
import os
import resource
import sys

import seccomp

EJECUTAR, ESCRIBIR, LEER, LISTAR = 1, 2, 4, 8
TODO_ABI1 = (1 << 13) - 1
MOVER, TRUNCAR, IOCTL = 1 << 13, 1 << 14, 1 << 15
SOLO_ARCHIVOS = EJECUTAR | ESCRIBIR | LEER | TRUNCAR | IOCTL
CLONE_THREAD = 0x10000
BAJO_32 = 0xFFFFFFFF

PROHIBIDAS = [
    'fork', 'vfork', 'socket', 'socketpair', 'connect', 'bind', 'listen', 'accept', 'accept4',
    'kill', 'tkill', 'rt_sigqueueinfo', 'rt_tgsigqueueinfo', 'pidfd_send_signal', 'pidfd_open', 'pidfd_getfd',
    'ptrace', 'process_vm_readv', 'process_vm_writev', 'process_madvise', 'kcmp',
    'setpriority', 'ioprio_set', 'sched_setparam', 'sched_setscheduler', 'sched_setattr', 'sched_setaffinity',
    'memfd_create', 'memfd_secret', 'shmget', 'shmat', 'shmctl', 'msgget', 'msgsnd', 'msgrcv', 'msgctl',
    'semget', 'semop', 'semctl', 'semtimedop', 'mq_open', 'mq_unlink',
    'io_uring_setup', 'io_uring_enter', 'io_uring_register',
    'inotify_init', 'inotify_init1', 'inotify_add_watch', 'fanotify_init', 'fanotify_mark',
    'keyctl', 'add_key', 'request_key', 'bpf', 'perf_event_open', 'userfaultfd',
    'unshare', 'setns', 'mount', 'umount2', 'pivot_root', 'chroot', 'open_by_handle_at', 'name_to_handle_at',
    'mknod', 'mknodat', 'chown', 'fchown', 'lchown', 'fchownat', 'setxattr', 'lsetxattr', 'fsetxattr',
    'personality', 'quotactl', 'swapon', 'swapoff', 'syslog', 'acct', 'vhangup', 'mlockall',
]
SOLO_AL_EJECUTAR = ['chmod', 'fchmod', 'fchmodat', 'utime', 'utimes', 'utimensat', 'futimesat', 'flock']


class ReglasV1(ctypes.Structure):
    _fields_ = [('archivos', ctypes.c_uint64), ('red', ctypes.c_uint64), ('ambito', ctypes.c_uint64)]


class ReglaRuta(ctypes.Structure):
    _pack_ = 1
    _fields_ = [('permitido', ctypes.c_uint64), ('fd', ctypes.c_int32)]


libc = ctypes.CDLL(None, use_errno=True)
libc.syscall.restype = ctypes.c_long


def llamar(numero, *argumentos):
    resultado = libc.syscall(ctypes.c_long(numero), *argumentos)
    if resultado < 0:
        codigo = ctypes.get_errno()
        raise OSError(codigo, os.strerror(codigo))
    return resultado


def version_landlock():
    return llamar(444, None, ctypes.c_size_t(0), ctypes.c_uint32(1))


def encerrar_archivos(lectura, escritura):
    version = version_landlock()
    gestionado = TODO_ABI1
    if version >= 2:
        gestionado |= MOVER
    if version >= 3:
        gestionado |= TRUNCAR
    if version >= 5:
        gestionado |= IOCTL
    reglas = ReglasV1(gestionado, 3 if version >= 4 else 0, 3 if version >= 6 else 0)
    tamano = 24 if version >= 6 else 16 if version >= 4 else 8
    conjunto = llamar(444, ctypes.byref(reglas), ctypes.c_size_t(tamano), ctypes.c_uint32(0))
    permisos = [(ruta, EJECUTAR | LEER | LISTAR) for ruta in lectura]
    permisos += [(ruta, EJECUTAR | LEER | ESCRIBIR) for ruta in ('/dev/null', '/dev/zero', '/dev/urandom', '/dev/random')]
    permisos += [(ruta, gestionado & ~(EJECUTAR | IOCTL)) for ruta in escritura]
    for ruta, permitido in permisos:
        if not os.path.exists(ruta):
            continue
        if not os.path.isdir(ruta):
            permitido &= SOLO_ARCHIVOS
        fd = os.open(ruta, os.O_PATH | os.O_CLOEXEC)
        regla = ReglaRuta(permitido & gestionado, fd)
        llamar(445, ctypes.c_int(conjunto), ctypes.c_int(1), ctypes.byref(regla), ctypes.c_uint32(0))
        os.close(fd)
    llamar(446, ctypes.c_int(conjunto), ctypes.c_uint32(0))
    os.close(conjunto)


def filtrar_llamadas(compilando):
    negar = seccomp.ERRNO(1)
    filtro = seccomp.SyscallFilter(defaction=seccomp.ALLOW)
    for nombre in PROHIBIDAS + ([] if compilando else SOLO_AL_EJECUTAR):
        filtro.add_rule(negar, nombre)
    filtro.add_rule(seccomp.ERRNO(38), 'clone3')
    filtro.add_rule(negar, 'clone', seccomp.Arg(0, seccomp.MASKED_EQ, CLONE_THREAD, 0))
    filtro.add_rule(negar, 'tgkill', seccomp.Arg(0, seccomp.NE, os.getpid()))
    filtro.add_rule(negar, 'prlimit64', seccomp.Arg(0, seccomp.NE, 0))
    for orden in (8, 10, 15):
        filtro.add_rule(negar, 'fcntl', seccomp.Arg(1, seccomp.MASKED_EQ, BAJO_32, orden))
    for orden in (0x5412, 0x8901, 0x8902):
        filtro.add_rule(negar, 'ioctl', seccomp.Arg(1, seccomp.MASKED_EQ, BAJO_32, orden))
    filtro.load()


def limitar(limites):
    for nombre, valor in limites.items():
        resource.setrlimit(getattr(resource, f'RLIMIT_{nombre}'), (valor, valor))


def principal():
    aviso = int(sys.argv[1])
    orden = json.loads(sys.argv[2])
    try:
        os.set_inheritable(aviso, False)
        try:
            with open('/proc/self/oom_score_adj', 'w') as archivo:
                archivo.write('1000')
        except OSError:
            pass
        if libc.prctl(38, 1, 0, 0, 0) != 0:
            raise OSError('no se puede activar no_new_privs')
        limitar(orden['limites'])
        encerrar_archivos(orden['lectura'], orden['escritura'])
        filtrar_llamadas(orden['compilando'])
        os.execve(orden['comando'][0], orden['comando'], orden['entorno'])
    except BaseException as error:
        os.write(aviso, f'{type(error).__name__}: {error}'.encode()[:500])
        os._exit(125)


if __name__ == '__main__':
    principal()
