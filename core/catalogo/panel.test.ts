import { beforeEach, describe, expect, it } from "vitest";
import {
  archivarProducto,
  borrarCategoria,
  borrarProducto,
  cambiarVisibilidad,
  confirmarArchivo,
  confirmarFoto,
  crearCategoria,
  crearProducto,
  editarCategoria,
  editarProducto,
  listarCategoriasAdmin,
  listarProductosAdmin,
  ordenarCategorias,
  ordenarFotos,
  ordenarProductos,
  prepararArchivo,
  prepararFoto,
  quitarArchivo,
  quitarFoto,
  restaurarProducto,
  verProductoAdmin,
  type DatosProductoPanel,
} from "./panel";
import type { DependenciasPanelCatalogo } from "./panel-tipos";
import {
  AlmacenCatalogoFalso,
  RepositorioPanelCatalogoEnMemoria,
} from "./pruebas/panel-en-memoria";

const ADMIN = { usuarioId: "u1", email: "noah@example.com" };
const AHORA = new Date("2026-12-10T15:00:00Z");
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const PDF = new TextEncoder().encode("%PDF-1.7\n%âãÏÓ\n1 0 obj");

let repo: RepositorioPanelCatalogoEnMemoria;
let almacen: AlmacenCatalogoFalso;
let deps: DependenciasPanelCatalogo;
let n = 0;

beforeEach(() => {
  repo = new RepositorioPanelCatalogoEnMemoria();
  almacen = new AlmacenCatalogoFalso();
  n = 0;
  deps = { repositorio: repo, almacen, reloj: { ahora: () => AHORA }, aleatorio: () => `r${++n}` };
});

const datos: DatosProductoPanel = {
  nombre: "Print café",
  descripcion: "Print A5",
  categoriaId: null,
  visible: true,
  destacado: false,
  fisico: { precio: 650000, stock: 2 },
  digital: null,
};

async function nuevo(extra: Partial<DatosProductoPanel> = {}) {
  const r = await crearProducto(deps, { ...datos, ...extra }, ADMIN);
  if (!r.ok) throw new Error(r.error);
  return r.producto;
}

describe("crearProducto", () => {
  it("genera el slug del nombre, lo pone último y deja registro", async () => {
    repo.sembrar({ nombre: "Otro", orden: 4 });
    const p = await nuevo();
    expect(p).toMatchObject({ slug: "print-cafe", orden: 5, fisico: { precio: 650000, stock: 2 } });
    expect(repo.cambios).toEqual([
      expect.objectContaining({
        entidad: "producto",
        entidadId: p.id,
        accion: "crear",
        admin: ADMIN,
        en: AHORA,
      }),
    ]);
  });

  it("si el slug generado está tomado le agrega -2; uno elegido a mano tiene que estar libre", async () => {
    await nuevo();
    expect((await nuevo()).slug).toBe("print-cafe-2");
    expect(await crearProducto(deps, { ...datos, slug: "print-cafe" }, ADMIN)).toEqual({
      ok: false,
      error: "slug_en_uso",
    });
    expect(await crearProducto(deps, { ...datos, slug: "Print Café" }, ADMIN)).toEqual({
      ok: false,
      error: "slug_invalido",
    });
    expect((await nuevo({ slug: "cafe" })).slug).toBe("cafe");
  });

  it("valida los datos y que la categoría exista", async () => {
    expect(await crearProducto(deps, { ...datos, fisico: null }, ADMIN)).toEqual({
      ok: false,
      error: "sin_formatos",
    });
    expect(await crearProducto(deps, { ...datos, categoriaId: "nada" }, ADMIN)).toEqual({
      ok: false,
      error: "categoria_inexistente",
    });
    expect(repo.productos.size).toBe(0);
  });
});

