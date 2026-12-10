import { beforeEach, describe, expect, it } from "vitest";
import type { DependenciasCatalogo } from "../catalogo/casos-de-uso";
import { productoDePrueba } from "../catalogo/pruebas/fabricas";
import { RepositorioCatalogoEnMemoria } from "../catalogo/pruebas/repositorio-en-memoria";
import type { Producto } from "../catalogo/tipos";
import {
  agregarAlCarrito,
  cambiarCantidad,
  itemsDelCarrito,
  leerCarritoGuardado,
  LIMITES_CARRITO,
  quitarDelCarrito,
  verCarrito,
  type ItemGuardado,
} from "./carrito";

let repositorio: RepositorioCatalogoEnMemoria;
let deps: DependenciasCatalogo;
let sticker: Producto;
let pin: Producto;

beforeEach(() => {
  sticker = productoDePrueba({
    id: "sticker",
    slug: "sticker-gato",
    nombre: "Sticker Gato",
    imagenes: [
      { ruta: "productos/sticker/dorso.png", alt: "Dorso", orden: 2 },
      { ruta: "productos/sticker/frente.png", alt: "Frente", orden: 1 },
    ],
    formatoFisico: { precio: 1000, stock: 5 },
    formatoDigital: { precio: 400, tieneArchivo: true },
  });
  pin = productoDePrueba({ id: "pin", nombre: "Pin", formatoFisico: { precio: 3000, stock: 1 } });
  repositorio = new RepositorioCatalogoEnMemoria([sticker, pin]);
  deps = {
    repositorio,
    reloj: { ahora: () => new Date("2026-12-10T12:00:00-03:00") },
    configuracion: { diaCorteMailClub: async () => 20 },
  };
});

const item = (
  productoId: string,
  formato: "fisico" | "digital",
  cantidad: number,
  precioVisto: number,
): ItemGuardado => ({ productoId, formato, cantidad, precioVisto });

describe("agregarAlCarrito", () => {
  it("agrega una línea con el precio actual", async () => {
    const r = await agregarAlCarrito(deps, [], {
      productoId: "sticker",
      formato: "fisico",
      cantidad: 2,
    });
    expect(r).toEqual({ ok: true, items: [item("sticker", "fisico", 2, 1000)] });
  });

  it("por defecto agrega una unidad", async () => {
    const r = await agregarAlCarrito(deps, [], { productoId: "sticker", formato: "digital" });
    expect(r).toEqual({ ok: true, items: [item("sticker", "digital", 1, 400)] });
  });

  it("suma a la línea del mismo producto y formato", async () => {
    const r = await agregarAlCarrito(deps, [item("sticker", "fisico", 2, 1000)], {
      productoId: "sticker",
      formato: "fisico",
      cantidad: 3,
    });
    expect(r).toEqual({ ok: true, items: [item("sticker", "fisico", 5, 1000)] });
  });

  it("no pasa del stock contando lo que ya está en el carrito", async () => {
    const antes = [item("sticker", "fisico", 4, 1000)];
    const r = await agregarAlCarrito(deps, antes, {
      productoId: "sticker",
      formato: "fisico",
      cantidad: 2,
    });
    expect(r).toEqual({ ok: false, error: "stock_insuficiente", stock: 5, items: antes });
  });

  it("no agrega agotados, ocultos, inexistentes ni formatos que no tiene", async () => {
    sticker.formatoFisico = { precio: 1000, stock: 0 };
    pin.visible = false;
    const casos = [
      [{ productoId: "sticker", formato: "fisico" }, "agotado"],
      [{ productoId: "pin", formato: "fisico" }, "no_disponible"],
      [{ productoId: "nada", formato: "fisico" }, "no_existe"],
      [{ productoId: "sticker", formato: "digital", cantidad: 0 }, "cantidad_invalida"],
      [{ productoId: "sticker", formato: "digital", cantidad: 1.5 }, "cantidad_invalida"],
    ] as const;
    for (const [entrada, error] of casos) {
      expect(await agregarAlCarrito(deps, [], entrada)).toMatchObject({ ok: false, error });
    }
    const sinDigital = await agregarAlCarrito(deps, [], { productoId: "pin", formato: "digital" });
    pin.visible = true;
    expect(
      await agregarAlCarrito(deps, [], { productoId: "pin", formato: "digital" }),
    ).toMatchObject({ ok: false, error: "formato_inexistente" });
    expect(sinDigital.ok).toBe(false);
  });

  it("tiene un máximo de unidades por línea y de líneas distintas", async () => {
    expect(
      await agregarAlCarrito(deps, [], {
        productoId: "sticker",
        formato: "digital",
        cantidad: LIMITES_CARRITO.cantidadPorLinea + 1,
      }),
    ).toMatchObject({ ok: false, error: "cantidad_invalida" });

    const lleno = Array.from({ length: LIMITES_CARRITO.lineas }, (_, i) =>
      item(`otro-${i}`, "digital", 1, 100),
    );
    expect(
      await agregarAlCarrito(deps, lleno, { productoId: "sticker", formato: "digital" }),
    ).toMatchObject({ ok: false, error: "carrito_lleno" });
  });

  it("al cambiar el carrito, todas las líneas pasan a tener el precio actual", async () => {
    sticker.formatoDigital = { precio: 500, tieneArchivo: true };
    const r = await agregarAlCarrito(deps, [item("sticker", "digital", 1, 400)], {
      productoId: "pin",
      formato: "fisico",
    });
    expect(r).toEqual({
      ok: true,
      items: [item("sticker", "digital", 1, 500), item("pin", "fisico", 1, 3000)],
    });
  });
});

