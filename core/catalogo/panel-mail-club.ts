import type { Centavos } from "../compartido/dinero";
import { sumarMeses, type Mes } from "../compartido/fechas";
import type { Reloj } from "../puertos/reloj";
import { mesDeEntrega } from "./mail-club";
import type { ConfiguracionCatalogo } from "./puertos";

/*
 * Ediciones del mail club desde el panel (solo admin). Cada edición es un producto de tipo
 * mail_club con su carta del mes: se vende desde el día después del corte del mes anterior
 * hasta el día de corte (ConfigTienda, 20 por defecto). Pueden estar publicadas varias a la vez;
 * se vende solo la que le toca por fecha. El banner de portada queda para otra tarea.
 */

export const MAIL_CLUB = { maxTematica: 120, maxTextoBanner: 200 } as const;

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** "enero 2027". */
export function nombreDelMes(mes: Mes): string {
  const [anio, numero] = mes.split("-").map(Number);
  return `${MESES[numero - 1]} ${anio}`;
}

/** A la venta: se puede comprar hoy. Publicada: lista para un mes que todavía no abrió. */
export type EstadoEdicion = "a_la_venta" | "publicada" | "oculta" | "cerrada";

/** Fechas (AAAA-MM-DD, hora argentina) en que se vende la carta de ese mes. */
export function periodoDeVenta(mes: Mes, diaCorte: number): { desde: string; hasta: string } {
  const anterior = sumarMeses(mes, -1);
  const [anio, numero] = anterior.split("-").map(Number);
  // El día después del corte del mes anterior (Date.UTC corrige si se pasa del fin de mes).
  const desde = new Date(Date.UTC(anio, numero - 1, diaCorte + 1));
  const dia = (n: number) => String(n).padStart(2, "0");
  return {
    desde: `${desde.getUTCFullYear()}-${dia(desde.getUTCMonth() + 1)}-${dia(desde.getUTCDate())}`,
    hasta: `${mes}-${dia(diaCorte)}`,
  };
}

export function estadoEdicion(
  e: { mes: Mes; activa: boolean; visible: boolean },
  ahora: Date,
  diaCorte: number,
): EstadoEdicion {
  const vigente = mesDeEntrega(ahora, diaCorte);
  if (e.mes < vigente) return "cerrada";
  if (!e.activa || !e.visible) return "oculta";
  return e.mes === vigente ? "a_la_venta" : "publicada";
}

/** Una edición tal como la guarda la base. */
export interface EdicionGuardada {
  /** Id del producto. */
  id: string;
  slug: string;
  nombre: string;
  mes: Mes;
  tematica: string;
  textoBanner: string;
  imagenBanner: string | null;
  activa: boolean;
  visible: boolean;
  precioFisico: Centavos | null;
  precioDigital: Centavos | null;
  /** Archivos cargados del formato digital (sin archivo, el digital no se vende). */
  archivosDigitales: number;
  /** Unidades en pedidos pagados (pagado, despachado o entregado). */
  vendidas: number;
  /** Pedidos de cualquier estado con esta edición. */
  enPedidos: number;
}

export interface EdicionPanel extends EdicionGuardada {
  estado: EstadoEdicion;
  periodo: { desde: string; hasta: string };
}

export interface DatosEdicion {
  mes: Mes;
  /** Vacía si es sorpresa. */
  tematica: string;
  textoBanner: string;
  /** Precio en papel; null si no se vende en papel. */
  precioFisico: Centavos | null;
  /** Precio digital; null si no se vende digital. */
  precioDigital: Centavos | null;
}

export interface AdminMailClub {
  usuarioId: string;
  email: string;
}

export interface RepositorioPanelMailClub {
  /** Todas las ediciones. */
  listar(): Promise<EdicionGuardada[]>;
  obtener(id: string): Promise<EdicionGuardada | null>;
  /** Crea el producto mail_club (visible, papel sin límite de stock) con su edición, no publicada. */
  crear(datos: DatosEdicion & { nombre: string; slug: string }): Promise<EdicionGuardada>;
  actualizar(
    id: string,
    cambios: Partial<DatosEdicion & { nombre: string; slug: string; activa: boolean }>,
  ): Promise<EdicionGuardada>;
  registrarCambio(cambio: { detalle: string; admin: AdminMailClub; en: Date }): Promise<void>;
}

