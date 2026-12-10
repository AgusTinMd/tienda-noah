"use server";

import type {
  AdminMailClub,
  DatosEdicion,
  ResultadoEdicion,
} from "@/core/catalogo/panel-mail-club";
import { panelMailClub } from "@/infra/panel-mail-club";
import { usuarioAdmin } from "@/infra/sesion";
import { MENSAJES_MAIL_CLUB } from "../mensajes";
import type {
  DatosEdicionEntrada,
  ErrorEdicionPanel,
  Fallo,
  ResultadoEdicionPanel,
  ResultadoListaEdiciones,
} from "../tipos";

/*
 * Ediciones del mail club (solo admin). Contrato en ../tipos.ts. Cada acción lee el rol de la
 * base: sin sesión de admin devuelve no_autorizado y no toca nada. Las reglas las aplica core.
 */

const fallo = (error: ErrorEdicionPanel): Fallo<ErrorEdicionPanel> => ({
  ok: false,
  error,
  mensaje: MENSAJES_MAIL_CLUB[error],
});

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
/** Un precio: número tal cual, null para "no se vende en ese formato", otra cosa NaN. */
const precio = (v: unknown) => (v === null ? null : typeof v === "number" ? v : NaN);

function limpiar(e: Partial<DatosEdicionEntrada>): Partial<DatosEdicion> {
  const c: Partial<DatosEdicion> = {};
  if (e.mes !== undefined) c.mes = texto(e.mes, 10);
  if (e.tematica !== undefined) c.tematica = texto(e.tematica, 300);
  if (e.textoBanner !== undefined) c.textoBanner = texto(e.textoBanner, 300);
  if (e.precioFisico !== undefined) c.precioFisico = precio(e.precioFisico);
  if (e.precioDigital !== undefined) c.precioDigital = precio(e.precioDigital);
  return c;
}

async function adminActual(): Promise<AdminMailClub | null> {
  const admin = await usuarioAdmin();
  return admin ? { usuarioId: admin.id, email: admin.email } : null;
}

async function conAdmin(
  accion: (admin: AdminMailClub) => Promise<ResultadoEdicion>,
): Promise<ResultadoEdicionPanel> {
  const admin = await adminActual();
  if (!admin) return fallo("no_autorizado");
  const r = await accion(admin);
  return r.ok ? r : fallo(r.error);
}

export async function listarEdiciones(): Promise<ResultadoListaEdiciones> {
  if (!(await adminActual())) return fallo("no_autorizado") as Fallo<"no_autorizado">;
  return { ok: true, ediciones: await panelMailClub.listar() };
}

export async function verEdicion(id: string): Promise<ResultadoEdicionPanel> {
  return conAdmin(() => panelMailClub.ver(texto(id, 100)));
}

export async function crearEdicion(datos: DatosEdicionEntrada): Promise<ResultadoEdicionPanel> {
  return conAdmin((admin) => {
    const d = limpiar(datos ?? {});
    return panelMailClub.crear(
      {
        mes: d.mes ?? "",
        tematica: d.tematica ?? "",
        textoBanner: d.textoBanner ?? "",
        precioFisico: d.precioFisico ?? null,
        precioDigital: d.precioDigital ?? null,
      },
      admin,
    );
  });
}

export async function editarEdicion(
  id: string,
  cambios: Partial<DatosEdicionEntrada>,
): Promise<ResultadoEdicionPanel> {
  return conAdmin((admin) => panelMailClub.editar(texto(id, 100), limpiar(cambios ?? {}), admin));
}

export async function publicarEdicion(id: string): Promise<ResultadoEdicionPanel> {
  return conAdmin((admin) => panelMailClub.publicar(texto(id, 100), true, admin));
}

export async function despublicarEdicion(id: string): Promise<ResultadoEdicionPanel> {
  return conAdmin((admin) => panelMailClub.publicar(texto(id, 100), false, admin));
}
