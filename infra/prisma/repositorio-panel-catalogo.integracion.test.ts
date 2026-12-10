import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  archivarProducto,
  borrarCategoria,
  borrarProducto,
  confirmarArchivo,
  confirmarFoto,
  crearCategoria,
  crearProducto,
  editarProducto,
  listarCategoriasAdmin,
  listarProductosAdmin,
  ordenarCategorias,
  ordenarFotos,
  ordenarProductos,
  prepararArchivo,
  prepararFoto,
  quitarArchivo,
  type DatosProductoPanel,
} from "@/core/catalogo/panel";
import type { DependenciasPanelCatalogo } from "@/core/catalogo/panel-tipos";
import { AlmacenCatalogoFalso } from "@/core/catalogo/pruebas/panel-en-memoria";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { RepositorioPanelCatalogoPrisma } from "./repositorio-panel-catalogo";

const db = clienteDePruebas();
afterAll(() => db.$disconnect());

const AHORA = new Date("2026-12-10T15:00:00Z");
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const PDF = new TextEncoder().encode("%PDF-1.7\n%âãÏÓ\n1 0 obj");
let admin: { usuarioId: string; email: string };
let almacen: AlmacenCatalogoFalso;
let deps: DependenciasPanelCatalogo;

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  const u = await db.user.create({ data: { email: "noah@example.com", rol: "admin" } });
  admin = { usuarioId: u.id, email: u.email! };
  almacen = new AlmacenCatalogoFalso();
  let n = 0;
  deps = {
    repositorio: new RepositorioPanelCatalogoPrisma(db),
    almacen,
    reloj: { ahora: () => AHORA },
    aleatorio: () => `r${++n}`,
  };
});

const base: Omit<DatosProductoPanel, "nombre"> = {
  descripcion: "",
  categoriaId: null,
  visible: true,
  destacado: false,
  fisico: { precio: 650000, stock: 2 },
  digital: null,
};

async function nuevo(nombre: string, extra: Partial<DatosProductoPanel> = {}) {
  const r = await crearProducto(deps, { ...base, ...extra, nombre }, admin);
  if (!r.ok) throw new Error(r.error);
  return r.producto;
}

/** Un pedido pagado con ese producto, y la descarga del archivo si se pasa. */
async function pedidoCon(productoId: string, archivoId?: string) {
  const p = await db.pedido.create({
    data: {
      emailComprador: "ana@example.com",
      nombreComprador: "Ana",
      subtotal: 100,
      costoEnvio: 0,
      total: 100,
      medioPago: "transferencia",
      estado: "pagado",
      tokenSeguimiento: `t-${productoId}-${archivoId ?? ""}`,
      items: {
        create: {
          productoId,
          formato: "digital",
          cantidad: 1,
          precioUnitario: 100,
          nombreProducto: "x",
        },
      },
    },
  });
  if (archivoId)
    await db.descarga.create({ data: { pedidoId: p.id, archivoDigitalId: archivoId } });
}

