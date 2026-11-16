from datetime import date

PERSONA = 'Jordi Bascón Parrilla'

FASES = [
    ('F1', 'Análisis y planificación', [
        ('T1.1', 'Estudio del enunciado y de la rúbrica', '2026-09-21', '2026-09-25', 8, [], 'El enunciado y las rúbricas de la plataforma educativa'),
        ('T1.2', 'Estado del arte (5 plataformas)', '2026-09-28', '2026-10-06', 14, ['T1.1'], 'Cuentas gratuitas en CodeWars, LeetCode, CodinGame, HackerRank y Duolingo'),
        ('T1.3', 'Objetivos y requisitos (RF, RNF, actores)', '2026-10-05', '2026-10-14', 16, ['T1.1'], 'Microsoft Word y el estado del arte terminado'),
        ('T1.4', 'Anteproyecto y presentación', '2026-10-12', '2026-10-23', 18, ['T1.2', 'T1.3'], 'Microsoft Word y el prototipo inicial'),
        ('T1.5', 'Planificación (Gantt) y estimación de costes', '2026-11-13', '2026-11-18', 6, ['T1.4'], 'GanttProject y tarifas públicas de hosting y de la Seguridad Social'),
    ]),
    ('F2', 'Diseño', [
        ('T2.1', 'Prototipo en Figma (62 pantallas, claro y oscuro)', '2026-10-19', '2026-11-05', 30, ['T1.3'], 'Una cuenta gratuita de Figma'),
        ('T2.2', 'Modelo E-R, modelo relacional y normalización', '2026-10-19', '2026-10-30', 16, ['T1.3'], 'Una herramienta de diagramas y los requisitos de información'),
        ('T2.3', 'Script SQL y datos de ejemplo', '2026-11-02', '2026-11-09', 10, ['T2.2'], 'MySQL 8.4 en un contenedor Docker'),
        ('T2.4', 'Arquitectura y entorno Docker', '2026-11-02', '2026-11-05', 8, ['T2.2'], 'La máquina virtual de Linux Mint con Docker y Docker Compose'),
    ]),
    ('F3', 'Desarrollo del backend', [
        ('T3.1', 'API base: registro, login, sesión y roles', '2026-11-06', '2026-11-10', 10, ['T2.4'], 'Node.js 24, Express y el entorno Docker'),
        ('T3.2', 'Tienda e inventario con transacciones', '2026-11-11', '2026-11-12', 6, ['T3.1'], 'La API base y la base de datos con datos de ejemplo'),
        ('T3.3', 'Panel de administración y auditoría', '2026-11-11', '2026-11-12', 8, ['T3.1'], 'La API base y los roles en la base de datos'),
        ('T3.4', 'Emparejamiento y duelos en tiempo real (WebSockets)', '2026-11-23', '2026-12-18', 40, ['T3.1'], 'La librería ws y dos navegadores para probar el duelo'),
        ('T3.5', 'Juez de código en contenedores aislados', '2027-01-08', '2027-02-05', 45, ['T3.4'], 'Docker e imágenes oficiales de cada lenguaje'),
        ('T3.6', 'ELO, monedas y resultado del duelo', '2027-02-01', '2027-02-12', 14, ['T3.5'], 'El juez terminado y el servicio de ELO'),
        ('T3.7', 'Perfil, ranking, historial y modo práctica', '2027-02-08', '2027-03-05', 28, ['T3.6'], 'Duelos finalizados en la base de datos'),
        ('T3.8', 'KODY con IA generativa (chat y ayudas)', '2027-03-01', '2027-03-19', 24, ['T3.5'], 'Una clave de una API de IA generativa con créditos de prueba'),
    ]),
    ('F4', 'Desarrollo del frontend', [
        ('T4.1', 'Login, Inicio, Arena y Tienda', '2026-11-06', '2026-11-12', 24, ['T2.1'], 'El prototipo de Figma y la API base'),
        ('T4.2', 'Vistas del panel de administración', '2026-11-11', '2026-11-12', 10, ['T3.1'], 'Las rutas de administración de la API'),
        ('T4.3', 'Arena en tiempo real y pantalla de resultado', '2026-12-07', '2027-01-15', 30, ['T3.4'], 'El servidor de WebSockets funcionando'),
        ('T4.4', 'Perfil, ranking, historial y práctica', '2027-02-15', '2027-03-12', 26, ['T3.7'], 'Las rutas de perfil y ranking de la API'),
        ('T4.5', 'Chat con KODY y ayudas en el duelo', '2027-03-08', '2027-03-26', 16, ['T3.8'], 'El servicio de KODY en la API'),
    ]),
    ('F5', 'Pruebas', [
        ('T5.1', 'Pruebas de la API y de concurrencia (R1)', '2026-11-11', '2026-11-12', 6, ['T3.1'], 'curl y la aplicación arrancada en Docker'),
        ('T5.2', 'Pruebas unitarias (ELO, validaciones, juez)', '2027-01-18', '2027-02-26', 18, ['T3.5'], 'node:test, incluido en Node.js 24'),
        ('T5.3', 'Pruebas de extremo a extremo con navegador', '2027-03-15', '2027-04-02', 16, ['T4.4'], 'Playwright y Chromium'),
        ('T5.4', 'Pruebas con usuarios reales y corrección de errores', '2027-04-05', '2027-04-23', 20, ['T5.3'], 'Cinco compañeros de clase y un cuestionario'),
    ]),
    ('F6', 'Despliegue', [
        ('T6.1', 'Servidor, dominio y HTTPS', '2027-03-29', '2027-04-09', 12, ['T3.8'], 'Un VPS con Docker, un dominio y un certificado de Let\'s Encrypt'),
        ('T6.2', 'Copias de seguridad y monitorización', '2027-04-12', '2027-04-16', 6, ['T6.1'], 'El servidor en producción'),
    ]),
    ('F7', 'Documentación y defensa', [
        ('T7.1', 'Memoria: Revisión 1', '2026-11-02', '2026-11-12', 14, ['T2.2'], 'Microsoft Word y el enunciado'),
        ('T7.2', 'Memoria: Revisiones 2 a 4', '2027-01-11', '2027-04-30', 30, ['T7.1'], 'Microsoft Word y las rúbricas de cada revisión'),
        ('T7.3', 'Manual de usuario', '2027-04-19', '2027-04-30', 10, ['T6.1'], 'La aplicación desplegada y capturas de pantalla'),
        ('T7.4', 'Preparación y ensayo de la defensa', '2027-05-03', '2027-05-21', 14, ['T7.2'], 'Un proyector y la aplicación desplegada'),
    ]),
    ('F8', 'Mantenimiento y soporte', [
        ('T8.1', 'Corrección de incidencias tras el despliegue', '2027-04-19', '2027-05-28', 10, ['T6.1'], 'El servidor en producción y el registro de incidencias'),
    ]),
]

HITOS_R1 = [
    ('H1', 'Entrega del anteproyecto', '2026-10-23'),
    ('H2', 'Revisión 1', '2026-11-12'),
]


def fecha(texto):
    return date.fromisoformat(texto)
