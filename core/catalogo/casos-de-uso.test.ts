import { beforeEach, describe, expect, it } from "vitest";
import {
  datosPortadaMailClub,
  edicionDePortada,
  listarCategorias,
  listarProductos,
  verificarDisponibilidad,
  verMailClub,
  verProducto,
  type DependenciasCatalogo,
} from "./casos-de-uso";
import { categoriaDePrueba, productoDePrueba } from "./pruebas/fabricas";
import { RepositorioCatalogoEnMemoria } from "./pruebas/repositorio-en-memoria";
import type { Producto } from "./tipos";

const AHORA = new Date("2026-12-10T12:00:00-03:00");

let repositorio: RepositorioCatalogoEnMemoria;
let deps: DependenciasCatalogo;

beforeEach(() => {
  repositorio = new RepositorioCatalogoEnMemoria();
  deps = {
    repositorio,
    reloj: { ahora: () => AHORA },
    configuracion: { diaCorteMailClub: async () => 20 },
  };
});

function mailClub(mes: string, datos: Partial<Producto> = {}): Producto {
  return productoDePrueba({
    tipo: "mail_club",
    slug: `mail-club-${mes}`,
    formatoFisico: { precio: 9000, stock: null },
    formatoDigital: { precio: 4000, tieneArchivo: true },
    edicionMailClub: {
      mes,
      tematica: "Bosque",
      textoBanner: "",
      imagenBanner: null,
      activa: true,
    },
    ...datos,
  });
}

describe("listarCategorias", () => {
  it("devuelve solo las visibles, por orden", async () => {
    repositorio.categorias = [
      categoriaDePrueba({ slug: "pins", orden: 2 }),
      categoriaDePrueba({ slug: "oculta", visible: false }),
      categoriaDePrueba({ slug: "stickers", orden: 1 }),
    ];
    const categorias = await listarCategorias(deps);
    expect(categorias.map((c) => c.slug)).toEqual(["stickers", "pins"]);
  });
});

