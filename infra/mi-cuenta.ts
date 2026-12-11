import "server-only";
import {
  cambiarContrasenia,
  cambiarNombre,
  listarMisPedidos,
  miPedido,
  pedidosConDescargas,
} from "@/core/cuentas/mi-cuenta";
import type { LinkDescarga } from "@/core/descargas/tipos";
import { numeroLegible } from "@/core/pedidos/numero";
import { cliente } from "@/cliente";
import { checkout, linksDeDescarga } from "./checkout";
import { dependenciasMiCuenta as deps, vincularPedidosSinFallar } from "./cuentas/vincular-pedidos";

/**
 * Mi cuenta (pedidos de la persona, vinculación y datos). No chequea la sesión: lo hacen las
 * acciones de app/acciones/ antes de llamar acá, con el id del usuario de la sesión.
 */
/** Una descarga de la cuenta, con el pedido del que sale. */
export type DescargaDeCuenta = LinkDescarga & { pedidoNumero: string; pedidoToken: string };

export const miCuenta = {
  /**
   * Todas las descargas de la cuenta (links firmados en el momento, vencen a las 24 h), del
   * pedido más nuevo al más viejo.
   */
  descargas: async (usuarioId: string): Promise<DescargaDeCuenta[]> => {
    const pedidos = await pedidosConDescargas(deps(), usuarioId);
    const porPedido = await Promise.all(
      pedidos.map(async (p) =>
        (await linksDeDescarga(p)).descargas.map((d) => ({
          ...d,
          pedidoNumero: numeroLegible(cliente.prefijoPedido, p.numero),
          pedidoToken: p.tokenSeguimiento,
        })),
      ),
    );
    return porPedido.flat();
  },
  pedidos: (usuarioId: string) => listarMisPedidos(deps(), usuarioId),
  /** El detalle (igual que /pedido/<token>, con descargas), solo si el pedido es de la cuenta. */
  pedido: async (usuarioId: string, token: string) =>
    (await miPedido(deps(), usuarioId, token)) ? checkout.verPedido(token) : null,
  vincularPedidos: vincularPedidosSinFallar,
  cambiarNombre: (usuarioId: string, nombre: string) => cambiarNombre(deps(), usuarioId, nombre),
  cambiarContrasenia: (usuarioId: string, actual: string, nueva: string) =>
    cambiarContrasenia(deps(), usuarioId, actual, nueva),
};