describe("cambiarCantidad y quitarDelCarrito", () => {
  const antes = () => [item("sticker", "fisico", 2, 1000), item("pin", "fisico", 1, 3000)];

  it("cambia la cantidad de una línea", async () => {
    const r = await cambiarCantidad(deps, antes(), {
      productoId: "sticker",
      formato: "fisico",
      cantidad: 5,
    });
    expect(r).toEqual({
      ok: true,
      items: [item("sticker", "fisico", 5, 1000), item("pin", "fisico", 1, 3000)],
    });
  });

  it("con cantidad 0 quita la línea", async () => {
    const r = await cambiarCantidad(deps, antes(), {
      productoId: "sticker",
      formato: "fisico",
      cantidad: 0,
    });
    expect(r).toEqual({ ok: true, items: [item("pin", "fisico", 1, 3000)] });
  });

  it("no deja pedir más que el stock", async () => {
    const r = await cambiarCantidad(deps, antes(), {
      productoId: "sticker",
      formato: "fisico",
      cantidad: 6,
    });
    expect(r).toEqual({ ok: false, error: "stock_insuficiente", stock: 5, items: antes() });
  });

  it("bajar la cantidad de un producto agotado se permite para poder arreglar el carrito", async () => {
    pin.formatoFisico = { precio: 3000, stock: 0 };
    const r = await cambiarCantidad(deps, antes(), {
      productoId: "pin",
      formato: "fisico",
      cantidad: 0,
    });
    expect(r).toMatchObject({ ok: true, items: [item("sticker", "fisico", 2, 1000)] });
  });

  it("quita una línea", async () => {
    expect(quitarDelCarrito(antes(), { productoId: "pin", formato: "fisico" })).toEqual([
      item("sticker", "fisico", 2, 1000),
    ]);
  });
});