describe("listarProductos", () => {
  it("no muestra productos ocultos, de categorías ocultas ni del mail club", async () => {
    const oculta = categoriaDePrueba({ visible: false });
    repositorio.productos = [
      productoDePrueba({ slug: "visible", formatoFisico: { precio: 100, stock: 1 } }),
      productoDePrueba({ slug: "oculto", visible: false }),
      productoDePrueba({ slug: "en-categoria-oculta", categoria: oculta }),
      mailClub("2026-12"),
    ];
    const productos = await listarProductos(deps);
    expect(productos.map((p) => p.slug)).toEqual(["visible"]);
  });

  it("muestra los agotados, marcados como agotados", async () => {
    repositorio.productos = [
      productoDePrueba({ slug: "agotado", formatoFisico: { precio: 100, stock: 0 } }),
    ];
    const [producto] = await listarProductos(deps);
    expect(producto.agotado).toBe(true);
    expect(producto.disponibilidad.fisico).toEqual({ disponible: false, stock: 0 });
    expect(producto.disponibilidad.digital).toBeNull();
  });

  it("filtra por categoría y por texto", async () => {
    const stickers = categoriaDePrueba({ slug: "stickers" });
    repositorio.productos = [
      productoDePrueba({ slug: "gato", nombre: "Sticker gato", categoria: stickers }),
      productoDePrueba({ slug: "perro", nombre: "Sticker perro", categoria: stickers }),
      productoDePrueba({ slug: "pin-gato", nombre: "Pin gato" }),
    ];
    const resultado = await listarProductos(deps, { categoriaSlug: "stickers", texto: "gato" });
    expect(resultado.map((p) => p.slug)).toEqual(["gato"]);
  });

  it("busca sin importar tildes ni mayúsculas, en nombre, descripción y categoría", async () => {
    const lamina = categoriaDePrueba({ slug: "laminas", nombre: "Láminas" });
    repositorio.productos = [
      productoDePrueba({ slug: "cafe", nombre: "Print Café con gatos" }),
      productoDePrueba({ slug: "taza", nombre: "Taza", descripcion: "Ideal para el CAFÉ" }),
      productoDePrueba({ slug: "bosque", nombre: "Bosque", categoria: lamina }),
      productoDePrueba({ slug: "otro", nombre: "Pin luna" }),
    ];
    const buscar = async (texto: string) =>
      (await listarProductos(deps, { texto })).map((p) => p.slug).sort();
    expect(await buscar("cafe")).toEqual(["cafe", "taza"]);
    expect(await buscar("  Café  ")).toEqual(["cafe", "taza"]);
    expect(await buscar("lamina")).toEqual(["bosque"]);
    // Varias palabras: tienen que estar todas, en cualquier orden.
    expect(await buscar("gatos print")).toEqual(["cafe"]);
    expect(await buscar("gatos luna")).toEqual([]);
    expect(await buscar("   ")).toEqual(["bosque", "cafe", "otro", "taza"]);
  });

  it("filtra por precio: algún formato a la venta dentro del rango (en centavos)", async () => {
    repositorio.productos = [
      productoDePrueba({ slug: "barato", formatoFisico: { precio: 1000, stock: 3 } }),
      productoDePrueba({
        slug: "mixto",
        formatoFisico: { precio: 9000, stock: 3 },
        formatoDigital: { precio: 2000, tieneArchivo: true },
      }),
      productoDePrueba({ slug: "caro", formatoFisico: { precio: 9000, stock: 3 } }),
      // El digital sin archivo no se vende: su precio no cuenta.
      productoDePrueba({
        slug: "sin-archivo",
        formatoFisico: { precio: 9500, stock: 3 },
        formatoDigital: { precio: 1500, tieneArchivo: false },
      }),
    ];
    const slugs = async (f: Parameters<typeof listarProductos>[1]) =>
      (await listarProductos(deps, f)).map((p) => p.slug).sort();
    expect(await slugs({ precioMin: 1500, precioMax: 5000 })).toEqual(["mixto"]);
    expect(await slugs({ precioMax: 2000 })).toEqual(["barato", "mixto"]);
    expect(await slugs({ precioMin: 9000 })).toEqual(["caro", "mixto", "sin-archivo"]);
    // Con formato elegido, cuenta el precio de ese formato.
    expect(await slugs({ formato: "fisico", precioMax: 2000 })).toEqual(["barato"]);
    // Un rango invertido se da vuelta.
    expect(await slugs({ precioMin: 5000, precioMax: 1500 })).toEqual(["mixto"]);
  });

  it("filtra por formato y por disponibles", async () => {
    repositorio.productos = [
      productoDePrueba({ slug: "solo-fisico", formatoFisico: { precio: 100, stock: 2 } }),
      productoDePrueba({ slug: "con-digital", formatoDigital: { precio: 50, tieneArchivo: true } }),
      productoDePrueba({ slug: "agotado", formatoFisico: { precio: 100, stock: 0 } }),
    ];
    expect((await listarProductos(deps, { formato: "digital" })).map((p) => p.slug)).toEqual([
      "con-digital",
    ]);
    expect(
      (await listarProductos(deps, { soloDisponibles: true })).map((p) => p.slug).sort(),
    ).toEqual(["con-digital", "solo-fisico"]);
  });

  it("por defecto ordena destacados primero, después por orden y nombre", async () => {
    repositorio.productos = [
      productoDePrueba({ slug: "b", nombre: "B", orden: 1 }),
      productoDePrueba({ slug: "a", nombre: "A", orden: 1 }),
      productoDePrueba({ slug: "primero", nombre: "Z", orden: 0 }),
      productoDePrueba({ slug: "destacado", nombre: "Y", orden: 9, destacado: true }),
    ];
    const productos = await listarProductos(deps);
    expect(productos.map((p) => p.slug)).toEqual(["destacado", "primero", "a", "b"]);
  });

  it("ordena por precio y por más nuevos", async () => {
    repositorio.productos = [
      productoDePrueba({
        slug: "caro",
        formatoFisico: { precio: 900, stock: 1 },
        creadoEn: new Date("2026-11-01"),
      }),
      productoDePrueba({
        slug: "barato",
        formatoDigital: { precio: 100, tieneArchivo: true },
        creadoEn: new Date("2026-12-01"),
      }),
    ];
    expect((await listarProductos(deps, { orden: "precio_asc" })).map((p) => p.slug)).toEqual([
      "barato",
      "caro",
    ]);
    expect((await listarProductos(deps, { orden: "precio_desc" })).map((p) => p.slug)).toEqual([
      "caro",
      "barato",
    ]);
    expect((await listarProductos(deps, { orden: "nuevos" })).map((p) => p.slug)).toEqual([
      "barato",
      "caro",
    ]);
  });

  it("incluye el precio desde", async () => {
    repositorio.productos = [
      productoDePrueba({
        formatoFisico: { precio: 900, stock: 1 },
        formatoDigital: { precio: 300, tieneArchivo: true },
      }),
    ];
    const [producto] = await listarProductos(deps);
    expect(producto.precioDesde).toBe(300);
  });
});

