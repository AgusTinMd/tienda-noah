"use server";

import type { AdminCatalogo } from "@/core/catalogo/panel-tipos";
import { panelCatalogo } from "@/infra/panel-catalogo";
import { usuarioAdmin } from "@/infra/sesion";
import { MENSAJES_CATALOGO } from "../mensajes";
import type {
  CambiosProductoPanelEntrada,
  DatosProductoPanelEntrada,
  ErrorCatalogoPanel,
  Fallo,
  FiltroProductosPanel,
  ResultadoAccionCatalogo,
  ResultadoCategoriaPanel,
  ResultadoCategoriasPanel,
  ResultadoListaProductosPanel,
  ResultadoProductoPanel,
  ResultadoSubidaPanel,
} from "../tipos";

/*
 * Panel de catálogo (solo admin). Contrato en ../tipos.ts. Cada acción lee el rol de la base
 * (`usuarioAdmin`): sin sesión de admin devuelve no_autorizado y no toca nada. Lo que llega del
 * navegador se limpia acá; las reglas (validaciones, slug, pedidos) las aplica core.
 */

type Contexto = "producto" | "foto" | "archivo" | "categoria";

function fallo(
  error: ErrorCatalogoPanel,
  contexto: Contexto = "producto",
): Fallo<ErrorCatalogoPanel> {
  const clave =
    contexto === "categoria" && error === "no_existe"
      ? "categoria_no_existe"
      : contexto === "foto" && error === "tipo_invalido"
        ? "foto_tipo_invalido"
        : contexto === "foto" && error === "muy_grande"
          ? "foto_muy_grande"
          : error;
  return { ok: false, error, mensaje: MENSAJES_CATALOGO[clave] };
}

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const id = (v: unknown) => texto(v, 100);
/** Un número tal cual; cualquier otra cosa queda NaN y core la rechaza. */
const numero = (v: unknown) => (typeof v === "number" ? v : NaN);
const bool = (v: unknown, porDefecto: boolean) => (typeof v === "boolean" ? v : porDefecto);
const ESTADOS = ["publicados", "ocultos", "archivados", "todos"] as const;

const fisico = (v: unknown) => {
  if (v === null || v === undefined) return null;
  const f = v as { precio?: unknown; stock?: unknown };
  return { precio: numero(f.precio), stock: numero(f.stock) };
};
const digital = (v: unknown) =>
  v === null || v === undefined ? null : { precio: numero((v as { precio?: unknown }).precio) };
const categoriaId = (v: unknown) => (typeof v === "string" && v.trim() ? id(v) : null);

/** Lista de ids, o null si no es una lista de textos. */
function ids(v: unknown): string[] | null {
  if (!Array.isArray(v) || v.length > 1000 || !v.every((x) => typeof x === "string")) return null;
  return v.map(id);
}

async function adminActual(): Promise<AdminCatalogo | null> {
  const admin = await usuarioAdmin();
  return admin ? { usuarioId: admin.id, email: admin.email } : null;
}

/** Corre la acción si hay admin y traduce el error de core. */
async function conAdmin<R extends { ok: boolean }>(
  contexto: Contexto,
  accion: (admin: AdminCatalogo) => Promise<R>,
) {
  const admin = await adminActual();
  if (!admin) return fallo("no_autorizado");
  const r = await accion(admin);
  if (!r.ok) return fallo((r as unknown as { error: ErrorCatalogoPanel }).error, contexto);
  return r as Extract<R, { ok: true }>;
}

// ───────────────────────────── Productos ─────────────────────────────

export async function listarProductosPanel(
  filtro: FiltroProductosPanel = {},
): Promise<ResultadoListaProductosPanel> {
  if (!(await adminActual())) return fallo("no_autorizado") as Fallo<"no_autorizado">;
  const f = filtro ?? {};
  const productos = await panelCatalogo.listarProductos({
    texto: texto(f.busqueda, 100),
    estado: ESTADOS.find((e) => e === f.estado),
    ...(f.categoriaId !== undefined ? { categoriaId: categoriaId(f.categoriaId) } : {}),
  });
  return { ok: true, productos };
}

