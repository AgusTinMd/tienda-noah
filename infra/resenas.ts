import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { cliente } from "@/cliente";
import {
  aprobarResena,
  dejarResena,
  listarResenasPanel,
  productosParaResenar,
  rechazarResena,
  resenasPublicas,
  type AdminResenas,
  type DependenciasResenas,
  type EstadoResena,
  type PedidoParaResenar,
  type ProductoParaResenar,
} from "@/core/resenas/resenas";
import { obtenerPrisma } from "./prisma/cliente";
import { RepositorioResenasPrisma } from "./prisma/resenas";
import { relojDelSistema } from "./sistema";

/** Etiquetas del caché de las reseñas públicas: todas, y las de un producto. */
export const ETIQUETA_RESENAS = "resenas";
export const etiquetaResenasDe = (productoId: string) => `resenas:${productoId}`;

function deps(): DependenciasResenas {
  return {
    resenas: new RepositorioResenasPrisma(obtenerPrisma()),
    reloj: relojDelSistema,
    prefijoPedido: cliente.prefijoPedido,
  };
}

/**
 * Las aprobadas de un producto, con promedio y cantidad. Cacheadas hasta que se modere una
 * reseña de ese producto (updateTag con etiquetaResenasDe). No dependen de la hora.
 */
async function resenasCacheadas(productoId: string) {
  "use cache";
  cacheTag(ETIQUETA_RESENAS, etiquetaResenasDe(productoId));
  cacheLife("days");
  return resenasPublicas(deps(), productoId);
}

/**
 * Reseñas. No chequea la sesión ni el rol: lo hacen las acciones de app/acciones/ antes de
 * llamar acá. `publicas` es para la ficha del producto (Server Component).
 */
export const resenas = {
  publicas: (productoId: string) => resenasCacheadas(productoId),
  dejar: (
    usuarioId: string,
    datos: { pedidoToken: string; productoId: string; puntaje: number; texto: string },
  ) => dejarResena(deps(), usuarioId, datos),
  /**
   * Para Mi cuenta: los productos que se pueden reseñar de cada pedido, por id de pedido. Una
   * sola consulta de reseñas de la persona para todos los pedidos.
   */
  paraResenar: async (
    usuarioId: string,
    pedidos: readonly PedidoParaResenar[],
  ): Promise<Map<string, ProductoParaResenar[]>> => {
    const propias = await new RepositorioResenasPrisma(obtenerPrisma()).delUsuario(usuarioId);
    return new Map(pedidos.map((p) => [p.id, productosParaResenar(p, propias)]));
  },
  listarPanel: (estado?: EstadoResena) => listarResenasPanel(deps(), { estado }),
  aprobar: (id: string, admin: AdminResenas) => aprobarResena(deps(), id, admin),
  rechazar: (id: string, motivo: string, admin: AdminResenas) =>
    rechazarResena(deps(), id, motivo, admin),
};
