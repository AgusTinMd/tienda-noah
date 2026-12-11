import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  aprobarResena,
  dejarResena,
  listarResenasPanel,
  miResena,
  rechazarResena,
  resenasPublicas,
  type AdminResenas,
  type DependenciasResenas,
  type EstadoResena,
} from "@/core/resenas/resenas";
import { obtenerPrisma } from "./prisma/cliente";
import { ComprasParaResenarPrisma, RepositorioResenasPrisma } from "./prisma/resenas";
import { relojDelSistema } from "./sistema";

/** Etiquetas del caché de las reseñas públicas: todas, y las de un producto. */
export const ETIQUETA_RESENAS = "resenas";
export const etiquetaResenasDe = (productoId: string) => `resenas:${productoId}`;

function deps(): DependenciasResenas {
  const db = obtenerPrisma();
  return {
    resenas: new RepositorioResenasPrisma(db),
    compras: new ComprasParaResenarPrisma(db),
    reloj: relojDelSistema,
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
  mia: (usuarioId: string, productoId: string) => miResena(deps(), usuarioId, productoId),
  dejar: (
    usuarioId: string,
    datos: { productoId: string; puntaje: number; texto: string; nombre: string },
  ) => dejarResena(deps(), usuarioId, datos),
  listarPanel: (estado?: EstadoResena) => listarResenasPanel(deps(), { estado }),
  aprobar: (id: string, admin: AdminResenas) => aprobarResena(deps(), id, admin),
  rechazar: (id: string, motivo: string, admin: AdminResenas) =>
    rechazarResena(deps(), id, motivo, admin),
};
