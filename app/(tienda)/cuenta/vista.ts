import type { TonoInsignia } from "@/componentes/Insignia";
import type { PedidoDeCuenta } from "./tipos";

export const hrefMisDatos = "/cuenta/datos";
export const hrefPedidoDeCuenta = (token: string) => `/pedido/${encodeURIComponent(token)}`;

/**
 * El color de la insignia de estado. El texto lo manda el servidor (`estadoTexto`, el mismo del
 * detalle del pedido); acá solo se elige cómo se ve: lo que espera algo de quien compró, en acento.
 */
export function tonoEstado(p: Pick<PedidoDeCuenta, "estado" | "medioPago">): TonoInsignia {
  switch (p.estado) {
    case "pendiente_pago":
      return p.medioPago === "transferencia" ? "acento" : "neutro";
    case "en_revision":
      return "neutro";
    case "pagado":
    case "entregado":
      return "exito";
    case "despachado":
      return "banda";
    case "cancelado":
      return "apagado";
  }
}

/** Con el pago hecho, el pedido puede tener descargas. */
export const pedidoPago = (p: Pick<PedidoDeCuenta, "estado">) =>
  p.estado === "pagado" || p.estado === "despachado" || p.estado === "entregado";

/**
 * Lo que puede hacer con el pedido, siempre en su página (/pedido/<token>): ahí están el pago, el
 * comprobante, el seguimiento y las descargas. `destacada` va como botón; el resto, como link.
 */
export function accionDePedido(p: Pick<PedidoDeCuenta, "estado" | "medioPago">): {
  texto: string;
  destacada: boolean;
} {
  if (p.estado === "pendiente_pago") {
    return p.medioPago === "transferencia"
      ? { texto: "Subir comprobante", destacada: true }
      : { texto: "Pagar", destacada: true };
  }
  if (p.estado === "despachado") return { texto: "Seguir el envío", destacada: false };
  return { texto: "Ver pedido", destacada: false };
}

/** "Print café, carta de diciembre y Gato con corona (PNG)"; con muchos, "… y 3 más". */
export function resumenProductos(productos: string[], maximo = 3): string {
  if (productos.length === 0) return "";
  if (productos.length <= maximo) {
    if (productos.length === 1) return productos[0];
    return `${productos.slice(0, -1).join(", ")} y ${productos.at(-1)}`;
  }
  return `${productos.slice(0, maximo).join(", ")} y ${productos.length - maximo} más`;
}

/** El primer nombre, para "Hola, Cami". */
export const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0] || nombre;
