import * as catalogo from '../models/catalog-model.js';
import * as modelo from '../models/duel-model.js';
import * as problemas from '../models/problem-model.js';
import { ganadorPorPorcentaje, ganadorPorSolucion, mejorMarca } from '../utils/arbitro.js';
import { generarCodigo, leerCodigo } from '../utils/codigo-sala.js';
import { ColaRivales } from '../utils/cola-rivales.js';
import { HttpError } from '../utils/http-error.js';
import { motivoSinJuez } from '../utils/lenguajes-juez.js';
import { nuevoElo } from './elo-service.js';
import * as juez from './judge-service.js';

const OPCIONES = {
  cuentaMs: 3000,
  volverMs: 1500,
  duracionMs: 600_000,
  graciaMs: 30_000,
  salaMs: 600_000,
  revanchaMs: 60_000,
  recuerdoMs: 900_000,
  rangoInicial: 100,
  rangoPaso: 100,
  rangoCadaMs: 10_000,
  buscarCadaMs: 1000,
  vigilarCadaMs: 5000,
  fallosDelJuez: 2,
  esperaJuezMs: 120_000,
  reintentoJuezMs: 1000,
  sesionMinimaMs: 25 * 60_000,
  codigosFallidos: 10,
  codigosCadaMs: 600_000,
  premio: 25,
};

export class ErrorDuelo extends HttpError {
  constructor(codigo, mensaje, estado = 409) {
    super(estado, mensaje);
    this.codigo = codigo;
  }
}

const pausa = (ms) => new Promise((listo) => setTimeout(listo, ms));
const rivalDe = (duelo, id) => duelo.ids.find((otro) => otro !== id);

export class GestorDuelos {
  constructor(opciones = {}) {
    this.opciones = { ...OPCIONES, ...opciones };
    this.listo = false;
    this.conexiones = new Map();
    this.situaciones = new Map();
    this.colas = new Map();
    this.salas = new Map();
    this.revanchas = new Map();
    this.encuentros = new Set();
    this.finales = new Map();
    this.duelos = new Set();
    this.sinCerrar = new Set();
    this.codigosProbados = new Map();
    this.fallosJuez = 0;
    this.relojes = [];
  }

  ahora() {
    return performance.now();
  }

  async arrancar() {
    const cancelados = await modelo.cancelarEnCurso();
    this.listo = true;
    this.relojes = [
      setInterval(() => this.revisarColas(), this.opciones.buscarCadaMs),
      setInterval(() => this.vigilar().catch((error) => console.error(`[duelos] vigilancia: ${error.code ?? error.message}`)), this.opciones.vigilarCadaMs),
    ];
    return cancelados;
  }

  async apagar() {
    this.listo = false;
    this.relojes.forEach(clearInterval);
    for (const sala of [...this.salas.values()]) this.cerrarSala(sala, 'REINICIO');
    for (const encuentro of [...this.encuentros]) {
      encuentro.ids.forEach((id) => this.avisar(id, 'duelo_no_empieza', { motivo: 'REINICIO' }));
      encuentro.cortar();
    }
    for (const id of [...this.revanchas.keys()]) this.quitarRevancha(id, null);
    await Promise.all([...this.duelos].map((duelo) => this.terminar(duelo, { cancelado: true, motivo: 'REINICIO' })));
    await Promise.all([...this.duelos].map((duelo) => duelo.cierre));
  }

  avisar(id, tipo, datos = {}) {
    for (const enviar of this.conexiones.get(id) ?? []) enviar(tipo, datos);
  }

  conectado(id) {
    return this.conexiones.has(id);
  }

  conectar(id, enviar) {
    const yaEstaba = this.conectado(id);
    if (!yaEstaba) this.conexiones.set(id, new Set());
    this.conexiones.get(id).add(enviar);
    const situacion = this.situaciones.get(id);
    if (situacion?.tipo === 'SALA') clearTimeout(situacion.sala.ausencia);
    if (situacion?.tipo === 'DUELO' && !yaEstaba) {
      const { duelo } = situacion;
      clearTimeout(duelo.ausentes.get(id)?.reloj);
      if (duelo.ausentes.delete(id)) this.avisar(rivalDe(duelo, id), 'rival_conectado', { dueloId: duelo.id });
      queueMicrotask(() => this.arbitrar(duelo));
    }
  }

  desconectar(id, enviar) {
    const propias = this.conexiones.get(id);
    if (!propias?.delete(enviar) || propias.size) return;
    this.conexiones.delete(id);
    const situacion = this.situaciones.get(id);
    if (situacion?.tipo === 'COMPROBANDO' || situacion?.tipo === 'BUSCANDO') this.dejarBusqueda(id);
    if (situacion?.tipo === 'SALA') {
      situacion.sala.ausencia = setTimeout(() => this.cerrarSala(situacion.sala, 'CREADOR_DESCONECTADO'), this.opciones.graciaMs);
    }
    if (situacion?.tipo === 'DUELO') this.marcarAusente(situacion.duelo, id);
    if (!situacion) setTimeout(() => !this.conectado(id) && this.dejarRevanchas(id, 'RIVAL_AUSENTE'), this.opciones.volverMs * 2).unref();
  }

