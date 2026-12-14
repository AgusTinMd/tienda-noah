import type { EstadoPedido, VistaPedido } from "@/app/acciones/tipos";
import type { PasoPedido } from "@/componentes/PasosPedido";
import { fechaCorta } from "@/componentes/tiempo";

const pagado: EstadoPedido[] = ["pagado", "despachado", "entregado"];

type DatosPasos = Pick<
  VistaPedido,
  | "estado"
  | "creadoEn"
  | "direccion"
  | "descargaPendiente"
  | "numeroSeguimiento"
  | "nombreEmpresaEnvio"
>;

/**
 * Los pasos del pedido para el comprador. Hay un solo paso en curso: el pago mientras no se
 * confirma, después la preparación del envío y, ya despachado, "En camino" hasta que llega.
 */
export function pasosDe(pedido: DatosPasos): PasoPedido[] {
  const yaPagado = pagado.includes(pedido.estado);
  const pasos: PasoPedido[] = [
    { titulo: "Pedido recibido", detalle: fechaCorta(new Date(pedido.creadoEn)), estado: "hecho" },
    {
      titulo: "Pago confirmado",
      detalle: pedido.estado === "en_revision" ? "Revisando tu comprobante" : undefined,
      estado: yaPagado ? "hecho" : "actual",
    },
  ];
  if (!pedido.direccion) {
    pasos.push({
      titulo: "Listo para descargar",
      // Pagado pero sin archivo cargado todavía: el paso queda en curso.
      detalle: yaPagado && pedido.descargaPendiente ? "Estamos preparando tu archivo" : undefined,
      estado: yaPagado ? (pedido.descargaPendiente ? "actual" : "hecho") : "pendiente",
    });
    return pasos;
  }
  const salio = pedido.estado === "despachado" || pedido.estado === "entregado";
  const seguimiento = pedido.numeroSeguimiento
    ? `${pedido.nombreEmpresaEnvio ?? "Andreani"}, envío ${pedido.numeroSeguimiento}`
    : undefined;
  if (salio) {
    pasos.push({
      titulo: "En camino",
      detalle: seguimiento,
      estado: pedido.estado === "despachado" ? "actual" : "hecho",
    });
  } else {
    pasos.push({
      titulo: pedido.estado === "pagado" ? "Preparando el envío" : "Envío",
      detalle:
        pedido.estado === "pagado"
          ? "Cuando salga, acá vas a ver el número de seguimiento"
          : undefined,
      estado: pedido.estado === "pagado" ? "actual" : "pendiente",
    });
  }
  pasos.push({
    titulo: "Entregado",
    estado: pedido.estado === "entregado" ? "hecho" : "pendiente",
  });
  return pasos;
}
