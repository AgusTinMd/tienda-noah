import type { CampoResena, EstadoResena } from "@/app/acciones/tipos-resenas";

export type {
  CampoResena,
  EstadoResena,
  MiResena,
  ResenaPanel,
  ResenasDeProducto,
  ResultadoDejarResena,
  ResultadoListaResenasPanel,
  ResultadoMiResena,
  ResultadoModerarResena,
} from "@/app/acciones/tipos-resenas";

/** Los mismos topes que guarda el servidor (RESENAS en core/resenas). */
export const TOPES_RESENA = { texto: 1000, nombre: 60, motivo: 300 } as const;

/** "4,5" (con coma y un decimal solo si hace falta). */
export const puntajeTexto = (puntaje: number) =>
  new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 }).format(
    Math.round(puntaje * 10) / 10,
  );

/** "4,5 de 5", para leer las estrellas. */
export const textoEstrellas = (puntaje: number) => `${puntajeTexto(puntaje)} de 5`;

export const textoCantidad = (cantidad: number) =>
  cantidad === 1 ? "1 reseña" : `${cantidad} reseñas`;

/** El primer nombre, para proponer como nombre visible de la reseña. */
export const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0] ?? "";

/** Revisa el formulario antes de mandarlo: devuelve el error de cada campo, si hay. */
export function revisarResena(datos: {
  puntaje: number | null;
  texto: string;
  nombre: string;
}): Partial<Record<CampoResena, string>> {
  const errores: Partial<Record<CampoResena, string>> = {};
  if (!datos.puntaje || datos.puntaje < 1 || datos.puntaje > 5)
    errores.puntaje = "Elegí de 1 a 5 estrellas.";
  if (datos.texto.trim().length > TOPES_RESENA.texto)
    errores.texto = `Puede tener hasta ${TOPES_RESENA.texto} caracteres.`;
  const nombre = datos.nombre.trim();
  if (!nombre) errores.nombre = "Poné el nombre que querés que se vea.";
  else if (nombre.length > TOPES_RESENA.nombre)
    errores.nombre = `Puede tener hasta ${TOPES_RESENA.nombre} caracteres.`;
  return errores;
}

/** El estado de una reseña propia, como lo lee quien la dejó. */
export const estadoResenaTexto: Record<EstadoResena, string> = {
  pendiente: "La vamos a revisar",
  aprobada: "Publicada",
  rechazada: "No se publicó",
};