  situacionDe(id) {
    const situacion = this.situaciones.get(id);
    if (situacion?.tipo === 'BUSCANDO') return { situacion: 'BUSCANDO', busqueda: this.verBusqueda(situacion) };
    if (situacion?.tipo === 'SALA') return { situacion: 'SALA', sala: this.verSala(situacion.sala) };
    if (situacion?.tipo === 'ENCONTRADO') return { situacion: 'ENCONTRADO', encuentro: this.verEncuentro(situacion.encuentro, id) };
    if (situacion?.tipo === 'DUELO') return { situacion: 'DUELO', duelo: this.verDuelo(situacion.duelo, id) };
    return situacion ? { situacion: 'PREPARANDO' } : { situacion: 'LIBRE', ultimoFin: this.finalDe(id) };
  }

  exigirListo(usuario) {
    if (!this.listo) {
      throw new ErrorDuelo('ARRANCANDO', 'El servidor se está preparando. Prueba dentro de unos segundos.', 503);
    }
    if (usuario.caduca - Date.now() < this.opciones.sesionMinimaMs) {
      throw new ErrorDuelo('SESION_CADUCA', 'Tu sesión está a punto de caducar. Vuelve a iniciar sesión para jugar.', 401);
    }
  }

  reservar(usuario) {
    this.exigirListo(usuario);
    if (this.situaciones.has(usuario.id)) {
      throw new ErrorDuelo('YA_OCUPADO', 'Ya estás en una búsqueda, una sala o un duelo.');
    }
    const situacion = { tipo: 'COMPROBANDO' };
    this.situaciones.set(usuario.id, situacion);
    this.dejarRevanchas(usuario.id);
    return situacion;
  }

  sigue(id, situacion) {
    return this.situaciones.get(id) === situacion;
  }

  liberar(id, situacion) {
    if (this.sigue(id, situacion)) this.situaciones.delete(id);
  }

  async comprobarEntrada(id, lenguaje) {
    const motivo = motivoSinJuez(lenguaje);
    const datos = (await catalogo.listarLenguajes()).find((l) => l.nombre === lenguaje);
    if (!datos) throw new ErrorDuelo('LENGUAJE_NO_VALIDO', 'Ese lenguaje no existe en KODELO', 400);
    if (motivo) throw new ErrorDuelo('SIN_PARTIDAS', motivo);
    if (!Number(datos.problemas)) throw new ErrorDuelo('SIN_PROBLEMAS', `Todavía no hay problemas de ${lenguaje}`);
    const jugador = (await modelo.jugadores([id], lenguaje)).get(id);
    if (!jugador || jugador.bloqueado) throw new ErrorDuelo('CUENTA_BLOQUEADA', 'Tu cuenta está bloqueada. No puedes jugar.', 403);
    if (!(await juez.disponible())) throw new ErrorDuelo('JUEZ_NO_DISPONIBLE', 'Corrección no disponible. Ahora no se pueden empezar duelos.', 503);
    return jugador;
  }

  async buscar(usuario, lenguaje) {
    const situacion = this.reservar(usuario);
    try {
      const { elo } = await this.comprobarEntrada(usuario.id, lenguaje);
      if (this.sigue(usuario.id, situacion)) this.meterEnCola({ id: usuario.id, elo, desde: this.ahora() }, lenguaje);
    } catch (error) {
      this.liberar(usuario.id, situacion);
      throw error;
    }
  }

  meterEnCola(jugador, lenguaje) {
    if (!this.conectado(jugador.id) || !this.listo) {
      this.situaciones.delete(jugador.id);
      return;
    }
    if (!this.colas.has(lenguaje)) this.colas.set(lenguaje, new ColaRivales(this.opciones));
    const situacion = { tipo: 'BUSCANDO', lenguaje, jugador, rango: null };
    this.situaciones.set(jugador.id, situacion);
    this.colas.get(lenguaje).meter(jugador);
    this.contarBusqueda(situacion);
    this.emparejar(lenguaje);
  }

  verBusqueda({ lenguaje, jugador }) {
    const ahora = this.ahora();
    return { lenguaje, elo: jugador.elo, rango: this.colas.get(lenguaje).rango(jugador, ahora), esperaMs: Math.round(ahora - jugador.desde), ampliaCadaMs: this.opciones.rangoCadaMs, duracionMs: this.opciones.duracionMs, monedas: this.opciones.premio };
  }

  contarBusqueda(situacion) {
    const datos = this.verBusqueda(situacion);
    if (datos.rango === situacion.rango) return;
    situacion.rango = datos.rango;
    this.avisar(situacion.jugador.id, 'buscando', datos);
  }

