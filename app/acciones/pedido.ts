"use server";

import { cliente } from "@/cliente";
import { numeroLegible } from "@/core/pedidos/numero";
import { checkout } from "@/infra/checkout";
import { transferencia } from "@/infra/transferencia";
import { fallo } from "./mensajes";
import type {
  ResultadoConfirmarComprobante,
  ResultadoPrepararComprobante,
  ResultadoVerPedido,
  ResultadoVerTransferencia,
} from "./tipos";

/*
 * Pedido por token (link de seguimiento, vuelta de Mercado Pago y transferencia).
 * Contrato en ./tipos.ts. Solo hace falta el token: no hay que tener cuenta.
 */

const textoToken = (token: unknown) => (typeof token === "string" ? token.trim() : "");

/** Seguimiento del pedido (también la vuelta de Mercado Pago). */
export async function verPedido(token: string): Promise<ResultadoVerPedido> {
  const t = textoToken(token);
  const pedido = t ? await checkout.verPedido(t) : null;
  return pedido ? { ok: true, pedido } : fallo("no_existe", "pedido_no_existe");
}

/** Alias, CBU, titular, total y vencimiento de la reserva de 48 h. */
export async function verTransferencia(token: string): Promise<ResultadoVerTransferencia> {
  const t = textoToken(token);
  if (!t) return fallo("no_existe", "pedido_no_existe");
  const r = await transferencia.ver(t);
  if (r.ok) {
    const { numero, ...resto } = r.transferencia;
    return { ok: true, transferencia: { ...resto, numero: numeroParaMostrar(numero) } };
  }
  if (r.error === "no_existe") return fallo("no_existe", "pedido_no_existe");
  if (r.error === "transicion_invalida") return fallo("no_corresponde");
  return fallo("sin_datos_bancarios");
}

/** Paso 1 del comprobante: URL firmada para subir el archivo directo a Storage. */
export async function prepararComprobante(token: string): Promise<ResultadoPrepararComprobante> {
  const t = textoToken(token);
  if (!t) return fallo("no_existe", "pedido_no_existe");
  const r = await transferencia.prepararComprobante(t);
  if (r.ok) return r;
  if (r.error === "no_existe") return fallo("no_existe", "pedido_no_existe");
  if (r.error === "transicion_invalida") return fallo("no_corresponde");
  return fallo("vencido");
}

/** Paso 3 del comprobante: valida el archivo subido y pasa el pedido a en_revision. */
export async function confirmarComprobante(
  token: string,
  ruta: string,
): Promise<ResultadoConfirmarComprobante> {
  const t = textoToken(token);
  if (!t) return fallo("no_existe", "pedido_no_existe");
  if (typeof ruta !== "string" || !ruta) return fallo("ruta_invalida");
  const r = await transferencia.confirmarComprobante(t, ruta);
  if (r.ok) return { ok: true, estado: r.pedido.estado };
  switch (r.error) {
    case "no_existe":
      return fallo("no_existe", "pedido_no_existe");
    case "transicion_invalida":
      return fallo("no_corresponde");
    case "vencido":
    case "comprobante_invalido":
    case "sin_archivo":
    case "ruta_invalida":
      return fallo(r.error);
    default:
      return fallo("conflicto");
  }
}

function numeroParaMostrar(numero: number): string {
  return numeroLegible(cliente.prefijoPedido, numero);
}
