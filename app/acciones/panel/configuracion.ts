"use server";

import { updateTag } from "next/cache";
import type { CambiosConfiguracion } from "@/core/configuracion/tipos";
import { ETIQUETA_MAIL_CLUB } from "@/infra/etiquetas-cache";
import { panelConfiguracion } from "@/infra/panel-configuracion";
import { usuarioAdmin } from "@/infra/sesion";
import { MENSAJES_CONFIGURACION } from "../mensajes";
import type {
  CambiosConfiguracionEntrada,
  CampoConfiguracion,
  FalloConfiguracion,
  ErrorConfiguracionPanel,
  Fallo,
  ResultadoGuardarConfiguracion,
  ResultadoVerConfiguracion,
} from "../tipos";

/*
 * Configuración de la tienda (solo admin). Contrato en ../tipos.ts. Cada acción lee el rol de la
 * base: sin sesión de admin devuelve no_autorizado y no toca nada. Las reglas las aplica core.
 */

const fallo = (error: ErrorConfiguracionPanel): Fallo<ErrorConfiguracionPanel> => ({
  ok: false,
  error,
  mensaje: MENSAJES_CONFIGURACION[error],
});

const falloEnCampo = (
  error: ErrorConfiguracionPanel,
  campo: CampoConfiguracion,
): FalloConfiguracion => ({ ...fallo(error), campo });

const TEXTOS = ["alias", "cbu", "titular", "banco", "emailAvisos", "telefonoAvisos"] as const;
const NUMEROS = ["umbralStockBajo", "diaCorteMailClub"] as const;
const INTERRUPTORES = ["avisosWhatsapp"] as const;

/** Solo los campos conocidos; un texto se corta a 200, un número que no es número queda NaN. */
function limpiar(entrada: CambiosConfiguracionEntrada): CambiosConfiguracion {
  const e = (entrada ?? {}) as Record<string, unknown>;
  const c: CambiosConfiguracion = {};
  for (const k of TEXTOS) if (typeof e[k] === "string") c[k] = (e[k] as string).slice(0, 200);
  for (const k of NUMEROS) {
    if (e[k] !== undefined) c[k] = typeof e[k] === "number" ? (e[k] as number) : NaN;
  }
  for (const k of INTERRUPTORES) if (typeof e[k] === "boolean") c[k] = e[k] as boolean;
  return c;
}

export async function verConfiguracionPanel(): Promise<ResultadoVerConfiguracion> {
  const admin = await usuarioAdmin();
  if (!admin) return fallo("no_autorizado") as Fallo<"no_autorizado">;
  return { ok: true, ...(await panelConfiguracion.ver(admin.id)) };
}

export async function guardarConfiguracionPanel(
  cambios: CambiosConfiguracionEntrada,
): Promise<ResultadoGuardarConfiguracion> {
  const admin = await usuarioAdmin();
  if (!admin) return fallo("no_autorizado");
  const r = await panelConfiguracion.guardar(limpiar(cambios), {
    usuarioId: admin.id,
    email: admin.email,
  });
  if (!r.ok) return falloEnCampo(r.error, r.campo);
  // El día de corte decide qué edición del mail club muestra la portada (cacheada).
  if (cambios?.diaCorteMailClub !== undefined) updateTag(ETIQUETA_MAIL_CLUB);
  return { ok: true, configuracion: r.configuracion };
}