  revisarColas() {
    for (const [lenguaje, cola] of this.colas) {
      this.emparejar(lenguaje);
      for (const { id } of cola.esperando) this.contarBusqueda(this.situaciones.get(id));
    }
  }

  emparejar(lenguaje) {
    const cola = this.colas.get(lenguaje);
    for (let pareja = cola.siguientePareja(this.ahora()); pareja; pareja = cola.siguientePareja(this.ahora())) {
      this.preparar(pareja.map((j) => j.id), { lenguaje, enCola: new Map(pareja.map((j) => [j.id, j])) });
    }
  }

  dejarBusqueda(id) {
    const situacion = this.situaciones.get(id);
    if (situacion.tipo === 'BUSCANDO') this.colas.get(situacion.lenguaje).sacar(id);
    this.situaciones.delete(id);
  }

  cancelarBusqueda(usuario) {
    const tipo = this.situaciones.get(usuario.id)?.tipo;
    if (['PREPARANDO', 'ENCONTRADO', 'DUELO'].includes(tipo)) {
      throw new ErrorDuelo('YA_EMPAREJADO', 'Ya no se puede cancelar: hay rival y el duelo empieza.');
    }
    if (tipo !== 'BUSCANDO' && tipo !== 'COMPROBANDO') {
      throw new ErrorDuelo('SIN_BUSQUEDA', 'No estás buscando rival.');
    }
    this.dejarBusqueda(usuario.id);
    this.avisar(usuario.id, 'busqueda_cancelada');
  }

  async crearSala(usuario, lenguaje) {
    const situacion = this.reservar(usuario);
    try {
      await this.comprobarEntrada(usuario.id, lenguaje);
      const codigo = await this.codigoLibre();
      if (!this.sigue(usuario.id, situacion)) return;
      const sala = { codigo, creador: usuario.id, lenguaje, caduca: this.ahora() + this.opciones.salaMs };
      sala.reloj = setTimeout(() => this.cerrarSala(sala, 'CADUCADA'), this.opciones.salaMs);
      this.salas.set(codigo, sala);
      this.situaciones.set(usuario.id, { tipo: 'SALA', sala });
      this.avisar(usuario.id, 'sala_creada', this.verSala(sala));
    } catch (error) {
      this.liberar(usuario.id, situacion);
      throw error;
    }
  }

  async codigoLibre() {
    for (let intento = 0; intento < 10; intento += 1) {
      const codigo = generarCodigo();
      if (!this.salas.has(codigo) && !(await modelo.codigoUsado(codigo))) return codigo;
    }
    throw new ErrorDuelo('ERROR', 'No se ha podido crear la sala. Inténtalo otra vez.', 500);
  }

  verSala(sala) {
    return { codigo: sala.codigo, lenguaje: sala.lenguaje, caducaEnMs: Math.max(0, Math.round(sala.caduca - this.ahora())), duracionMs: this.opciones.duracionMs };
  }

  retirarSala(sala) {
    clearTimeout(sala.reloj);
    clearTimeout(sala.ausencia);
    this.salas.delete(sala.codigo);
  }

  cerrarSala(sala, motivo) {
    if (this.salas.get(sala.codigo) !== sala) return;
    this.retirarSala(sala);
    this.situaciones.delete(sala.creador);
    this.avisar(sala.creador, 'sala_cerrada', { codigo: sala.codigo, motivo });
  }

  salirDeSala(usuario) {
    const situacion = this.situaciones.get(usuario.id);
    if (situacion?.tipo !== 'SALA') throw new ErrorDuelo('SIN_SALA', 'No tienes ninguna sala abierta.');
    this.cerrarSala(situacion.sala, 'CERRADA');
  }

  gastarIntento(id) {
    const ahora = this.ahora();
    for (const [clave, fallos] of this.codigosProbados) {
      const recientes = fallos.filter((momento) => ahora - momento < this.opciones.codigosCadaMs);
      if (recientes.length) this.codigosProbados.set(clave, recientes);
      else this.codigosProbados.delete(clave);
    }
    const fallos = this.codigosProbados.get(id) ?? [];
    if (fallos.length >= this.opciones.codigosFallidos) {
      throw new ErrorDuelo('DEMASIADOS_CODIGOS', 'Has probado demasiados códigos. Espera unos minutos.', 429);
    }
    this.codigosProbados.set(id, [...fallos, ahora]);
  }

