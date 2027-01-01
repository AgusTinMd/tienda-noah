import type { DescargaPanel } from "../descargas/tipos";
import type { EmpresaEnvio } from "../envios/tipos";
import { empresaParaMostrar } from "./seguimiento";
import type { Formato } from "../catalogo/tipos";
import { multiplicar, type Centavos } from "../compartido/dinero";
import { DURACION_LINK_COMPROBANTE_S } from "../pagos/transferencia";
import { puedeTransicionar } from "./estados";
import { numeroLegible } from "./numero";
import type {
  Actor,
  CausaCancelacion,
  Direccion,
  EstadoPedido,
  EventoPedido,
  MedioPago,
  Pedido,
} from "./tipos";

/** Un pedido en la lista del panel. */
export interface FilaPedidoPanel {
  /** Para las acciones y el link al detalle. */
  id: string;
  /** "NS-0012". */
  numero: string;
  estado: EstadoPedido;
  /** Texto del estado para Noah, p. ej. "Comprobante por revisar". */
  estadoTexto: string;
  medioPago: MedioPago;
  comprador: { nombre: string; email: string };
  total: Centavos;
  /** Unidades en total (físicas y digitales). */
  unidades: number;
  tieneFisicos: boolean;
  tieneDigitales: boolean;
  creadoEn: Date;
  /** Fin de la reserva, si todavía no se pagó. */
  venceEn: Date | null;
  /** Pendiente de pago con la reserva ya vencida: el cron lo cancela en minutos. */
  reservaVencida: boolean;
  comprobanteSubido: boolean;
  /** Caso para resolver a mano (por ejemplo, pago tardío sin stock). */
  requiereRevision: boolean;
}

export interface ItemPedidoPanel {
  nombre: string;
  formato: Formato;
  cantidad: number;
  precioUnitario: Centavos;
  subtotal: Centavos;
}

/** Un cambio de estado en el historial del detalle. */
export interface EventoPedidoPanel {
  id: string;
  de: EstadoPedido | null;
  a: EstadoPedido;
  /** "Transferencia confirmada", "Comprobante rechazado", "Venció la reserva"... */
  texto: string;
  /** "Comprador", "Mercado Pago", "Automático" o el email del admin. */
  autor: string;
  /** Motivo de un rechazo o una cancelación; número de seguimiento al despachar. */
  detalle: string | null;
  en: Date;
}

/** Qué botones mostrar: cada uno es true solo si el estado actual admite la acción. */
export interface AccionesPedidoPanel {
  confirmarTransferencia: boolean;
  rechazarTransferencia: boolean;
  cancelar: boolean;
  despachar: boolean;
  marcarEntregado: boolean;
  /** Pago de Mercado Pago marcado para revisar (`requiereRevision`): Noah lo da por resuelto. */
  marcarPagoRevisado: boolean;
}

/** Un comprobante que Noah rechazó (el pedido volvió a pendiente de pago). */
export interface ComprobanteRechazadoPanel {
  /** Para pedir un link nuevo: `linkComprobante(pedidoId, id)`. */
  id: string;
  /** Link firmado; null si Storage no respondió (pedir otro con `linkComprobante`). */
  url: string | null;
  duracionSegundos: number;
  motivo: string | null;
  rechazadoEn: Date;
}

export interface DetallePedidoPanel extends FilaPedidoPanel {
  telefono: string | null;
  direccion: Direccion | null;
  items: ItemPedidoPanel[];
  subtotal: Centavos;
  costoEnvio: Centavos;
  /** Token del link público de seguimiento: /pedido/<token>. */
  token: string;
  numeroSeguimiento: string | null;
  /**
   * Empresa del envío: la que eligió el cliente (o la que puso Noah al despachar). Null solo si
   * no tiene envío. Sirve para preseleccionarla al despachar.
   */
  empresaEnvio: EmpresaEnvio | null;
  /** Para mostrar: "Andreani", "Correo Argentino"; null si no hay envío. */
  nombreEmpresaEnvio: string | null;
  /** Link para seguir el envío, o null si la empresa no tiene uno conocido. */
  urlSeguimiento: string | null;
  /** Id del pago de Mercado Pago, para buscarlo en su panel. */
  mercadoPagoPago: string | null;
  causaCancelacion: CausaCancelacion | null;
  motivoCancelacion: string | null;
  pagadoEn: Date | null;
  despachadoEn: Date | null;
  entregadoEn: Date | null;
  canceladoEn: Date | null;
  /**
   * Link firmado al comprobante de transferencia. Anda `duracionSegundos` (5 minutos): pasado
   * ese tiempo, pedir otro con `linkComprobante`. Null si no hay comprobante.
   */
  comprobante: { url: string; subidoEn: Date | null; duracionSegundos: number } | null;
  acciones: AccionesPedidoPanel;
  /** Comprobantes rechazados antes, del más viejo al más nuevo. */
  comprobantesRechazados: ComprobanteRechazadoPanel[];
  /** Del más viejo al más nuevo. */
  historial: EventoPedidoPanel[];
  /**
   * Archivos digitales del pedido: cuántas veces se bajó cada uno y la primera vez. Un digital
   * descargado no tiene derecho de arrepentimiento (art. 1116 CCyC). Vacío si no hay digitales.
   */
  descargas: DescargaPanel[];
}