describe("listar y ver", () => {
  it("lista sin los del mail club ni los archivados, con filtro por categoría, texto y estado", async () => {
    const cat = await crearCategoria(deps, { nombre: "Prints" }, ADMIN);
    if (!cat.ok) throw new Error();
    const a = await nuevo({ nombre: "Print Café", categoriaId: cat.categoria.id });
    const b = await nuevo({ nombre: "Gato gris", visible: false });
    const c = await nuevo({ nombre: "Gato viejo" });
    await archivarProducto(deps, c.id, ADMIN);
    repo.sembrar({ nombre: "Carta diciembre", tipo: "mail_club" });

    const ids = async (f: Parameters<typeof listarProductosAdmin>[1]) =>
      (await listarProductosAdmin(deps, f)).map((p) => p.id);
    expect(await ids({})).toEqual([a.id, b.id]);
    expect(await ids({ categoriaId: cat.categoria.id })).toEqual([a.id]);
    expect(await ids({ categoriaId: null })).toEqual([b.id]);
    expect(await ids({ texto: "CAFE" })).toEqual([a.id]);
    expect(await ids({ estado: "ocultos" })).toEqual([b.id]);
    expect(await ids({ estado: "publicados" })).toEqual([a.id]);
    expect(await ids({ estado: "archivados" })).toEqual([c.id]);
    expect(await ids({ estado: "todos" })).toEqual([a.id, b.id, c.id]);
  });

  it("no muestra los productos del mail club", async () => {
    const mc = repo.sembrar({ nombre: "Carta", tipo: "mail_club" });
    expect(await verProductoAdmin(deps, mc.id)).toEqual({ ok: false, error: "no_existe" });
    expect(await editarProducto(deps, mc.id, { nombre: "x" }, ADMIN)).toEqual({
      ok: false,
      error: "no_existe",
    });
  });
});

describe("editarProducto", () => {
  it("cambia los datos y anota qué cambió", async () => {
    const p = await nuevo();
    const r = await editarProducto(
      deps,
      p.id,
      {
        nombre: "Print café grande",
        fisico: { precio: 700000, stock: 5 },
        digital: { precio: 250000 },
      },
      ADMIN,
    );
    expect(r).toMatchObject({
      ok: true,
      producto: {
        nombre: "Print café grande",
        slug: "print-cafe",
        fisico: { precio: 700000, stock: 5 },
      },
    });
    expect(repo.cambios.at(-1)).toMatchObject({ accion: "editar" });
    expect(repo.cambios.at(-1)!.detalle).toContain("nombre");
    expect(repo.cambios.at(-1)!.detalle).toContain("formato digital");
  });

  it("valida el resultado, el slug y la categoría", async () => {
    const p = await nuevo();
    await nuevo({ nombre: "Otro" });
    expect(await editarProducto(deps, p.id, { fisico: null }, ADMIN)).toEqual({
      ok: false,
      error: "sin_formatos",
    });
    expect(await editarProducto(deps, p.id, { slug: "otro" }, ADMIN)).toEqual({
      ok: false,
      error: "slug_en_uso",
    });
    expect(await editarProducto(deps, p.id, { slug: "print-cafe" }, ADMIN)).toMatchObject({
      ok: true,
    });
    expect(await editarProducto(deps, p.id, { categoriaId: "nada" }, ADMIN)).toEqual({
      ok: false,
      error: "categoria_inexistente",
    });
    expect(await editarProducto(deps, "nada", { nombre: "x" }, ADMIN)).toEqual({
      ok: false,
      error: "no_existe",
    });
  });

  it("no quita el formato digital si alguno de sus archivos ya está en pedidos", async () => {
    const p = repo.sembrar({
      nombre: "Pack",
      digital: {
        precio: 100,
        archivos: [
          { id: "a1", nombre: "x.png", ruta: "digitales/p/x.png", tamanioBytes: 1, enPedidos: 1 },
        ],
      },
      fisico: { precio: 100, stock: 1 },
    });
    expect(await editarProducto(deps, p.id, { digital: null }, ADMIN)).toEqual({
      ok: false,
      error: "archivo_en_pedidos",
    });
  });

  it("al quitar el formato digital sin pedidos borra sus archivos del bucket", async () => {
    const p = repo.sembrar({
      nombre: "Pack",
      digital: {
        precio: 100,
        archivos: [
          { id: "a1", nombre: "x.png", ruta: "digitales/p/x.png", tamanioBytes: 1, enPedidos: 0 },
        ],
      },
      fisico: { precio: 100, stock: 1 },
    });
    expect(await editarProducto(deps, p.id, { digital: null }, ADMIN)).toMatchObject({ ok: true });
    expect(almacen.borrados).toEqual(["privado/digitales/p/x.png"]);
  });
});