  async entrarEnSala(usuario, texto) {
    const situacion = this.reservar(usuario);
    try {
      this.gastarIntento(usuario.id);
      const codigo = leerCodigo(texto);
      const lenguaje = this.salas.get(codigo)?.lenguaje;
      if (!lenguaje) throw new ErrorDuelo('SALA_NO_EXISTE', 'No hay ninguna sala abierta con ese código.', 404);
      await this.comprobarEntrada(usuario.id, lenguaje);
      if (!this.sigue(usuario.id, situacion)) return;
      const sala = this.salas.get(codigo);
      if (!sala) throw new ErrorDuelo('SALA_NO_EXISTE', 'No hay ninguna sala abierta con ese código.', 404);
      if (!this.conectado(sala.creador)) throw new ErrorDuelo('CREADOR_AUSENTE', 'Quien creó la sala no está conectado ahora mismo.');
      this.codigosProbados.get(usuario.id)?.pop();
      this.retirarSala(sala);
      this.preparar([sala.creador, usuario.id], { lenguaje, codigoSala: codigo });
    } catch (error) {
      this.liberar(usuario.id, situacion);
      throw error;
    }
  }

  async preparar(ids, { lenguaje, codigoSala = null, enCola = null, anterior = null }) {
    const situacion = { tipo: 'PREPARANDO' };
    ids.forEach((id) => {
      this.situaciones.set(id, situacion);
      this.dejarRevanchas(id);
    });
    let dueloId = null;
    try {
      const datos = await this.reunirDuelo(ids, lenguaje, anterior);
      const fuera = ids.filter((id) => !this.sigue(id, situacion) || !this.conectado(id) || datos.jugadores.get(id)?.bloqueado !== false);
      if (fuera.length) {
        this.deshacer(ids, situacion, fuera, 'RIVAL_NO_DISPONIBLE', enCola, lenguaje);
        return;
      }
      const ausentes = await this.contarAtras(ids, situacion, { ...datos, lenguaje, amistoso: codigoSala !== null });
      if (ausentes.length || !this.listo) {
        this.deshacer(ids, situacion, ausentes, 'RIVAL_NO_DISPONIBLE', enCola, lenguaje);
        return;
      }
      dueloId = await modelo.crear(datos.problema.id, ids, codigoSala);
      const expulsados = ids.filter((id) => !this.sigue(id, situacion));
      if (expulsados.length || !this.listo) {
        await modelo.cerrar(dueloId, { estado: 'CANCELADO', ganadorId: null, duracionSegundos: 0 });
        this.deshacer(ids, situacion, expulsados, 'RIVAL_NO_DISPONIBLE', enCola, lenguaje);
        return;
      }
      this.empezar(dueloId, ids, { ...datos, lenguaje, codigoSala });
    } catch (error) {
      if (!error.codigo) console.error(`[duelos] no se pudo empezar: ${error.code ?? error.message}`);
      if (dueloId) await modelo.cerrar(dueloId, { estado: 'CANCELADO', ganadorId: null, duracionSegundos: 0 }).catch(() => {});
      this.deshacer(ids, situacion, ids, error.codigo ?? 'ERROR', null, lenguaje);
    }
  }

  async contarAtras(ids, situacion, { jugadores, lenguaje, amistoso }) {
    const encuentro = { ids, jugadores, lenguaje, amistoso, fin: this.ahora() + this.opciones.cuentaMs };
    const corte = new Promise((listo) => { encuentro.cortar = listo; });
    const enPie = () => ids.every((id) => this.sigue(id, situacion));
    Object.assign(situacion, { tipo: 'ENCONTRADO', encuentro });
    this.encuentros.add(encuentro);
    try {
      ids.forEach((id) => this.avisar(id, 'rival_encontrado', this.verEncuentro(encuentro, id)));
      await Promise.race([pausa(this.opciones.cuentaMs), corte]);
      const limite = encuentro.fin + this.opciones.volverMs;
      while (enPie() && this.listo && this.ahora() < limite && !ids.every((id) => this.conectado(id))) {
        await pausa(50);
      }
      if (enPie() && !(await juez.disponible())) throw new ErrorDuelo('JUEZ_NO_DISPONIBLE', 'Corrección no disponible');
      const bloqueados = await modelo.sinPermiso(ids);
      return ids.filter((id) => !this.sigue(id, situacion) || !this.conectado(id) || bloqueados.includes(id));
    } finally {
      this.encuentros.delete(encuentro);
      situacion.tipo = 'PREPARANDO';
    }
  }

  enJuego(yo, rival, amistoso) {
    const cambio = (puntos) => (amistoso ? 0 : nuevoElo(yo.elo, rival.elo, puntos) - yo.elo);
    return { siGanas: cambio(1), siEmpatas: cambio(0.5), siPierdes: cambio(0), monedas: amistoso ? 0 : this.opciones.premio };
  }

  verEncuentro(encuentro, id) {
    const yo = encuentro.jugadores.get(id);
    const rival = encuentro.jugadores.get(rivalDe(encuentro, id));
    const ver = ({ nick, elo, victorias }) => ({ nick, elo, victorias });
    return {
      lenguaje: encuentro.lenguaje,
      amistoso: encuentro.amistoso,
      empiezaEnMs: Math.max(0, Math.round(encuentro.fin - this.ahora())),
      duracionMs: this.opciones.duracionMs,
      tu: ver(yo),
      rival: ver(rival),
      enJuego: this.enJuego(yo, rival, encuentro.amistoso),
    };
  }

