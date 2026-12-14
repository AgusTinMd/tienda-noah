"use server";

import { arrepentimiento } from "@/infra/arrepentimiento";
import { ipDelCliente } from "@/infra/sesion";
import { fallo, MENSAJES_ARREPENTIMIENTO } from "./mensajes";
import type { DatosArrepentimiento, ResultadoArrepentimiento } from "./tipos";

/*
 * Botón de arrepentimiento (Res. 424/2020). Contrato en ./tipos.ts. No pide sesión.
 */

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * Registra el pedido de arrepentimiento y devuelve el código del trámite. No se rechaza porque
 * el pedido no coincida o hayan pasado los 10 días: eso lo evalúa Noah.
 */
export async function solicitarArrepentimiento(
  datos: DatosArrepentimiento,
): Promise<ResultadoArrepentimiento> {
  const d = (datos ?? {}) as unknown as Record<string, unknown>;
  // Se corta un poco por encima del máximo: core decide si es demasiado largo.
  const r = await arrepentimiento.solicitar(
    {
      numeroPedido: texto(d.numeroPedido, 21),
      email: texto(d.email, 255),
      nombre: texto(d.nombre, 121),
      motivo: texto(d.motivo, 1001),
    },
    await ipDelCliente(),
  );
  if (r.ok) return { ok: true, codigo: r.codigo };
  if (r.error === "datos_invalidos") {
    return {
      ok: false,
      error: r.error,
      campo: r.campo,
      mensaje: MENSAJES_ARREPENTIMIENTO[r.campo],
    };
  }
  return fallo("demasiados_intentos");
}
