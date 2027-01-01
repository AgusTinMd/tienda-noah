"use server";

import { updateTag } from "next/cache";
import { ETIQUETA_DATOS_LEGALES } from "@/infra/etiquetas-cache";
import { panelDatosLegales } from "@/infra/legales";
import { usuarioAdmin } from "@/infra/sesion";
import { MENSAJES_DATOS_LEGALES } from "../mensajes";
import type {
  EntradaDatosLegales,
  ErrorDatosLegalesPanel,
  Fallo,
  ResultadoGuardarDatosLegales,
  ResultadoVerDatosLegales,
} from "../tipos";

/*
 * Datos de las páginas legales (solo admin). Contrato en ../tipos.ts. Cada acción lee el rol de
 * la base: sin sesión de admin devuelve no_autorizado y no toca nada. Las reglas las aplica core.
 */

const fallo = (error: ErrorDatosLegalesPanel): Fallo<ErrorDatosLegalesPanel> => ({
  ok: false,
  error,
  mensaje: MENSAJES_DATOS_LEGALES[error],
});

export async function verDatosLegalesPanel(): Promise<ResultadoVerDatosLegales> {
  if (!(await usuarioAdmin())) return fallo("no_autorizado") as Fallo<"no_autorizado">;
  return { ok: true, ...(await panelDatosLegales.ver()) };
}

export async function guardarDatosLegalesPanel(
  entrada: EntradaDatosLegales,
): Promise<ResultadoGuardarDatosLegales> {
  const admin = await usuarioAdmin();
  if (!admin) return fallo("no_autorizado");
  const r = await panelDatosLegales.guardar(entrada, { usuarioId: admin.id, email: admin.email });
  if (!r.ok) return { ...fallo(r.error), campo: r.campo };
  // Las páginas legales están cacheadas: la próxima visita lee lo nuevo.
  if (!r.sinCambios) updateTag(ETIQUETA_DATOS_LEGALES);
  return { ok: true, ...r.vista, ...(r.sinCambios ? { sinCambios: true } : {}) };
}
