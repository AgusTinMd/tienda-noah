import { estaPago } from "../pedidos/estados";
import type { Pedido } from "../pedidos/tipos";
import type { Formato } from "../catalogo/tipos";
import type { TipoAviso, TipoEmailPedido } from "./tipos";

export const EMAILS = {
  /** Intentos antes de dar un email por perdido (el cron reintenta cada 15 minutos). */
  maxIntentos: 5,
  /** Un reclamo más viejo que esto se da por abandonado (el proceso que mandaba se cortó). */
  reclamoMs: 10 * 60 * 1000,
  /** Cuántos pendientes reintenta cada corrida del cron. */
  porCorrida: 50,
} as const;

/**
 * Si el email todavía tiene sentido con el estado actual del pedido. Se chequea justo antes de
 * mandarlo, porque un reintento puede salir más tarde: por ejemplo, no se recuerda una
 * transferencia que ya tiene comprobante ni se manda "recibimos tu pedido" si ya se pagó.
 */
export function emailCorresponde(tipo: TipoEmailPedido | TipoAviso, pedido: Pedido): boolean {
  switch (tipo) {
    case "aviso_pedido_pagado":
      return estaPago(pedido.estado);
    case "aviso_comprobante":
      return pedido.estado === "en_revision" || estaPago(pedido.estado);
    case "aviso_pago_revisar":
      return pedido.requiereRevision;
    case "aviso_stock_bajo":
      return true;
    case "pago_no_confirmado":
      return (
        pedido.estado === "pendiente_pago" &&
        pedido.medioPago === "transferencia" &&
        pedido.rechazosComprobante > 0
      );
    case "pedido_recibido":
      return pedido.estado === "pendiente_pago";
    case "recordatorio_transferencia":
      return pedido.estado === "pendiente_pago" && pedido.medioPago === "transferencia";
    case "comprobante_recibido":
      return pedido.estado === "en_revision" || estaPago(pedido.estado);
    case "pago_confirmado":
      return estaPago(pedido.estado);
    case "pedido_cancelado":
      return pedido.estado === "cancelado";
    case "pedido_despachado":
      return (
        (pedido.estado === "despachado" || pedido.estado === "entregado") &&
        pedido.numeroSeguimiento !== null
      );
  }
}

/**
 * Ronda del email para el pedido tal como está: los de comprobante se repiten una vez por cada
 * comprobante rechazado; el resto sale una sola vez (ronda 0).
 */
export function rondaDelEmail(tipo: TipoEmailPedido | TipoAviso, pedido: Pedido): number {
  return tipo === "comprobante_recibido" ||
    tipo === "pago_no_confirmado" ||
    tipo === "aviso_comprobante"
    ? pedido.rechazosComprobante
    : 0;
}

export interface StockProducto {
  productoId: string;
  nombre: string;
  /** Null: sin límite. */
  stock: number | null;
}

/**
 * Productos que este pedido hizo llegar al umbral de stock bajo: hoy están en el umbral o menos,
 * y antes de reservar (stock + unidades físicas del pedido) estaban arriba. Así no se avisa en
 * cada pedido de un producto que ya estaba bajo.
 */
export function cruzaronElUmbral(
  items: readonly { productoId: string; formato: Formato; cantidad: number }[],
  stockActual: readonly StockProducto[],
  umbral: number,
): { nombre: string; stock: number }[] {
  const pedidas = new Map<string, number>();
  for (const i of items) {
    if (i.formato === "fisico")
      pedidas.set(i.productoId, (pedidas.get(i.productoId) ?? 0) + i.cantidad);
  }
  return stockActual
    .filter((p) => p.stock !== null && pedidas.has(p.productoId))
    .filter((p) => p.stock! <= umbral && p.stock! + pedidas.get(p.productoId)! > umbral)
    .map((p) => ({ nombre: p.nombre, stock: p.stock! }));
}

/** Productos físicos del pedido que hoy están en el umbral o menos. */
export function enStockBajo(
  items: readonly { productoId: string; formato: Formato }[],
  stockActual: readonly StockProducto[],
  umbral: number,
): { nombre: string; stock: number }[] {
  const fisicos = new Set(items.filter((i) => i.formato === "fisico").map((i) => i.productoId));
  return stockActual
    .filter((p) => p.stock !== null && fisicos.has(p.productoId) && p.stock <= umbral)
    .map((p) => ({ nombre: p.nombre, stock: p.stock! }));
}