describe("verProducto", () => {
  it("devuelve un producto visible con su disponibilidad", async () => {
    repositorio.productos = [
      productoDePrueba({ slug: "pin", formatoFisico: { precio: 100, stock: 4 } }),
    ];
    const producto = await verProducto(deps, "pin");
    expect(producto?.slug).toBe("pin");
    expect(producto?.disponibilidad.fisico).toEqual({ disponible: true, stock: 4 });
  });

  it("devuelve null si no existe, está oculto o su categoría está oculta", async () => {
    repositorio.productos = [
      productoDePrueba({ slug: "oculto", visible: false }),
      productoDePrueba({ slug: "cat-oculta", categoria: categoriaDePrueba({ visible: false }) }),
    ];
    expect(await verProducto(deps, "no-existe")).toBeNull();
    expect(await verProducto(deps, "oculto")).toBeNull();
    expect(await verProducto(deps, "cat-oculta")).toBeNull();
  });

  it("muestra una edición del mail club solo si es la vigente", async () => {
    repositorio.productos = [mailClub("2026-11"), mailClub("2026-12")];
    expect(await verProducto(deps, "mail-club-2026-12")).not.toBeNull();
    expect(await verProducto(deps, "mail-club-2026-11")).toBeNull();
  });
});

describe("verMailClub", () => {
  it("devuelve la edición vigente, el mes de entrega y el día de corte", async () => {
    repositorio.productos = [mailClub("2026-12")];
    const resultado = await verMailClub(deps);
    expect(resultado.mesEntrega).toBe("2026-12");
    expect(resultado.diaCorte).toBe(20);
    expect(resultado.edicion?.slug).toBe("mail-club-2026-12");
    expect(resultado.edicion?.disponibilidad.fisico).toEqual({ disponible: true, stock: null });
  });

  it("si la edición del mes no está publicada devuelve edicion null", async () => {
    const borrador = mailClub("2026-12");
    borrador.edicionMailClub!.activa = false;
    repositorio.productos = [borrador];
    expect((await verMailClub(deps)).edicion).toBeNull();
    expect(await verProducto(deps, "mail-club-2026-12")).toBeNull();
  });

  it("sin edición cargada para el mes de entrega devuelve edicion null", async () => {
    repositorio.productos = [mailClub("2026-11")];
    const resultado = await verMailClub(deps);
    expect(resultado.edicion).toBeNull();
    expect(resultado.mesEntrega).toBe("2026-12");
  });
});

