import "server-only";
import * as panel from "@/core/catalogo/panel";
import type {
  AdminCatalogo,
  FiltroProductosAdmin,
  ProductoAdmin,
} from "@/core/catalogo/panel-tipos";
import { filaProductoPanel, productoPanel } from "@/core/catalogo/panel-vista";
import { ConsultasPanelPrisma } from "./prisma/consultas-panel";
import { obtenerPrisma } from "./prisma/cliente";
import { dependenciasPanelCatalogo } from "./servidor";
import { urlPublicaImagen } from "./storage/urls";

/**
 * Panel de catálogo de Noah, del lado del servidor. No chequea permisos: lo hacen las acciones
 * de app/acciones/panel/ (solo admin) antes de llamar acá. Devuelve las vistas para las
 * pantallas (fotos con URL pública, archivos sin su ruta del bucket privado).
 */

function urlImagen(ruta: string): string {
  const url = process.env.SUPABASE_URL;
  if (!url) throw new Error("Falta SUPABASE_URL en el entorno (ver .env.example).");
  return urlPublicaImagen(url, ruta);
}

const vista = (p: ProductoAdmin) => productoPanel(p, urlImagen);

/** Pasa el producto de los resultados de core a la vista. */
function conVista<R extends { ok: boolean }>(r: R) {
  return r.ok && "producto" in r
    ? { ...r, producto: vista(r.producto as ProductoAdmin) }
    : (r as Exclude<R, { ok: true }>);
}

export const panelCatalogo = {
  async listarProductos(filtro: FiltroProductosAdmin) {
    const deps = dependenciasPanelCatalogo();
    const [productos, categorias, umbral] = await Promise.all([
      panel.listarProductosAdmin(deps, filtro),
      deps.repositorio.listarCategorias(),
      new ConsultasPanelPrisma(obtenerPrisma()).umbralStockBajo(),
    ]);
    const porId = new Map(categorias.map((c) => [c.id, c]));
    return productos.map((p) => filaProductoPanel(p, porId, umbral, urlImagen));
  },

  async verProducto(id: string) {
    return conVista(await panel.verProductoAdmin(dependenciasPanelCatalogo(), id));
  },
  async crearProducto(datos: panel.DatosProductoPanel, admin: AdminCatalogo) {
    return conVista(await panel.crearProducto(dependenciasPanelCatalogo(), datos, admin));
  },
  async editarProducto(
    id: string,
    cambios: Parameters<typeof panel.editarProducto>[2],
    admin: AdminCatalogo,
  ) {
    return conVista(await panel.editarProducto(dependenciasPanelCatalogo(), id, cambios, admin));
  },
  async cambiarVisibilidad(id: string, visible: boolean, admin: AdminCatalogo) {
    return conVista(
      await panel.cambiarVisibilidad(dependenciasPanelCatalogo(), id, visible, admin),
    );
  },
  async archivarProducto(id: string, admin: AdminCatalogo) {
    return conVista(await panel.archivarProducto(dependenciasPanelCatalogo(), id, admin));
  },
  async restaurarProducto(id: string, admin: AdminCatalogo) {
    return conVista(await panel.restaurarProducto(dependenciasPanelCatalogo(), id, admin));
  },
  borrarProducto: (id: string, admin: AdminCatalogo) =>
    panel.borrarProducto(dependenciasPanelCatalogo(), id, admin),
  ordenarProductos: (ids: readonly string[], admin: AdminCatalogo) =>
    panel.ordenarProductos(dependenciasPanelCatalogo(), ids, admin),

  prepararFoto: (id: string) => panel.prepararFoto(dependenciasPanelCatalogo(), id),
  async confirmarFoto(id: string, ruta: string, alt: string, admin: AdminCatalogo) {
    return conVista(await panel.confirmarFoto(dependenciasPanelCatalogo(), id, ruta, alt, admin));
  },
  async ordenarFotos(id: string, ids: readonly string[], admin: AdminCatalogo) {
    return conVista(await panel.ordenarFotos(dependenciasPanelCatalogo(), id, ids, admin));
  },
  async quitarFoto(id: string, fotoId: string, admin: AdminCatalogo) {
    return conVista(await panel.quitarFoto(dependenciasPanelCatalogo(), id, fotoId, admin));
  },

  prepararArchivo: (id: string, nombre: string) =>
    panel.prepararArchivo(dependenciasPanelCatalogo(), id, nombre),
  async confirmarArchivo(id: string, ruta: string, nombre: string, admin: AdminCatalogo) {
    return conVista(
      await panel.confirmarArchivo(dependenciasPanelCatalogo(), id, ruta, nombre, admin),
    );
  },
  async quitarArchivo(id: string, archivoId: string, admin: AdminCatalogo) {
    return conVista(await panel.quitarArchivo(dependenciasPanelCatalogo(), id, archivoId, admin));
  },

  listarCategorias: () => panel.listarCategoriasAdmin(dependenciasPanelCatalogo()),
  crearCategoria: (
    datos: { nombre: string; slug?: string; visible?: boolean },
    admin: AdminCatalogo,
  ) => panel.crearCategoria(dependenciasPanelCatalogo(), datos, admin),
  editarCategoria: (
    id: string,
    cambios: { nombre?: string; slug?: string; visible?: boolean },
    admin: AdminCatalogo,
  ) => panel.editarCategoria(dependenciasPanelCatalogo(), id, cambios, admin),
  borrarCategoria: (id: string, admin: AdminCatalogo) =>
    panel.borrarCategoria(dependenciasPanelCatalogo(), id, admin),
  ordenarCategorias: (ids: readonly string[], admin: AdminCatalogo) =>
    panel.ordenarCategorias(dependenciasPanelCatalogo(), ids, admin),
};
