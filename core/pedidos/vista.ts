import type { Formato } from "../catalogo/tipos";
import { multiplicar, type Centavos } from "../compartido/dinero";
import type { DescargasDelPedido } from "../descargas/tipos";
import { numeroLegible } from "./numero";
import { empresaParaMostrar } from "./seguimiento";
import type { EmpresaEnvio } from "../envios/tipos";
import type { Direccion, EstadoPedido, MedioPago, Pedido } from "./tipos";

/**
 * Lo que ve el cliente de su pedido desde el link de seguimiento (/pedido/<token>). No incluye
 * datos internos (ids, rutas de archivos, pagos de Mercado Pago, marcas de revisión).
 */
export interface VistaPedidoCliente {
  numero: string;
  estado: EstadoPedido;
  estadoTexto: string;
  medioPago: MedioPago;
  creadoEn: Date;
  venceEn: Date | null;
  items: {
    nombre: string;
    formato: Formato;
    cantidad: number;
    precioUnitario: Centavos;
    subtotal: Centavos;
  }[];
  subtotal: Centavos;
  costoEnvio: Centavos;
  total: Centavos;
  comprador: { nombre: string; email: string };
  direccion: Direccion | null;
  numeroSeguimiento: string | null;
  /** Empresa del envío (null en pedidos despachados antes de guardarla: Andreani). */
  /** La que eligió el cliente (o la que puso Noah); null si no hay envío. Viejos: Andreani. */
  empresaEnvio: EmpresaEnvio | null;
  /** Para mostrar: "Andreani", "Correo Argentino"; null si no hay envío. */
  nombreEmpresaEnvio: string | null;
  /** Link para seguir el envío, o null si la empresa no tiene uno conocido. */
  urlSeguimiento: string | null;
  puedePagarConMercadoPago: boolean;
  puedeSubirComprobante: boolean;
  comprobanteSubido: boolean;
  /** Motivo por el que Noah rechazó el último comprobante, mientras se espera otro. */
  comprobanteRechazado: string | null;
  /** Links firmados de los archivos digitales (solo si está pago). */
  descargas: DescargasDelPedido["descargas"];
  /** Pagó un digital que no tiene archivo cargado: Noah lo tiene que mandar a mano. */
  descargaPendiente: boolean;
}

const SIN_DESCARGAS: DescargasDelPedido = { descargas: [], descargaPendiente: false };

const TEXTOS: Record<Exclude<EstadoPedido, "pendiente_pago">, string> = {
  en_revision: "Revisando tu comprobante",
  pagado: "Pago confirmado: lo estamos preparando",
  despachado: "En camino",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

function estadoTexto(pedido: Pedido, vencido: boolean): string {
  if (pedido.estado === "entregado" && pedido.items.every((i) => i.formato === "digital")) {
    return "Listo para descargar";
  }
  if (pedido.estado !== "pendiente_pago") return TEXTOS[pedido.estado];
  if (vencido) return "La reserva venció";
  return pedido.medioPago === "mercadopago" ? "Esperando el pago" : "Esperando la transferencia";
}

export function vistaDelPedido(
  pedido: Pedido,
  prefijo: string,
  ahora: Date,
  descargas: DescargasDelPedido = SIN_DESCARGAS,
): VistaPedidoCliente {
  const pendiente = pedido.estado === "pendiente_pago";
  const vencido = pendiente && pedido.venceEn !== null && pedido.venceEn <= ahora;
  const pagable = pendiente && !vencido;
  return {
    numero: numeroLegible(prefijo, pedido.numero),
    estado: pedido.estado,
    estadoTexto: estadoTexto(pedido, vencido),
    medioPago: pedido.medioPago,
    creadoEn: pedido.creadoEn,
    venceEn: pedido.venceEn,
    items: pedido.items.map((i) => ({
      nombre: i.nombreProducto,
      formato: i.formato,
      cantidad: i.cantidad,
      precioUnitario: i.precioUnitario,
      subtotal: multiplicar(i.precioUnitario, i.cantidad),
    })),
    subtotal: pedido.subtotal,
    costoEnvio: pedido.costoEnvio,
    total: pedido.total,
    comprador: { nombre: pedido.comprador.nombre, email: pedido.comprador.email },
    direccion: pedido.direccion,
    numeroSeguimiento: pedido.numeroSeguimiento,
    ...empresaParaMostrar(pedido),
    puedePagarConMercadoPago: pagable && pedido.medioPago === "mercadopago",
    puedeSubirComprobante: pagable && pedido.medioPago === "transferencia",
    comprobanteSubido: pedido.comprobanteRuta !== null,
    comprobanteRechazado: pendiente ? pedido.motivoRechazo : null,
    descargas: descargas.descargas,
    descargaPendiente: descargas.descargaPendiente,
  };
}