describe("publicar, ocultar, archivar y borrar", () => {
  it("publica y oculta; un archivado no se publica", async () => {
    const p = await nuevo();
    expect(await cambiarVisibilidad(deps, p.id, false, ADMIN)).toMatchObject({
      ok: true,
      producto: { visible: false },
    });
    expect(repo.cambios.at(-1)).toMatchObject({ accion: "ocultar" });
    await archivarProducto(deps, p.id, ADMIN);
    expect(await cambiarVisibilidad(deps, p.id, true, ADMIN)).toEqual({
      ok: false,
      error: "archivado",
    });
  });

  it("archivar lo oculta y restaurar lo deja oculto, sin archivar", async () => {
    const p = await nuevo();
    expect(await archivarProducto(deps, p.id, ADMIN)).toMatchObject({
      ok: true,
      producto: { visible: false, archivadoEn: AHORA },
    });
    expect(await restaurarProducto(deps, p.id, ADMIN)).toMatchObject({
      ok: true,
      producto: { visible: false, archivadoEn: null },
    });
  });

  it("borra uno sin pedidos (y sus fotos y archivos); con pedidos, solo se archiva", async () => {
    const sin = repo.sembrar({
      nombre: "Sin",
      imagenes: [{ id: "i1", ruta: "productos/x/1", alt: "", orden: 0 }],
      digital: {
        precio: 1,
        archivos: [{ id: "a1", nombre: "x", ruta: "digitales/x/1", tamanioBytes: 1, enPedidos: 0 }],
      },
    });
    const con = repo.sembrar({ nombre: "Con", enPedidos: 3 });
    expect(await borrarProducto(deps, sin.id, ADMIN)).toEqual({ ok: true });
    expect(repo.productos.has(sin.id)).toBe(false);
    expect(almacen.borrados).toEqual(["imagenes/productos/x/1", "privado/digitales/x/1"]);
    expect(repo.cambios.at(-1)).toMatchObject({ accion: "borrar", entidadId: sin.id });
    expect(await borrarProducto(deps, con.id, ADMIN)).toEqual({
      ok: false,
      error: "tiene_pedidos",
    });
  });
});

describe("ordenarProductos", () => {
  it("recibe la lista completa de ids (sin archivados) y los ordena", async () => {
    const a = await nuevo({ nombre: "A" });
    const b = await nuevo({ nombre: "B" });
    expect(await ordenarProductos(deps, [b.id, a.id], ADMIN)).toEqual({ ok: true });
    expect((await listarProductosAdmin(deps, {})).map((p) => p.id)).toEqual([b.id, a.id]);
    expect(await ordenarProductos(deps, [b.id], ADMIN)).toEqual({
      ok: false,
      error: "lista_invalida",
    });
    expect(await ordenarProductos(deps, [b.id, b.id], ADMIN)).toEqual({
      ok: false,
      error: "lista_invalida",
    });
  });
});

