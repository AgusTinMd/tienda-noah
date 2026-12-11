/*
 * Contrato de las reseñas (app/acciones/resenas.ts y app/acciones/panel/resenas.ts). Va en su
 * propio archivo para no sumar conflictos en ./tipos.ts.
 *
 * Tienda (ficha del producto):
 *   resenasDelProducto(productoId): Promise<ResenasDeProducto>
 *     (las aprobadas, de la más nueva a la más vieja, con promedio (un decimal, null si no hay)
 *     y cantidad. Cacheadas: se renuevan solas al moderar. No pide sesión)
 *   miResenaDelProducto(productoId): Promise<ResultadoMiResena>
 *     (con sesión: si puede reseñar y su reseña, si ya dejó una, con su estado. Sin sesión:
 *     sin_sesion. Mostrar el formulario solo con puedeResenar)
 *   dejarResena({ productoId, puntaje, texto, nombre }): Promise<ResultadoDejarResena>
 *     (con sesión. Puede reseñar quien compró el producto: pedido entregado, o pago si compró el
 *     digital. Puntaje entero de 1 a 5; texto opcional, hasta 1000 caracteres; nombre que se
 *     muestra, obligatorio, hasta 60. Una por producto y por persona: mandarla de nuevo la
 *     reemplaza y vuelve a moderación. Entra pendiente: mostrar "La vamos a revisar")
 *
 * Panel (solo admin; sin sesión de admin, no_autorizado):
 *   listarResenasPanel({ estado? }): Promise<ResultadoListaResenasPanel>
 *     (las más nuevas primero, hasta 500; con el producto y el email de quien la dejó)
 *   aprobarResena(id): Promise<ResultadoModerarResena>
 *   rechazarResena(id, motivo): Promise<ResultadoModerarResena>
 *     (motivo obligatorio, hasta 300; no se le manda a nadie. Las dos quedan en el historial de
 *     cambios y renuevan el caché de la ficha. Se puede aprobar una rechazada y al revés)
 */

import type {
  EstadoResena,
  MiResena,
  Resena,
  ResenaPanel,
  ResenasDeProducto,
} from "@/core/resenas/resenas";
import type { Fallo } from "./tipos";

export type { EstadoResena, MiResena, Resena, ResenaPanel, ResenasDeProducto };

export type ResultadoMiResena = ({ ok: true } & MiResena) | Fallo<"sin_sesion">;

export type CampoResena = "puntaje" | "texto" | "nombre";

export type ErrorDejarResena =
  | "sin_sesion"
  | "no_existe"
  | "sin_compra"
  | "puntaje_invalido"
  | "texto_largo"
  | "nombre_invalido";

export type ResultadoDejarResena =
  | { ok: true; resena: NonNullable<MiResena["resena"]> }
  | (Fallo<ErrorDejarResena> & { campo?: CampoResena });

export type ResultadoListaResenasPanel =
  { ok: true; resenas: ResenaPanel[] } | Fallo<"no_autorizado">;

export type ResultadoModerarResena =
  { ok: true; resena: Resena } | Fallo<"no_autorizado" | "no_existe" | "falta_motivo">;