  async reunirDuelo(ids, lenguaje, anterior) {
    if (!(await juez.disponible())) throw new ErrorDuelo('JUEZ_NO_DISPONIBLE', 'Corrección no disponible');
    const jugadores = await modelo.jugadores(ids, lenguaje);
    const problemaId = await modelo.elegirProblema(lenguaje, ids, anterior);
    const problema = problemaId && (await problemas.buscarPorId(problemaId));
    if (!problema) throw new ErrorDuelo('SIN_PROBLEMAS', `Todavía no hay problemas de ${lenguaje}`);
    const correccion = await juez.prepararCasos(problema, { soloEjemplos: false });
    return { jugadores, problema, correccion };
  }

  deshacer(ids, situacion, fuera, motivo, enCola, lenguaje) {
    for (const id of ids) {
      if (!this.sigue(id, situacion)) continue;
      this.situaciones.delete(id);
      if (enCola && !fuera.includes(id)) {
        this.meterEnCola(enCola.get(id), lenguaje);
      } else {
        this.avisar(id, 'duelo_no_empieza', { motivo });
      }
    }
  }

  empezar(id, ids, { jugadores, problema, correccion, lenguaje, codigoSala }) {
    const inicio = this.ahora();
    const duelo = {
      id, ids, jugadores, problema, correccion, lenguaje, codigoSala,
      amistoso: codigoSala !== null,
      inicio,
      fin: inicio + this.opciones.duracionMs,
      empezado: new Date().toISOString(),
      orden: 0,
      envios: [],
      ausentes: new Map(),
      agotado: false,
      cerrado: false,
      cierre: null,
    };
    duelo.reloj = setTimeout(() => {
      duelo.agotado = true;
      this.arbitrar(duelo);
    }, this.opciones.duracionMs);
    this.duelos.add(duelo);
    ids.forEach((jugador) => this.situaciones.set(jugador, { tipo: 'DUELO', duelo }));
    ids.forEach((jugador) => this.avisar(jugador, 'duelo_empieza', this.verDuelo(duelo, jugador)));
    ids.filter((jugador) => !this.conectado(jugador)).forEach((jugador) => this.marcarAusente(duelo, jugador));
  }

  verDuelo(duelo, id) {
    const rivalId = rivalDe(duelo, id);
    const yo = duelo.jugadores.get(id);
    const rival = duelo.jugadores.get(rivalId);
    const { id: problemaId, titulo, enunciado, dificultad, limite_tiempo_ms: limiteTiempoMs, limite_memoria_mb: limiteMemoriaMb } = duelo.problema;
    const visibles = duelo.correccion.casos.filter((c) => !c.oculto);
    return {
      dueloId: duelo.id,
      lenguaje: duelo.lenguaje,
      amistoso: duelo.amistoso,
      empezado: duelo.empezado,
      duracionMs: this.opciones.duracionMs,
      graciaMs: this.opciones.graciaMs,
      restanteMs: Math.max(0, Math.round(duelo.fin - this.ahora())),
      problema: {
        id: problemaId, titulo, enunciado, dificultad, limiteTiempoMs, limiteMemoriaMb,
        ejemplos: visibles.map((c) => ({ entrada: c.entrada, salida: c.salida_esperada })),
        casosOcultos: duelo.correccion.casos.length - visibles.length,
      },
      tu: { nick: yo.nick, elo: yo.elo, porcentaje: mejorMarca(duelo.envios, id).porcentaje },
      rival: { nick: rival.nick, elo: rival.elo, porcentaje: mejorMarca(duelo.envios, rivalId).porcentaje, conectado: this.conectado(rivalId), vuelveEnMs: this.esperaDe(duelo, rivalId) },
      enJuego: this.enJuego(yo, rival, duelo.amistoso),
    };
  }

  esperaDe(duelo, id) {
    const ausencia = duelo.ausentes.get(id);
    return ausencia ? Math.max(0, Math.round(ausencia.fin - this.ahora())) : null;
  }

  marcarAusente(duelo, id) {
    if (duelo.cerrado) return;
    const ausencia = { vencida: false, fin: this.ahora() + this.opciones.graciaMs };
    ausencia.reloj = setTimeout(() => {
      ausencia.vencida = true;
      this.arbitrar(duelo);
    }, this.opciones.graciaMs);
    duelo.ausentes.set(id, ausencia);
    this.avisar(rivalDe(duelo, id), 'rival_desconectado', { dueloId: duelo.id, esperaMs: this.opciones.graciaMs });
  }

