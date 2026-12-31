# Entorno de trabajo

**Decisión (19/10/2026):** todo el proyecto se programa, se prueba y se despliega en **una máquina virtual de Linux Mint 22** (VirtualBox) dentro del **portátil** de Jordi, que se lleva a casa, a clase y a la defensa. La aplicación corre en **Docker** dentro de esa máquina.

## Cómo se llegó aquí

| Opción | Por qué no |
| --- | --- |
| Instalar Node.js y MySQL a mano en cada PC | Versiones distintas en cada equipo; difícil de reproducir |
| Varios PCs con Windows + WSL2 + Docker Desktop | Funciona, pero Linux Mint es requisito del tutor |
| Windows para programar + Linux Mint solo como servidor | Dos entornos que mantener |
| Una máquina virtual en un SSD externo, usada desde varios PCs | Exige VirtualBox en todos los PCs (en clase no hay permisos) y cuidado al desconectar. Se valoraron el Netac US5 y el ZX20 (NVMe, mejor opción si se compra) |
| **Todo en el portátil** | ✔ Un único entorno, igual al de la defensa |

## Consecuencias

- **Docker Engine** se instala dentro de Mint con `./kodelo.sh instalar`; en Windows solo hace falta VirtualBox (WSL y Docker Desktop sobran y pueden ralentizar la máquina virtual).
- **GitHub es la copia de seguridad**: `git push` al terminar cada día. Además, instantáneas de VirtualBox antes de cambios grandes y exportación `.ova` antes de la defensa.
- Para la defensa: `./kodelo.sh dev`, que tiene las cuentas y los duelos de ejemplo (`prod` empieza vacío), y la máquina virtual en pantalla completa. Si el tribunal quiere entrar desde otro dispositivo, red en *Adaptador puente*.

Guía completa: [`EMPEZAR_AQUI.txt`](../../EMPEZAR_AQUI.txt) · Resumen técnico: [`app/DESPLIEGUE.md`](../../app/DESPLIEGUE.md) · Montaje real de la máquina: [`despliegue/bitacora-maquina-virtual.md`](../despliegue/bitacora-maquina-virtual.md)
