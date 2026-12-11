/*
 * Contrato de las reseñas (app/acciones/resenas.ts y app/acciones/panel/resenas.ts). Va en su
 * propio archivo para no sumar conflictos en ./tipos.ts. Coincide con el contrato provisorio del
 * Visual (componentes/resenas.ts del #75).
 *
 * Tienda:
 *   resenasDelProducto(productoId): Promise<ResenasDeProducto>
 *     ({ resumen: { promedio (un decimal, null sin reseñas), cantidad }, resenas: ResenaPublica[] }:
 *     las aprobadas, de la más nueva a la más vieja. Cacheadas: se renuevan solas al moderar.
 *     No pide sesión)
 *   dejarResena({ pedidoToken, productoId, puntaje, texto }): Promise<ResultadoDejarResena>
 *     (con sesión, desde un pedido propio entregado, o pago si el producto es digital. Puntaje
 *     entero de 1 a 5; texto de 10 a 1000 caracteres. Una por producto y por persona. El autor
 *     es el primer nombre de la cuenta. Entra pendiente)
 *   Mi cuenta: cada pedido trae `productosParaResenar: ProductoParaResenar[]` (vacío si el pedido
 *   todavía no habilita). Ver PedidoDeCuenta.
 *
 * Panel (solo admin):
 *   listarResenasPanel({ estado? }): Promise<ResultadoListaResenasPanel>
 *     (por defecto todas; con estado "pendiente", la cola de moderación. Las más nuevas primero,
 *     hasta 500)
 *   aprobarResena(id) / rechazarResena(id, motivo): Promise<ResultadoModerar>
 *     (motivo de 1 a 300 caracteres. No se manda email: quien la dejó ve "No se publicó" en Mi
 *     cuenta. Las dos quedan en el historial de cambios y renuevan el caché de la ficha)
 */

import type {
  EstadoResena,
  ProductoParaResenar,
  ResenaPanel,
  ResenaPublica,
  ResenasDeProducto,
  ResumenResenas,
} from "@/core/resenas/resenas";
import type { Fallo } from "./tipos";

export type {
  EstadoResena,
  ProductoParaResenar,
  ResenaPanel,
  ResenaPublica,
  ResenasDeProducto,
  ResumenResenas,
};

/** Una reseña del panel (pendiente o ya moderada). */
export type ResenaPendiente = ResenaPanel;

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

export type ResultadoListaResenasPanel =
  { ok: true; resenas: ResenaPanel[] } | Fallo<"no_autorizado">;

export type ResultadoModerar =
  { ok: true } | Fallo<"no_autorizado" | "no_existe" | "motivo_invalido">;
