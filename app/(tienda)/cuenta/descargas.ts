import "server-only";
import { verMiPedido } from "@/app/acciones/mi-cuenta";
import type { DescargaDeCuenta, PedidoDeCuenta } from "./tipos";
import { pedidoPago } from "./vista";

/** Cuántos pedidos pagos se leen para armar "Descargas" (los más nuevos). */
export const PEDIDOS_CON_DESCARGAS = 10;

/**
 * Las descargas de los pedidos pagos más nuevos, con links firmados en esta visita (vencen a las
 * 24 h). Un pedido que no se puede leer se saltea: sus descargas siguen en /pedido/<token>.
 */
export async function leerDescargas(pedidos: PedidoDeCuenta[]): Promise<DescargaDeCuenta[]> {
  const pagos = pedidos.filter(pedidoPago).slice(0, PEDIDOS_CON_DESCARGAS);
  const vistas = await Promise.all(pagos.map((p) => verMiPedido(p.token).catch(() => null)));
  return vistas.flatMap((r, i) =>
    r?.ok
      ? r.pedido.descargas.map((d) => ({
          ...d,
          pedidoNumero: pagos[i].numero,
          pedidoToken: pagos[i].token,
        }))
      : [],
  );
}
