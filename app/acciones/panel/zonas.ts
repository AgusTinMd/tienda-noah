"use server";

import type {
  AdminZonas,
  DatosZona,
  ResultadoSimpleZona,
  ResultadoZona,
} from "@/core/envios/panel-zonas";
import type { TarifaEnvio } from "@/core/envios/tipos";
import { panelZonas } from "@/infra/panel-zonas";
import { usuarioAdmin } from "@/infra/sesion";
import { MENSAJES_ZONAS } from "../mensajes";
import type {
  DatosZonaEntrada,
  ErrorZonaPanel,
  FalloZona,
  ResultadoAccionZona,
  ResultadoListaZonas,
  ResultadoZonaPanel,
} from "../tipos";

/*
 * Zonas de envío (solo admin). Contrato en ../tipos.ts. Cada acción lee el rol de la base: sin
 * sesión de admin devuelve no_autorizado y no toca nada. Las reglas las aplica core.
 */

function fallo(
  r: Exclude<ResultadoZona, { ok: true }> | { ok: false; error: "no_autorizado" },
): FalloZona {
  if (r.error === "codigo_en_otra_zona" && "conflicto" in r) {
    return {
      ok: false,
      error: r.error,
      conflicto: r.conflicto,
      mensaje: `El código postal ${r.conflicto.codigo} ya está en la zona ${r.conflicto.zona}. Sacalo de una de las dos.`,
    };
  }
  return {
    ok: false,
    error: r.error as ErrorZonaPanel,
    mensaje: MENSAJES_ZONAS[r.error as Exclude<ErrorZonaPanel, "codigo_en_otra_zona">],
    ...("empresa" in r && r.empresa ? { empresa: r.empresa } : {}),
  };
}

const NO_AUTORIZADO = { ok: false as const, error: "no_autorizado" as const };
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const textos = (v: unknown, max: number) =>
  Array.isArray(v)
    ? v
        .filter((x): x is string => typeof x === "string")
        .slice(0, 500)
        .map((x) => x.slice(0, max))
    : [];
const numero = (v: unknown) => (typeof v === "number" ? v : NaN);

/** Cada tarifa con sus tres campos; core valida la empresa, el precio y el plazo. */
const tarifas = (v: unknown): TarifaEnvio[] =>
  Array.isArray(v)
    ? v.slice(0, 10).map((t) => {
        const o = (t && typeof t === "object" ? t : {}) as Record<string, unknown>;
        return {
          empresa: texto(o.empresa, 40) as TarifaEnvio["empresa"],
          precio: numero(o.precio),
          plazoEstimado: texto(o.plazoEstimado, 100),
        };
      })
    : [];

function limpiar(e: Partial<DatosZonaEntrada>): Partial<DatosZona> {
  const c: Partial<DatosZona> = {};
  if (e.nombre !== undefined) c.nombre = texto(e.nombre, 100);
  if (e.provincias !== undefined) c.provincias = textos(e.provincias, 60);
  if (e.codigosPostales !== undefined) c.codigosPostales = textos(e.codigosPostales, 30);
  if (e.tarifas !== undefined) c.tarifas = tarifas(e.tarifas);
  if (e.activa !== undefined) c.activa = e.activa === true;
  return c;
}

async function adminActual(): Promise<AdminZonas | null> {
  const admin = await usuarioAdmin();
  return admin ? { usuarioId: admin.id, email: admin.email } : null;
}

async function conAdmin<R extends ResultadoZona | ResultadoSimpleZona>(
  accion: (admin: AdminZonas) => Promise<R>,
) {
  const admin = await adminActual();
  if (!admin) return fallo(NO_AUTORIZADO);
  const r = await accion(admin);
  return r.ok ? (r as Extract<R, { ok: true }>) : fallo(r);
}

export async function listarZonas(): Promise<ResultadoListaZonas> {
  if (!(await adminActual())) return fallo(NO_AUTORIZADO) as ResultadoListaZonas;
  return { ok: true, ...(await panelZonas.listar()) };
}

export async function crearZona(datos: DatosZonaEntrada): Promise<ResultadoZonaPanel> {
  return conAdmin((admin) => {
    const d = limpiar(datos ?? {});
    return panelZonas.crear(
      {
        nombre: d.nombre ?? "",
        provincias: d.provincias ?? [],
        codigosPostales: d.codigosPostales ?? [],
        tarifas: d.tarifas ?? [],
        activa: datos?.activa === undefined ? true : d.activa!,
      },
      admin,
    );
  });
}

export async function editarZona(
  id: string,
  cambios: Partial<DatosZonaEntrada>,
): Promise<ResultadoZonaPanel> {
  return conAdmin((admin) => panelZonas.editar(texto(id, 100), limpiar(cambios ?? {}), admin));
}

export async function activarZona(id: string): Promise<ResultadoZonaPanel> {
  return conAdmin((admin) => panelZonas.cambiarActiva(texto(id, 100), true, admin));
}

export async function pausarZona(id: string): Promise<ResultadoZonaPanel> {
  return conAdmin((admin) => panelZonas.cambiarActiva(texto(id, 100), false, admin));
}

export async function borrarZona(id: string): Promise<ResultadoAccionZona> {
  return conAdmin((admin) => panelZonas.borrar(texto(id, 100), admin));
}

export async function ordenarZonas(ids: string[]): Promise<ResultadoAccionZona> {
  return conAdmin(async (admin) => {
    if (!Array.isArray(ids) || !ids.every((x) => typeof x === "string")) {
      return { ok: false as const, error: "lista_invalida" as const };
    }
    return panelZonas.ordenar(
      ids.map((x) => texto(x, 100)),
      admin,
    );
  });
}
