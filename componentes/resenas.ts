import type { CampoResena, EstadoResena } from "@/app/acciones/tipos-resenas";

export type {
  CampoResena,
  DatosResena,
  EstadoResena,
  ProductoParaResenar,
  ResenaPanel,
  ResenaPublica,
  ResenasDeProducto,
  ResultadoDejarResena,
  ResultadoListaResenasPanel,
  ResultadoModerar,
  ResumenResenas,
} from "@/app/acciones/tipos-resenas";

/** Los mismos topes que valida el servidor. */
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
