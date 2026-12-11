import "server-only";
import type { ResenaPublica, ResumenResenas } from "@/componentes/resenas";

// PROVISORIO: las acciones de reseñas las está haciendo el Backend. Hasta que lleguen, ningún
// producto tiene reseñas. Se borra al conectar las reales.

export async function resenasDeProducto(
  productoId: string,
): Promise<{ resumen: ResumenResenas; resenas: ResenaPublica[] }> {
  void productoId;
  return { resumen: { promedio: null, cantidad: 0 }, resenas: [] };
}