export interface DependenciasPanelMailClub {
  repositorio: RepositorioPanelMailClub;
  configuracion: ConfiguracionCatalogo;
  reloj: Reloj;
}

export type ErrorEdicion =
  | "no_existe"
  | "mes_invalido"
  | "mes_repetido"
  | "mes_cerrado"
  | "edicion_cerrada"
  | "tematica_larga"
  | "texto_banner_largo"
  | "precio_invalido"
  | "sin_formatos"
  | "tiene_pedidos";

export type ResultadoEdicion =
  { ok: true; edicion: EdicionPanel } | { ok: false; error: ErrorEdicion };

const fallo = (error: ErrorEdicion) => ({ ok: false as const, error });

const mesValido = (mes: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(mes);
const precioValido = (p: Centavos | null) => p === null || (Number.isInteger(p) && p > 0);
const pesos = (c: Centavos | null) =>
  c === null ? "sin" : `$${(c / 100).toLocaleString("es-AR")}`;

function validar(d: DatosEdicion): ErrorEdicion | null {
  if (!mesValido(d.mes)) return "mes_invalido";
  if (d.tematica.length > MAIL_CLUB.maxTematica) return "tematica_larga";
  if (d.textoBanner.length > MAIL_CLUB.maxTextoBanner) return "texto_banner_largo";
  if (!precioValido(d.precioFisico) || !precioValido(d.precioDigital)) return "precio_invalido";
  if (d.precioFisico === null && d.precioDigital === null) return "sin_formatos";
  return null;
}

const identidad = (mes: Mes) => ({
  nombre: `Mail club de ${nombreDelMes(mes)}`,
  slug: `mail-club-${mes}`,
});

async function vista(deps: DependenciasPanelMailClub, e: EdicionGuardada): Promise<EdicionPanel> {
  const diaCorte = await deps.configuracion.diaCorteMailClub();
  return {
    ...e,
    estado: estadoEdicion(e, deps.reloj.ahora(), diaCorte),
    periodo: periodoDeVenta(e.mes, diaCorte),
  };
}

async function registrar(deps: DependenciasPanelMailClub, admin: AdminMailClub, detalle: string) {
  await deps.repositorio.registrarCambio({
    detalle: `Mail club: ${detalle}`,
    admin,
    en: deps.reloj.ahora(),
  });
}

/** De la más nueva a la más vieja. */
export async function listarEdiciones(deps: DependenciasPanelMailClub): Promise<EdicionPanel[]> {
  const ediciones = (await deps.repositorio.listar()).sort((a, b) => b.mes.localeCompare(a.mes));
  return Promise.all(ediciones.map((e) => vista(deps, e)));
}

export async function verEdicion(
  deps: DependenciasPanelMailClub,
  id: string,
): Promise<ResultadoEdicion> {
  const e = await deps.repositorio.obtener(id);
  return e ? { ok: true, edicion: await vista(deps, e) } : fallo("no_existe");
}

/** El mes ya cerró si su carta ya no se puede vender (es anterior al mes de entrega de hoy). */
async function mesCerrado(deps: DependenciasPanelMailClub, mes: Mes) {
  const diaCorte = await deps.configuracion.diaCorteMailClub();
  return mes < mesDeEntrega(deps.reloj.ahora(), diaCorte);
}

const limpiar = (d: DatosEdicion): DatosEdicion => ({
  ...d,
  tematica: d.tematica.trim(),
  textoBanner: d.textoBanner.trim(),
});

/** Crea la edición sin publicar (oculta). Una por mes, y no de un mes que ya cerró. */
export async function crearEdicion(
  deps: DependenciasPanelMailClub,
  datos: DatosEdicion,
  admin: AdminMailClub,
): Promise<ResultadoEdicion> {
  const d = limpiar(datos);
  const problema = validar(d);
  if (problema) return fallo(problema);
  if (await mesCerrado(deps, d.mes)) return fallo("mes_cerrado");
  if ((await deps.repositorio.listar()).some((e) => e.mes === d.mes)) return fallo("mes_repetido");
  const e = await deps.repositorio.crear({ ...d, ...identidad(d.mes) });
  await registrar(deps, admin, `creó la edición de ${nombreDelMes(d.mes)}`);
  return { ok: true, edicion: await vista(deps, e) };
}

/**
 * Cambia solo lo que se manda. El mes se puede cambiar si la edición no tiene pedidos y el mes
 * nuevo está libre y no cerró (cambian también el nombre y el slug). Con pedidos no se quita un
 * formato. Una cerrada no se edita.
 */
export async function editarEdicion(
  deps: DependenciasPanelMailClub,
  id: string,
  cambios: Partial<DatosEdicion>,
  admin: AdminMailClub,
): Promise<ResultadoEdicion> {
  const antes = await deps.repositorio.obtener(id);
  if (!antes) return fallo("no_existe");
  if (await mesCerrado(deps, antes.mes)) return fallo("edicion_cerrada");
  const despues = limpiar({
    mes: cambios.mes ?? antes.mes,
    tematica: cambios.tematica ?? antes.tematica,
    textoBanner: cambios.textoBanner ?? antes.textoBanner,
    precioFisico: cambios.precioFisico !== undefined ? cambios.precioFisico : antes.precioFisico,
    precioDigital:
      cambios.precioDigital !== undefined ? cambios.precioDigital : antes.precioDigital,
  });
  const problema = validar(despues);
  if (problema) return fallo(problema);

  const quitaFormato =
    (antes.precioFisico !== null && despues.precioFisico === null) ||
    (antes.precioDigital !== null && despues.precioDigital === null);
  if (quitaFormato && antes.enPedidos > 0) return fallo("tiene_pedidos");

  const partes: string[] = [];
  const extra: { nombre?: string; slug?: string } = {};
  if (despues.mes !== antes.mes) {
    if (antes.enPedidos > 0) return fallo("tiene_pedidos");
    if (await mesCerrado(deps, despues.mes)) return fallo("mes_cerrado");
    if ((await deps.repositorio.listar()).some((e) => e.mes === despues.mes && e.id !== id)) {
      return fallo("mes_repetido");
    }
    Object.assign(extra, identidad(despues.mes));
    partes.push(`mes → ${nombreDelMes(despues.mes)}`);
  }
  if (despues.tematica !== antes.tematica) partes.push("temática");
  if (despues.textoBanner !== antes.textoBanner) partes.push("texto del banner");
  if (despues.precioFisico !== antes.precioFisico) {
    partes.push(`precio en papel ${pesos(antes.precioFisico)} → ${pesos(despues.precioFisico)}`);
  }
  if (despues.precioDigital !== antes.precioDigital) {
    partes.push(`precio digital ${pesos(antes.precioDigital)} → ${pesos(despues.precioDigital)}`);
  }
  if (partes.length === 0) return { ok: true, edicion: await vista(deps, antes) };

  const e = await deps.repositorio.actualizar(id, { ...despues, ...extra });
  await registrar(deps, admin, `${nombreDelMes(antes.mes)}: ${partes.join(", ")}`);
  return { ok: true, edicion: await vista(deps, e) };
}

/**
 * Publicar la deja lista para vender: se vende cuando le toca por fecha. Despublicar la saca de
 * la venta (si era la vigente, la tienda muestra "La próxima edición abre pronto").
 */
export async function publicarEdicion(
  deps: DependenciasPanelMailClub,
  id: string,
  publicada: boolean,
  admin: AdminMailClub,
): Promise<ResultadoEdicion> {
  const antes = await deps.repositorio.obtener(id);
  if (!antes) return fallo("no_existe");
  if (await mesCerrado(deps, antes.mes)) return fallo("edicion_cerrada");
  if (antes.activa === publicada) return { ok: true, edicion: await vista(deps, antes) };
  const e = await deps.repositorio.actualizar(id, { activa: publicada });
  await registrar(
    deps,
    admin,
    `${publicada ? "publicó" : "despublicó"} la edición de ${nombreDelMes(antes.mes)}`,
  );
  return { ok: true, edicion: await vista(deps, e) };
}