export async function verProductoPanel(productoId: string): Promise<ResultadoProductoPanel> {
  return conAdmin("producto", () => panelCatalogo.verProducto(id(productoId)));
}

export async function crearProductoPanel(
  datos: DatosProductoPanelEntrada,
): Promise<ResultadoProductoPanel> {
  return conAdmin("producto", (admin) => {
    const d = datos ?? ({} as DatosProductoPanelEntrada);
    return panelCatalogo.crearProducto(
      {
        nombre: texto(d.nombre, 200),
        slug: texto(d.slug, 100) || undefined,
        descripcion: typeof d.descripcion === "string" ? d.descripcion.trim().slice(0, 6000) : "",
        categoriaId: categoriaId(d.categoriaId),
        visible: bool(d.visible, true),
        destacado: bool(d.destacado, false),
        fisico: fisico(d.fisico),
        digital: digital(d.digital),
      },
      admin,
    );
  });
}

export async function editarProductoPanel(
  productoId: string,
  cambios: CambiosProductoPanelEntrada,
): Promise<ResultadoProductoPanel> {
  return conAdmin("producto", (admin) => {
    const c = cambios ?? {};
    const limpios: Parameters<typeof panelCatalogo.editarProducto>[1] = {};
    if (c.nombre !== undefined) limpios.nombre = texto(c.nombre, 200);
    if (c.slug !== undefined) limpios.slug = texto(c.slug, 100);
    if (c.descripcion !== undefined) {
      limpios.descripcion =
        typeof c.descripcion === "string" ? c.descripcion.trim().slice(0, 6000) : "";
    }
    if (c.categoriaId !== undefined) limpios.categoriaId = categoriaId(c.categoriaId);
    if (c.destacado !== undefined) limpios.destacado = c.destacado === true;
    if (c.fisico !== undefined) limpios.fisico = fisico(c.fisico);
    if (c.digital !== undefined) limpios.digital = digital(c.digital);
    return panelCatalogo.editarProducto(id(productoId), limpios, admin);
  });
}

export async function publicarProducto(productoId: string): Promise<ResultadoProductoPanel> {
  return conAdmin("producto", (admin) =>
    panelCatalogo.cambiarVisibilidad(id(productoId), true, admin),
  );
}

export async function ocultarProducto(productoId: string): Promise<ResultadoProductoPanel> {
  return conAdmin("producto", (admin) =>
    panelCatalogo.cambiarVisibilidad(id(productoId), false, admin),
  );
}

export async function archivarProducto(productoId: string): Promise<ResultadoProductoPanel> {
  return conAdmin("producto", (admin) => panelCatalogo.archivarProducto(id(productoId), admin));
}

export async function restaurarProducto(productoId: string): Promise<ResultadoProductoPanel> {
  return conAdmin("producto", (admin) => panelCatalogo.restaurarProducto(id(productoId), admin));
}

export async function borrarProducto(productoId: string): Promise<ResultadoAccionCatalogo> {
  return conAdmin("producto", (admin) => panelCatalogo.borrarProducto(id(productoId), admin));
}

export async function ordenarProductos(productoIds: string[]): Promise<ResultadoAccionCatalogo> {
  return conAdmin("producto", async (admin) => {
    const lista = ids(productoIds);
    return lista
      ? panelCatalogo.ordenarProductos(lista, admin)
      : { ok: false as const, error: "lista_invalida" as const };
  });
}

// ───────────────────────────── Fotos ─────────────────────────────

export async function prepararFotoProducto(productoId: string): Promise<ResultadoSubidaPanel> {
  return conAdmin("foto", () => panelCatalogo.prepararFoto(id(productoId)));
}

