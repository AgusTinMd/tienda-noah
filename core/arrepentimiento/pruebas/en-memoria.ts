import type {
  EstadoArrepentimiento,
  EventoArrepentimiento,
  RepositorioPanelArrepentimientos,
  SolicitudPanel,
} from "../panel";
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

  async marcarEnResumen(ids: readonly string[], en: Date) {
    for (const id of ids) await this.marcarAvisoNoah(id, en);
  }

  async ultimoResumen() {
    const fechas = this.filas.flatMap((s) => (s.limitada && s.avisoNoahEn ? [s.avisoNoahEn] : []));
    return fechas.length ? new Date(Math.max(...fechas.map((f) => f.getTime()))) : null;
  }

  async pendientesDeEnvio(creadasDesde: Date) {
    return this.filas
      .filter((s) =>
        s.limitada
          ? s.avisoNoahEn === null
          : s.creadaEn >= creadasDesde && (s.emailCompradorEn === null || s.avisoNoahEn === null),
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

/** Doble del repositorio del panel. */
export class PanelArrepentimientosEnMemoria implements RepositorioPanelArrepentimientos {
  filas: SolicitudPanel[] = [];
  eventos: (EventoArrepentimiento & { solicitudId: string })[] = [];

  agregar(
    s: Omit<SolicitudPanel, "estado" | "nota" | "actualizadaEn" | "limitada"> & {
      limitada?: boolean;
    },
  ) {
    this.filas.push({
      ...s,
      limitada: s.limitada ?? false,
      estado: "pendiente",
      nota: null,
      actualizadaEn: null,
    });
  }

  async listar(c: { estado: EstadoArrepentimiento | null; desde: number; cantidad: number }) {
    const todas = this.filas
      .filter((s) => !c.estado || s.estado === c.estado)
      .sort((a, b) => b.creadaEn.getTime() - a.creadaEn.getTime());
    return {
      solicitudes: todas.slice(c.desde, c.desde + c.cantidad).map((s) => ({ ...s })),
      total: todas.length,
    };
  }

  async porId(id: string) {
    const s = this.filas.find((x) => x.id === id);
    return s ? { ...s } : null;
  }

  async historial(id: string) {
    return this.eventos
      .filter((e) => e.solicitudId === id)
      .map((e) => ({ id: e.id, de: e.de, a: e.a, nota: e.nota, autor: e.autor, en: e.en }));
  }

  async cambiarEstado(
    id: string,
    c: {
      de: EstadoArrepentimiento;
      a: EstadoArrepentimiento;
      nota: string | null;
      actor: { email: string };
      en: Date;
    },
  ) {
    const s = this.filas.find((x) => x.id === id)!;
    Object.assign(s, { estado: c.a, nota: c.nota, actualizadaEn: c.en });
    this.eventos.push({
      solicitudId: id,
      id: `e${this.eventos.length + 1}`,
      de: c.de,
      a: c.a,
      nota: c.nota,
      autor: c.actor.email,
      en: c.en,
    });
  }
}
