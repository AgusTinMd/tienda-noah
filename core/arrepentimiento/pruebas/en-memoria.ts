import type {
  NuevaSolicitud,
  PedidoParaArrepentimiento,
  RepositorioArrepentimientos,
  SolicitudArrepentimiento,
} from "../arrepentimiento";

export class ArrepentimientosEnMemoria implements RepositorioArrepentimientos {
  filas: SolicitudArrepentimiento[] = [];
  private n = 0;

  async crear(datos: NuevaSolicitud) {
    if (this.filas.some((s) => s.codigo === datos.codigo)) return null;
    const s = {
      ...datos,
      limitada: datos.limitada ?? false,
      id: `a${++this.n}`,
      emailCompradorEn: null,
      avisoNoahEn: null,
    };
    this.filas.push(s);
    return { ...s };
  }

  async marcarEmailComprador(id: string, en: Date) {
    const s = this.filas.find((x) => x.id === id);
    if (s) s.emailCompradorEn = en;
  }

  async marcarAvisoNoah(id: string, en: Date) {
    const s = this.filas.find((x) => x.id === id);
    if (s) s.avisoNoahEn = en;
  }

  async pendientesDeEnvio(creadasDesde: Date) {
    return this.filas
      .filter(
        (s) =>
          s.creadaEn >= creadasDesde &&
          (s.limitada
            ? s.avisoNoahEn === null
            : s.emailCompradorEn === null || s.avisoNoahEn === null),
      )
      .map((s) => ({ ...s }));
  }
}

export class PedidosParaArrepentimientoEnMemoria {
  constructor(public pedidos: (PedidoParaArrepentimiento & { email: string })[] = []) {}

  async porNumeroYEmail(numero: number, email: string) {
    const p = this.pedidos.find((x) => x.numero === numero && x.email === email);
    if (!p) return null;
    return {
      id: p.id,
      numero: p.numero,
      estado: p.estado,
      creadoEn: p.creadoEn,
      entregadoEn: p.entregadoEn,
    };
  }
}
