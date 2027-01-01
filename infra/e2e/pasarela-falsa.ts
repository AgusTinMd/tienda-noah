import type { EstadoPagoInformado, PagoInformado, PasarelaMercadoPago } from "@/core/pagos/puertos";
import { RUTAS } from "../rutas";

/*
 * Pasarela de Mercado Pago falsa para las pruebas de punta a punta (solo con modoE2E). No
 * llama a nada ni guarda estado: el id de la order lleva el estado, el pedido y el monto, así
 * `consultarCobro` (que usa el webhook) sabe qué contestar aunque corra en otro proceso.
 *
 *   e2e{estado}{pedidoId en hex}x{monto en centavos}    estado: a aprobado, p pendiente,
 *                                                        r rechazado, d devuelto
 *
 * Crear un cobro devuelve una order pendiente y un link a un host que no existe
 * (HOST_PAGO_FALSO): la prueba lo intercepta. Para simular el pago aprobado, la prueba manda
 * el webhook firmado con el id de la order en estado "a" (ver e2e/apoyo/mercadopago.ts).
 */

export const HOST_PAGO_FALSO = "mercadopago.e2e.invalid";

const LETRA: Record<EstadoPagoInformado, string> = {
  aprobado: "a",
  pendiente: "p",
  rechazado: "r",
  devuelto: "d",
};
const ESTADO_DE_LETRA = Object.fromEntries(
  Object.entries(LETRA).map(([estado, letra]) => [letra, estado]),
) as Record<string, EstadoPagoInformado>;

export function idDeOrderFalsa(
  estado: EstadoPagoInformado,
  pedidoId: string,
  monto: number,
): string {
  return `e2e${LETRA[estado]}${Buffer.from(pedidoId, "utf8").toString("hex")}x${monto}`;
}

/** El mismo cobro en otro estado (p. ej. la order pendiente, aprobada). */
export function conEstado(id: string, estado: EstadoPagoInformado): string {
  return `e2e${LETRA[estado]}${id.slice(4)}`;
}

export function leerOrderFalsa(id: string): PagoInformado | null {
  const m = /^e2e([aprd])([0-9a-f]+)x(\d+)$/.exec(id.toLowerCase());
  if (!m || m[2].length % 2 !== 0) return null;
  return {
    id,
    estado: ESTADO_DE_LETRA[m[1]],
    referenciaExterna: Buffer.from(m[2], "hex").toString("utf8"),
    monto: Number(m[3]),
    moneda: "ARS",
  };
}

export function crearPasarelaFalsa(urlPublica: string): PasarelaMercadoPago {
  return {
    async crearCobro(cobro) {
      const total = cobro.items.reduce((s, i) => s + i.precioUnitario * i.cantidad, 0);
      const id = idDeOrderFalsa("pendiente", cobro.referenciaExterna, total);
      const volver = `${urlPublica}${RUTAS.seguimiento(cobro.tokenSeguimiento)}`;
      const url = new URL(`https://${HOST_PAGO_FALSO}/checkout/${id}`);
      url.searchParams.set("volver", volver);
      return { urlPago: url.toString() };
    },
    async consultarCobro(id) {
      return leerOrderFalsa(id);
    },
  };
}