describe("panel de catálogo con Prisma", () => {
  it("crea, edita formatos y deja la auditoría", async () => {
    const cat = await crearCategoria(deps, { nombre: "Prints" }, admin);
    if (!cat.ok) throw new Error();
    const p = await nuevo("Print café", { categoriaId: cat.categoria.id });
    expect(p).toMatchObject({ slug: "print-cafe", categoriaId: cat.categoria.id, enPedidos: 0 });

    const r = await editarProducto(
      deps,
      p.id,
      { fisico: { precio: 700000, stock: 5 }, digital: { precio: 250000 } },
      admin,
    );
    expect(r).toMatchObject({
      ok: true,
      producto: { fisico: { precio: 700000, stock: 5 }, digital: { precio: 250000, archivos: [] } },
    });
    const sinFisico = await editarProducto(deps, p.id, { fisico: null }, admin);
    expect(sinFisico).toMatchObject({ ok: true, producto: { fisico: null } });

    const cambios = await db.cambioCatalogo.findMany({ orderBy: { creadoEn: "asc" } });
    expect(cambios.map((c) => [c.entidad, c.accion, c.usuarioId])).toEqual([
      ["categoria", "crear", admin.usuarioId],
      ["producto", "crear", admin.usuarioId],
      ["producto", "editar", admin.usuarioId],
      ["producto", "editar", admin.usuarioId],
    ]);
    expect(cambios[2].detalle).toContain("precio físico");
    expect((await listarCategoriasAdmin(deps))[0].productos).toBe(1);
    expect(await borrarCategoria(deps, cat.categoria.id, admin)).toEqual({
      ok: false,
      error: "categoria_con_productos",
    });
  });

  it("no lista los productos del mail club y ordena los demás", async () => {
    await db.producto.create({
      data: { slug: "mail-club-2026-12", nombre: "Carta", tipo: "mail_club" },
    });
    const a = await nuevo("A");
    const b = await nuevo("B");
    expect(await ordenarProductos(deps, [b.id, a.id], admin)).toEqual({ ok: true });
    expect((await listarProductosAdmin(deps)).map((p) => p.nombre)).toEqual(["B", "A"]);
  });

  it("con pedidos no se borra: se archiva", async () => {
    const p = await nuevo("Vendido");
    await pedidoCon(p.id);
    expect(await borrarProducto(deps, p.id, admin)).toEqual({ ok: false, error: "tiene_pedidos" });
    expect(await archivarProducto(deps, p.id, admin)).toMatchObject({
      ok: true,
      producto: { visible: false, archivadoEn: AHORA, enPedidos: 1 },
    });
    const sinPedidos = await nuevo("Nuevo");
    expect(await borrarProducto(deps, sinPedidos.id, admin)).toEqual({ ok: true });
    expect(await db.producto.count({ where: { id: sinPedidos.id } })).toBe(0);
  });

  it("agrega y ordena fotos", async () => {
    const p = await nuevo("Con fotos");
    for (let i = 0; i < 2; i++) {
      const prep = await prepararFoto(deps, p.id);
      if (!prep.ok) throw new Error(prep.error);
      almacen.subir("imagenes", prep.ruta, PNG);
      expect(await confirmarFoto(deps, p.id, prep.ruta, "", admin)).toMatchObject({ ok: true });
    }
    const fotos = (await db.imagenProducto.findMany({ orderBy: { orden: "asc" } })).map(
      (i) => i.id,
    );
    const r = await ordenarFotos(deps, p.id, [fotos[1], fotos[0]], admin);
    expect(r.ok && r.producto.imagenes.map((i) => i.id)).toEqual([fotos[1], fotos[0]]);
  });

  it("archivos digitales: uno que ya está en pedidos no se quita", async () => {
    const p = await nuevo("Pack", { digital: { precio: 100 } });
    const prep = await prepararArchivo(deps, p.id, "pack.pdf");
    if (!prep.ok) throw new Error(prep.error);
    almacen.subir("privado", prep.ruta, PDF);
    const r = await confirmarArchivo(deps, p.id, prep.ruta, "pack.pdf", admin);
    if (!r.ok) throw new Error(r.error);
    const archivo = r.producto.digital!.archivos[0];
    expect(archivo).toMatchObject({ nombre: "pack.pdf", tamanioBytes: PDF.length, enPedidos: 0 });

    await pedidoCon(p.id, archivo.id);
    expect(await quitarArchivo(deps, p.id, archivo.id, admin)).toEqual({
      ok: false,
      error: "archivo_en_pedidos",
    });
    expect(await editarProducto(deps, p.id, { digital: null }, admin)).toEqual({
      ok: false,
      error: "archivo_en_pedidos",
    });
  });

  it("ordena categorías", async () => {
    const a = await crearCategoria(deps, { nombre: "A" }, admin);
    const b = await crearCategoria(deps, { nombre: "B" }, admin);
    if (!a.ok || !b.ok) throw new Error();
    expect(await ordenarCategorias(deps, [b.categoria.id, a.categoria.id], admin)).toEqual({
      ok: true,
    });
    expect((await listarCategoriasAdmin(deps)).map((c) => c.nombre)).toEqual(["B", "A"]);
  });
});
