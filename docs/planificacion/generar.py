import copy
from datetime import date, timedelta
from xml.sax.saxutils import escape, quoteattr

import matplotlib
matplotlib.use('Agg')
import matplotlib.dates as mdates
import matplotlib.pyplot as plt
from matplotlib.patches import Patch
from matplotlib.lines import Line2D

from datos import FASES, HITOS_R1, PERSONA, fecha

HOY = date(2026, 11, 17)
ENTREGA_R2 = date(2027, 2, 1)
VACACIONES = (date(2026, 12, 21), date(2027, 1, 7))


def plan_r2():
    fases = copy.deepcopy(FASES)
    tareas = {t[0]: (f, i) for f in fases for i, t in enumerate(f[2])}

    def poner(codigo, **cambios):
        fase, i = tareas[codigo]
        c, n, ini, fin, h, deps, rec = fase[2][i]
        fase[2][i] = (c, cambios.get('nombre', n), cambios.get('inicio', ini), cambios.get('fin', fin),
                      cambios.get('horas', h), cambios.get('deps', deps), cambios.get('recursos', rec))

    def anadir(fase_codigo, tarea):
        for f in fases:
            if f[0] == fase_codigo:
                f[2].append(tarea)

    poner('T1.5', inicio='2026-11-09', fin='2026-11-12')
    poner('T3.4', inicio='2026-11-30')
    poner('T5.2', nombre='Pruebas unitarias y de accesibilidad (R2)', inicio='2026-11-16', fin='2026-11-16',
          horas=8, deps=['T3.1'], recursos='node:test (incluido en Node.js 24), Lighthouse y Google Chrome')
    anadir('F5', ('T5.5', 'Pruebas unitarias del juez', '2027-02-08', '2027-02-26', 10, ['T3.5'],
                  'node:test y el juez funcionando en Docker'))
    poner('T7.2', nombre='Memoria: Revisión 2', inicio='2026-11-16', fin='2026-11-27', horas=12,
          recursos='Microsoft Word, la rúbrica de la Revisión 2 y la normativa de autónomos (BOE y Seguridad Social)')
    anadir('F7', ('T7.5', 'Memoria: Revisiones 3 y 4', '2027-02-08', '2027-04-30', 18, ['T7.2'],
                  'Microsoft Word y las rúbricas de las revisiones 3 y 4'))
    poner('T7.4', deps=['T7.5'])
    poner('T3.7', nombre='Ranking, historial y resolución de práctica', horas=20)
    anadir('F3', ('T3.9', 'API de perfil y de la lista de práctica', '2026-11-13', '2026-11-15', 8, ['T3.1'],
                  'La API base y la columna nueva de lenguaje favorito (migración automática)'))
    poner('T4.4', nombre='Ranking, historial y práctica con el juez', horas=16)
    anadir('F4', ('T4.6', 'Vistas de Perfil y Práctica y KODY animado en la web', '2026-11-13', '2026-11-15', 10, ['T3.9'],
                  'El prototipo de Figma, kody.js y la API de perfil y práctica'))
    anadir('F3', ('T3.10', 'Hilos de consulta y avisos por Telegram', '2026-11-17', '2026-11-17', 8, ['T3.1'],
                  'Un bot de Telegram creado con BotFather, un canal privado y la tabla nueva hilo'))
    for f in fases:
        f[2].sort(key=lambda t: (t[0].split('.')[0], int(t[0].split('.')[1])))
    hitos = HITOS_R1 + [('H3', 'Revisión 2', ENTREGA_R2.isoformat())]
    return fases, hitos


CAMBIADAS = {'T1.5', 'T3.4', 'T5.2', 'T5.5', 'T7.2', 'T7.5', 'T3.7', 'T3.9', 'T3.10', 'T4.4', 'T4.6'}


def es_vacaciones(d):
    return VACACIONES[0] <= d <= VACACIONES[1]


def laborables(ini, fin):
    n, d = 0, ini
    while d <= fin:
        if d.weekday() < 5 and not es_vacaciones(d):
            n += 1
        d += timedelta(days=1)
    return max(n, 1)


