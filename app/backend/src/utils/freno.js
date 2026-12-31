export class Freno {
  constructor({ libres, esperaMs, maximoMs, olvidoMs = 3_600_000, maximoClaves = 20_000, reloj = Date.now }) {
    Object.assign(this, { libres, esperaMs, maximoMs, olvidoMs, maximoClaves, reloj });
    this.claves = new Map();
  }

  leer(clave) {
    const datos = this.claves.get(clave);
    if (!datos) return null;
    if (this.reloj() - Math.max(datos.ultimo, datos.hasta) >= this.olvidoMs) {
      this.claves.delete(clave);
      return null;
    }
    return datos;
  }

  espera(clave) {
    return Math.max(0, (this.leer(clave)?.hasta ?? 0) - this.reloj());
  }

  anotar(clave) {
    const ahora = this.reloj();
    const intentos = (this.leer(clave)?.intentos ?? 0) + 1;
    const sobran = intentos - this.libres;
    const hasta = sobran < 0 ? 0 : ahora + Math.min(this.maximoMs, this.esperaMs * 2 ** Math.min(sobran, 30));
    this.claves.delete(clave);
    this.claves.set(clave, { intentos, hasta, ultimo: ahora });
    if (this.claves.size > this.maximoClaves) this.limpiar();
  }

  devolver(clave) {
    const datos = this.claves.get(clave);
    if (!datos) return;
    datos.intentos -= 1;
    datos.hasta = 0;
    if (datos.intentos <= 0) this.claves.delete(clave);
  }

  olvidar(clave) {
    this.claves.delete(clave);
  }

  limpiar() {
    for (const clave of [...this.claves.keys()]) this.leer(clave);
    const ahora = this.reloj();
    for (const [clave, { hasta }] of this.claves) {
      if (this.claves.size <= this.maximoClaves) return;
      if (hasta <= ahora) this.claves.delete(clave);
    }
    for (const clave of this.claves.keys()) {
      if (this.claves.size <= this.maximoClaves) return;
      this.claves.delete(clave);
    }
  }
}
