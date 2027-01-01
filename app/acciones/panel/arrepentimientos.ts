"use server";

import type { EstadoArrepentimiento } from "@/core/arrepentimiento/panel";
import { panelArrepentimientos } from "@/infra/arrepentimiento";
import { usuarioAdmin } from "@/infra/sesion";
import { MENSAJES_PANEL_ARREPENTIMIENTO } from "../mensajes";
import type {
  ErrorArrepentimientoPanel,
  FiltroArrepentimientosPanel,
  ResultadoArrepentimientoPanel,
  ResultadoListaArrepentimientos,
} from "../tipos";

/*
 * Solicitudes del botón de arrepentimiento en el panel (solo admin). Contrato en ../tipos.ts.
 * Cada acción lee el rol de la base (`usuarioAdmin`): sin sesión de admin no toca nada.
 */

const fallo = <E extends ErrorArrepentimientoPanel>(error: E) => ({
  ok: false as const,
  error,
  mensaje: MENSAJES_PANEL_ARREPENTIMIENTO[error],
});

const ESTADOS: readonly EstadoArrepentimiento[] = [
  "pendiente",
  "en_curso",
  "resuelta",
  "rechazada",
];
const id = (v: unknown) => (typeof v === "string" ? v.slice(0, 100) : "");
const numero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

export async function listarArrepentimientos(
  filtro: FiltroArrepentimientosPanel = {},
): Promise<ResultadoListaArrepentimientos> {
  if (!(await usuarioAdmin())) return fallo("no_autorizado");
  const f = filtro ?? {};
  const lista = await panelArrepentimientos.listar({
    estado: ESTADOS.find((e) => e === f.estado) ?? null,
    pagina: numero(f.pagina),
    porPagina: numero(f.porPagina),
  });
  return { ok: true, lista };
}

export async function verArrepentimiento(
  solicitudId: string,
): Promise<ResultadoArrepentimientoPanel> {
  if (!(await usuarioAdmin())) return fallo("no_autorizado");
  const solicitud = await panelArrepentimientos.detalle(id(solicitudId));
  return solicitud ? { ok: true, solicitud } : fallo("no_existe");
}

export async function cambiarEstadoArrepentimiento(
  solicitudId: string,
  estado: EstadoArrepentimiento,
  nota: string,
): Promise<ResultadoArrepentimientoPanel> {
  const admin = await usuarioAdmin();
  if (!admin) return fallo("no_autorizado");
  const r = await panelArrepentimientos.cambiarEstado(
    id(solicitudId),
    // Se corta por encima del máximo: core decide si es demasiado larga.
    { estado, nota: typeof nota === "string" ? nota.slice(0, 2001) : "" },
    { usuarioId: admin.id, email: admin.email },
  );
  if (!r.ok) return fallo(r.error);
  const solicitud = await panelArrepentimientos.detalle(id(solicitudId));
  return solicitud ? { ok: true, solicitud } : fallo("no_existe");
}