  arbitrar(duelo) {
    if (duelo.cerrado) return;
    const solucion = ganadorPorSolucion(duelo.envios);
    if (solucion !== null) {
      this.terminar(duelo, { ganadorId: solucion, motivo: 'SOLUCION' });
      return;
    }
    const pendiente = (id) => duelo.envios.some((e) => e.pendiente && (id === undefined || e.usuarioId === id));
    const vencidos = duelo.ids.filter((id) => duelo.ausentes.get(id)?.vencida);
    if (vencidos.length === 2 && !pendiente()) {
      this.terminar(duelo, { cancelado: true, motivo: 'SIN_JUGADORES' });
    } else if (vencidos.length === 1 && !duelo.ausentes.has(rivalDe(duelo, vencidos[0])) && !pendiente(vencidos[0])) {
      this.terminar(duelo, { ganadorId: rivalDe(duelo, vencidos[0]), motivo: 'ABANDONO' });
    } else if (duelo.agotado && !pendiente()) {
      this.terminar(duelo, { ganadorId: ganadorPorPorcentaje(duelo.envios, duelo.ids), motivo: 'TIEMPO' });
    }
  }

  dueloDe(id) {
    const situacion = this.situaciones.get(id);
    return situacion?.tipo === 'DUELO' ? situacion.duelo : null;
  }

  estaJugando(id, problemaId) {
    return this.dueloDe(id)?.problema.id === problemaId;
  }

  rendirse(usuario) {
    const duelo = this.dueloDe(usuario.id);
    if (!duelo || duelo.cerrado) throw new ErrorDuelo('SIN_DUELO', 'No estás en ningún duelo en curso.');
    this.terminar(duelo, { ganadorId: rivalDe(duelo, usuario.id), motivo: 'RENDICION' });
  }

  async enviar(usuarioId, problemaId, codigo) {
    const llegada = this.ahora();
    const duelo = this.dueloDe(usuarioId);
    if (!duelo || duelo.problema.id !== problemaId) {
      throw new ErrorDuelo('SIN_DUELO', 'Solo puedes enviar esta solución en un duelo tuyo en curso. Para corregirla sin rival, entra en Práctica.', 403);
    }
    if (duelo.cerrado || llegada >= duelo.fin) throw new ErrorDuelo('DUELO_TERMINADO', 'El duelo ya ha terminado.');
    juez.validarCodigo(codigo);
    if (duelo.envios.some((e) => e.pendiente && e.usuarioId === usuarioId)) {
      throw new ErrorDuelo('ENVIO_EN_CURSO', 'Todavía se está corrigiendo tu envío anterior.', 429);
    }
    const liberar = juez.reservarEnvio(usuarioId);
    const envio = { usuarioId, orden: (duelo.orden += 1), pendiente: true, porcentaje: 0, llegada, contado: false };
    duelo.envios.push(envio);
    const antes = mejorMarca(duelo.envios, usuarioId).porcentaje;
    try {
      if ((await modelo.sinPermiso([usuarioId])).length) {
        this.expulsar(usuarioId);
        throw new ErrorDuelo('CUENTA_BLOQUEADA', 'Tu cuenta está bloqueada. No puedes jugar.', 403);
      }
      const entregaId = await modelo.guardarEntrega(duelo.id, usuarioId, codigo);
      envio.contado = true;
      const { veredicto, tiempoMs, memoriaKb } = await this.corregir(duelo, codigo);
      const porcentaje = Math.floor((veredicto.superados / veredicto.total) * 100);
      await modelo.puntuarEntrega(entregaId, { porcentaje, tiempoMs, memoriaKb });
      envio.porcentaje = porcentaje;
      envio.pendiente = false;
      if (!duelo.cerrado && porcentaje > antes) this.contarProgreso(duelo);
      return { ...veredicto, porcentaje };
    } catch (error) {
      if (error.tipo === 'CAIDO' || error.tipo === 'PROBLEMA') {
        this.terminar(duelo, { cancelado: true, motivo: 'JUEZ_NO_DISPONIBLE' });
      }
      throw error;
    } finally {
      envio.pendiente = false;
      liberar();
      this.arbitrar(duelo);
    }
  }

  async corregir(duelo, codigo) {
    const limite = this.ahora() + this.opciones.esperaJuezMs;
    let fallos = 0;
    for (;;) {
      try {
        return await juez.evaluar(duelo.problema, duelo.correccion, codigo);
      } catch (error) {
        if (error.tipo === 'OCUPADO') {
          if (this.ahora() > limite) throw new juez.ErrorJuez('CAIDO');
        } else {
          fallos += 1;
          if (error.tipo === 'CAIDO' && !(await juez.disponible())) throw error;
          if (fallos >= 2) throw new juez.ErrorJuez('FALLO', 'No se ha podido corregir este envío. Prueba otra vez.');
        }
        await pausa(this.opciones.reintentoJuezMs);
      }
    }
  }

  contarProgreso(duelo) {
    for (const id of duelo.ids) {
      this.avisar(id, 'progreso', {
        dueloId: duelo.id,
        tu: mejorMarca(duelo.envios, id).porcentaje,
        rival: mejorMarca(duelo.envios, rivalDe(duelo, id)).porcentaje,
      });
    }
  }

