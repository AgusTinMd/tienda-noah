import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "../prisma/pruebas/base-de-pruebas";
import { quitarArchivoDigital, subirArchivoDigital, type StorageArchivos } from "./archivos";

const db = clienteDePruebas();
afterAll(() => db.$disconnect());

const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4, 5, 6, 7, 8,
]);

let subidos: Map<string, string>;
const storage: StorageArchivos = {
  async subir(bucket, ruta, _contenido, tipoMime) {
    subidos.set(`${bucket}/${ruta}`, tipoMime);
  },
  async borrar(bucket, ruta) {
    subidos.delete(`${bucket}/${ruta}`);
  },
};

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  subidos = new Map();
  await db.producto.create({
    data: { slug: "print", nombre: "Print", formatoDigital: { create: { precio: 2500 } } },
  });
  await db.producto.create({
    data: { slug: "pin", nombre: "Pin", formatoFisico: { create: { precio: 3000, stock: 1 } } },
  });
});

describe("subirArchivoDigital", () => {
  it("sube el archivo a digitales/<producto>/ en el bucket privado y lo registra", async () => {
    const r = await subirArchivoDigital(db, storage, {
      slug: "print",
      nombre: "Print Árbol.png",
      contenido: PNG,
    });
    expect(r.ok).toBe(true);
    const archivo = await db.archivoDigital.findFirstOrThrow();
    expect(archivo).toMatchObject({ nombre: "Print Árbol.png", tamanioBytes: PNG.length });
    expect(archivo.ruta).toMatch(/^digitales\/[^/]+\/[A-Za-z0-9_-]+-print-arbol\.png$/);
    expect([...subidos]).toEqual([[`privado/${archivo.ruta}`, "image/png"]]);
  });

  it("rechaza un producto sin formato digital, uno que no existe y un tipo no permitido", async () => {
    const intento = (slug: string, contenido = PNG) =>
      subirArchivoDigital(db, storage, { slug, nombre: "a.png", contenido });
    expect((await intento("pin")).ok).toBe(false);
    expect((await intento("no-existe")).ok).toBe(false);
    expect((await intento("print", new TextEncoder().encode("<html>hola</html>"))).ok).toBe(false);
    expect(subidos.size).toBe(0);
    expect(await db.archivoDigital.count()).toBe(0);
  });
});

describe("quitarArchivoDigital", () => {
  it("borra un archivo que nadie compró, del registro y de Storage", async () => {
    await subirArchivoDigital(db, storage, { slug: "print", nombre: "a.png", contenido: PNG });
    const { id } = await db.archivoDigital.findFirstOrThrow();
    expect((await quitarArchivoDigital(db, storage, id)).ok).toBe(true);
    expect(await db.archivoDigital.count()).toBe(0);
    expect(subidos.size).toBe(0);
  });

  it("no borra un archivo que ya está en un pedido", async () => {
    await subirArchivoDigital(db, storage, { slug: "print", nombre: "a.png", contenido: PNG });
    const archivo = await db.archivoDigital.findFirstOrThrow();
    const pedido = await db.pedido.create({
      data: {
        emailComprador: "ana@example.com",
        nombreComprador: "Ana",
        subtotal: 2500,
        costoEnvio: 0,
        total: 2500,
        medioPago: "mercadopago",
        estado: "entregado",
        tokenSeguimiento: "tok",
      },
    });
    await db.descarga.create({ data: { pedidoId: pedido.id, archivoDigitalId: archivo.id } });
    expect((await quitarArchivoDigital(db, storage, archivo.id)).ok).toBe(false);
    expect(subidos.size).toBe(1);
  });
});
