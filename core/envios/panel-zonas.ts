import type { Centavos } from "../compartido/dinero";
import type { Reloj } from "../puertos/reloj";
import {
  EMPRESAS_ENVIO,
  esEmpresaEnvio,
  NOMBRES_EMPRESA_ENVIO,
  type EmpresaEnvio,
  type TarifaEnvio,
  type ZonaEnvio,
} from "./tipos";
import { claveProvincia, normalizarEntradaCodigo, PROVINCIAS, rangoDe } from "./zonas";

/*
 * Tabla de zonas de envío desde el panel (solo admin). Una provincia puede estar en dos zonas
 * (gana la de más arriba), pero un mismo código postal no puede estar en dos zonas activas.
 */

export const ZONAS = { maxNombre: 60, maxPlazo: 60, maxCodigos: 500 } as const;

export interface DatosZona {
  nombre: string;
  provincias: string[];
  /** Códigos sueltos ("4000" o el CPA "T4000ABC") o rangos ("4000-4199"). */
  codigosPostales: string[];
  /** Una por empresa que envía a la zona (al menos una). Precio por pedido; 0 es gratis. */
  tarifas: TarifaEnvio[];
  activa: boolean;
}

export interface AdminZonas {
  usuarioId: string;
  email: string;
}

export interface RepositorioPanelZonas {
  /** Todas, activas o no, por orden. */
  listar(): Promise<ZonaEnvio[]>;
  crear(datos: DatosZona & { orden: number }): Promise<ZonaEnvio>;
  actualizar(id: string, cambios: Partial<DatosZona>): Promise<ZonaEnvio>;
  borrar(id: string): Promise<void>;
  ordenar(ids: readonly string[]): Promise<void>;
  /** Cuántos pedidos usaron la zona. */
  pedidosConZona(id: string): Promise<number>;
  registrarCambio(cambio: { detalle: string; admin: AdminZonas; en: Date }): Promise<void>;
}

export interface DependenciasPanelZonas {
  repositorio: RepositorioPanelZonas;
  reloj: Reloj;
}

export type ErrorZona =
  | "no_existe"
  | "falta_nombre"
  | "nombre_largo"
  | "precio_invalido"
  | "plazo_largo"
  | "sin_tarifas"
  | "empresa_invalida"
  | "provincia_invalida"
  | "codigo_invalido"
  | "sin_cobertura"
  | "codigo_en_otra_zona"
  | "tiene_pedidos"
  | "lista_invalida";

/** El código (o rango) de esta zona que ya está en otra zona activa. */
export interface ConflictoZona {
  codigo: string;
  zona: string;
}

type ErrorTarifa = "precio_invalido" | "plazo_largo" | "empresa_invalida";

type Fallo =
  | { ok: false; error: Exclude<ErrorZona, "codigo_en_otra_zona" | ErrorTarifa> }
  /** `empresa`: la tarifa con el problema (sin ella, una empresa que no existe). */
  | { ok: false; error: ErrorTarifa; empresa?: EmpresaEnvio }
  | { ok: false; error: "codigo_en_otra_zona"; conflicto: ConflictoZona };
export type ResultadoZona = { ok: true; zona: ZonaEnvio } | Fallo;
export type ResultadoSimpleZona = { ok: true } | Fallo;

const fallo = (error: Exclude<ErrorZona, "codigo_en_otra_zona" | ErrorTarifa>): Fallo => ({
  ok: false,
  error,
});

/** Tarifas válidas, sin repetir empresa, con el plazo recortado y en el orden de las empresas. */
function validarTarifas(
  tarifas: readonly TarifaEnvio[],
): { ok: true; tarifas: TarifaEnvio[] } | Fallo {
  if (tarifas.length === 0) return fallo("sin_tarifas");
  const porEmpresa = new Map<EmpresaEnvio, TarifaEnvio>();
  for (const t of tarifas) {
    if (!esEmpresaEnvio(t.empresa)) return { ok: false, error: "empresa_invalida" };
    const { empresa } = t;
    if (porEmpresa.has(empresa)) return { ok: false, error: "empresa_invalida", empresa };
    if (!Number.isInteger(t.precio) || t.precio < 0) {
      return { ok: false, error: "precio_invalido", empresa };
    }
    const plazoEstimado = (t.plazoEstimado ?? "").trim();
    if (plazoEstimado.length > ZONAS.maxPlazo) return { ok: false, error: "plazo_largo", empresa };
    porEmpresa.set(empresa, { empresa, precio: t.precio, plazoEstimado });
  }
  return { ok: true, tarifas: EMPRESAS_ENVIO.flatMap((e) => porEmpresa.get(e) ?? []) };
}

