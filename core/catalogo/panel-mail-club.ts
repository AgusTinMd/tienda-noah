import type { Centavos } from "../compartido/dinero";
import { sumarMeses, type Mes } from "../compartido/fechas";
import type { Reloj } from "../puertos/reloj";
import { mesDeEntrega } from "./mail-club";
import type { AlmacenCatalogo, ArchivoDigitalAdmin } from "./panel-tipos";
import { rutaArchivoDigital } from "../descargas/reglas";
import {
  LIMITES_ARCHIVOS,
  revisarArchivoSubido,
  rutaDelProducto,
  type ProblemaArchivoSubido,
} from "./archivos-subidos";
import { FOTOS, tipoDeFoto } from "./panel-reglas";
import { BYTES_PARA_DETECTAR } from "../pagos/tipo-archivo";
import type { ConfiguracionCatalogo } from "./puertos";

/*
 * Ediciones del mail club desde el panel (solo admin). Cada edición es un producto de tipo
 * mail_club con su carta del mes: se vende desde el día después del corte del mes anterior
 * hasta el día de corte (ConfigTienda, 20 por defecto). Pueden estar publicadas varias a la vez;
 * se vende solo la que le toca por fecha. El banner se sube directo al bucket `imagenes` (como
 * las fotos de productos) y se valida al guardar la edición.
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
  e: { mes: Mes; publicada: boolean; visible: boolean },
  ahora: Date,
  diaCorte: number,
): EstadoEdicion {
  const vigente = mesDeEntrega(ahora, diaCorte);
  if (e.mes < vigente) return "cerrada";
  if (!e.publicada || !e.visible) return "oculta";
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
  /** Ruta de la imagen del banner en el bucket `imagenes`. */
  imagenBanner: string | null;
  publicada: boolean;
  visible: boolean;
  precioPapel: Centavos | null;
  precioDigital: Centavos | null;
  /** Cuántos archivos tiene el formato digital (sin archivo, el digital no se vende). */
  archivosDigitales: number;
  /** Los archivos del formato digital, por nombre. */
  archivos: ArchivoDigitalAdmin[];
  /** Unidades en pedidos pagados (pagado, despachado o entregado). */
  vendidas: number;
  /** Pedidos de cualquier estado con esta edición. */
  enPedidos: number;
}

export interface EdicionPanel extends EdicionGuardada {
  estado: EstadoEdicion;
  periodo: { desde: string; hasta: string };
  /** URL pública del banner, o null. */
  banner: string | null;
}

export interface DatosEdicion {
  mes: Mes;
  /** Vacía si es sorpresa. */
  tematica: string;
  textoBanner: string;
  /** Precio en papel; null si no se vende en papel. */
  precioPapel: Centavos | null;
  /** Precio digital; null si no se vende digital. */
  precioDigital: Centavos | null;
  /** Sin el campo: al crear queda oculta; al editar, como estaba. */
  publicada?: boolean;
  /** Ruta de un banner recién subido (prepararBanner). Sin el campo, el banner queda como estaba. */
  rutaBanner?: string;
}

export type CambiosGuardados = Partial<
  Omit<DatosEdicion, "rutaBanner" | "publicada"> & {
    nombre: string;
    slug: string;
    publicada: boolean;
    imagenBanner: string | null;
  }
>;

export interface AdminMailClub {
  usuarioId: string;
  email: string;
}

export interface RepositorioPanelMailClub {
  /** Todas las ediciones. */
  listar(): Promise<EdicionGuardada[]>;
  obtener(id: string): Promise<EdicionGuardada | null>;
  /** Crea el producto mail_club (visible, papel sin límite de stock) con su edición, no publicada. */
  crear(
    datos: Omit<DatosEdicion, "rutaBanner" | "publicada"> & {
      nombre: string;
      slug: string;
      imagenBanner: string | null;
    },
  ): Promise<EdicionGuardada>;
  actualizar(id: string, cambios: CambiosGuardados): Promise<EdicionGuardada>;
  /** Suma un archivo al formato digital de la edición (que tiene que existir). */
  agregarArchivo(
    id: string,
    archivo: { nombre: string; ruta: string; tamanioBytes: number },
  ): Promise<void>;
  quitarArchivo(archivoId: string): Promise<void>;
  registrarCambio(cambio: { detalle: string; admin: AdminMailClub; en: Date }): Promise<void>;
}