describe("fotos", () => {
  it("prepara una subida firmada al bucket imagenes y confirma la foto validando el contenido", async () => {
    const p = await nuevo();
    const prep = await prepararFoto(deps, p.id);
    expect(prep).toEqual({
      ok: true,
      ruta: `productos/${p.id}/r1`,
      urlSubida: `https://storage.test/subir/imagenes/productos/${p.id}/r1`,
      limites: {
        tiposPermitidos: ["image/jpeg", "image/png", "image/webp"],
        tamanioMaximoBytes: 5242880,
      },
    });
    if (!prep.ok) throw new Error();
    almacen.subir("imagenes", prep.ruta, PNG);
    const r = await confirmarFoto(deps, p.id, prep.ruta, "Print café", ADMIN);
    expect(r).toMatchObject({
      ok: true,
      producto: { imagenes: [{ ruta: prep.ruta, alt: "Print café", orden: 0 }] },
    });
    // Doble confirmación: no la agrega dos veces.
    expect(await confirmarFoto(deps, p.id, prep.ruta, "Print café", ADMIN)).toMatchObject({
      ok: true,
    });
    expect(
      (await verProductoAdmin(deps, p.id)).ok && repo.productos.get(p.id)!.imagenes,
    ).toHaveLength(1);
  });

  it("rechaza y borra lo que no es JPG, PNG o WebP, y rechaza rutas ajenas o archivos que no están", async () => {
    const p = await nuevo();
    const prep = await prepararFoto(deps, p.id);
    if (!prep.ok) throw new Error();
    expect(await confirmarFoto(deps, p.id, prep.ruta, "", ADMIN)).toEqual({
      ok: false,
      error: "sin_archivo",
    });
    almacen.subir("imagenes", prep.ruta, PDF);
    expect(await confirmarFoto(deps, p.id, prep.ruta, "", ADMIN)).toEqual({
      ok: false,
      error: "tipo_invalido",
    });
    expect(almacen.borrados).toEqual([`imagenes/${prep.ruta}`]);
    expect(await confirmarFoto(deps, p.id, "productos/otro/r1", "", ADMIN)).toEqual({
      ok: false,
      error: "ruta_invalida",
    });
    expect(await confirmarFoto(deps, p.id, `productos/${p.id}/../x`, "", ADMIN)).toEqual({
      ok: false,
      error: "ruta_invalida",
    });
  });

  it("rechaza fotos de más de 5 MB", async () => {
    const p = await nuevo();
    const prep = await prepararFoto(deps, p.id);
    if (!prep.ok) throw new Error();
    const grande = new Uint8Array(5 * 1024 * 1024 + 1);
    grande.set(PNG);
    almacen.subir("imagenes", prep.ruta, grande);
    expect(await confirmarFoto(deps, p.id, prep.ruta, "", ADMIN)).toEqual({
      ok: false,
      error: "muy_grande",
    });
  });

  it("como mucho 10 fotos por producto", async () => {
    const p = repo.sembrar({
      nombre: "Lleno",
      imagenes: Array.from({ length: 10 }, (_, i) => ({
        id: `i${i}`,
        ruta: `r${i}`,
        alt: "",
        orden: i,
      })),
    });
    expect(await prepararFoto(deps, p.id)).toEqual({ ok: false, error: "limite_fotos" });
  });

  it("ordena (la primera es la portada) y quita fotos, borrándolas del bucket", async () => {
    const p = repo.sembrar({
      nombre: "Con fotos",
      imagenes: [
        { id: "i1", ruta: "productos/x/1", alt: "", orden: 0 },
        { id: "i2", ruta: "productos/x/2", alt: "", orden: 1 },
      ],
    });
    expect(await ordenarFotos(deps, p.id, ["i2", "i1"], ADMIN)).toMatchObject({
      ok: true,
      producto: {
        imagenes: [
          { id: "i2", orden: 0 },
          { id: "i1", orden: 1 },
        ],
      },
    });
    expect(await ordenarFotos(deps, p.id, ["i2"], ADMIN)).toEqual({
      ok: false,
      error: "lista_invalida",
    });
    expect(await quitarFoto(deps, p.id, "i2", ADMIN)).toMatchObject({
      ok: true,
      producto: { imagenes: [{ id: "i1" }] },
    });
    expect(almacen.borrados).toEqual(["imagenes/productos/x/2"]);
    expect(await quitarFoto(deps, p.id, "nada", ADMIN)).toEqual({ ok: false, error: "no_existe" });
  });
});