describe("verCarrito", () => {
  it("recalcula precios y totales en el servidor", async () => {
    const v = await verCarrito(deps, [
      item("sticker", "fisico", 2, 1000),
      item("sticker", "digital", 1, 400),
    ]);

    expect(v).toEqual({
      lineas: [
        {
          productoId: "sticker",
          formato: "fisico",
          cantidad: 2,
          nombre: "Sticker Gato",
          slug: "sticker-gato",
          imagen: { ruta: "productos/sticker/frente.png", alt: "Frente", orden: 1 },
          precioUnitario: 1000,
          subtotal: 2000,
          estado: "ok",
          stockDisponible: null,
          precioAnterior: null,
        },
        {
          productoId: "sticker",
          formato: "digital",
          cantidad: 1,
          nombre: "Sticker Gato",
          slug: "sticker-gato",
          imagen: { ruta: "productos/sticker/frente.png", alt: "Frente", orden: 1 },
          precioUnitario: 400,
          subtotal: 400,
          estado: "ok",
          stockDisponible: null,
          precioAnterior: null,
        },
      ],
      unidades: 3,
      subtotal: 2400,
      avisos: [],
      listoParaComprar: true,
      requiereEnvio: true,
    });
  });

  it("el carrito vacío no está listo para comprar", async () => {
    expect(await verCarrito(deps, [])).toEqual({
      lineas: [],
      unidades: 0,
      subtotal: 0,
      avisos: [],
      listoParaComprar: false,
      requiereEnvio: false,
    });
  });

  it("solo digitales no requiere envío", async () => {
    const v = await verCarrito(deps, [item("sticker", "digital", 1, 400)]);
    expect(v.requiereEnvio).toBe(false);
  });

  it("avisa de agotados, no disponibles, falta de stock y precios cambiados", async () => {
    sticker.formatoFisico = { precio: 1200, stock: 1 };
    sticker.formatoDigital = { precio: 400, tieneArchivo: true };
    pin.formatoFisico = { precio: 3000, stock: 0 };
    const v = await verCarrito(deps, [
      item("sticker", "fisico", 2, 1000),
      item("sticker", "digital", 1, 400),
      item("pin", "fisico", 1, 3000),
      item("borrado", "fisico", 1, 999),
    ]);

    expect(v.lineas.map((l) => [l.productoId, l.formato, l.estado])).toEqual([
      ["sticker", "fisico", "stock_insuficiente"],
      ["sticker", "digital", "ok"],
      ["pin", "fisico", "agotado"],
      ["borrado", "fisico", "no_disponible"],
    ]);
    expect(v.lineas[0]).toMatchObject({
      stockDisponible: 1,
      precioAnterior: 1000,
      precioUnitario: 1200,
    });
    expect(v.lineas[3]).toMatchObject({
      nombre: "Producto no disponible",
      slug: null,
      imagen: null,
    });
    expect(v.avisos).toEqual([
      {
        tipo: "stock_insuficiente",
        productoId: "sticker",
        formato: "fisico",
        nombre: "Sticker Gato",
        stock: 1,
      },
      {
        tipo: "precio_cambiado",
        productoId: "sticker",
        formato: "fisico",
        nombre: "Sticker Gato",
        stock: null,
      },
      { tipo: "agotado", productoId: "pin", formato: "fisico", nombre: "Pin", stock: 0 },
      {
        tipo: "no_disponible",
        productoId: "borrado",
        formato: "fisico",
        nombre: "Producto no disponible",
        stock: null,
      },
    ]);
    // Solo suma lo que se puede comprar.
    expect(v.subtotal).toBe(400);
    expect(v.listoParaComprar).toBe(false);
  });

  it("un cambio de precio solo avisa: se puede comprar al precio nuevo", async () => {
    sticker.formatoDigital = { precio: 450, tieneArchivo: true };
    const v = await verCarrito(deps, [item("sticker", "digital", 1, 400)]);
    expect(v.listoParaComprar).toBe(true);
    expect(v.avisos.map((a) => a.tipo)).toEqual(["precio_cambiado"]);
    expect(v.subtotal).toBe(450);
  });
});

describe("carrito guardado (cookie)", () => {
  it("lee lo guardado y descarta lo que no tiene forma de ítem", () => {
    expect(
      leerCarritoGuardado([
        ["sticker", "f", 2, 1000],
        ["sticker", "d", 1, 400],
        ["x", "z", 1, 1],
        ["x", "f", -1, 1],
        ["x", "f", 1.5, 1],
        ["", "f", 1, 1],
        ["x", "f", 1, -5],
        "basura",
        null,
      ]),
    ).toEqual([item("sticker", "fisico", 2, 1000), item("sticker", "digital", 1, 400)]);
    expect(leerCarritoGuardado("no es una lista")).toEqual([]);
    expect(leerCarritoGuardado(undefined)).toEqual([]);
  });

  it("junta líneas repetidas y respeta los límites", () => {
    const muchas = Array.from({ length: LIMITES_CARRITO.lineas + 5 }, (_, i) => [
      `p${i}`,
      "d",
      1,
      1,
    ]);
    expect(leerCarritoGuardado(muchas)).toHaveLength(LIMITES_CARRITO.lineas);
    expect(
      leerCarritoGuardado([
        ["sticker", "f", 2, 1000],
        ["sticker", "f", 3, 1000],
      ]),
    ).toEqual([item("sticker", "fisico", 5, 1000)]);
    expect(leerCarritoGuardado([["sticker", "f", 1000, 1]])).toEqual([
      item("sticker", "fisico", LIMITES_CARRITO.cantidadPorLinea, 1),
    ]);
  });

  it("se guarda compacto y se lee igual", () => {
    const items = [item("sticker", "fisico", 2, 1000), item("pin", "digital", 1, 400)];
    expect(itemsDelCarrito(items)).toEqual([
      ["sticker", "f", 2, 1000],
      ["pin", "d", 1, 400],
    ]);
    expect(leerCarritoGuardado(itemsDelCarrito(items))).toEqual(items);
  });
});
