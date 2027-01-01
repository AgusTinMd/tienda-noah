import { numeroLegible } from "../pedidos/numero";
import type { EstadoPedido } from "../pedidos/tipos";
import type { Reloj } from "../puertos/reloj";
import type { PedidoParaArrepentimiento } from "./arrepentimiento";

/*
 * Solicitudes de arrepentimiento en el panel de Noah: la lista, el detalle con su historial y el
 * cambio de estado con una nota interna. Cada cambio deja un evento con quién y cuándo.
 */

const DIA = 24 * 60 * 60 * 1000;

export const PANEL_ARREPENTIMIENTO = {
  porPagina: 20,
  maxPorPagina: 50,
  /** Una página más alta se trata como esta: el salto en la base queda acotado. */
  maxPagina: 1000,
  notaMaxima: 2000,
  /** Días corridos que da la ley, desde la entrega o la compra (lo que pase último). */
  plazoDias: 10,
} as const;

export const ESTADOS_ARREPENTIMIENTO = ["pendiente", "en_curso", "resuelta", "rechazada"] as const;
export type EstadoArrepentimiento = (typeof ESTADOS_ARREPENTIMIENTO)[number];

/** Una solicitud como la guarda la base, con su pedido si coincide. */
export interface SolicitudPanel {
  id: string;
  codigo: string;
  numeroPedido: string;
  email: string;
  nombre: string;
  motivo: string | null;
  creadaEn: Date;
  estado: EstadoArrepentimiento;
  nota: string | null;
  /** Último cambio de estado o de nota; null si nadie la tocó. */
  actualizadaEn: Date | null;
  /** Llegó pasado el tope por email: sin emails individuales (ver core/arrepentimiento). */
  limitada: boolean;
  pedido: PedidoParaArrepentimiento | null;
}

export interface EventoArrepentimiento {
  id: string;
  de: EstadoArrepentimiento;
  a: EstadoArrepentimiento;
  nota: string | null;
  /** Email del admin que hizo el cambio. */
  autor: string;
  en: Date;
}

export interface ActorPanel {
  usuarioId: string;
  email: string;
}

export interface RepositorioPanelArrepentimientos {
  /** Más nuevas primero. */
  listar(consulta: {
    estado: EstadoArrepentimiento | null;
    desde: number;
    cantidad: number;
  }): Promise<{ solicitudes: SolicitudPanel[]; total: number }>;
  porId(id: string): Promise<SolicitudPanel | null>;
  /** Del más viejo al más nuevo. */
  historial(id: string): Promise<EventoArrepentimiento[]>;
  /** Cambia estado y nota y deja el evento, todo junto. */
  cambiarEstado(
    id: string,
    cambio: {
      de: EstadoArrepentimiento;
      a: EstadoArrepentimiento;
      nota: string | null;
      actor: ActorPanel;
      en: Date;
    },
  ): Promise<void>;
}

export interface DependenciasPanelArrepentimiento {
  repositorio: RepositorioPanelArrepentimientos;
  reloj: Reloj;
  prefijoPedido: string;
}

/** Una fila de la lista del panel. */
export interface FilaArrepentimientoPanel {
  id: string;
  codigo: string;
  creadaEn: Date;
  nombre: string;
  email: string;
  /** El número tal como lo escribió el comprador. */
  numeroPedido: string;
  motivo: string | null;
  estado: EstadoArrepentimiento;
  /** Nota interna de Noah (no la ve el comprador). */
  nota: string | null;
  actualizadaEn: Date | null;
  /**
   * Llegó pasado el tope de 3 por día desde el mismo email: es válida igual, pero el comprador
   * no recibió el código por email ni Noah el aviso individual (le llegó en el resumen diario).
   * Hay que responderle a mano.
   */
  limitada: boolean;
  /** Si el número y el email coinciden con un pedido. */
  coincide: boolean;
  /** El pedido que coincide, o null. Los días se cuentan hasta la solicitud. */
  pedido: {
    id: string;
    /** "NS-0012". */
    numero: string;
    estado: EstadoPedido;
    diasDesdeCompra: number;
    /** Null si el pedido no figura entregado. */
    diasDesdeEntrega: number | null;
    /** Si la solicitud llegó dentro de los 10 días corridos desde la entrega (o la compra). */
    dentroDelPlazo: boolean;
  } | null;
}

