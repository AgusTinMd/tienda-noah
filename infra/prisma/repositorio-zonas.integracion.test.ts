import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { cotizarEnvio } from "@/core/envios/casos-de-uso";
import { crearPedido } from "@/core/pedidos/casos-de-uso";
import { crearDependencias } from "../dependencias";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { RepositorioZonasPrisma } from "./repositorio-zonas";

const db = clienteDePruebas();
const deps = crearDependencias(db, { enviador: { enviar: async () => ({ ok: true }) } });

afterAll(() => db.$disconnect());

let tucuman: string;
let granTucuman: string;

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  tucuman = (
    await db.zonaEnvio.create({
      data: {
        nombre: "Tucumán",
        provincias: ["Tucumán"],
        precio: 250000,
        plazoEstimado: "2 a 4 días hábiles",
        orden: 1,
      },
    })
  ).id;
  granTucuman = (
    await db.zonaEnvio.create({
      data: { nombre: "Yerba Buena", codigosPostales: ["4107"], precio: 150000, orden: 0 },
    })
  ).id;
  await db.zonaEnvio.create({
    data: { nombre: "Apagada", provincias: ["Salta"], precio: 100, activa: false },
  });
});

describe("RepositorioZonasPrisma", () => {
  it("lista solo las zonas activas, por orden", async () => {
    const zonas = await new RepositorioZonasPrisma(db).listarActivas();
    expect(zonas.map((z) => z.nombre)).toEqual(["Yerba Buena", "Tucumán"]);
    expect(zonas[1]).toMatchObject({ provincias: ["Tucumán"], activa: true, precio: 250000 });
  });
});

describe("cotizador por zonas sobre Prisma", () => {
  it("cotiza por provincia y por código postal", async () => {
    expect(
      await cotizarEnvio(deps, {
        formatos: ["fisico"],
        destino: { provincia: "tucuman", codigoPostal: "4000" },
      }),
    ).toMatchObject({ ok: true, zonaEnvioId: tucuman, costo: 250000 });
    expect(
      await cotizarEnvio(deps, {
        formatos: ["fisico"],
        destino: { provincia: "Tucumán", codigoPostal: "T4107ABC" },
      }),
    ).toMatchObject({ ok: true, zonaEnvioId: granTucuman, costo: 150000 });
  });

  it("una zona inactiva no cotiza", async () => {
    expect(
      await cotizarEnvio(deps, {
        formatos: ["fisico"],
        destino: { provincia: "Salta", codigoPostal: "4400" },
      }),
    ).toMatchObject({ ok: false, error: "sin_envio" });
  });

  it("crearPedido guarda el costo y la zona de envío", async () => {
    const producto = await db.producto.create({
      data: { slug: "pin", nombre: "Pin", formatoFisico: { create: { precio: 300000, stock: 4 } } },
    });
    const r = await crearPedido(deps.pedidos, {
      usuarioId: null,
      comprador: { email: "ana@example.com", nombre: "Ana", telefono: null },
      direccion: {
        calle: "Av. Aconquija 1000",
        ciudad: "Yerba Buena",
        provincia: "Tucumán",
        codigoPostal: "4107",
      },
      items: [{ productoId: producto.id, formato: "fisico", cantidad: 2 }],
      medioPago: "transferencia",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const guardado = await db.pedido.findUniqueOrThrow({ where: { id: r.pedido.id } });
    expect(guardado).toMatchObject({
      subtotal: 600000,
      costoEnvio: 150000,
      total: 750000,
      zonaEnvioId: granTucuman,
    });
  });
});
