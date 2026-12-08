"use server";

import type {
  DatosCheckout,
  DestinoEntrada,
  ResultadoEnvio,
  ResultadoPagoMercadoPago,
  ResultadoPedidoNuevo,
} from "./tipos";

/*
 * Checkout como invitado. Contrato en ./tipos.ts. Implementación: PR del checkout.
 */

const PENDIENTE = "Acción del checkout todavía sin implementar (PR del checkout).";

/** Costo de envío para lo que hay en el carrito. Sin físicos no hace falta destino. */
export async function cotizarEnvio(destino: DestinoEntrada | null): Promise<ResultadoEnvio> {
  void destino;
  throw new Error(PENDIENTE);
}

/** Crea el pedido con el carrito y, si sale bien, lo vacía. */
export async function crearPedido(datos: DatosCheckout): Promise<ResultadoPedidoNuevo> {
  void datos;
  throw new Error(PENDIENTE);
}

/** Link de Checkout Pro de un pedido de Mercado Pago que sigue reservado. */
export async function pagarConMercadoPago(token: string): Promise<ResultadoPagoMercadoPago> {
  void token;
  throw new Error(PENDIENTE);
}
