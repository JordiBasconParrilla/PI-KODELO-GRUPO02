# Bitácora de despliegue — Máquina virtual (VirtualBox + Linux Mint)

**Proyecto:** KODELO · **Autor:** Jordi Bascón · **Plataforma:** Oracle VirtualBox · Linux Mint

> Versión en texto de `KODELO-BITACORA (revisado).docx` (20/10/2026). El documento Word original tiene 15 capturas, que no están en este repositorio: los huecos se marcan como *[captura]*. Cuando se suba el `.docx` o las capturas, van en esta misma carpeta.

## 1. Objetivo

Este documento recoge el procedimiento seguido para preparar el entorno base del despliegue de KODELO: una máquina virtual con Linux Mint ejecutada sobre Oracle VirtualBox. Se detallan la instalación del software de virtualización, la creación y configuración de la máquina, la instalación del sistema operativo invitado y los ajustes posteriores.

## 2. Resumen de la configuración

| Parámetro | Valor |
| --- | --- |
| Software de virtualización | Oracle VirtualBox + Extension Pack (misma versión) |
| Sistema operativo invitado | Linux Mint |
| Nombre de la máquina | Linux-Mint |
| Memoria base (RAM) | 5120 MB |
| Procesadores | 4 |
| Disco duro virtual | 100 GB (nuevo disco virtual) |
| Memoria de vídeo | 128 MB |
| Nombre del equipo / usuario | Kodelo / kodelo-admin |

## 3. Instalación de VirtualBox

Desde la web oficial de VirtualBox se descargan el instalador de la aplicación y el paquete de extensión (Extension Pack). Los enlaces se recogen en el Anexo 1.

> **IMPORTANTE:** la versión de VirtualBox y la del paquete de extensión deben coincidir exactamente; de lo contrario, la instalación del paquete fallará.

Una vez descargado, se instala VirtualBox en el equipo anfitrión con la configuración predeterminada.

## 4. Creación de la máquina virtual

En VirtualBox se selecciona la opción *Nueva* para abrir el asistente de creación. La configuración se completa en cuatro pestañas.

### 4.1 Nombre y sistema operativo

Se indican el nombre de la máquina, la imagen ISO de instalación y el tipo y subtipo de sistema operativo; en este caso, **Linux Mint**. *[captura]*

### 4.2 Instalación desatendida

En la pestaña *Instalación desatendida* se definen el nombre de usuario y la contraseña, el nombre de la máquina (**Linux-Mint**) y el nombre de dominio. La opción *Complementos del invitado* se deja desmarcada, ya que se instalarán manualmente al final del proceso (apartado 7). *[captura]*

### 4.3 Hardware

- **Memoria base:** 5120 MB
- **Procesadores:** 4

*[captura]*

### 4.4 Disco duro

Se selecciona *Crear un disco duro virtual* con una capacidad de **100 GB**. *[captura]* Al pulsar *Terminar*, VirtualBox crea la máquina y la inicia automáticamente.

## 5. Ajustes previos al primer arranque

### 5.1 Memoria de vídeo

Se cierra la máquina y, en *Configuración → Pantalla*, se aumenta la memoria de vídeo a **128 MB** para mejorar la fluidez del entorno gráfico. *[captura]*

### 5.2 Instalación del paquete de extensión

Antes de volver a iniciar la máquina se instala el paquete de extensión descargado en el apartado 3:

1. Acceder a la tercera pestaña del menú lateral de VirtualBox (Extensiones). *[captura]*
2. Pulsar *Instalar* (junto a él aparece *Desinstalar*) y seleccionar el archivo del paquete de extensión. *[captura]*

## 6. Instalación de Linux Mint

Con los ajustes aplicados, se inicia la máquina virtual. Una vez cargado el escritorio en modo live, se ejecuta el icono *Install Linux Mint* y se completa el asistente: *[captura]*

1. **Idioma:** Español.
2. **Disposición del teclado:** Spanish.
3. **Códecs multimedia:** se marca la opción para instalarlos.
4. **Tipo de instalación:** *Borrar disco e instalar Linux Mint* (afecta solo al disco virtual).
5. Se pulsa *Instalar ahora*.
6. **Datos del usuario:** nombre, nombre del equipo (**Kodelo**), nombre de usuario (**kodelo-admin**) y contraseña.
7. Se espera a que finalice la copia de archivos y se reinicia el sistema cuando el instalador lo solicite.

> **NOTA:** la contraseña empleada en este entorno es de prueba. En un entorno productivo debe sustituirse por una contraseña robusta.

## 7. Instalación de las Guest Additions

Tras el reinicio, en la barra de menús de la ventana de VirtualBox se selecciona *Dispositivos → Insertar imagen de CD de los complementos del invitado* y se ejecuta el instalador de las Guest Additions. Estas mejoran la integración entre anfitrión e invitado (resolución dinámica de pantalla, portapapeles compartido y carpetas compartidas).

## 8. Resultado

La máquina virtual queda preparada y operativa como base para el despliegue de KODELO. El siguiente paso es la fase 8 de [`EMPEZAR_AQUI.txt`](../../EMPEZAR_AQUI.txt): instalar Docker con `./kodelo.sh instalar` y arrancar KODELO.

## Anexo 1 – Enlaces

| Recurso | Enlace |
| --- | --- |
| VirtualBox – Aplicación y paquete de extensión | <https://www.virtualbox.org/wiki/Downloads> |