describe("portada del mail club", () => {
  it("devuelve la edición a la venta hoy con banner, textos y precios", async () => {
    repositorio.productos = [
      mailClub("2026-12", {
        id: "dic",
        nombre: "Mail club de diciembre 2026",
        edicionMailClub: {
          mes: "2026-12",
          tematica: "Bosque",
          textoBanner: "¡Unite!",
          imagenBanner: "mail-club/abc",
          activa: true,
        },
      }),
      mailClub("2027-01"),
    ];
    const datos = await datosPortadaMailClub(deps);
    expect(edicionDePortada(datos, AHORA)).toEqual({
      id: "dic",
      slug: "mail-club-2026-12",
      nombre: "Mail club de diciembre 2026",
      mes: "2026-12",
      tematica: "Bosque",
      textoBanner: "¡Unite!",
      imagenBanner: "mail-club/abc",
      precioPapel: 9000,
      precioDigital: 4000,
    });
  });

  it("pasado el corte cambia sola a la del mes siguiente, con los mismos datos", async () => {
    repositorio.productos = [mailClub("2026-12"), mailClub("2027-01")];
    const datos = await datosPortadaMailClub(deps);
    const despuesDelCorte = new Date("2026-12-21T00:30:00-03:00");
    expect(edicionDePortada(datos, despuesDelCorte)?.mes).toBe("2027-01");
    expect(edicionDePortada(datos, new Date("2026-12-20T23:59:00-03:00"))?.mes).toBe("2026-12");
  });

  it("el digital sin archivo no tiene precio; sin edición vigente devuelve null", async () => {
    repositorio.productos = [
      mailClub("2026-12", { formatoDigital: { precio: 4000, tieneArchivo: false } }),
    ];
    const datos = await datosPortadaMailClub(deps);
    expect(edicionDePortada(datos, AHORA)).toMatchObject({
      precioPapel: 9000,
      precioDigital: null,
    });
    expect(edicionDePortada(datos, new Date("2027-01-25T12:00:00-03:00"))).toBeNull();
  });

  it("no muestra ediciones sin publicar, ocultas ni sin un formato que se pueda comprar", async () => {
    const sinPublicar = mailClub("2026-12");
    sinPublicar.edicionMailClub!.activa = false;
    repositorio.productos = [sinPublicar];
    expect(edicionDePortada(await datosPortadaMailClub(deps), AHORA)).toBeNull();
    repositorio.productos = [mailClub("2026-12", { visible: false })];
    expect(edicionDePortada(await datosPortadaMailClub(deps), AHORA)).toBeNull();
    repositorio.productos = [
      mailClub("2026-12", {
        formatoFisico: null,
        formatoDigital: { precio: 4000, tieneArchivo: false },
      }),
    ];
    expect(edicionDePortada(await datosPortadaMailClub(deps), AHORA)).toBeNull();
  });

  it("los datos para cachear traen el día de corte y solo las publicadas", async () => {
    const sinPublicar = mailClub("2027-01");
    sinPublicar.edicionMailClub!.activa = false;
    repositorio.productos = [mailClub("2026-12"), sinPublicar];
    const datos = await datosPortadaMailClub(deps);
    expect(datos.diaCorte).toBe(20);
    expect(datos.ediciones.map((e) => e.mes)).toEqual(["2026-12"]);
  });
});