  terminar(duelo, final) {
    if (!duelo.cerrado) {
      duelo.cerrado = true;
      clearTimeout(duelo.reloj);
      duelo.ausentes.forEach(({ reloj }) => clearTimeout(reloj));
      duelo.cierre = this.cerrar(duelo, final);
    }
    return duelo.cierre;
  }

  async guardarFinal(duelo, { cancelado = false, ganadorId = null }) {
    const datos = {
      estado: cancelado ? 'CANCELADO' : 'FINALIZADO',
      ganadorId,
      premio: this.opciones.premio,
      duracionSegundos: Math.ceil(this.opciones.duracionMs / 1000),
    };
    for (let intento = 1; ; intento += 1) {
      try {
        return await modelo.cerrar(duelo.id, datos);
      } catch (error) {
        console.error(`[duelos] no se pudo cerrar el duelo ${duelo.id}: ${error.code ?? error.message}`);
        if (intento >= 5) throw error;
        await pausa(200 * intento);
      }
    }
  }

  segundos(duelo, momento) {
    return Math.min(Math.floor(this.opciones.duracionMs / 1000), Math.max(0, Math.floor((momento - duelo.inicio) / 1000)));
  }

  marcas(duelo, id) {
    const envios = duelo.envios.filter((e) => e.usuarioId === id && e.contado);
    const solucion = envios.filter((e) => !e.pendiente && e.porcentaje === 100).sort((a, b) => a.orden - b.orden)[0];
    return {
      porcentaje: mejorMarca(duelo.envios, id).porcentaje,
      envios: envios.length,
      segundos: solucion ? this.segundos(duelo, solucion.llegada) : null,
    };
  }

  finalDe(id) {
    const final = this.finales.get(id);
    if (!final) return null;
    const pasado = this.ahora() - final.momento;
    if (pasado > this.opciones.recuerdoMs) {
      this.finales.delete(id);
      return null;
    }
    const revanchaMs = this.revanchas.has(final.datos.dueloId) ? Math.max(0, Math.round(final.datos.revanchaMs - pasado)) : 0;
    return { ...final.datos, revanchaMs };
  }

  async cerrar(duelo, final) {
    const momento = this.ahora();
    let cambios = null;
    let { motivo } = final;
    try {
      cambios = await this.guardarFinal(duelo, final);
    } catch {
      this.sinCerrar.add(duelo.id);
    }
    if (!cambios) motivo = 'ERROR';
    const cancelado = Boolean(final.cancelado) || !cambios;
    const hayRevancha = !cancelado && this.listo;
    this.duelos.delete(duelo);
    duelo.ids.forEach((id) => this.situaciones.delete(id));
    if (hayRevancha) this.ofrecerRevancha(duelo);
    const marcas = new Map(duelo.ids.map((id) => [id, this.marcas(duelo, id)]));
    const ganador = marcas.get(final.ganadorId);
    const terminoEn = motivo === 'SOLUCION' ? ganador.segundos : this.segundos(duelo, momento);
    for (const id of duelo.ids) {
      const rivalId = rivalDe(duelo, id);
      const [mias, suyas] = [marcas.get(id), marcas.get(rivalId)];
      const rival = duelo.jugadores.get(rivalId);
      const { eloAntes = null, eloDespues = null, monedasGanadas = 0, monedas = null } = cambios?.get(id) ?? {};
      const datos = {
        dueloId: duelo.id,
        lenguaje: duelo.lenguaje,
        amistoso: duelo.amistoso,
        resultado: cancelado ? 'cancelado' : final.ganadorId === null ? 'empate' : final.ganadorId === id ? 'victoria' : 'derrota',
        motivo,
        terminoEn,
        duracion: Math.floor(this.opciones.duracionMs / 1000),
        problema: { titulo: duelo.problema.titulo, dificultad: duelo.problema.dificultad },
        rival: { nick: rival.nick, elo: rival.elo },
        porcentaje: { tu: mias.porcentaje, rival: suyas.porcentaje },
        segundos: { tu: mias.segundos, rival: suyas.segundos },
        envios: { tu: mias.envios, rival: suyas.envios },
        elo: eloAntes === null ? null : { antes: eloAntes, despues: eloDespues, cambio: eloDespues - eloAntes },
        monedasGanadas,
        monedas,
        revanchaMs: hayRevancha ? this.opciones.revanchaMs : 0,
      };
      this.finales.set(id, { datos, momento: this.ahora() });
      this.avisar(id, 'duelo_fin', datos);
    }
  }

  ofrecerRevancha({ id, ids, lenguaje, amistoso, problema }) {
    this.revanchas.set(id, {
      ids, lenguaje, amistoso, anterior: problema.id, aceptan: new Set(),
      reloj: setTimeout(() => this.quitarRevancha(id, 'CADUCADA'), this.opciones.revanchaMs),
    });
  }