describe("archivos digitales", () => {
  it("sube al bucket privado con el nombre en la ruta y lo valida por contenido", async () => {
    const p = await nuevo({ digital: { precio: 250000 } });
    const prep = await prepararArchivo(deps, p.id, "Print Café.pdf");
    expect(prep).toMatchObject({ ok: true, ruta: `digitales/${p.id}/r1-print-cafe.pdf` });
    if (!prep.ok) throw new Error();
    almacen.subir("privado", prep.ruta, PDF);
    const r = await confirmarArchivo(deps, p.id, prep.ruta, "Print Café.pdf", ADMIN);
    expect(r).toMatchObject({
      ok: true,
      producto: {
        digital: {
          archivos: [{ nombre: "Print Café.pdf", ruta: prep.ruta, tamanioBytes: PDF.length }],
        },
      },
    });
    expect(repo.cambios.at(-1)).toMatchObject({ accion: "agregar_archivo" });
  });

  it("pide formato digital, nombre válido, y descarta lo que no es un tipo permitido", async () => {
    const sinDigital = await nuevo();
    expect(await prepararArchivo(deps, sinDigital.id, "x.pdf")).toEqual({
      ok: false,
      error: "sin_formato_digital",
    });
    const p = await nuevo({ nombre: "Pack", digital: { precio: 1 } });
    expect(await prepararArchivo(deps, p.id, "  ")).toEqual({
      ok: false,
      error: "nombre_invalido",
    });
    const prep = await prepararArchivo(deps, p.id, "x.exe");
    if (!prep.ok) throw new Error();
    almacen.subir("privado", prep.ruta, new Uint8Array([0x4d, 0x5a, 0, 0]));
    expect(await confirmarArchivo(deps, p.id, prep.ruta, "x.exe", ADMIN)).toEqual({
      ok: false,
      error: "tipo_invalido",
    });
    expect(almacen.borrados).toEqual([`privado/${prep.ruta}`]);
    expect(await confirmarArchivo(deps, p.id, "comprobantes/x/y", "x", ADMIN)).toEqual({
      ok: false,
      error: "ruta_invalida",
    });
  });

  it("quita un archivo sin pedidos; uno que ya está en pedidos no", async () => {
    const p = repo.sembrar({
      nombre: "Pack",
      digital: {
        precio: 1,
        archivos: [
          { id: "a1", nombre: "x", ruta: "digitales/x/1", tamanioBytes: 1, enPedidos: 0 },
          { id: "a2", nombre: "y", ruta: "digitales/x/2", tamanioBytes: 1, enPedidos: 2 },
        ],
      },
    });
    expect(await quitarArchivo(deps, p.id, "a2", ADMIN)).toEqual({
      ok: false,
      error: "archivo_en_pedidos",
    });
    expect(await quitarArchivo(deps, p.id, "a1", ADMIN)).toMatchObject({
      ok: true,
      producto: { digital: { archivos: [{ id: "a2" }] } },
    });
    expect(almacen.borrados).toEqual(["privado/digitales/x/1"]);
  });
});

describe("categorías", () => {
  it("crea con slug único al final, edita y ordena", async () => {
    const a = await crearCategoria(deps, { nombre: "Prints" }, ADMIN);
    const b = await crearCategoria(deps, { nombre: "Prints" }, ADMIN);
    expect(a).toMatchObject({ ok: true, categoria: { slug: "prints", orden: 0, visible: true } });
    expect(b).toMatchObject({ ok: true, categoria: { slug: "prints-2", orden: 1 } });
    if (!a.ok || !b.ok) throw new Error();
    expect(
      await editarCategoria(
        deps,
        b.categoria.id,
        { nombre: "Pins", slug: "pins", visible: false },
        ADMIN,
      ),
    ).toMatchObject({ ok: true, categoria: { nombre: "Pins", slug: "pins", visible: false } });
    expect(await editarCategoria(deps, b.categoria.id, { slug: "prints" }, ADMIN)).toEqual({
      ok: false,
      error: "slug_en_uso",
    });
    expect(await editarCategoria(deps, b.categoria.id, { nombre: " " }, ADMIN)).toEqual({
      ok: false,
      error: "falta_nombre",
    });
    expect(await ordenarCategorias(deps, [b.categoria.id, a.categoria.id], ADMIN)).toEqual({
      ok: true,
    });
    expect((await listarCategoriasAdmin(deps)).map((c) => c.nombre)).toEqual(["Pins", "Prints"]);
    expect(await ordenarCategorias(deps, [a.categoria.id], ADMIN)).toEqual({
      ok: false,
      error: "lista_invalida",
    });
  });

  it("borra solo si está vacía", async () => {
    const c = await crearCategoria(deps, { nombre: "Pins" }, ADMIN);
    if (!c.ok) throw new Error();
    repo.sembrar({ nombre: "Pin", categoriaId: c.categoria.id });
    expect(await borrarCategoria(deps, c.categoria.id, ADMIN)).toEqual({
      ok: false,
      error: "categoria_con_productos",
    });
    const vacia = await crearCategoria(deps, { nombre: "Llaveros" }, ADMIN);
    if (!vacia.ok) throw new Error();
    expect(await borrarCategoria(deps, vacia.categoria.id, ADMIN)).toEqual({ ok: true });
    expect(await borrarCategoria(deps, "nada", ADMIN)).toEqual({ ok: false, error: "no_existe" });
  });
});