export interface DependenciasPanelMailClub {
  repositorio: RepositorioPanelMailClub;
  configuracion: ConfiguracionCatalogo;
  reloj: Reloj;
  almacen: AlmacenCatalogo;
  /** Parte aleatoria de las rutas nuevas (letras, números, "_" y "-"). */
  aleatorio: () => string;
  /** URL pública de una ruta del bucket `imagenes`. */
  urlImagen: (ruta: string) => string;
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
  | "tiene_pedidos"
  | "banner_invalido"
  | "sin_formato_digital"
  | "nombre_invalido"
  | "ruta_invalida"
  | ProblemaArchivoSubido
  | "archivo_en_pedidos";

/** El campo del formulario que hay que marcar. */
export type CampoEdicion =
  "mes" | "tematica" | "textoBanner" | "precioPapel" | "precioDigital" | "banner" | "archivo";

export type FalloEdicion = { ok: false; error: ErrorEdicion; campo?: CampoEdicion };
export type ResultadoEdicion = { ok: true; edicion: EdicionPanel } | FalloEdicion;

const fallo = (error: ErrorEdicion, campo?: CampoEdicion): FalloEdicion =>
  campo ? { ok: false, error, campo } : { ok: false, error };

const mesValido = (mes: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(mes);
const precioValido = (p: Centavos | null) => p === null || (Number.isInteger(p) && p > 0);
const pesos = (c: Centavos | null) =>
  c === null ? "sin" : `$${(c / 100).toLocaleString("es-AR")}`;

function validar(d: DatosEdicion): FalloEdicion | null {
  if (!mesValido(d.mes)) return fallo("mes_invalido", "mes");
  if (d.tematica.length > MAIL_CLUB.maxTematica) return fallo("tematica_larga", "tematica");
  if (d.textoBanner.length > MAIL_CLUB.maxTextoBanner) {
    return fallo("texto_banner_largo", "textoBanner");
  }
  if (!precioValido(d.precioPapel)) return fallo("precio_invalido", "precioPapel");
  if (!precioValido(d.precioDigital)) return fallo("precio_invalido", "precioDigital");
  if (d.precioPapel === null && d.precioDigital === null) {
    return fallo("sin_formatos", "precioPapel");
  }
  return null;
}

const identidad = (mes: Mes) => ({
  nombre: `Mail club de ${nombreDelMes(mes)}`,
  slug: `mail-club-${mes}`,
});

const CARPETA_BANNERS = "mail-club/";

async function vista(deps: DependenciasPanelMailClub, e: EdicionGuardada): Promise<EdicionPanel> {
  const diaCorte = await deps.configuracion.diaCorteMailClub();
  return {
    ...e,
    estado: estadoEdicion(e, deps.reloj.ahora(), diaCorte),
    periodo: periodoDeVenta(e.mes, diaCorte),
    banner: e.imagenBanner ? deps.urlImagen(e.imagenBanner) : null,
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

export type ResultadoPreparacionBanner =
  | {
      ok: true;
      ruta: string;
      urlSubida: string;
      /** URL pública para la vista previa, una vez subido. */
      url: string;
      limites: { tiposPermitidos: readonly string[]; tamanioMaximoBytes: number };
    }
  | FalloEdicion;

/**
 * Paso 1 del banner: URL firmada para subir la imagen al bucket `imagenes`. Después se manda la
 * ruta como `rutaBanner` al crear o editar la edición, que la valida. Una subida que nunca se
 * guarda queda huérfana en el bucket (no rompe nada).
 */
export async function prepararBanner(
  deps: DependenciasPanelMailClub,
): Promise<ResultadoPreparacionBanner> {
  const ruta = `${CARPETA_BANNERS}${deps.aleatorio()}`;
  return {
    ok: true,
    ruta,
    urlSubida: await deps.almacen.urlDeSubida("imagenes", ruta),
    url: deps.urlImagen(ruta),
    limites: {
      tiposPermitidos: FOTOS.tiposPermitidos,
      tamanioMaximoBytes: FOTOS.tamanioMaximoBytes,
    },
  };
}

/** Valida el banner subido: ruta de prepararBanner, JPG, PNG o WebP por contenido, hasta 5 MB. */
async function bannerValido(deps: DependenciasPanelMailClub, ruta: string): Promise<boolean> {
  const resto = ruta.slice(CARPETA_BANNERS.length);
  if (!ruta.startsWith(CARPETA_BANNERS) || !/^[A-Za-z0-9_-]+$/.test(resto)) return false;
  const archivo = await deps.almacen.leerInicio("imagenes", ruta, BYTES_PARA_DETECTAR);
  if (!archivo) return false;
  const sirve =
    tipoDeFoto(archivo.inicio) !== null && archivo.tamanioBytes <= FOTOS.tamanioMaximoBytes;
  if (!sirve) await deps.almacen.borrar("imagenes", ruta).catch(() => {});
  return sirve;
}

/** Borra del bucket un banner que se reemplazó (sin cortar si falla). */
const borrarBanner = (deps: DependenciasPanelMailClub, ruta: string | null) =>
  ruta?.startsWith(CARPETA_BANNERS)
    ? deps.almacen.borrar("imagenes", ruta).catch(() => {})
    : Promise.resolve();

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

/**
 * Crea la edición, oculta salvo que venga `publicada: true`. Una por mes, y no de un mes que ya
 * cerró. Con `rutaBanner`, valida y guarda el banner.
 */
export async function crearEdicion(
  deps: DependenciasPanelMailClub,
  datos: DatosEdicion,
  admin: AdminMailClub,
): Promise<ResultadoEdicion> {
  const d = limpiar(datos);
  const problema = validar(d);
  if (problema) return problema;
  if (await mesCerrado(deps, d.mes)) return fallo("mes_cerrado", "mes");
  if ((await deps.repositorio.listar()).some((e) => e.mes === d.mes)) {
    return fallo("mes_repetido", "mes");
  }
  if (d.rutaBanner !== undefined && !(await bannerValido(deps, d.rutaBanner))) {
    return fallo("banner_invalido", "banner");
  }
  let e = await deps.repositorio.crear({
    mes: d.mes,
    tematica: d.tematica,
    textoBanner: d.textoBanner,
    precioPapel: d.precioPapel,
    precioDigital: d.precioDigital,
    imagenBanner: d.rutaBanner ?? null,
    ...identidad(d.mes),
  });
  if (d.publicada) e = await deps.repositorio.actualizar(e.id, { publicada: true });
  await registrar(
    deps,
    admin,
    `creó la edición de ${nombreDelMes(d.mes)}${d.publicada ? " (publicada)" : ""}`,
  );
  return { ok: true, edicion: await vista(deps, e) };
}

/**
 * Cambia solo lo que se manda. El mes se puede cambiar si la edición no tiene pedidos y el mes
 * nuevo está libre y no cerró (cambian también el nombre y el slug). Con pedidos no se quita un
 * formato. Una cerrada no se edita. `publicada` y `rutaBanner` también se aplican acá.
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
    precioPapel: cambios.precioPapel !== undefined ? cambios.precioPapel : antes.precioPapel,
    precioDigital:
      cambios.precioDigital !== undefined ? cambios.precioDigital : antes.precioDigital,
  });
  const problema = validar(despues);
  if (problema) return problema;

  if (antes.enPedidos > 0) {
    if (antes.precioPapel !== null && despues.precioPapel === null) {
      return fallo("tiene_pedidos", "precioPapel");
    }
    if (antes.precioDigital !== null && despues.precioDigital === null) {
      return fallo("tiene_pedidos", "precioDigital");
    }
  }

  const partes: string[] = [];
  const extra: CambiosGuardados = {};
  if (despues.mes !== antes.mes) {
    if (antes.enPedidos > 0) return fallo("tiene_pedidos", "mes");
    if (await mesCerrado(deps, despues.mes)) return fallo("mes_cerrado", "mes");
    if ((await deps.repositorio.listar()).some((e) => e.mes === despues.mes && e.id !== id)) {
      return fallo("mes_repetido", "mes");
    }
    Object.assign(extra, identidad(despues.mes));
    partes.push(`mes → ${nombreDelMes(despues.mes)}`);
  }
  const nuevoBanner =
    cambios.rutaBanner !== undefined && cambios.rutaBanner !== antes.imagenBanner
      ? cambios.rutaBanner
      : null;
  if (nuevoBanner !== null) {
    if (!(await bannerValido(deps, nuevoBanner))) return fallo("banner_invalido", "banner");
    extra.imagenBanner = nuevoBanner;
  }
  if (despues.tematica !== antes.tematica) partes.push("temática");
  if (despues.textoBanner !== antes.textoBanner) partes.push("texto del banner");
  if (nuevoBanner !== null) partes.push("imagen del banner");
  if (despues.precioPapel !== antes.precioPapel) {
    partes.push(`precio en papel ${pesos(antes.precioPapel)} → ${pesos(despues.precioPapel)}`);
  }
  if (despues.precioDigital !== antes.precioDigital) {
    partes.push(`precio digital ${pesos(antes.precioDigital)} → ${pesos(despues.precioDigital)}`);
  }
  if (cambios.publicada !== undefined && cambios.publicada !== antes.publicada) {
    extra.publicada = cambios.publicada;
    partes.push(cambios.publicada ? "publicada" : "despublicada");
  }
  if (partes.length === 0) return { ok: true, edicion: await vista(deps, antes) };

  const e = await deps.repositorio.actualizar(id, { ...despues, ...extra });
  if (nuevoBanner !== null) await borrarBanner(deps, antes.imagenBanner);
  // Sin el formato digital, sus archivos se borraron de la base: se borran también del bucket.
  if (antes.precioDigital !== null && despues.precioDigital === null) {
    for (const a of antes.archivos) await deps.almacen.borrar("privado", a.ruta).catch(() => {});
  }
  await registrar(deps, admin, `${nombreDelMes(antes.mes)}: ${partes.join(", ")}`);
  return { ok: true, edicion: await vista(deps, e) };
}

// ───────────────────────────── Archivo digital ─────────────────────────────

export type ResultadoPreparacionArchivo =
  | {
      ok: true;
      ruta: string;
      urlSubida: string;
      limites: { tiposPermitidos: readonly string[]; tamanioMaximoBytes: number };
    }
  | FalloEdicion;

/** La edición, si existe y no cerró. */
async function editable(
  deps: DependenciasPanelMailClub,
  id: string,
): Promise<EdicionGuardada | FalloEdicion> {
  const e = await deps.repositorio.obtener(id);
  if (!e) return fallo("no_existe");
  if (await mesCerrado(deps, e.mes)) return fallo("edicion_cerrada");
  return e;
}

const esFallo = (r: EdicionGuardada | FalloEdicion): r is FalloEdicion => "ok" in r;

/**
 * Paso 1 del archivo digital: URL firmada para subirlo al bucket privado (PNG, JPG, WebP, PDF o
 * ZIP de hasta 50 MB, como los de los productos). La edición tiene que tener precio digital.
 */
export async function prepararArchivoEdicion(
  deps: DependenciasPanelMailClub,
  id: string,
  nombre: string,
): Promise<ResultadoPreparacionArchivo> {
  const e = await editable(deps, id);
  if (esFallo(e)) return e;
  if (e.precioDigital === null) return fallo("sin_formato_digital", "precioDigital");
  if (!nombre.trim() || nombre.length > 200) return fallo("nombre_invalido", "archivo");
  const ruta = rutaArchivoDigital(id, deps.aleatorio(), nombre);
  return {
    ok: true,
    ruta,
    urlSubida: await deps.almacen.urlDeSubida("privado", ruta),
    limites: LIMITES_ARCHIVOS,
  };
}

/**
 * Paso 3: valida el archivo subido (tipo por el contenido y tamaño) y lo suma a la edición. Con al
 * menos un archivo, el digital se puede vender. Confirmar dos veces la misma ruta no lo duplica.
 */
export async function confirmarArchivoEdicion(
  deps: DependenciasPanelMailClub,
  id: string,
  ruta: string,
  nombre: string,
  admin: AdminMailClub,
): Promise<ResultadoEdicion> {
  const e = await editable(deps, id);
  if (esFallo(e)) return e;
  if (!rutaDelProducto(id, ruta)) return fallo("ruta_invalida", "archivo");
  if (e.precioDigital === null) return fallo("sin_formato_digital", "precioDigital");
  if (e.archivos.some((a) => a.ruta === ruta)) return { ok: true, edicion: await vista(deps, e) };

  const archivo = await revisarArchivoSubido(deps.almacen, ruta, nombre);
  if (!archivo.ok) return fallo(archivo.error, "archivo");
  await deps.repositorio.agregarArchivo(id, {
    nombre: nombre.trim(),
    ruta,
    tamanioBytes: archivo.tamanioBytes,
  });
  await registrar(deps, admin, `${nombreDelMes(e.mes)}: archivo ${nombre.trim()}`);
  return verEdicion(deps, id);
}

/** Quita un archivo que todavía no está en ningún pedido, y lo borra del bucket. */
export async function quitarArchivoEdicion(
  deps: DependenciasPanelMailClub,
  id: string,
  archivoId: string,
  admin: AdminMailClub,
): Promise<ResultadoEdicion> {
  const e = await editable(deps, id);
  if (esFallo(e)) return e;
  const archivo = e.archivos.find((a) => a.id === archivoId);
  if (!archivo) return fallo("no_existe");
  if (archivo.enPedidos > 0) return fallo("archivo_en_pedidos", "archivo");
  await deps.repositorio.quitarArchivo(archivoId);
  await deps.almacen.borrar("privado", archivo.ruta).catch(() => {});
  await registrar(deps, admin, `${nombreDelMes(e.mes)}: quitó el archivo ${archivo.nombre}`);
  return verEdicion(deps, id);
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
  if (antes.publicada === publicada) return { ok: true, edicion: await vista(deps, antes) };
  const e = await deps.repositorio.actualizar(id, { publicada });
  await registrar(
    deps,
    admin,
    `${publicada ? "publicó" : "despublicó"} la edición de ${nombreDelMes(antes.mes)}`,
  );
  return { ok: true, edicion: await vista(deps, e) };
}