def completado(fin, ini):
    if fin <= HOY:
        return 100
    if ini > HOY:
        return 0
    return round(laborables(ini, HOY) * 100 / laborables(ini, fin))


def escribir_gan(fases, hitos, ruta):
    ids, sig = {}, 0
    for f in fases:
        ids[f[0]] = sig
        sig += 1
        for t in f[2]:
            ids[t[0]] = sig
            sig += 1
    for h in hitos:
        ids[h[0]] = sig
        sig += 1

    lin = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<project name="KODELO" company="IES Isidro de Arcenegui y Carmona" webLink="" view-date="2026-09-21" '
           'view-index="0" gantt-divider-location="520" resource-divider-location="300" version="3.2.3247" locale="es_ES">',
           '<description><![CDATA[Planificación del Proyecto Intermodular KODELO (CFGS DAW, curso 2026/2027). Versión de la Revisión 2.]]></description>',
           '<view zooming-state="default:4" id="gantt-chart">',
           '<field id="tpd3" name="Nombre" width="260" order="0"/>',
           '<field id="tpd4" name="Fecha de inicio" width="80" order="1"/>',
           '<field id="tpd5" name="Fecha de fin" width="80" order="2"/>',
           '<field id="tpc0" name="Horas" width="50" order="3"/>',
           '<field id="tpc1" name="Qué necesita" width="260" order="4"/>',
           '<option id="filter.completedTasks" value="false"/>',
           '</view>',
           '<view id="resource-table"><field id="0" name="Nombre" width="210" order="0"/><field id="1" name="Función por defecto" width="86" order="1"/></view>',
           '<calendars><day-types><day-type id="0"/><day-type id="1"/>'
           '<default-week id="1" name="default" sun="1" mon="0" tue="0" wed="0" thu="0" fri="0" sat="1"/>'
           '<only-show-weekends value="false"/><overriden-day-types/><days/></day-types>']
    d = VACACIONES[0]
    while d <= VACACIONES[1]:
        lin.append(f'<date year="{d.year}" month="{d.month}" date="{d.day}" type="HOLIDAY"/>')
        d += timedelta(days=1)
    lin += ['</calendars>', '<tasks empty-milestones="true">', '<taskproperties>',
            '<taskproperty id="tpd0" name="type" type="default" valuetype="icon"/>',
            '<taskproperty id="tpd1" name="priority" type="default" valuetype="icon"/>',
            '<taskproperty id="tpd2" name="info" type="default" valuetype="icon"/>',
            '<taskproperty id="tpd3" name="name" type="default" valuetype="text"/>',
            '<taskproperty id="tpd4" name="begindate" type="default" valuetype="date"/>',
            '<taskproperty id="tpd5" name="enddate" type="default" valuetype="date"/>',
            '<taskproperty id="tpd6" name="duration" type="default" valuetype="int"/>',
            '<taskproperty id="tpd7" name="completion" type="default" valuetype="int"/>',
            '<taskproperty id="tpd8" name="coordinator" type="default" valuetype="text"/>',
            '<taskproperty id="tpd9" name="predecessorsr" type="default" valuetype="text"/>',
            '<taskproperty id="tpc0" name="Horas" type="custom" valuetype="int" defaultvalue="0"/>',
            '<taskproperty id="tpc1" name="Qué necesita" type="custom" valuetype="text" defaultvalue=""/>',
            '</taskproperties>']
    for codigo, nombre, lista in fases:
        ini = min(fecha(t[2]) for t in lista)
        fin = max(fecha(t[3]) for t in lista)
        horas = sum(t[4] for t in lista)
        hecho = round(sum(t[4] * completado(fecha(t[3]), fecha(t[2])) / 100 for t in lista) * 100 / horas)
        lin.append(f'<task id="{ids[codigo]}" name={quoteattr(f"{codigo}. {nombre}")} color="#1e1b4b" meeting="false" '
                   f'start="{ini}" duration="{laborables(ini, fin)}" complete="{hecho}" expand="true">')
        lin.append(f'<customproperty taskproperty-id="tpc0" value="{horas}"/>')
        for c, n, i, f, h, deps, rec in lista:
            i, f = fecha(i), fecha(f)
            color = '#f59e0b' if c in CAMBIADAS else '#4f46e5'
            lin.append(f'<task id="{ids[c]}" name={quoteattr(f"{c} {n}")} color="{color}" meeting="false" '
                       f'start="{i}" duration="{laborables(i, f)}" complete="{completado(f, i)}" expand="true">')
            lin.append(f'<customproperty taskproperty-id="tpc0" value="{h}"/>')
            lin.append(f'<customproperty taskproperty-id="tpc1" value={quoteattr(rec)}/>')
            lin.append('</task>')
        lin.append('</task>')
    for c, n, f in hitos:
        lin.append(f'<task id="{ids[c]}" name={quoteattr(n)} color="#d92d20" meeting="true" start="{f}" duration="0" '
                   f'complete="{100 if fecha(f) <= HOY else 0}" expand="true"/>')
    lin.append('</tasks>')
    lin.append(f'<resources><resource id="0" name={quoteattr(PERSONA)} function="Default:0" contacts="jordibaspas07@gmail.com" phone=""/></resources>')
    lin.append('<allocations>')
    for f in fases:
        for t in f[2]:
            lin.append(f'<allocation task-id="{ids[t[0]]}" resource-id="0" function="Default:0" responsible="true" load="100.0"/>')
    lin.append('</allocations>')
    lin.append('<vacations/>')
    lin.append('<previous/>')
    lin.append('<roles roleset-name="Default"/>')
    lin.append('</project>')

    deps_xml = {}
    for f in fases:
        for t in f[2]:
            for dep in t[5]:
                deps_xml.setdefault(dep, []).append(ids[t[0]])
    salida = []
    for linea in lin:
        salida.append(linea)
        if linea.startswith('<task id=') and 'meeting="false"' in linea:
            codigo = next((k for k, v in ids.items() if f'id="{v}"' in linea.split(' name=')[0]), None)
            for destino in deps_xml.get(codigo, []):
                salida.append(f'<depend id="{destino}" type="2" difference="0" hardness="Strong"/>')
    open(ruta, 'w', encoding='utf-8').write('\n'.join(salida))


