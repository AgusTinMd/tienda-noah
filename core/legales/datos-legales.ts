import { emailValido } from "../cuentas/reglas";
import type { Reloj } from "../puertos/reloj";

/*
 * Datos que Noah completa para las páginas legales (términos, privacidad, cambios y
 * devoluciones), editables desde el panel. Mientras uno valga null, la página muestra su marcador
 * y el aviso "Contenido pendiente de revisión". Sin nada guardado, se usan los valores por
 * defecto de la tienda (cliente/legales.ts). La fecha de actualización no se edita: es la del
 * último guardado.
 */

export interface DatosLegales {
  /** Nombre o razón social de quien vende, como figura en AFIP/ARCA. */
  razonSocial: string | null;
  /** "20-12345678-6". */
  cuit: string | null;
  /** Localidad y provincia, p. ej. "San Miguel de Tucumán, Tucumán". */
  localidad: string | null;
  /** Email para consultas, cambios, devoluciones y datos personales. */
  emailContacto: string | null;
  /** Plazo para pedir un cambio, p. ej. "30 días corridos desde que recibís el pedido". */
  plazoCambio: string | null;
  /** Condiciones y costo del cambio, p. ej. "sin uso, en su empaque; el envío lo paga…". */
  condicionesCambio: string | null;
  /** Qué pasa con los archivos digitales (PNG) si alguien se arrepiente o tiene un problema. */
  devolucionDigitales: string | null;
  /** Cómo se manda de vuelta un producto al arrepentirse y quién paga ese envío. */
  devolucionArrepentimiento: string | null;
  /** Cómo y en cuánto tiempo se devuelve el dinero. */
  reintegro: string | null;
  /** Qué hace la tienda si un producto llega roto, fallado o equivocado, y quién paga el envío. */
  productoFallado: string | null;
  /** Qué se puede hacer con los archivos digitales comprados (uso personal, comercial…). */
  licenciaDigitales: string | null;
  /** Cuánto tiempo se guardan los datos personales. */
  conservacionDatos: string | null;
  /** Cuánto tiempo se guardan las solicitudes de arrepentimiento (con nombre y email). */
  plazoArrepentimientos: string | null;
  /** Herramientas de analítica o publicidad que se activan si se aceptan las cookies. */
  analitica: string | null;
  /** Fecha del último guardado, p. ej. "1 de febrero de 2027". No se edita. */
  actualizadas: string | null;
}

export type DatoLegal = keyof DatosLegales;
export type DatosLegalesEditables = Omit<DatosLegales, "actualizadas">;
export type CampoLegal = keyof DatosLegalesEditables;

/** Los campos que se editan en el panel, en el orden del formulario. */
export const CAMPOS_LEGALES = [
  "razonSocial",
  "cuit",
  "localidad",
  "emailContacto",
  "plazoCambio",
  "condicionesCambio",
  "devolucionDigitales",
  "devolucionArrepentimiento",
  "reintegro",
  "productoFallado",
  "licenciaDigitales",
  "conservacionDatos",
  "plazoArrepentimientos",
  "analitica",
] as const satisfies readonly CampoLegal[];

/** Campos de una línea: sin saltos de línea. El resto son párrafos. */
const CORTOS: ReadonlySet<CampoLegal> = new Set([
  "razonSocial",
  "cuit",
  "localidad",
  "emailContacto",
  "plazoCambio",
]);

export const DATOS_LEGALES = {
  largoMaximo: {
    razonSocial: 150,
    cuit: 13,
    localidad: 150,
    emailContacto: 254,
    plazoCambio: 200,
    condicionesCambio: 2000,
    devolucionDigitales: 2000,
    devolucionArrepentimiento: 2000,
    reintegro: 2000,
    productoFallado: 2000,
    licenciaDigitales: 2000,
    conservacionDatos: 2000,
    plazoArrepentimientos: 500,
    analitica: 2000,
  } satisfies Record<CampoLegal, number>,
  /** La fecha de actualización se escribe con el día de Argentina. */
  zonaHoraria: "America/Argentina/Buenos_Aires",
} as const;