const TEXTOS: Record<EstadoPedido, string> = {
  pendiente_pago: "Pendiente de pago",
  en_revision: "Comprobante por revisar",
  pagado: "Pagado: para despachar",
  despachado: "Despachado",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

function estadoTexto(pedido: Pedido, vencida: boolean): string {
  if (pedido.estado !== "pendiente_pago") return TEXTOS[pedido.estado];
  if (vencida) return "Reserva vencida";
  return pedido.medioPago === "mercadopago" ? "Esperando el pago" : "Esperando la transferencia";
}

export function filaDelPedidoPanel(pedido: Pedido, prefijo: string, ahora: Date): FilaPedidoPanel {
  const reservaVencida =
    pedido.estado === "pendiente_pago" && pedido.venceEn !== null && pedido.venceEn <= ahora;
  return {
    id: pedido.id,
    numero: numeroLegible(prefijo, pedido.numero),
    estado: pedido.estado,
    estadoTexto: estadoTexto(pedido, reservaVencida),
    medioPago: pedido.medioPago,
    comprador: { nombre: pedido.comprador.nombre, email: pedido.comprador.email },
    total: pedido.total,
    unidades: pedido.items.reduce((n, i) => n + i.cantidad, 0),
    tieneFisicos: pedido.items.some((i) => i.formato === "fisico"),
    tieneDigitales: pedido.items.some((i) => i.formato === "digital"),
    creadoEn: pedido.creadoEn,
    venceEn: pedido.venceEn,
    reservaVencida,
    comprobanteSubido: pedido.comprobanteRuta !== null,
    requiereRevision: pedido.requiereRevision,
  };
}

const AUTORES: Record<Exclude<Actor["tipo"], "admin">, string> = {
  comprador: "Comprador",
  mercadopago: "Mercado Pago",
  sistema: "Automático",
};

/** Texto y autor de un cambio de estado, para el historial del panel. */
export function textoDelEvento(e: EventoPedido): { texto: string; autor: string } {
  const autor = e.actor.tipo === "admin" ? e.actor.email : AUTORES[e.actor.tipo];
  return { texto: textoCambio(e), autor };
}

function textoCambio(e: EventoPedido): string {
  if (e.de === null) return "Pedido creado";
  if (e.de === e.a) return "Pago de Mercado Pago revisado";
  if (e.a === "en_revision") return "Comprobante subido";
  if (e.de === "en_revision" && e.a === "pendiente_pago") return "Comprobante rechazado";
  if (e.a === "cancelado") return e.actor.tipo === "sistema" ? "Venció la reserva" : "Cancelado";
  if (e.a === "despachado") return "Despachado";
  const pago = (e.a === "pagado" || e.a === "entregado") && e.de !== "despachado";
  if (pago && e.de === "en_revision") return "Transferencia confirmada";
  if (pago && e.de === "cancelado") return "Pago tardío: pedido reactivado";
  if (pago) return "Pago aprobado";
  return TEXTOS[e.a];
}

function acciones(pedido: Pedido): AccionesPedidoPanel {
  const enRevision = pedido.estado === "en_revision";
  return {
    confirmarTransferencia: enRevision,
    rechazarTransferencia: enRevision,
    cancelar: puedeTransicionar(pedido.estado, "cancelado"),
    despachar: pedido.estado === "pagado" && pedido.items.some((i) => i.formato === "fisico"),
    marcarEntregado: pedido.estado === "despachado",
    marcarPagoRevisado: pedido.requiereRevision,
  };
}

export function detalleDelPedidoPanel(
  pedido: Pedido,
  historial: EventoPedido[],
  prefijo: string,
  ahora: Date,
  comprobante: { url: string; duracionSegundos: number } | null,
  /** Links firmados de los comprobantes rechazados, por id del evento. */
  linksRechazados: ReadonlyMap<string, string> = new Map(),
  descargas: DescargaPanel[] = [],
): DetallePedidoPanel {
  return {
    ...filaDelPedidoPanel(pedido, prefijo, ahora),
    telefono: pedido.comprador.telefono,
    direccion: pedido.direccion,
    items: pedido.items.map((i) => ({
      nombre: i.nombreProducto,
      formato: i.formato,
      cantidad: i.cantidad,
      precioUnitario: i.precioUnitario,
      subtotal: multiplicar(i.precioUnitario, i.cantidad),
    })),
    subtotal: pedido.subtotal,
    costoEnvio: pedido.costoEnvio,
    token: pedido.tokenSeguimiento,
    numeroSeguimiento: pedido.numeroSeguimiento,
    ...empresaParaMostrar(pedido),
    mercadoPagoPago: pedido.mercadoPagoPago,
    causaCancelacion: pedido.causaCancelacion,
    motivoCancelacion: pedido.motivoCancelacion,
    pagadoEn: pedido.pagadoEn,
    despachadoEn: pedido.despachadoEn,
    entregadoEn: pedido.entregadoEn,
    canceladoEn: pedido.canceladoEn,
    comprobante: comprobante ? { ...comprobante, subidoEn: pedido.comprobanteSubidoEn } : null,
    acciones: acciones(pedido),
    comprobantesRechazados: historial
      .filter((e) => e.comprobanteRuta !== null)
      .map((e) => ({
        id: e.id,
        url: linksRechazados.get(e.id) ?? null,
        duracionSegundos: DURACION_LINK_COMPROBANTE_S,
        motivo: e.detalle,
        rechazadoEn: e.en,
      })),
    historial: historial.map((e) => ({
      id: e.id,
      de: e.de,
      a: e.a,
      ...textoDelEvento(e),
      detalle: e.detalle,
      en: e.en,
    })),
    descargas,
  };
}