def dibujar(fases, hitos, ruta, limite):
    filas = []
    for codigo, nombre, lista in fases:
        visibles = [t for t in lista if fecha(t[2]) <= limite]
        if not visibles:
            continue
        ini = min(fecha(t[2]) for t in visibles)
        fin = max(fecha(t[3]) for t in visibles)
        filas.append(('fase', f'{codigo}. {nombre}', ini, fin, None))
        for c, n, i, f, h, deps, rec in visibles:
            filas.append(('tarea', f'{c} {n}', fecha(i), fecha(f), c))
    n = len(filas)
    fig, ax = plt.subplots(figsize=(16, 0.36 * n + 2.4), dpi=150)
    for y, (tipo, texto, ini, fin, c) in enumerate(filas):
        ancho = (fin - ini).days + 1
        if tipo == 'fase':
            ax.barh(y, ancho, left=mdates.date2num(ini), height=0.5, color='#1e1b4b')
        else:
            hecho = fin <= HOY
            cambiada = c in CAMBIADAS
            color = '#4f46e5' if hecho else '#c7d2fe'
            ax.barh(y, ancho, left=mdates.date2num(ini), height=0.62, color=color,
                    edgecolor='#f59e0b' if cambiada else 'none', linewidth=2.2 if cambiada else 0)
            if ini <= HOY < fin:
                parte = (HOY - ini).days + 1
                ax.barh(y, parte, left=mdates.date2num(ini), height=0.62, color='#4f46e5')
    ax.set_yticks(range(n))
    ax.set_yticklabels([f[1] for f in filas], fontsize=8.5)
    for etiqueta, f in zip(ax.get_yticklabels(), filas):
        if f[0] == 'fase':
            etiqueta.set_fontweight('bold')
        if f[4] in CAMBIADAS:
            etiqueta.set_color('#b45309')
    ax.invert_yaxis()
    ax.axvspan(mdates.date2num(VACACIONES[0]), mdates.date2num(VACACIONES[1] + timedelta(days=1)),
               color='#f2f4f7', zorder=0)
    ax.text(mdates.date2num(VACACIONES[0]) + 1, n - 0.2, 'Vacaciones\nde Navidad', fontsize=7.5, color='#667085', va='bottom')
    for c, nombre, f in hitos:
        d = fecha(f)
        ax.plot(mdates.date2num(d), -1, marker='D', color='#d92d20', markersize=7, clip_on=False)
        ax.text(mdates.date2num(d), -1.55, f'{nombre}\n{d.strftime("%d/%m/%Y")}', ha='center', va='bottom',
                fontsize=7.5, color='#d92d20')
        ax.axvline(mdates.date2num(d), color='#d92d20', linewidth=0.8, linestyle=':', zorder=0)
    ax.axvline(mdates.date2num(HOY), color='#12b76a', linewidth=1.4)
    ax.text(mdates.date2num(HOY) + 1, -2.2, f'Hoy ({HOY.strftime("%d/%m/%Y")})', fontsize=7.5, color='#067647', va='top')
    ax.set_xlim(mdates.date2num(date(2026, 9, 14)), mdates.date2num(date(2027, 2, 28)))
    ax.set_ylim(n - 0.3 + 0.8, -2.6)
    ax.xaxis.set_major_locator(mdates.MonthLocator())
    ax.xaxis.set_minor_locator(mdates.WeekdayLocator(byweekday=0))
    meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
    ax.xaxis.set_major_formatter(plt.FuncFormatter(lambda x, _: f'{meses[mdates.num2date(x).month - 1]} {mdates.num2date(x).year}'))
    ax.grid(axis='x', which='minor', color='#eaecf0', linewidth=0.6)
    ax.grid(axis='x', which='major', color='#d0d5dd', linewidth=0.8)
    ax.set_axisbelow(True)
    for lado in ('top', 'right', 'left'):
        ax.spines[lado].set_visible(False)
    ax.tick_params(axis='y', length=0)
    leyenda = [Patch(color='#1e1b4b', label='Fase'), Patch(color='#4f46e5', label='Hecho'),
               Patch(color='#c7d2fe', label='Pendiente'),
               Patch(facecolor='white', edgecolor='#f59e0b', linewidth=2, label='Cambia desde la Revisión 1'),
               Line2D([], [], marker='D', color='#d92d20', linestyle='', label='Hito (entrega)')]
    ax.legend(handles=leyenda, loc='upper center', fontsize=8.5, frameon=False, ncol=5, bbox_to_anchor=(0.5, -0.045))
    ax.set_title('KODELO · Planificación hasta la entrega de la Revisión 2 (01/02/2027)', fontsize=12, loc='left', pad=46)
    fig.tight_layout()
    fig.savefig(ruta, bbox_inches='tight')