/** Cómo se nombra cada campo en la auditoría y los mensajes. */
export const NOMBRES_CAMPOS_LEGALES: Readonly<Record<CampoLegal, string>> = {
  razonSocial: "razón social",
  cuit: "CUIT",
  localidad: "localidad",
  emailContacto: "email de contacto",
  plazoCambio: "plazo de cambio",
  condicionesCambio: "condiciones del cambio",
  devolucionDigitales: "archivos digitales",
  devolucionArrepentimiento: "devolución por arrepentimiento",
  reintegro: "reintegro",
  productoFallado: "producto fallado",
  licenciaDigitales: "licencia de los archivos digitales",
  conservacionDatos: "conservación de los datos",
  plazoArrepentimientos: "conservación de los arrepentimientos",
  analitica: "analítica y publicidad",
};

/** Lo que guarda la base: una sola fila. */
export interface RegistroDatosLegales {
  datos: DatosLegalesEditables;
  /** True mientras las políticas sean una propuesta sin confirmar. */
  preliminar: boolean;
  actualizadaEn: Date | null;
  /** Email de quien guardó por última vez. */
  editadoPor: string | null;
}

export interface AdminDatosLegales {
  usuarioId: string;
  email: string;
}

export interface RepositorioDatosLegales {
  /** La fila guardada, o null si nunca se guardó (ni la cargó la migración). */
  leer(): Promise<RegistroDatosLegales | null>;
  /** Escribe la fila y una línea de auditoría, juntas. */
  guardar(registro: RegistroDatosLegales, admin: AdminDatosLegales, detalle: string): Promise<void>;
}

export interface DependenciasDatosLegales {
  repositorio: RepositorioDatosLegales;
  reloj: Reloj;
  /** Los valores de la tienda cuando no hay nada guardado. */
  porDefecto: { datos: DatosLegalesEditables; preliminar: boolean };
}

export interface VistaDatosLegales {
  /** Listos para las páginas, con `actualizadas` armada desde la fecha del último guardado. */
  datos: DatosLegales;
  preliminar: boolean;
  actualizadaEn: Date | null;
  editadoPor: string | null;
}

export type ErrorDatosLegales = "muy_largo" | "cuit_invalido" | "email_invalido" | "dato_invalido";

/** Lo que manda el panel. Un campo que falta queda como estaba; uno vacío pasa a null. */
export interface EntradaDatosLegales {
  datos: Partial<Record<CampoLegal, string | null>>;
  preliminar: boolean;
}

export type ResultadoDatosLegales =
  | { ok: true; vista: VistaDatosLegales; sinCambios?: boolean }
  | { ok: false; error: ErrorDatosLegales; campo: CampoLegal | "preliminar" };

/** "17 de diciembre de 2026", con el día de Argentina. */
export function fechaLegible(fecha: Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: DATOS_LEGALES.zonaHoraria,
  }).format(fecha);
}

/** Los datos que faltan, en el orden de los campos (vacíos incluidos). */
export function datosPendientes(datos: DatosLegales, claves?: readonly DatoLegal[]): DatoLegal[] {
  const todas: readonly DatoLegal[] = [...CAMPOS_LEGALES, "actualizadas"];
  return (claves ?? todas).filter((c) => !datos[c]?.trim());
}

/** CUIT con guiones y dígito verificador correcto (módulo 11). */
export function cuitValido(cuit: string): boolean {
  if (!/^\d{2}-\d{8}-\d$/.test(cuit)) return false;
  const d = cuit.replace(/-/g, "").split("").map(Number);
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const resto = pesos.reduce((s, p, i) => s + p * d[i], 0) % 11;
  const verificador = resto === 0 ? 0 : 11 - resto;
  return verificador !== 10 && verificador === d[10];
}