  quitarRevancha(dueloId, motivo) {
    const revancha = this.revanchas.get(dueloId);
    if (!revancha) return;
    clearTimeout(revancha.reloj);
    this.revanchas.delete(dueloId);
    if (motivo) revancha.ids.forEach((id) => this.avisar(id, 'revancha_cancelada', { dueloId, motivo }));
  }

  dejarRevanchas(usuarioId, motivo = 'RIVAL_OCUPADO') {
    for (const [dueloId, { ids }] of this.revanchas) {
      if (ids.includes(usuarioId)) this.quitarRevancha(dueloId, motivo);
    }
  }

  revanchaDe(usuario, dueloId) {
    const revancha = this.revanchas.get(dueloId);
    if (!revancha?.ids.includes(usuario.id)) throw new ErrorDuelo('SIN_REVANCHA', 'Esa revancha ya no está disponible.');
    return revancha;
  }

  async pedirRevancha(usuario, dueloId) {
    this.exigirListo(usuario);
    const revancha = this.revanchaDe(usuario, dueloId);
    if (this.situaciones.has(usuario.id)) throw new ErrorDuelo('YA_OCUPADO', 'Ya estás en una búsqueda, una sala o un duelo.');
    if (revancha.aceptan.has(usuario.id)) return;
    if (!this.conectado(rivalDe(revancha, usuario.id))) throw new ErrorDuelo('RIVAL_AUSENTE', 'Tu rival ya se ha ido.');
    revancha.aceptan.add(usuario.id);
    const { ids, lenguaje, amistoso, anterior } = revancha;
    if (revancha.aceptan.size < 2) {
      ids.forEach((id) => this.avisar(id, id === usuario.id ? 'revancha_pedida' : 'revancha_propuesta', { dueloId }));
      return;
    }
    this.quitarRevancha(dueloId, null);
    const situacion = { tipo: 'PREPARANDO' };
    ids.forEach((id) => this.situaciones.set(id, situacion));
    try {
      const codigoSala = amistoso ? await this.codigoLibre() : null;
      if (ids.every((id) => this.sigue(id, situacion))) {
        this.preparar(ids, { lenguaje, codigoSala, anterior });
      } else {
        this.deshacer(ids, situacion, ids, 'RIVAL_NO_DISPONIBLE', null, lenguaje);
      }
    } catch (error) {
      this.deshacer(ids, situacion, ids, 'ERROR', null, lenguaje);
      throw error;
    }
  }

  rechazarRevancha(usuario, dueloId) {
    this.revanchaDe(usuario, dueloId);
    this.quitarRevancha(dueloId, 'RECHAZADA');
  }

  expulsar(id) {
    const situacion = this.situaciones.get(id);
    this.dejarRevanchas(id);
    if (situacion?.tipo === 'SALA') {
      this.cerrarSala(situacion.sala, 'CUENTA_BLOQUEADA');
    } else if (situacion?.tipo === 'DUELO') {
      this.terminar(situacion.duelo, { ganadorId: rivalDe(situacion.duelo, id), motivo: 'CUENTA_BLOQUEADA' });
    } else if (situacion?.tipo === 'PREPARANDO' || situacion?.tipo === 'ENCONTRADO') {
      this.situaciones.delete(id);
      situacion.encuentro?.cortar();
    } else if (situacion) {
      this.dejarBusqueda(id);
    }
    this.avisar(id, 'expulsado', { motivo: 'CUENTA_BLOQUEADA' });
  }

  async vigilar() {
    for (const id of this.sinCerrar) {
      await modelo.cerrar(id, { estado: 'CANCELADO', ganadorId: null, duracionSegundos: Math.ceil(this.opciones.duracionMs / 1000) });
      this.sinCerrar.delete(id);
    }
    const activos = new Set([...this.situaciones.keys(), ...this.conexiones.keys()]);
    for (const id of await modelo.sinPermiso([...activos])) this.expulsar(id);

    const buscando = [...this.colas.values()].some((cola) => cola.esperando.length);
    for (const [id, { momento }] of this.finales) {
      if (this.ahora() - momento > this.opciones.recuerdoMs) this.finales.delete(id);
    }
    if (!this.duelos.size && !buscando) {
      this.fallosJuez = 0;
      return;
    }
    this.fallosJuez = (await juez.disponible()) ? 0 : this.fallosJuez + 1;
    if (this.fallosJuez < this.opciones.fallosDelJuez) return;
    for (const duelo of this.duelos) this.terminar(duelo, { cancelado: true, motivo: 'JUEZ_NO_DISPONIBLE' });
    for (const cola of this.colas.values()) {
      for (const { id } of [...cola.esperando]) {
        this.dejarBusqueda(id);
        this.avisar(id, 'duelo_no_empieza', { motivo: 'JUEZ_NO_DISPONIBLE' });
      }
    }
  }
}

export const duelos = new GestorDuelos();