def tabla_recursos(fases, limite):
    lin = ['| Tarea | Inicio | Fin | Horas | Quién la hace | Qué necesita |', '| --- | --- | --- | --- | --- | --- |']
    for codigo, nombre, lista in fases:
        for c, n, i, f, h, deps, rec in lista:
            if fecha(i) <= limite:
                lin.append(f'| {c} {n} | {fecha(i):%d/%m/%Y} | {fecha(f):%d/%m/%Y} | {h} | Jordi | {rec} |')
    return '\n'.join(lin)


if __name__ == '__main__':
    fases, hitos = plan_r2()
    escribir_gan(fases, hitos, 'KODELO-planificacion.gan')
    dibujar(fases, hitos, 'gantt-r2.png', ENTREGA_R2)
    open('recursos.md', 'w').write(tabla_recursos(fases, ENTREGA_R2))
    total = sum(t[4] for f in fases for t in f[2])
    hechas = sum(t[4] * completado(fecha(t[3]), fecha(t[2])) / 100 for f in fases for t in f[2])
    print('tareas', sum(len(f[2]) for f in fases), 'horas', total, 'hechas', round(hechas))
    for codigo, nombre, lista in fases:
        print(codigo, min(t[2] for t in lista), max(t[3] for t in lista), sum(t[4] for t in lista))
