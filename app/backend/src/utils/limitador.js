export class Limitador {
  constructor({ porMinuto, aLaVez, reloj = Date.now }) {
    this.porMinuto = porMinuto;
    this.aLaVez = aLaVez;
    this.reloj = reloj;
    this.usuarios = new Map();
  }

  entrar(id) {
    const ahora = this.reloj();
    for (const [clave, datos] of this.usuarios) {
      datos.envios = datos.envios.filter((momento) => ahora - momento < 60_000);
      if (!datos.envios.length && !datos.enCurso) this.usuarios.delete(clave);
    }
    const datos = this.usuarios.get(id) ?? { envios: [], enCurso: 0 };
    if (datos.enCurso >= this.aLaVez) return 'EN_CURSO';
    if (datos.envios.length >= this.porMinuto) return 'POR_MINUTO';
    datos.envios.push(ahora);
    datos.enCurso += 1;
    this.usuarios.set(id, datos);
    return null;
  }

  salir(id) {
    const datos = this.usuarios.get(id);
    if (datos) datos.enCurso = Math.max(0, datos.enCurso - 1);
  }
}