/** Nombre oficial de la provincia, o null si no es una de las 24. */
function provinciaOficial(nombre: string): string | null {
  const clave = claveProvincia(nombre);
  return PROVINCIAS.find((p) => claveProvincia(p) === clave) ?? null;
}

/** Datos limpios y validados: provincias oficiales sin repetir, códigos normalizados y ordenados. */
function validar(d: DatosZona): { ok: true; datos: DatosZona } | Fallo {
  const nombre = d.nombre.trim();
  if (!nombre) return fallo("falta_nombre");
  if (nombre.length > ZONAS.maxNombre) return fallo("nombre_largo");
  const t = validarTarifas(d.tarifas ?? []);
  if (!t.ok) return t;

  const provincias = new Set<string>();
  for (const p of d.provincias) {
    const oficial = provinciaOficial(p);
    if (!oficial) return fallo("provincia_invalida");
    provincias.add(oficial);
  }
  const codigos = new Set<string>();
  if (d.codigosPostales.length > ZONAS.maxCodigos) return fallo("codigo_invalido");
  for (const c of d.codigosPostales) {
    const normal = normalizarEntradaCodigo(c);
    if (!normal) return fallo("codigo_invalido");
    codigos.add(normal);
  }
  if (provincias.size === 0 && codigos.size === 0) return fallo("sin_cobertura");
  return {
    ok: true,
    datos: {
      ...d,
      nombre,
      tarifas: t.tarifas,
      provincias: PROVINCIAS.filter((p) => provincias.has(p)),
      codigosPostales: [...codigos].sort(),
    },
  };
}

const seSuperponen = (a: string, b: string) => {
  const [desdeA, hastaA] = rangoDe(a);
  const [desdeB, hastaB] = rangoDe(b);
  return desdeA <= hastaB && desdeB <= hastaA;
};

/** Primer código de la zona que ya está en otra zona activa. Una zona pausada no choca. */
function conflicto(
  zonas: readonly ZonaEnvio[],
  zona: { id?: string; activa: boolean; codigosPostales: string[] },
): ConflictoZona | null {
  if (!zona.activa) return null;
  for (const codigo of zona.codigosPostales) {
    for (const otra of zonas) {
      if (otra.id === zona.id || !otra.activa) continue;
      const choque = otra.codigosPostales.some((c) => {
        const normal = normalizarEntradaCodigo(c);
        return normal !== null && seSuperponen(codigo, normal);
      });
      if (choque) return { codigo, zona: otra.nombre };
    }
  }
  return null;
}

const pesos = (c: Centavos) => `$${(c / 100).toLocaleString("es-AR")}`;

async function registrar(deps: DependenciasPanelZonas, admin: AdminZonas, detalle: string) {
  await deps.repositorio.registrarCambio({
    detalle: `Zonas de envío: ${detalle}`,
    admin,
    en: deps.reloj.ahora(),
  });
}

/** Provincias que no tienen ninguna zona activa (no pueden comprar con envío, salvo por código). */
export function provinciasSinZona(zonas: readonly ZonaEnvio[]): string[] {
  const cubiertas = new Set(
    zonas.filter((z) => z.activa).flatMap((z) => z.provincias.map(claveProvincia)),
  );
  return PROVINCIAS.filter((p) => !cubiertas.has(claveProvincia(p)));
}

export async function listarZonasPanel(
  deps: DependenciasPanelZonas,
): Promise<{ zonas: ZonaEnvio[]; provinciasSinZona: string[] }> {
  const zonas = await deps.repositorio.listar();
  return { zonas, provinciasSinZona: provinciasSinZona(zonas) };
}

export async function crearZona(
  deps: DependenciasPanelZonas,
  datos: DatosZona,
  admin: AdminZonas,
): Promise<ResultadoZona> {
  const v = validar(datos);
  if (!v.ok) return v;
  const zonas = await deps.repositorio.listar();
  const choque = conflicto(zonas, v.datos);
  if (choque) return { ok: false, error: "codigo_en_otra_zona", conflicto: choque };
  const orden = zonas.length ? Math.max(...zonas.map((z) => z.orden)) + 1 : 0;
  const zona = await deps.repositorio.crear({ ...v.datos, orden });
  await registrar(deps, admin, `creó la zona ${zona.nombre}`);
  return { ok: true, zona };
}

