export class ColaRivales {
  constructor({ rangoInicial, rangoPaso, rangoCadaMs }) {
    Object.assign(this, { rangoInicial, rangoPaso, rangoCadaMs });
    this.esperando = [];
  }

  rango(jugador, ahora) {
    return this.rangoInicial + this.rangoPaso * Math.floor((ahora - jugador.desde) / this.rangoCadaMs);
  }

  meter(jugador) {
    this.esperando.push(jugador);
    this.esperando.sort((a, b) => a.desde - b.desde);
  }

  sacar(id) {
    const antes = this.esperando.length;
    this.esperando = this.esperando.filter((j) => j.id !== id);
    return this.esperando.length < antes;
  }

  siguientePareja(ahora) {
    for (const [i, jugador] of this.esperando.entries()) {
      const candidatos = this.esperando.slice(i + 1)
        .map((otro) => ({ otro, distancia: Math.abs(otro.elo - jugador.elo) }))
        .filter(({ otro, distancia }) => otro.id !== jugador.id && distancia <= Math.min(this.rango(jugador, ahora), this.rango(otro, ahora)))
        .sort((a, b) => a.distancia - b.distancia);
      if (candidatos.length) {
        const pareja = [jugador, candidatos[0].otro];
        this.esperando = this.esperando.filter((j) => !pareja.includes(j));
        return pareja;
      }
    }
    return null;
  }
}
