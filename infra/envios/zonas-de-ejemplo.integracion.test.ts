import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "../prisma/pruebas/base-de-pruebas";
import { sembrarZonasDeEjemplo } from "./zonas-de-ejemplo";

const db = clienteDePruebas();
afterAll(() => db.$disconnect());

beforeEach(() => vaciarEsquemaDePruebas(db));

const tarifas = () =>
  db.tarifaEnvio.findMany({
    select: { zona: { select: { nombre: true } }, empresa: true, precio: true },
    orderBy: [{ zona: { orden: "asc" } }, { empresa: "asc" }],
  });

describe("zonas de ejemplo del seed", () => {
  it("en una base vacía crea las tres zonas con su tarifa de Andreani", async () => {
    expect(await sembrarZonasDeEjemplo(db)).toEqual({ zonasCreadas: 3, tarifasCreadas: 3 });
    expect((await tarifas()).map((t) => t.zona.nombre)).toEqual([
      "Tucumán",
      "NOA",
      "Resto del país",
    ]);
  });

  it("nunca borra ni pisa tarifas: ni las de Correo Argentino ni un precio editado", async () => {
    await sembrarZonasDeEjemplo(db);
    const tucuman = await db.zonaEnvio.findFirstOrThrow({ where: { nombre: "Tucumán" } });
    await db.tarifaEnvio.updateMany({
      where: { zonaId: tucuman.id, empresa: "andreani" },
      data: { precio: 123400 },
    });
    await db.tarifaEnvio.create({
      data: { zonaId: tucuman.id, empresa: "correo_argentino", precio: 270000 },
    });
    await db.zonaEnvio.update({
      where: { id: tucuman.id },
      data: { provincias: ["Tucumán", "Salta"] },
    });
    const antes = await tarifas();

    expect(await sembrarZonasDeEjemplo(db)).toEqual({ zonasCreadas: 0, tarifasCreadas: 0 });
    expect(await tarifas()).toEqual(antes);
    expect(
      (await db.zonaEnvio.findUniqueOrThrow({ where: { id: tucuman.id } })).provincias,
    ).toEqual(["Tucumán", "Salta"]);
  });

  it("a una zona existente sin tarifa de Andreani se la agrega", async () => {
    const noa = await db.zonaEnvio.create({
      data: {
        nombre: "NOA",
        provincias: ["Salta"],
        tarifas: { create: [{ empresa: "correo_argentino", precio: 450000 }] },
      },
    });
    expect(await sembrarZonasDeEjemplo(db)).toEqual({ zonasCreadas: 2, tarifasCreadas: 3 });
    expect(
      await db.tarifaEnvio.findMany({
        where: { zonaId: noa.id },
        select: { empresa: true, precio: true },
        orderBy: { empresa: "asc" },
      }),
    ).toEqual([
      { empresa: "andreani", precio: 500000 },
      { empresa: "correo_argentino", precio: 450000 },
    ]);
  });
});