export interface DetalleArrepentimientoPanel extends FilaArrepentimientoPanel {
  /** Cambios de estado y nota, del más viejo al más nuevo. */
  historial: EventoArrepentimiento[];
}

export interface FiltroArrepentimientos {
  estado?: EstadoArrepentimiento | null;
  pagina?: number;
  porPagina?: number;
}

export interface PaginaArrepentimientos {
  solicitudes: FilaArrepentimientoPanel[];
  total: number;
  pagina: number;
  paginas: number;
  porPagina: number;
}

export const esEstadoArrepentimiento = (v: unknown): v is EstadoArrepentimiento =>
  (ESTADOS_ARREPENTIMIENTO as readonly unknown[]).includes(v);

const enteroPositivo = (n: number | undefined) =>
  Number.isFinite(n) && (n as number) >= 1 ? Math.floor(n as number) : null;

function fila(s: SolicitudPanel, prefijo: string): FilaArrepentimientoPanel {
  const dias = (desde: Date) => Math.floor((s.creadaEn.getTime() - desde.getTime()) / DIA);
  const p = s.pedido;
  const diasDesdeCompra = p ? dias(p.creadoEn) : 0;
  const diasDesdeEntrega = p?.entregadoEn ? dias(p.entregadoEn) : null;
  return {
    id: s.id,
    codigo: s.codigo,
    creadaEn: s.creadaEn,
    nombre: s.nombre,
    email: s.email,
    numeroPedido: s.numeroPedido,
    motivo: s.motivo,
    estado: s.estado,
    nota: s.nota,
    actualizadaEn: s.actualizadaEn,
    limitada: s.limitada,
    coincide: p !== null,
    pedido: p
      ? {
          id: p.id,
          numero: numeroLegible(prefijo, p.numero),
          estado: p.estado,
          diasDesdeCompra,
          diasDesdeEntrega,
          dentroDelPlazo: (diasDesdeEntrega ?? diasDesdeCompra) <= PANEL_ARREPENTIMIENTO.plazoDias,
        }
      : null,
  };
}

export async function listarArrepentimientos(
  deps: DependenciasPanelArrepentimiento,
  filtro: FiltroArrepentimientos,
): Promise<PaginaArrepentimientos> {
  const P = PANEL_ARREPENTIMIENTO;
  const porPagina = Math.min(enteroPositivo(filtro.porPagina) ?? P.porPagina, P.maxPorPagina);
  const pagina = Math.min(enteroPositivo(filtro.pagina) ?? 1, P.maxPagina);
  const { solicitudes, total } = await deps.repositorio.listar({
    estado: esEstadoArrepentimiento(filtro.estado) ? filtro.estado : null,
    desde: (pagina - 1) * porPagina,
    cantidad: porPagina,
  });
  return {
    solicitudes: solicitudes.map((s) => fila(s, deps.prefijoPedido)),
    total,
    pagina,
    paginas: Math.max(1, Math.ceil(total / porPagina)),
    porPagina,
  };
}

export async function detalleArrepentimiento(
  deps: DependenciasPanelArrepentimiento,
  id: string,
): Promise<DetalleArrepentimientoPanel | null> {
  const s = await deps.repositorio.porId(id);
  if (!s) return null;
  return { ...fila(s, deps.prefijoPedido), historial: await deps.repositorio.historial(id) };
}

export type ErrorCambioArrepentimiento = "estado_invalido" | "nota_invalida" | "no_existe";

/** Cambia el estado (o solo la nota) y deja un evento. Una nota vacía la borra. */
export async function cambiarEstadoArrepentimiento(
  deps: DependenciasPanelArrepentimiento,
  id: string,
  cambio: { estado: EstadoArrepentimiento; nota: string },
  actor: ActorPanel,
): Promise<{ ok: true } | { ok: false; error: ErrorCambioArrepentimiento }> {
  if (!esEstadoArrepentimiento(cambio.estado)) return { ok: false, error: "estado_invalido" };
  const nota = typeof cambio.nota === "string" ? cambio.nota.trim() : "";
  if (nota.length > PANEL_ARREPENTIMIENTO.notaMaxima) return { ok: false, error: "nota_invalida" };
  const s = await deps.repositorio.porId(id);
  if (!s) return { ok: false, error: "no_existe" };
  await deps.repositorio.cambiarEstado(id, {
    de: s.estado,
    a: cambio.estado,
    nota: nota || null,
    actor,
    en: deps.reloj.ahora(),
  });
  return { ok: true };
}
