import type { Reloj } from "../puertos/reloj";
import type { RepositorioPedidos } from "./puertos";
import type { EstadoPedido, EventoPedido, Pedido } from "./tipos";

/** Consultas del panel de Noah. Los umbrales marcados son criterio propio (sección 8 del diseño). */
export const PANEL = {
  porPagina: 20,
  maxPorPagina: 50,
  /** Stock bajo por defecto: físicos con esta cantidad o menos. Se cambia en ConfigTienda. */
  stockBajo: 3,
  /** Transferencias "por vencer": sin comprobante y con la reserva venciendo en este plazo. */
  ventanaVencimientoMs: 24 * 60 * 60 * 1000,
} as const;

/** Lo que el panel le pide a la base para la lista de pedidos (más nuevos primero). */
export interface ConsultaPedidos {
  estado: EstadoPedido | null;
  /** Solo los marcados para que Noah los resuelva a mano (`requiereRevision`). */
  soloRevision: boolean;
  numero: number | null;
  /** Parte del email o del nombre del comprador, sin distinguir mayúsculas. */
  texto: string | null;
  desde: number;
  cantidad: number;
}

export interface ConteosPanel {
  /** Transferencias con comprobante esperando confirmación (en_revision). */
  comprobantesPorRevisar: number;
  /** Pagados con envío, esperando el despacho. */
  paraDespachar: number;
  /** Transferencias sin comprobante cuya reserva vence en las próximas 24 h. */
  transferenciasPorVencer: number;
  /**
   * Pagos de Mercado Pago para resolver a mano: monto distinto al total, o pago aprobado sobre
   * un pedido cancelado que ya no tenía stock. Se listan con el filtro `soloRevision`.
   */
  pagosParaRevisar: number;
}

export interface ProductoStockBajo {
  productoId: string;
  nombre: string;
  slug: string;
  stock: number;
}

export interface ConsultasPanel {
  listar(consulta: ConsultaPedidos): Promise<{ pedidos: Pedido[]; total: number }>;
  contar(ahora: Date, vencenAntesDe: Date): Promise<ConteosPanel>;
  /** Formatos físicos con stock limitado y `umbral` unidades o menos, de menor a mayor. */
  stockBajo(umbral: number): Promise<ProductoStockBajo[]>;
  /** Umbral de stock bajo de ConfigTienda (`PANEL.stockBajo` si no está cargado). */
  umbralStockBajo(): Promise<number>;
}

export interface DependenciasPanel {
  consultas: ConsultasPanel;
  repositorio: Pick<RepositorioPedidos, "obtenerPorId" | "historial">;
  reloj: Reloj;
  prefijoPedido: string;
}

/** "NS-0012", "ns12", "#12" o "12" buscan el pedido 12; cualquier otra cosa, email o nombre. */
export function interpretarBusqueda(
  busqueda: string | undefined,
  prefijo: string,
): { numero: number | null; texto: string | null } {
  const texto = (busqueda ?? "").trim().toLowerCase();
  if (!texto) return { numero: null, texto: null };
  const p = prefijo.toLowerCase();
  let resto = texto;
  if (resto.startsWith("#")) resto = resto.slice(1);
  else if (resto.startsWith(p)) resto = resto.slice(p.length).replace(/^-/, "");
  return /^[0-9]+$/.test(resto) ? { numero: Number(resto), texto: null } : { numero: null, texto };
}

export interface FiltroPedidos {
  estado?: EstadoPedido | null;
  soloRevision?: boolean;
  busqueda?: string;
  /** Desde 1. */
  pagina?: number;
  porPagina?: number;
}

export interface PaginaPedidos {
  pedidos: Pedido[];
  total: number;
  pagina: number;
  paginas: number;
  porPagina: number;
}

const enteroPositivo = (n: number | undefined) =>
  Number.isFinite(n) && (n as number) >= 1 ? Math.floor(n as number) : null;

export async function listarPedidosPanel(
  deps: DependenciasPanel,
  filtro: FiltroPedidos,
): Promise<PaginaPedidos> {
  const porPagina = Math.min(
    enteroPositivo(filtro.porPagina) ?? PANEL.porPagina,
    PANEL.maxPorPagina,
  );
  const pagina = enteroPositivo(filtro.pagina) ?? 1;
  const { numero, texto } = interpretarBusqueda(filtro.busqueda, deps.prefijoPedido);
  const { pedidos, total } = await deps.consultas.listar({
    estado: filtro.estado ?? null,
    soloRevision: filtro.soloRevision ?? false,
    numero,
    texto,
    desde: (pagina - 1) * porPagina,
    cantidad: porPagina,
  });
  return { pedidos, total, pagina, paginas: Math.max(1, Math.ceil(total / porPagina)), porPagina };
}

export interface ResumenPanel extends ConteosPanel {
  stockBajo: ProductoStockBajo[];
  umbralStockBajo: number;
}

/** Lo pendiente para el inicio del panel. */
export async function resumenPanel(deps: DependenciasPanel): Promise<ResumenPanel> {
  const ahora = deps.reloj.ahora();
  const hasta = new Date(ahora.getTime() + PANEL.ventanaVencimientoMs);
  const umbral = await deps.consultas.umbralStockBajo();
  const [conteos, stockBajo] = await Promise.all([
    deps.consultas.contar(ahora, hasta),
    deps.consultas.stockBajo(umbral),
  ]);
  return { ...conteos, stockBajo, umbralStockBajo: umbral };
}

export async function detallePedidoPanel(
  deps: DependenciasPanel,
  pedidoId: string,
): Promise<{ pedido: Pedido; historial: EventoPedido[] } | null> {
  const pedido = await deps.repositorio.obtenerPorId(pedidoId);
  if (!pedido) return null;
  return { pedido, historial: await deps.repositorio.historial(pedidoId) };
}
