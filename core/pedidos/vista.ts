import type { Formato } from "../catalogo/tipos";
import { multiplicar, type Centavos } from "../compartido/dinero";
import { numeroLegible } from "./numero";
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
  puedePagarConMercadoPago: boolean;
  puedeSubirComprobante: boolean;
  comprobanteSubido: boolean;
}

const TEXTOS: Record<Exclude<EstadoPedido, "pendiente_pago">, string> = {
  en_revision: "Revisando tu comprobante",
  pagado: "Pago confirmado: lo estamos preparando",
  despachado: "En camino",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

function estadoTexto(pedido: Pedido, vencido: boolean): string {
  if (pedido.estado !== "pendiente_pago") return TEXTOS[pedido.estado];
  if (vencido) return "La reserva venció";
  return pedido.medioPago === "mercadopago" ? "Esperando el pago" : "Esperando la transferencia";
}

export function vistaDelPedido(pedido: Pedido, prefijo: string, ahora: Date): VistaPedidoCliente {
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
    puedePagarConMercadoPago: pagable && pedido.medioPago === "mercadopago",
    puedeSubirComprobante: pagable && pedido.medioPago === "transferencia",
    comprobanteSubido: pedido.comprobanteRuta !== null,
  };
}
