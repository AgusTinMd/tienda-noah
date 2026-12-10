import type { Centavos } from "../compartido/dinero";
import { tipoPorContenido } from "../pagos/tipo-archivo";

/**
 * Fotos de productos (bucket público `imagenes`). No se generan tamaños: la tienda las muestra con
 * next/image, que las achica y convierte según la pantalla.
 */
export const FOTOS = {
  carpeta: "productos",
  tiposPermitidos: ["image/jpeg", "image/png", "image/webp"],
  /** Lo que acepta el bucket `imagenes`. */
  tamanioMaximoBytes: 5 * 1024 * 1024,
  maximoPorProducto: 10,
} as const;

export const LARGOS = {
  nombreProducto: 120,
  descripcion: 5000,
  slug: 80,
  nombreCategoria: 60,
  alt: 200,
} as const;

/** Slug a partir de un nombre: minúsculas, sin acentos, solo letras, números y guiones. */
export function slugDesde(nombre: string, porDefecto = "producto"): string {
  const slug = nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, LARGOS.slug)
    .replace(/-+$/, "");
  return slug || porDefecto;
}

export function slugValido(slug: string): boolean {
  return slug.length <= LARGOS.slug && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);
}

/** El slug tal cual si está libre; si no, con -2, -3... */
export async function slugLibre(
  base: string,
  enUso: (slug: string) => Promise<boolean>,
): Promise<string> {
  if (!(await enUso(base))) return base;
  for (let n = 2; ; n += 1) {
    const sufijo = `-${n}`;
    const candidato = `${base.slice(0, LARGOS.slug - sufijo.length).replace(/-+$/, "")}${sufijo}`;
    if (!(await enUso(candidato))) return candidato;
  }
}

export type ProblemaProducto =
  | "falta_nombre"
  | "nombre_largo"
  | "descripcion_larga"
  | "sin_formatos"
  | "precio_invalido"
  | "stock_invalido";

const precioValido = (p: Centavos) => Number.isInteger(p) && p > 0;

export function validarProducto(d: {
  nombre: string;
  descripcion: string;
  fisico: { precio: Centavos; stock: number } | null;
  digital: { precio: Centavos } | null;
}): ProblemaProducto | null {
  if (!d.nombre.trim()) return "falta_nombre";
  if (d.nombre.trim().length > LARGOS.nombreProducto) return "nombre_largo";
  if (d.descripcion.length > LARGOS.descripcion) return "descripcion_larga";
  if (!d.fisico && !d.digital) return "sin_formatos";
  if (d.fisico && !precioValido(d.fisico.precio)) return "precio_invalido";
  if (d.digital && !precioValido(d.digital.precio)) return "precio_invalido";
  if (d.fisico && !(Number.isInteger(d.fisico.stock) && d.fisico.stock >= 0)) {
    return "stock_invalido";
  }
  return null;
}

export function validarCategoria(d: { nombre: string }): "falta_nombre" | "nombre_largo" | null {
  if (!d.nombre.trim()) return "falta_nombre";
  if (d.nombre.trim().length > LARGOS.nombreCategoria) return "nombre_largo";
  return null;
}

export type TipoFoto = (typeof FOTOS.tiposPermitidos)[number];

/** Tipo real de una foto según sus primeros bytes. Null si no es JPG, PNG ni WebP. */
export function tipoDeFoto(inicio: Uint8Array): TipoFoto | null {
  const tipo = tipoPorContenido(inicio);
  return tipo && (FOTOS.tiposPermitidos as readonly string[]).includes(tipo)
    ? (tipo as TipoFoto)
    : null;
}
