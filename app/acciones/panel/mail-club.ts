"use server";

import { updateTag } from "next/cache";
import type {
  AdminMailClub,
  CampoEdicion,
  DatosEdicion,
  ResultadoEdicion,
} from "@/core/catalogo/panel-mail-club";
import { ETIQUETA_MAIL_CLUB } from "@/infra/etiquetas-cache";
import { panelMailClub } from "@/infra/panel-mail-club";
import { usuarioAdmin } from "@/infra/sesion";
import { MENSAJES_MAIL_CLUB } from "../mensajes";
import type {
  DatosEdicionEntrada,
  ErrorEdicionPanel,
  Fallo,
  FalloEdicionPanel,
  ResultadoArchivoMailClub,
  ResultadoBannerMailClub,
  ResultadoEdicionPanel,
  ResultadoListaEdiciones,
} from "../tipos";

/*
 * Ediciones del mail club (solo admin). Contrato en ../tipos.ts. Cada acción lee el rol de la
 * base: sin sesión de admin devuelve no_autorizado y no toca nada. Las reglas las aplica core.
 */

const fallo = (error: ErrorEdicionPanel, campo?: CampoEdicion): FalloEdicionPanel => ({
  ok: false,
  error,
  mensaje: MENSAJES_MAIL_CLUB[error],
  ...(campo ? { campo } : {}),
});

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
/** Un precio: número tal cual, null para "no se vende en ese formato", otra cosa NaN. */
const precio = (v: unknown) => (v === null ? null : typeof v === "number" ? v : NaN);

function limpiar(e: Partial<DatosEdicionEntrada>): Partial<DatosEdicion> {
  const c: Partial<DatosEdicion> = {};
  if (e.mes !== undefined) c.mes = texto(e.mes, 10);
  if (e.tematica !== undefined) c.tematica = texto(e.tematica, 300);
  if (e.textoBanner !== undefined) c.textoBanner = texto(e.textoBanner, 300);
  if (e.precioPapel !== undefined) c.precioPapel = precio(e.precioPapel);
  if (e.precioDigital !== undefined) c.precioDigital = precio(e.precioDigital);
  if (e.publicada !== undefined) c.publicada = e.publicada === true;
  if (e.rutaBanner !== undefined) c.rutaBanner = texto(e.rutaBanner, 200);
  return c;
}

async function adminActual(): Promise<AdminMailClub | null> {
  const admin = await usuarioAdmin();
  return admin ? { usuarioId: admin.id, email: admin.email } : null;
}

/**
 * Corre la acción como admin. Si cambia algo y sale bien, renueva lo que la tienda tiene
 * cacheado del mail club (el banner de la portada).
 */
async function conAdmin(
  accion: (admin: AdminMailClub) => Promise<ResultadoEdicion>,
  cambia = true,
): Promise<ResultadoEdicionPanel> {
  const admin = await adminActual();
  if (!admin) return fallo("no_autorizado");
  const r = await accion(admin);
  if (r.ok && cambia) updateTag(ETIQUETA_MAIL_CLUB);
  return r.ok ? r : fallo(r.error, r.campo);
}

export async function listarEdiciones(): Promise<ResultadoListaEdiciones> {
  if (!(await adminActual())) return fallo("no_autorizado") as Fallo<"no_autorizado">;
  return { ok: true, ediciones: await panelMailClub.listar() };
}

export async function verEdicion(id: string): Promise<ResultadoEdicionPanel> {
  return conAdmin(() => panelMailClub.ver(texto(id, 100)), false);
}

export async function crearEdicion(datos: DatosEdicionEntrada): Promise<ResultadoEdicionPanel> {
  return conAdmin((admin) => {
    const d = limpiar(datos ?? {});
    return panelMailClub.crear(
      {
        mes: d.mes ?? "",
        tematica: d.tematica ?? "",
        textoBanner: d.textoBanner ?? "",
        precioPapel: d.precioPapel ?? null,
        precioDigital: d.precioDigital ?? null,
        publicada: d.publicada,
        rutaBanner: d.rutaBanner,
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

/**
 * Paso 1 del banner: URL firmada para subir la imagen. Después, PUT del archivo a `urlSubida` y
 * `rutaBanner: ruta` al crear o editar la edición, que lo valida.
 */
export async function prepararBannerMailClub(): Promise<ResultadoBannerMailClub> {
  if (!(await adminActual())) return fallo("no_autorizado");
  const r = await panelMailClub.prepararBanner();
  return r.ok ? r : fallo(r.error, r.campo);
}

/**
 * Archivo digital de la edición, en tres pasos como el de los productos (PNG, JPG, WebP, PDF o
 * ZIP de hasta 50 MB, al bucket privado):
 * 1. prepararArchivoMailClub(id, nombre) → { ruta, urlSubida }.
 * 2. PUT del archivo a `urlSubida`.
 * 3. confirmarArchivoMailClub(id, ruta, nombre): lo valida por el contenido y lo suma.
 */
export async function prepararArchivoMailClub(
  id: string,
  nombre: string,
): Promise<ResultadoArchivoMailClub> {
  if (!(await adminActual())) return fallo("no_autorizado");
  const r = await panelMailClub.prepararArchivo(texto(id, 100), texto(nombre, 200));
  return r.ok ? r : fallo(r.error, r.campo);
}

export async function confirmarArchivoMailClub(
  id: string,
  ruta: string,
  nombre: string,
): Promise<ResultadoEdicionPanel> {
  return conAdmin((admin) =>
    panelMailClub.confirmarArchivo(texto(id, 100), texto(ruta, 400), texto(nombre, 200), admin),
  );
}

/** Quita un archivo que nadie compró todavía (si ya está en un pedido, archivo_en_pedidos). */
export async function quitarArchivoMailClub(
  id: string,
  archivoId: string,
): Promise<ResultadoEdicionPanel> {
  return conAdmin((admin) =>
    panelMailClub.quitarArchivo(texto(id, 100), texto(archivoId, 100), admin),
  );
}
