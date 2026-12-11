import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { datosPortadaMailClub, edicionDePortada, verMailClub } from "@/core/catalogo/casos-de-uso";
import {
  confirmarArchivoEdicion,
  crearEdicion,
  editarEdicion,
  listarEdiciones,
  prepararArchivoEdicion,
  publicarEdicion,
  quitarArchivoEdicion,
} from "@/core/catalogo/panel-mail-club";
import { AlmacenCatalogoFalso } from "@/core/catalogo/pruebas/panel-en-memoria";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { ConfiguracionCatalogoPrisma, RepositorioCatalogoPrisma } from "./repositorio-catalogo";
import { RepositorioPanelMailClubPrisma } from "./repositorio-panel-mail-club";

const db = clienteDePruebas();
afterAll(() => db.$disconnect());

/** 10 de diciembre de 2026: se vende la carta de diciembre. */
const AHORA = new Date("2026-12-10T15:00:00Z");
const reloj = { ahora: () => AHORA };
const configuracion = new ConfiguracionCatalogoPrisma(db);
const almacen = new AlmacenCatalogoFalso();
const deps = {
  repositorio: new RepositorioPanelMailClubPrisma(db),
  configuracion,
  reloj,
  almacen,
  aleatorio: () => "r1",
  urlImagen: (ruta: string) => `https://cdn.test/${ruta}`,
};
let admin: { usuarioId: string; email: string };

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  const u = await db.user.create({ data: { email: "noah@example.com", rol: "admin" } });
  admin = { usuarioId: u.id, email: u.email };
});

const datos = {
  mes: "2026-12",
  tematica: "Gatitos navideños",
  textoBanner: "¡Unite!",
  precioPapel: 450000,
  precioDigital: 220000,
};

describe("ediciones del mail club con Prisma", () => {
  it("la edición publicada del mes es la que vende la tienda", async () => {
    const dic = await crearEdicion(deps, datos, admin);
    const ene = await crearEdicion(deps, { ...datos, mes: "2027-01" }, admin);
    if (!dic.ok || !ene.ok) throw new Error();
    const catalogo = { repositorio: new RepositorioCatalogoPrisma(db), configuracion, reloj };
    expect((await verMailClub(catalogo)).edicion).toBeNull();

    await publicarEdicion(deps, dic.edicion.id, true, admin);
    await publicarEdicion(deps, ene.edicion.id, true, admin);
    expect((await verMailClub(catalogo)).edicion?.slug).toBe("mail-club-2026-12");

    const lista = await listarEdiciones(deps);
    expect(lista.map((e) => [e.mes, e.estado])).toEqual([
      ["2027-01", "publicada"],
      ["2026-12", "a_la_venta"],
    ]);
    expect(lista[1]).toMatchObject({ precioPapel: 450000, precioDigital: 220000, vendidas: 0 });
    expect(
      await db.formatoFisico.findFirst({ where: { productoId: dic.edicion.id } }),
    ).toMatchObject({ stock: null });
  });

  it("edita mes y precios, y cuenta lo vendido solo en pedidos pagos", async () => {
    const e = await crearEdicion(deps, { ...datos, mes: "2027-01" }, admin);
    if (!e.ok) throw new Error();
    const r = await editarEdicion(
      deps,
      e.edicion.id,
      { mes: "2027-02", precioPapel: 500000, precioDigital: null },
      admin,
    );
    expect(r).toMatchObject({
      ok: true,
      edicion: { slug: "mail-club-2027-02", precioPapel: 500000, precioDigital: null },
    });

    for (const [estado, cantidad, token] of [
      ["pagado", 2, "t1"],
      ["pendiente_pago", 5, "t2"],
    ] as const) {
      await db.pedido.create({
        data: {
          emailComprador: "ana@example.com",
          nombreComprador: "Ana",
          subtotal: 100,
          costoEnvio: 0,
          total: 100,
          medioPago: "transferencia",
          estado,
          tokenSeguimiento: token,
          items: {
            create: {
              productoId: e.edicion.id,
              formato: "fisico",
              cantidad,
              precioUnitario: 500000,
              nombreProducto: "Mail club",
            },
          },
        },
      });
    }
    const [edicion] = await listarEdiciones(deps);
    expect(edicion).toMatchObject({ vendidas: 2, enPedidos: 2 });
    expect((await db.cambioConfiguracion.findMany()).map((c) => c.detalle)).toEqual([
      "Mail club: creó la edición de enero 2027",
      "Mail club: enero 2027: mes → febrero 2027, precio en papel $4.500 → $5.000, precio digital $2.200 → sin",
    ]);
  });

  it("con el archivo cargado se vende el digital; la portada muestra la edición del día", async () => {
    const e = await crearEdicion(deps, { ...datos, publicada: true }, admin);
    if (!e.ok) throw new Error(e.error);
    const catalogo = { repositorio: new RepositorioCatalogoPrisma(db), configuracion, reloj };
    expect((await verMailClub(catalogo)).edicion?.formatoDigital).toBeNull();
    expect(edicionDePortada(await datosPortadaMailClub(catalogo), AHORA)).toMatchObject({
      slug: "mail-club-2026-12",
      precioPapel: 450000,
      precioDigital: null,
    });

    const p = await prepararArchivoEdicion(deps, e.edicion.id, "Carta diciembre.pdf");
    if (!p.ok) throw new Error(p.error);
    almacen.subir("privado", p.ruta, new TextEncoder().encode("%PDF-1.7\n1 0 obj"));
    const r = await confirmarArchivoEdicion(
      deps,
      e.edicion.id,
      p.ruta,
      "Carta diciembre.pdf",
      admin,
    );
    expect(r).toMatchObject({
      ok: true,
      edicion: {
        archivosDigitales: 1,
        archivos: [{ nombre: "Carta diciembre.pdf", enPedidos: 0 }],
      },
    });
    expect((await verMailClub(catalogo)).edicion?.formatoDigital).toEqual({ precio: 220000 });
    expect(edicionDePortada(await datosPortadaMailClub(catalogo), AHORA)).toMatchObject({
      precioDigital: 220000,
    });

    if (!r.ok) throw new Error();
    const q = await quitarArchivoEdicion(deps, e.edicion.id, r.edicion.archivos[0].id, admin);
    expect(q).toMatchObject({ ok: true, edicion: { archivosDigitales: 0, archivos: [] } });
    expect(await db.archivoDigital.count()).toBe(0);
  });
});
