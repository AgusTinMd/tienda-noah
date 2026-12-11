import type { Fallo } from "@/app/acciones/tipos";

// Contrato PROVISORIO de reseñas, armado con datos de prueba mientras el Backend hace las
// acciones. Cuando llegue el real, estos tipos se reemplazan por los de app/acciones/tipos.ts.

/** Una reseña aprobada, como se ve en la página del producto. */
export interface ResenaPublica {
  id: string;
  /** Primer nombre de quien compró. */
  autor: string;
  puntaje: number;
  texto: string;
  creadaEn: Date;
}

export interface ResumenResenas {
  /** Promedio de las aprobadas, con decimales; null sin reseñas. */
  promedio: number | null;
  cantidad: number;
}

export type EstadoResena = "pendiente" | "aprobada" | "rechazada";

/** Un producto de un pedido entregado, en "Mi cuenta": su reseña, si ya la dejó. */
export interface ProductoParaResenar {
  productoId: string;
  nombre: string;
  resena: { estado: EstadoResena; puntaje: number } | null;
}

export interface DatosResena {
  pedidoToken: string;
  productoId: string;
  puntaje: number;
  texto: string;
}

export type CampoResena = "puntaje" | "texto";

export type ResultadoDejarResena =
  | { ok: true }
  | (Fallo<"datos_invalidos" | "no_entregado" | "ya_resenado" | "sin_sesion"> & {
      campo?: CampoResena;
    });

/** Una reseña esperando moderación, en el panel. */
export interface ResenaPendiente {
  id: string;
  producto: { nombre: string; slug: string };
  autor: string;
  email: string;
  pedidoNumero: string;
  puntaje: number;
  texto: string;
  creadaEn: Date;
}

export type ResultadoModerar = { ok: true } | Fallo<"no_existe" | "motivo_invalido">;

export const LARGO_RESENA = { minimo: 10, maximo: 1000 } as const;
export const MAXIMO_MOTIVO = 300;

/** "4,5" (con coma y un decimal solo si hace falta). */
export const puntajeTexto = (puntaje: number) =>
  new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 }).format(
    Math.round(puntaje * 10) / 10,
  );

/** "4,5 de 5", para leer las estrellas. */
export const textoEstrellas = (puntaje: number) => `${puntajeTexto(puntaje)} de 5`;

export const textoCantidad = (cantidad: number) =>
  cantidad === 1 ? "1 reseña" : `${cantidad} reseñas`;

/** Revisa el formulario antes de mandarlo: devuelve el error de cada campo, si hay. */
export function revisarResena(datos: {
  puntaje: number | null;
  texto: string;
}): Partial<Record<CampoResena, string>> {
  const errores: Partial<Record<CampoResena, string>> = {};
  if (!datos.puntaje || datos.puntaje < 1 || datos.puntaje > 5)
    errores.puntaje = "Elegí de 1 a 5 estrellas.";
  const largo = datos.texto.trim().length;
  if (largo < LARGO_RESENA.minimo)
    errores.texto = `Contanos un poco más: al menos ${LARGO_RESENA.minimo} caracteres.`;
  else if (largo > LARGO_RESENA.maximo)
    errores.texto = `Puede tener hasta ${LARGO_RESENA.maximo} caracteres.`;
  return errores;
}

/** El estado de una reseña propia, como lo lee quien la dejó. */
export const estadoResenaTexto: Record<EstadoResena, string> = {
  pendiente: "Gracias, la vamos a revisar",
  aprobada: "Publicada",
  rechazada: "No se publicó",
};
