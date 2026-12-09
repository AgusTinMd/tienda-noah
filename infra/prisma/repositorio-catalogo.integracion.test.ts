import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { listarProductos, verMailClub } from "@/core/catalogo/casos-de-uso";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { ConfiguracionCatalogoPrisma, RepositorioCatalogoPrisma } from "./repositorio-catalogo";

const db = clienteDePruebas();
const repositorio = new RepositorioCatalogoPrisma(db);
const configuracion = new ConfiguracionCatalogoPrisma(db);

afterAll(() => db.$disconnect());

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  const stickers = await db.categoria.create({
    data: { nombre: "Stickers", slug: "stickers", orden: 1 },
  });
  await db.categoria.create({ data: { nombre: "Oculta", slug: "oculta", visible: false } });
  await db.producto.create({
    data: {
      slug: "sticker-gato",
      nombre: "Sticker Gato",
      descripcion: "Un gato con sombrero",
      categoriaId: stickers.id,
      destacado: true,
      imagenes: {
        create: [
          { ruta: "b.png", orden: 2 },
          { ruta: "a.png", orden: 1, alt: "Frente" },
        ],
      },
      formatoFisico: { create: { precio: 150000, stock: 3, pesoGramos: 10 } },
      formatoDigital: { create: { precio: 80000 } },
    },
  });
  await db.producto.create({
    data: {
      slug: "pin-luna",
      nombre: "Pin Luna",
      formatoFisico: { create: { precio: 450000, stock: 0 } },
    },
  });
  await db.producto.create({
    data: {
      slug: "mail-club-2026-12",
      nombre: "Mail club diciembre",
      tipo: "mail_club",
      formatoFisico: { create: { precio: 900000, stock: null } },
      edicionMailClub: { create: { mes: "2026-12", tematica: "Bosque", activa: true } },
    },
  });
});

describe("RepositorioCatalogoPrisma", () => {
  it("lista las categorías por orden, incluidas las ocultas", async () => {
    const categorias = await repositorio.listarCategorias();
    expect(categorias.map((c) => [c.slug, c.visible])).toEqual([
      ["oculta", false],
      ["stickers", true],
    ]);
  });

  it("traduce un producto con categoría, imágenes ordenadas y formatos", async () => {
    const producto = await repositorio.obtenerPorSlug("sticker-gato");
    expect(producto).toMatchObject({
      slug: "sticker-gato",
      nombre: "Sticker Gato",
      destacado: true,
      tipo: "normal",
      categoria: { slug: "stickers", visible: true },
      formatoFisico: { precio: 150000, stock: 3 },
      formatoDigital: { precio: 80000, tieneArchivo: false },
      edicionMailClub: null,
    });
    expect(producto?.imagenes.map((i) => i.ruta)).toEqual(["a.png", "b.png"]);
    expect(producto?.creadoEn).toBeInstanceOf(Date);
  });

  it("traduce la edición del mail club con stock sin límite", async () => {
    const producto = await repositorio.obtenerPorSlug("mail-club-2026-12");
    expect(producto?.formatoFisico).toEqual({ precio: 900000, stock: null });
    expect(producto?.edicionMailClub).toEqual({
      mes: "2026-12",
      tematica: "Bosque",
      textoBanner: "",
      imagenBanner: null,
      activa: true,
    });
  });

  it("busca por texto sin distinguir mayúsculas, en nombre y descripción", async () => {
    expect((await repositorio.buscarProductos({ texto: "GATO" })).map((p) => p.slug)).toEqual([
      "sticker-gato",
    ]);
    expect((await repositorio.buscarProductos({ texto: "sombrero" })).map((p) => p.slug)).toEqual([
      "sticker-gato",
    ]);
  });

  it("filtra por categoría y por tipo", async () => {
    const porCategoria = await repositorio.buscarProductos({ categoriaSlug: "stickers" });
    expect(porCategoria.map((p) => p.slug)).toEqual(["sticker-gato"]);
    const mailClub = await repositorio.buscarProductos({ tipo: "mail_club" });
    expect(mailClub.map((p) => p.slug)).toEqual(["mail-club-2026-12"]);
  });

  it("obtiene por ids y devuelve null para un slug inexistente", async () => {
    const pin = await repositorio.obtenerPorSlug("pin-luna");
    expect((await repositorio.obtenerPorIds([pin!.id, "no-existe"])).map((p) => p.slug)).toEqual([
      "pin-luna",
    ]);
    expect(await repositorio.obtenerPorIds([])).toEqual([]);
    expect(await repositorio.obtenerPorSlug("no-existe")).toBeNull();
  });
});

describe("ConfiguracionCatalogoPrisma", () => {
  it("usa 20 si no hay configuración y el valor guardado si la hay", async () => {
    expect(await configuracion.diaCorteMailClub()).toBe(20);
    await db.configTienda.create({ data: { id: 1, diaCorteMailClub: 15 } });
    expect(await configuracion.diaCorteMailClub()).toBe(15);
  });
});

describe("casos de uso de core sobre Prisma", () => {
  const deps = {
    repositorio,
    configuracion,
    reloj: { ahora: () => new Date("2026-12-10T12:00:00-03:00") },
  };

  it("lista el catálogo público con la regla de Agotado", async () => {
    const productos = await listarProductos(deps);
    expect(productos.map((p) => [p.slug, p.agotado])).toEqual([
      ["sticker-gato", false],
      ["pin-luna", true],
    ]);
  });

  it("muestra la edición vigente del mail club", async () => {
    const mailClub = await verMailClub(deps);
    expect(mailClub.edicion?.slug).toBe("mail-club-2026-12");
    expect(mailClub.mesEntrega).toBe("2026-12");
  });
});