function describir(antes: ZonaEnvio, despues: DatosZona): string[] {
  const partes: string[] = [];
  if (antes.nombre !== despues.nombre) partes.push(`nombre "${despues.nombre}"`);
  for (const empresa of EMPRESAS_ENVIO) {
    const nombre = NOMBRES_EMPRESA_ENVIO[empresa];
    const a = antes.tarifas.find((t) => t.empresa === empresa);
    const d = despues.tarifas.find((t) => t.empresa === empresa);
    if (a && !d) partes.push(`sacó ${nombre}`);
    else if (!a && d) partes.push(`sumó ${nombre} (${pesos(d.precio)})`);
    else if (a && d) {
      if (a.precio !== d.precio) partes.push(`${nombre} ${pesos(a.precio)} → ${pesos(d.precio)}`);
      if (a.plazoEstimado !== d.plazoEstimado) partes.push(`plazo de ${nombre}`);
    }
  }
  if (antes.provincias.join() !== despues.provincias.join()) partes.push("provincias");
  if (antes.codigosPostales.join() !== despues.codigosPostales.join()) {
    partes.push("códigos postales");
  }
  if (antes.activa !== despues.activa) partes.push(despues.activa ? "activa" : "pausada");
  return partes;
}

/** Cambia solo lo que se manda, si el resultado es válido y no choca con otra zona activa. */
export async function editarZona(
  deps: DependenciasPanelZonas,
  id: string,
  cambios: Partial<DatosZona>,
  admin: AdminZonas,
): Promise<ResultadoZona> {
  const zonas = await deps.repositorio.listar();
  const antes = zonas.find((z) => z.id === id);
  if (!antes) return fallo("no_existe");
  const v = validar({ ...antes, ...cambios });
  if (!v.ok) return v;
  const choque = conflicto(zonas, { ...v.datos, id });
  if (choque) return { ok: false, error: "codigo_en_otra_zona", conflicto: choque };
  const partes = describir(antes, v.datos);
  if (partes.length === 0) return { ok: true, zona: antes };
  const zona = await deps.repositorio.actualizar(id, v.datos);
  await registrar(deps, admin, `${antes.nombre}: ${partes.join(", ")}`);
  return { ok: true, zona };
}

/** Pausar o reactivar. Una zona pausada no cotiza: sus provincias no pueden comprar con envío. */
export async function cambiarActivaZona(
  deps: DependenciasPanelZonas,
  id: string,
  activa: boolean,
  admin: AdminZonas,
): Promise<ResultadoZona> {
  const zonas = await deps.repositorio.listar();
  const antes = zonas.find((z) => z.id === id);
  if (!antes) return fallo("no_existe");
  if (antes.activa === activa) return { ok: true, zona: antes };
  const choque = conflicto(zonas, { ...antes, activa });
  if (choque) return { ok: false, error: "codigo_en_otra_zona", conflicto: choque };
  const zona = await deps.repositorio.actualizar(id, { activa });
  await registrar(deps, admin, `${activa ? "reactivó" : "pausó"} la zona ${antes.nombre}`);
  return { ok: true, zona };
}

/** Solo si ningún pedido la usó: si no, se pausa (el pedido guarda su zona). */
export async function borrarZona(
  deps: DependenciasPanelZonas,
  id: string,
  admin: AdminZonas,
): Promise<ResultadoSimpleZona> {
  const zona = (await deps.repositorio.listar()).find((z) => z.id === id);
  if (!zona) return fallo("no_existe");
  if ((await deps.repositorio.pedidosConZona(id)) > 0) return fallo("tiene_pedidos");
  await deps.repositorio.borrar(id);
  await registrar(deps, admin, `borró la zona ${zona.nombre}`);
  return { ok: true };
}

/** Recibe todas las zonas en el orden nuevo: ante una provincia repetida, gana la de más arriba. */
export async function ordenarZonas(
  deps: DependenciasPanelZonas,
  ids: readonly string[],
  admin: AdminZonas,
): Promise<ResultadoSimpleZona> {
  const actuales = (await deps.repositorio.listar()).map((z) => z.id);
  const misma =
    ids.length === actuales.length &&
    new Set(ids).size === ids.length &&
    ids.every((id) => actuales.includes(id));
  if (!misma) return fallo("lista_invalida");
  await deps.repositorio.ordenar(ids);
  await registrar(deps, admin, `reordenó ${ids.length} zonas`);
  return { ok: true };
}
