import type { TonoInsignia } from "@/componentes/Insignia";
import type { PedidoDeCuenta } from "./tipos";

export const hrefMisDatos = "/cuenta/datos";
export const hrefPedidoDeCuenta = (token: string) => `/pedido/${encodeURIComponent(token)}`;

/** El estado como lo lee quien compró (no como lo ve Noah en el panel). */
export function estadoParaCliente(p: Pick<PedidoDeCuenta, "estado" | "medioPago">): {
  texto: string;
  tono: TonoInsignia;
} {
  switch (p.estado) {
    case "pendiente_pago":
      return p.medioPago === "transferencia"
        ? { texto: "Falta el comprobante", tono: "acento" }
        : { texto: "Esperando el pago", tono: "neutro" };
    case "en_revision":
      return { texto: "Revisando tu pago", tono: "neutro" };
    case "pagado":
      return { texto: "Pagado", tono: "exito" };
    case "despachado":
      return { texto: "En camino", tono: "banda" };
    case "entregado":
      return { texto: "Entregado", tono: "exito" };
    case "cancelado":
      return { texto: "Cancelado", tono: "apagado" };
  }
}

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
