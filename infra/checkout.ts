import "server-only";
import type { Formato } from "@/core/catalogo/tipos";
import { cotizarEnvio as cotizar } from "@/core/envios/casos-de-uso";
import type { Destino } from "@/core/envios/puertos";
import { crearPedido as crear, type DatosPedido } from "@/core/pedidos/casos-de-uso";
import { crearDependencias } from "./dependencias";
import { prisma } from "./prisma/cliente";

export { PROVINCIAS } from "@/core/envios/zonas";
export { MENSAJE_SIN_ENVIO, type ResultadoCotizacionEnvio } from "@/core/envios/casos-de-uso";
export type { DatosPedido, ResultadoCreacion } from "@/core/pedidos/casos-de-uso";

/**
 * Checkout del lado del servidor (Server Actions):
 *
 *   import { checkout } from "@/infra/checkout";
 *   const envio = await checkout.cotizarEnvio(["fisico"], { provincia, codigoPostal });
 *   if (!envio.ok && envio.error === "sin_envio") mostrar(envio.mensaje);
 *   const pedido = await checkout.crearPedido(datos); // guarda costo y zona de envío
 */
export const checkout = {
  cotizarEnvio: (formatos: readonly Formato[], destino: Destino | null) =>
    cotizar(crearDependencias(prisma), { formatos, destino }),
  crearPedido: (datos: DatosPedido) => crear(crearDependencias(prisma).pedidos, datos),
};
