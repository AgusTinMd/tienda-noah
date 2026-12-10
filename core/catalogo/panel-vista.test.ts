import { describe, expect, it } from "vitest";
import type { ProductoAdmin } from "./panel-tipos";
import { filaProductoPanel, productoPanel } from "./panel-vista";

const url = (ruta: string) => `https://cdn.test/${ruta}`;
const categorias = new Map([["c1", { id: "c1", nombre: "Prints" }]]);

const producto = (p: Partial<ProductoAdmin> = {}): ProductoAdmin => ({
  id: "p1",
  slug: "print-cafe",
  nombre: "Print café",
  descripcion: "A5",
  categoriaId: "c1",
  visible: true,
  destacado: false,
  orden: 0,
  tipo: "normal",
  archivadoEn: null,
  imagenes: [
    { id: "i2", ruta: "productos/p1/b", alt: "", orden: 1 },
    { id: "i1", ruta: "productos/p1/a", alt: "Frente", orden: 0 },
  ],
  fisico: { precio: 650000, stock: 2 },
  digital: {
    precio: 250000,
    archivos: [
      { id: "a1", nombre: "x.png", ruta: "digitales/p1/x", tamanioBytes: 10, enPedidos: 0 },
      { id: "a2", nombre: "y.png", ruta: "digitales/p1/y", tamanioBytes: 20, enPedidos: 3 },
    ],
  },
  enPedidos: 0,
  creadoEn: new Date("2026-12-01T12:00:00Z"),
  ...p,
});

describe("filaProductoPanel", () => {
  it("arma la fila de la lista: portada, categoría, precios, stock y estado", () => {
    expect(filaProductoPanel(producto(), categorias, 3, url)).toEqual({
      id: "p1",
      nombre: "Print café",
      slug: "print-cafe",
      categoria: { id: "c1", nombre: "Prints" },
      portada: "https://cdn.test/productos/p1/a",
      precioFisico: 650000,
      precioDigital: 250000,
      stock: 2,
      stockBajo: true,
      digitalSinArchivos: false,
      estado: "publicado",
      destacado: false,
    });
  });

  it("estado oculto o archivado; sin físico no hay stock; digital sin archivos", () => {
    const fila = filaProductoPanel(
      producto({
        visible: false,
        fisico: null,
        digital: { precio: 1, archivos: [] },
        imagenes: [],
      }),
      categorias,
      3,
      url,
    );
    expect(fila).toMatchObject({
      estado: "oculto",
      stock: null,
      stockBajo: false,
      portada: null,
      digitalSinArchivos: true,
    });
    expect(
      filaProductoPanel(producto({ archivadoEn: new Date() }), categorias, 3, url).estado,
    ).toBe("archivado");
    expect(
      filaProductoPanel(producto({ fisico: { precio: 1, stock: 4 } }), categorias, 3, url)
        .stockBajo,
    ).toBe(false);
  });
});

describe("productoPanel", () => {
  it("fotos con URL en orden (la primera es la portada), archivos sin ruta y qué se puede hacer", () => {
    const v = productoPanel(producto(), url);
    expect(v.fotos.map((f) => [f.id, f.url, f.portada])).toEqual([
      ["i1", "https://cdn.test/productos/p1/a", true],
      ["i2", "https://cdn.test/productos/p1/b", false],
    ]);
    expect(v.digital!.archivos).toEqual([
      { id: "a1", nombre: "x.png", tamanioBytes: 10, enPedidos: 0, sePuedeQuitar: true },
      { id: "a2", nombre: "y.png", tamanioBytes: 20, enPedidos: 3, sePuedeQuitar: false },
    ]);
    expect(v).toMatchObject({
      estado: "publicado",
      sePuedeBorrar: true,
      sePuedeQuitarDigital: false,
      maximoFotos: 10,
    });
    expect(productoPanel(producto({ enPedidos: 1 }), url).sePuedeBorrar).toBe(false);
  });
});