describe("verificarDisponibilidad", () => {
  it("devuelve las líneas con el precio actual cuando todo se puede vender", async () => {
    repositorio.productos = [
      productoDePrueba({
        id: "p1",
        formatoFisico: { precio: 1000, stock: 5 },
        formatoDigital: { precio: 400, tieneArchivo: true },
      }),
    ];
    const resultado = await verificarDisponibilidad(deps, [
      { productoId: "p1", formato: "fisico", cantidad: 2 },
      { productoId: "p1", formato: "digital", cantidad: 1 },
    ]);
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(
      resultado.lineas.map((l) => [l.producto.id, l.formato, l.cantidad, l.precioUnitario]),
    ).toEqual([
      ["p1", "fisico", 2, 1000],
      ["p1", "digital", 1, 400],
    ]);
  });

  it("suma las cantidades repetidas del mismo producto y formato antes de comparar con el stock", async () => {
    repositorio.productos = [
      productoDePrueba({ id: "p1", formatoFisico: { precio: 1, stock: 3 } }),
    ];
    const resultado = await verificarDisponibilidad(deps, [
      { productoId: "p1", formato: "fisico", cantidad: 2 },
      { productoId: "p1", formato: "fisico", cantidad: 2 },
    ]);
    expect(resultado).toEqual({
      ok: false,
      problemas: [{ productoId: "p1", formato: "fisico", motivo: "stock_insuficiente", stock: 3 }],
    });
  });

  it("informa cada problema con su motivo", async () => {
    repositorio.productos = [
      productoDePrueba({ id: "agotado", formatoFisico: { precio: 1, stock: 0 } }),
      productoDePrueba({ id: "oculto", visible: false, formatoFisico: { precio: 1, stock: 9 } }),
      productoDePrueba({ id: "solo-digital", formatoDigital: { precio: 1, tieneArchivo: true } }),
      mailClub("2026-11", { id: "mail-club-viejo" }),
    ];
    const resultado = await verificarDisponibilidad(deps, [
      { productoId: "agotado", formato: "fisico", cantidad: 1 },
      { productoId: "oculto", formato: "fisico", cantidad: 1 },
      { productoId: "solo-digital", formato: "fisico", cantidad: 1 },
      { productoId: "no-existe", formato: "digital", cantidad: 1 },
      { productoId: "mail-club-viejo", formato: "fisico", cantidad: 1 },
    ]);
    expect(resultado.ok).toBe(false);
    if (resultado.ok) return;
    expect(resultado.problemas.map((p) => [p.productoId, p.motivo])).toEqual([
      ["agotado", "agotado"],
      ["oculto", "no_disponible"],
      ["solo-digital", "formato_inexistente"],
      ["no-existe", "no_existe"],
      ["mail-club-viejo", "no_disponible"],
    ]);
  });

  it("rechaza cantidades que no son enteros positivos", async () => {
    repositorio.productos = [
      productoDePrueba({ id: "p1", formatoDigital: { precio: 1, tieneArchivo: true } }),
    ];
    const resultado = await verificarDisponibilidad(deps, [
      { productoId: "p1", formato: "digital", cantidad: 0 },
    ]);
    expect(resultado).toEqual({
      ok: false,
      problemas: [{ productoId: "p1", formato: "digital", motivo: "cantidad_invalida" }],
    });
  });

  it("no vende el formato digital de un producto sin archivo cargado", async () => {
    repositorio.productos = [
      productoDePrueba({ id: "p1", formatoDigital: { precio: 1, tieneArchivo: false } }),
    ];
    const resultado = await verificarDisponibilidad(deps, [
      { productoId: "p1", formato: "digital", cantidad: 1 },
    ]);
    expect(resultado).toEqual({
      ok: false,
      problemas: [{ productoId: "p1", formato: "digital", motivo: "formato_inexistente" }],
    });
  });

  it("rechaza un pedido sin ítems", async () => {
    expect(await verificarDisponibilidad(deps, [])).toEqual({ ok: false, problemas: [] });
  });
});

describe("formato digital sin archivo", () => {
  it("la ficha no ofrece el digital, pero sí el físico", async () => {
    repositorio.productos = [
      productoDePrueba({
        slug: "print",
        formatoFisico: { precio: 600, stock: 2 },
        formatoDigital: { precio: 250, tieneArchivo: false },
      }),
    ];
    const producto = await verProducto(deps, "print");
    expect(producto?.formatoDigital).toBeNull();
    expect(producto?.disponibilidad.digital).toBeNull();
    expect(producto?.precioDesde).toBe(600);
  });

  it("la ficha muestra el digital con archivo solo con su precio", async () => {
    repositorio.productos = [
      productoDePrueba({ slug: "print", formatoDigital: { precio: 250, tieneArchivo: true } }),
    ];
    expect((await verProducto(deps, "print"))?.formatoDigital).toEqual({ precio: 250 });
  });

  it("un producto que solo es digital y no tiene archivo no se muestra", async () => {
    repositorio.productos = [
      productoDePrueba({ slug: "fondo", formatoDigital: { precio: 250, tieneArchivo: false } }),
      productoDePrueba({ slug: "print", formatoDigital: { precio: 250, tieneArchivo: true } }),
    ];
    expect((await listarProductos(deps)).map((p) => p.slug)).toEqual(["print"]);
    expect(await verProducto(deps, "fondo")).toBeNull();
  });
});
