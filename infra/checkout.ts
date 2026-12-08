import "server-only";
import type { Formato } from "@/core/catalogo/tipos";
import { cotizarEnvio as cotizar } from "@/core/envios/casos-de-uso";
import type { Destino } from "@/core/envios/puertos";
import { iniciarPagoMercadoPago } from "@/core/pagos/casos-de-uso";
import { crearPedido as crear, type DatosPedido } from "@/core/pedidos/casos-de-uso";
import { vistaDelPedido } from "@/core/pedidos/vista";
import { cliente } from "@/cliente";
import { dependencias, dependenciasPagos, vencerReservasAlDia } from "./servidor";

export { PROVINCIAS } from "@/core/envios/zonas";
export { MENSAJE_SIN_ENVIO, type ResultadoCotizacionEnvio } from "@/core/envios/casos-de-uso";
export type { DatosPedido, ResultadoCreacion } from "@/core/pedidos/casos-de-uso";
export type { ResultadoInicioPago } from "@/core/pagos/casos-de-uso";
export type { VistaPedidoCliente } from "@/core/pedidos/vista";

/**
 * Checkout del lado del servidor (Server Actions):
 *
 *   import { checkout } from "@/infra/checkout";
 *   const envio = await checkout.cotizarEnvio(["fisico"], { provincia, codigoPostal });
 *   if (!envio.ok && envio.error === "sin_envio") mostrar(envio.mensaje);
 *   const pedido = await checkout.crearPedido(datos); // guarda costo y zona de envío
 *   // Con Mercado Pago, después de crear el pedido:
 *   const pago = await checkout.pagarConMercadoPago(pedido.pedido.id);
 *   if (pago.ok) redirect(pago.urlPago); // Checkout Pro; vuelve a /pedido/<token>?pago=...
 */
export const checkout = {
  cotizarEnvio: (formatos: readonly Formato[], destino: Destino | null) =>
    cotizar(dependencias(), { formatos, destino }),
  crearPedido: async (datos: DatosPedido) => {
    // Libera primero el stock de reservas vencidas, por si el cron todavía no corrió.
    await vencerReservasAlDia({ forzar: true });
    return crear(dependencias().pedidos, datos);
  },
  /** Link de Checkout Pro de un pedido de Mercado Pago que sigue reservado (30 minutos). */
  pagarConMercadoPago: (pedidoId: string) => iniciarPagoMercadoPago(dependenciasPagos(), pedidoId),
  /** Igual, a partir del token del link del pedido (para reintentar desde /pedido/<token>). */
  pagarConMercadoPagoPorToken: async (token: string) => {
    const pedido = await dependencias().pedidos.repositorio.obtenerPorToken(token);
    if (!pedido) return { ok: false as const, error: "no_existe" as const };
    return iniciarPagoMercadoPago(dependenciasPagos(), pedido.id);
  },
  /** Seguimiento del pedido por su token: lo que ve el cliente, sin datos internos. */
  verPedido: async (token: string) => {
    const deps = dependencias().pedidos;
    const pedido = await deps.repositorio.obtenerPorToken(token);
    return pedido ? vistaDelPedido(pedido, cliente.prefijoPedido, deps.reloj.ahora()) : null;
  },
};
