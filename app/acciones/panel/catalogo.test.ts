import { beforeEach, describe, expect, it, vi } from "vitest";

const sesion = vi.hoisted(() => ({ usuarioAdmin: vi.fn() }));
const panel = vi.hoisted(() => ({
  listarProductos: vi.fn(),
  verProducto: vi.fn(),
  crearProducto: vi.fn(),
  editarProducto: vi.fn(),
  cambiarVisibilidad: vi.fn(),
  archivarProducto: vi.fn(),
  restaurarProducto: vi.fn(),
  borrarProducto: vi.fn(),
  ordenarProductos: vi.fn(),
  prepararFoto: vi.fn(),
  confirmarFoto: vi.fn(),
  ordenarFotos: vi.fn(),
  quitarFoto: vi.fn(),
  prepararArchivo: vi.fn(),
  confirmarArchivo: vi.fn(),
  quitarArchivo: vi.fn(),
  listarCategorias: vi.fn(),
  crearCategoria: vi.fn(),
  editarCategoria: vi.fn(),
  borrarCategoria: vi.fn(),
  ordenarCategorias: vi.fn(),
}));
vi.mock("@/infra/sesion", () => sesion);
vi.mock("@/infra/panel-catalogo", () => ({ panelCatalogo: panel }));

import * as acciones from "./catalogo";

const NOAH = { id: "u1", email: "noah@example.com", nombre: "Noah", rol: "admin", imagen: null };
const ADMIN = { usuarioId: "u1", email: "noah@example.com" };

beforeEach(() => {
  vi.resetAllMocks();
  sesion.usuarioAdmin.mockResolvedValue(NOAH);
  for (const f of Object.values(panel)) f.mockResolvedValue({ ok: true });
});

describe("acciones del panel de catálogo", () => {
  it("sin sesión de admin ninguna hace nada y todas devuelven no_autorizado", async () => {
    sesion.usuarioAdmin.mockResolvedValue(null);
    const resultados = await Promise.all([
      acciones.listarProductosPanel(),
      acciones.verProductoPanel("p1"),
      acciones.crearProductoPanel({ nombre: "x" }),
      acciones.editarProductoPanel("p1", {}),
      acciones.publicarProducto("p1"),
      acciones.ocultarProducto("p1"),
      acciones.archivarProducto("p1"),
      acciones.restaurarProducto("p1"),
      acciones.borrarProducto("p1"),
      acciones.ordenarProductos(["p1"]),
      acciones.prepararFotoProducto("p1"),
      acciones.confirmarFotoProducto("p1", "r"),
      acciones.ordenarFotos("p1", []),
      acciones.quitarFoto("p1", "f1"),
      acciones.prepararArchivoDigital("p1", "x.pdf"),
      acciones.confirmarArchivoDigital("p1", "r", "x.pdf"),
      acciones.quitarArchivoDigital("p1", "a1"),
      acciones.listarCategoriasPanel(),
      acciones.crearCategoriaPanel({ nombre: "x" }),
      acciones.editarCategoriaPanel("c1", {}),
      acciones.borrarCategoriaPanel("c1"),
      acciones.ordenarCategorias([]),
    ]);
    for (const r of resultados) expect(r).toMatchObject({ ok: false, error: "no_autorizado" });
    for (const f of Object.values(panel)) expect(f).not.toHaveBeenCalled();
  });

  it("limpia el filtro y la entrada antes de pasarla", async () => {
    panel.listarProductos.mockResolvedValue([]);
    await acciones.listarProductosPanel({
      busqueda: "  café ",
      estado: "raro" as never,
      categoriaId: null,
    });
    expect(panel.listarProductos).toHaveBeenCalledWith({
      texto: "café",
      estado: undefined,
      categoriaId: null,
    });

    await acciones.crearProductoPanel({ nombre: "Print", fisico: { precio: 100, stock: 2 } });
    expect(panel.crearProducto).toHaveBeenCalledWith(
      {
        nombre: "Print",
        slug: undefined,
        descripcion: "",
        categoriaId: null,
        visible: true,
        destacado: false,
        fisico: { precio: 100, stock: 2 },
        digital: null,
      },
      ADMIN,
    );

    await acciones.editarProductoPanel("p1", { nombre: "Otro", digital: null, precio: 5 } as never);
    expect(panel.editarProducto).toHaveBeenCalledWith(
      "p1",
      { nombre: "Otro", digital: null },
      ADMIN,
    );
  });

  it("precios y stock que no son números se rechazan como inválidos", async () => {
    await acciones.crearProductoPanel({
      nombre: "x",
      fisico: { precio: "100" as never, stock: 1 },
    });
    expect(panel.crearProducto.mock.calls[0][0].fisico).toEqual({ precio: NaN, stock: 1 });
  });

  it("publicar y ocultar cambian la visibilidad", async () => {
    await acciones.publicarProducto("p1");
    await acciones.ocultarProducto("p1");
    expect(panel.cambiarVisibilidad.mock.calls).toEqual([
      ["p1", true, ADMIN],
      ["p1", false, ADMIN],
    ]);
  });

  it("traduce los errores con su mensaje, distinto para fotos y archivos", async () => {
    panel.borrarProducto.mockResolvedValue({ ok: false, error: "tiene_pedidos" });
    expect(await acciones.borrarProducto("p1")).toEqual({
      ok: false,
      error: "tiene_pedidos",
      mensaje: expect.stringContaining("archivarlo"),
    });
    panel.confirmarFoto.mockResolvedValue({ ok: false, error: "tipo_invalido" });
    expect(await acciones.confirmarFotoProducto("p1", "r")).toMatchObject({
      error: "tipo_invalido",
      mensaje: "La foto tiene que ser JPG, PNG o WebP.",
    });
    panel.confirmarArchivo.mockResolvedValue({ ok: false, error: "muy_grande" });
    expect(await acciones.confirmarArchivoDigital("p1", "r", "x")).toMatchObject({
      error: "muy_grande",
      mensaje: "El archivo puede pesar hasta 50 MB.",
    });
    panel.borrarCategoria.mockResolvedValue({ ok: false, error: "no_existe" });
    expect(await acciones.borrarCategoriaPanel("c1")).toMatchObject({
      mensaje: "No encontramos esa categoría. Recargá la página.",
    });
  });

  it("las listas de ids tienen que ser de textos", async () => {
    expect(await acciones.ordenarProductos([1, 2] as never)).toMatchObject({
      ok: false,
      error: "lista_invalida",
    });
    expect(panel.ordenarProductos).not.toHaveBeenCalled();
    await acciones.ordenarCategorias(["c2", "c1"]);
    expect(panel.ordenarCategorias).toHaveBeenCalledWith(["c2", "c1"], ADMIN);
  });

  it("devuelve las listas", async () => {
    panel.listarCategorias.mockResolvedValue([{ id: "c1" }]);
    expect(await acciones.listarCategoriasPanel()).toEqual({
      ok: true,
      categorias: [{ id: "c1" }],
    });
  });
});
