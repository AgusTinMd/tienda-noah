import type { ColaEmails, EnviadorEmails } from "../puertos";
import type {
  ClaveEmail,
  EmailSaliente,
  PlantillasEmailPedido,
  ResultadoEnvio,
  TipoAviso,
  TipoEmailPedido,
} from "../tipos";

export type EstadoEmail = "pendiente" | "enviado" | "fallido" | "descartado";

export interface RegistroEmail {
  id: string;
  pedidoId: string;
  tipo: TipoEmailPedido | TipoAviso;
  ronda: number;
  estado: EstadoEmail;
  intentos: number;
  reclamadoEn: Date | null;
  ultimoError: string | null;
  creadoEn: Date;
}

/** Doble de prueba con las mismas garantías que el puerto (reclamo atómico, un registro por tipo y ronda). */
export class ColaEmailsEnMemoria implements ColaEmails {
  registros: RegistroEmail[] = [];

  de(pedidoId: string, tipo: TipoEmailPedido | TipoAviso, ronda = 0) {
    return this.registros.find(
      (r) => r.pedidoId === pedidoId && r.tipo === tipo && r.ronda === ronda,
    );
  }

  async encolar({ pedidoId, tipo, ronda }: ClaveEmail, ahora: Date) {
    if (this.de(pedidoId, tipo, ronda)) return;
    this.registros.push({
      id: `e${this.registros.length + 1}`,
      pedidoId,
      tipo,
      ronda,
      estado: "pendiente",
      intentos: 0,
      reclamadoEn: null,
      ultimoError: null,
      creadoEn: ahora,
    });
  }

  private leToca(r: RegistroEmail, limites: readonly Date[]) {
    return !r.reclamadoEn || r.reclamadoEn < limites[Math.min(r.intentos, limites.length - 1)];
  }

  async reclamar({ pedidoId, tipo, ronda }: ClaveEmail, ahora: Date, limites: readonly Date[]) {
    const r = this.de(pedidoId, tipo, ronda);
    if (!r || r.estado !== "pendiente" || !this.leToca(r, limites)) return null;
    r.reclamadoEn = ahora;
    return { id: r.id, pedidoId, tipo, ronda, intentos: r.intentos };
  }

  private por(id: string) {
    return this.registros.find((r) => r.id === id)!;
  }

  async marcarEnviado(id: string) {
    Object.assign(this.por(id), { estado: "enviado", reclamadoEn: null });
  }

  async marcarFallido(id: string, error: string, definitivo: boolean) {
    const r = this.por(id);
    Object.assign(r, {
      intentos: r.intentos + 1,
      ultimoError: error,
      estado: definitivo ? "fallido" : "pendiente",
    });
  }

  async descartar(id: string, motivo: string) {
    Object.assign(this.por(id), { estado: "descartado", ultimoError: motivo, reclamadoEn: null });
  }

  async pendientes(limites: readonly Date[], cantidad: number) {
    return this.registros
      .filter((r) => r.estado === "pendiente" && this.leToca(r, limites))
      .sort((a, b) => a.creadoEn.getTime() - b.creadoEn.getTime())
      .slice(0, cantidad)
      .map((r) => ({ pedidoId: r.pedidoId, tipo: r.tipo, ronda: r.ronda }));
  }
}

/** Enviador que guarda lo que "mandó". Se le puede programar la respuesta. */
export class EnviadorFalso implements EnviadorEmails {
  enviados: EmailSaliente[] = [];
  respuesta: () => Promise<ResultadoEnvio> = async () => ({ ok: true });

  async enviar(email: EmailSaliente) {
    const r = await this.respuesta();
    if (r.ok) this.enviados.push(email);
    return r;
  }
}

/** Plantillas mínimas: el asunto dice el tipo y el número; el texto, los datos en JSON. */
export const plantillasDePrueba = new Proxy({} as PlantillasEmailPedido, {
  get: (_, tipo: string) => (datos: Parameters<PlantillasEmailPedido["pago_confirmado"]>[0]) => ({
    asunto: `${tipo} ${datos.numero}`,
    html: `<p>${datos.nombre}</p>`,
    texto: JSON.stringify(datos),
  }),
});