function vista(r: RegistroDatosLegales | null, deps: DependenciasDatosLegales): VistaDatosLegales {
  const base = r ?? { ...deps.porDefecto, actualizadaEn: null, editadoPor: null };
  const datos = Object.fromEntries(CAMPOS_LEGALES.map((c) => [c, base.datos[c] ?? null]));
  return {
    datos: {
      ...(datos as DatosLegalesEditables),
      actualizadas: base.actualizadaEn ? fechaLegible(base.actualizadaEn) : null,
    },
    preliminar: base.preliminar,
    actualizadaEn: base.actualizadaEn,
    editadoPor: base.editadoPor,
  };
}

export async function leerDatosLegales(deps: DependenciasDatosLegales): Promise<VistaDatosLegales> {
  return vista(await deps.repositorio.leer(), deps);
}

// Caracteres de control: en los campos cortos ninguno; en los párrafos, solo el salto de línea.
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;
const CONTROL_SALVO_SALTO = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028\u2029]/;

type Validacion = { ok: true; valor: string | null } | { ok: false; error: ErrorDatosLegales };

function validarCampo(campo: CampoLegal, valor: unknown): Validacion {
  if (valor === null) return { ok: true, valor: null };
  if (typeof valor !== "string") return { ok: false, error: "dato_invalido" };
  const texto = valor.replace(/\r\n?/g, "\n").trim();
  if (!texto) return { ok: true, valor: null };
  if ((CORTOS.has(campo) ? CONTROL : CONTROL_SALVO_SALTO).test(texto)) {
    return { ok: false, error: "dato_invalido" };
  }
  if (texto.length > DATOS_LEGALES.largoMaximo[campo]) return { ok: false, error: "muy_largo" };
  if (campo === "cuit" && !cuitValido(texto)) return { ok: false, error: "cuit_invalido" };
  if (campo === "emailContacto" && !emailValido(texto)) {
    return { ok: false, error: "email_invalido" };
  }
  return { ok: true, valor: texto };
}

/** Guarda lo que manda el panel (solo admin: lo chequea la acción). */
export async function guardarDatosLegales(
  deps: DependenciasDatosLegales,
  entrada: EntradaDatosLegales,
  admin: AdminDatosLegales,
): Promise<ResultadoDatosLegales> {
  const e = (entrada ?? {}) as Partial<EntradaDatosLegales>;
  const recibidos = (e.datos ?? {}) as Record<string, unknown>;
  if (typeof e.preliminar !== "boolean") {
    return { ok: false, error: "dato_invalido", campo: "preliminar" };
  }

  const guardado = await deps.repositorio.leer();
  const antes = vista(guardado, deps);
  const datos = { ...antes.datos } as Record<string, string | null>;
  delete datos.actualizadas;
  for (const campo of CAMPOS_LEGALES) {
    if (!Object.hasOwn(recibidos, campo) || recibidos[campo] === undefined) continue;
    const v = validarCampo(campo, recibidos[campo]);
    if (!v.ok) return { ok: false, error: v.error, campo };
    datos[campo] = v.valor;
  }

  const cambiados = CAMPOS_LEGALES.filter((c) => datos[c] !== antes.datos[c]);
  const cambiaPreliminar = e.preliminar !== antes.preliminar;
  // Sin nada guardado, el primer guardado crea la fila aunque coincida con los valores por defecto.
  if (guardado && cambiados.length === 0 && !cambiaPreliminar) {
    return { ok: true, vista: antes, sinCambios: true };
  }

  const partes = cambiados.map((c) => NOMBRES_CAMPOS_LEGALES[c]);
  if (cambiaPreliminar) partes.push(e.preliminar ? "vuelve a preliminar" : "versión confirmada");
  const registro: RegistroDatosLegales = {
    datos: datos as unknown as DatosLegalesEditables,
    preliminar: e.preliminar,
    actualizadaEn: deps.reloj.ahora(),
    editadoPor: admin.email,
  };
  await deps.repositorio.guardar(
    registro,
    admin,
    `Datos legales: ${partes.length ? partes.join(", ") : "guardados sin cambios"}`,
  );
  return { ok: true, vista: vista(registro, deps) };
}
