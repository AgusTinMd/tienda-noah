import type { Centavos } from "../compartido/dinero";

/**
 * Empresas con las que se envía, en el orden en que se muestran. Para sumar otra opción (por
 * ejemplo "retiro en sucursal") se agrega acá, con su nombre en NOMBRES_EMPRESA_ENVIO, y una
 * migración que la sume al enum de la base.
 */
export const EMPRESAS_ENVIO = ["andreani", "correo_argentino"] as const;
export type EmpresaEnvio = (typeof EMPRESAS_ENVIO)[number];

/** Empresa de los pedidos viejos que no guardaron una (y de los que no eligen). */
export const EMPRESA_POR_DEFECTO: EmpresaEnvio = "andreani";

export const NOMBRES_EMPRESA_ENVIO: Readonly<Record<EmpresaEnvio, string>> = {
  andreani: "Andreani",
  correo_argentino: "Correo Argentino",
};

export function esEmpresaEnvio(valor: unknown): valor is EmpresaEnvio {
  return typeof valor === "string" && (EMPRESAS_ENVIO as readonly string[]).includes(valor);
}

/** Precio y plazo de una empresa en una zona. Sin tarifa de una empresa, esa empresa no se ofrece. */
export interface TarifaEnvio {
  empresa: EmpresaEnvio;
  /** Precio único por pedido. */
  precio: Centavos;
  /** Texto libre, p. ej. "3 a 5 días hábiles". Puede ser vacío. */
  plazoEstimado: string;
}

export interface ZonaEnvio {
  id: string;
  nombre: string;
  provincias: string[];
  /**
   * Códigos postales que entran en la zona (ganan sobre la provincia): sueltos ("4000") o
   * rangos ("4000-4199").
   */
  codigosPostales: string[];
  /** Una por empresa que envía a la zona (al menos una), en el orden de EMPRESAS_ENVIO. */
  tarifas: TarifaEnvio[];
  activa: boolean;
  /** Desempate cuando una dirección cae en dos zonas: gana la de menor orden. */
  orden: number;
}

/*
 * Compatibilidad con la base compartida (expand/contract): la empresa del pedido se sigue
 * guardando como texto (el nombre para mostrar) hasta que la columna pase al enum, en
 * prisma/pendientes/. El precio único de la zona ya no se lee ni se escribe: cada zona tiene sus
 * tarifas por empresa.
 */

/** Texto que se guarda en la columna de la empresa del pedido. */
export function textoDeEmpresa(empresa: EmpresaEnvio | null): string | null {
  return empresa ? NOMBRES_EMPRESA_ENVIO[empresa] : null;
}

const clave = (texto: string) => texto.toLowerCase().replace(/[\s_-]+/g, "");

/**
 * Empresa a partir del texto guardado: el nombre, el código o lo que haya escrito la versión
 * anterior al despachar. Un texto que no es una empresa conocida queda como Andreani (la de
 * siempre); vacío, ninguna.
 */
export function empresaDesdeTexto(texto: string | null): EmpresaEnvio | null {
  if (!texto || !texto.trim()) return null;
  const k = clave(texto);
  return (
    EMPRESAS_ENVIO.find((e) => clave(e) === k || clave(NOMBRES_EMPRESA_ENVIO[e]) === k) ??
    EMPRESA_POR_DEFECTO
  );
}
