import "server-only";
import {
  cambiarContrasenia,
  cambiarNombre,
  listarMisPedidos,
  miPedido,
} from "@/core/cuentas/mi-cuenta";
import { checkout } from "./checkout";
import { dependenciasMiCuenta as deps, vincularPedidosSinFallar } from "./cuentas/vincular-pedidos";

/**
 * Mi cuenta (pedidos de la persona, vinculación y datos). No chequea la sesión: lo hacen las
 * acciones de app/acciones/ antes de llamar acá, con el id del usuario de la sesión.
 */
export const miCuenta = {
  pedidos: (usuarioId: string) => listarMisPedidos(deps(), usuarioId),
  /** El detalle (igual que /pedido/<token>, con descargas), solo si el pedido es de la cuenta. */
  pedido: async (usuarioId: string, token: string) =>
    (await miPedido(deps(), usuarioId, token)) ? checkout.verPedido(token) : null,
  vincularPedidos: vincularPedidosSinFallar,
  cambiarNombre: (usuarioId: string, nombre: string) => cambiarNombre(deps(), usuarioId, nombre),
  cambiarContrasenia: (usuarioId: string, actual: string, nueva: string) =>
    cambiarContrasenia(deps(), usuarioId, actual, nueva),
};