export async function confirmarFotoProducto(
  productoId: string,
  ruta: string,
  alt = "",
): Promise<ResultadoProductoPanel> {
  return conAdmin("foto", (admin) =>
    panelCatalogo.confirmarFoto(id(productoId), texto(ruta, 300), texto(alt, 200), admin),
  );
}

export async function ordenarFotos(
  productoId: string,
  fotoIds: string[],
): Promise<ResultadoProductoPanel> {
  return conAdmin("foto", async (admin) => {
    const lista = ids(fotoIds);
    return lista
      ? panelCatalogo.ordenarFotos(id(productoId), lista, admin)
      : { ok: false as const, error: "lista_invalida" as const };
  });
}

export async function quitarFoto(
  productoId: string,
  fotoId: string,
): Promise<ResultadoProductoPanel> {
  return conAdmin("foto", (admin) => panelCatalogo.quitarFoto(id(productoId), id(fotoId), admin));
}

// ───────────────────────────── Archivos digitales ─────────────────────────────

export async function prepararArchivoDigital(
  productoId: string,
  nombre: string,
): Promise<ResultadoSubidaPanel> {
  return conAdmin("archivo", () =>
    panelCatalogo.prepararArchivo(id(productoId), texto(nombre, 200)),
  );
}

export async function confirmarArchivoDigital(
  productoId: string,
  ruta: string,
  nombre: string,
): Promise<ResultadoProductoPanel> {
  return conAdmin("archivo", (admin) =>
    panelCatalogo.confirmarArchivo(id(productoId), texto(ruta, 400), texto(nombre, 200), admin),
  );
}

export async function quitarArchivoDigital(
  productoId: string,
  archivoId: string,
): Promise<ResultadoProductoPanel> {
  return conAdmin("archivo", (admin) =>
    panelCatalogo.quitarArchivo(id(productoId), id(archivoId), admin),
  );
}

// ───────────────────────────── Categorías ─────────────────────────────

export async function listarCategoriasPanel(): Promise<ResultadoCategoriasPanel> {
  if (!(await adminActual())) return fallo("no_autorizado") as Fallo<"no_autorizado">;
  return { ok: true, categorias: await panelCatalogo.listarCategorias() };
}

export async function crearCategoriaPanel(datos: {
  nombre: string;
  slug?: string;
  visible?: boolean;
}): Promise<ResultadoCategoriaPanel> {
  return conAdmin("categoria", (admin) =>
    panelCatalogo.crearCategoria(
      {
        nombre: texto(datos?.nombre, 100),
        slug: texto(datos?.slug, 100) || undefined,
        visible: bool(datos?.visible, true),
      },
      admin,
    ),
  );
}

export async function editarCategoriaPanel(
  categoria: string,
  cambios: { nombre?: string; slug?: string; visible?: boolean },
): Promise<ResultadoCategoriaPanel> {
  return conAdmin("categoria", (admin) => {
    const c = cambios ?? {};
    const limpios: { nombre?: string; slug?: string; visible?: boolean } = {};
    if (c.nombre !== undefined) limpios.nombre = texto(c.nombre, 100);
    if (c.slug !== undefined) limpios.slug = texto(c.slug, 100);
    if (c.visible !== undefined) limpios.visible = c.visible === true;
    return panelCatalogo.editarCategoria(id(categoria), limpios, admin);
  });
}

export async function borrarCategoriaPanel(categoria: string): Promise<ResultadoAccionCatalogo> {
  return conAdmin("categoria", (admin) => panelCatalogo.borrarCategoria(id(categoria), admin));
}

export async function ordenarCategorias(categoriaIds: string[]): Promise<ResultadoAccionCatalogo> {
  return conAdmin("categoria", async (admin) => {
    const lista = ids(categoriaIds);
    return lista
      ? panelCatalogo.ordenarCategorias(lista, admin)
      : { ok: false as const, error: "lista_invalida" as const };
  });
}
