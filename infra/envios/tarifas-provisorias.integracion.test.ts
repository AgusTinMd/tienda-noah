import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { TARIFAS_CORREO_ARGENTINO_PROVISORIAS } from "@/core/envios/tarifas-provisorias";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "../prisma/pruebas/base-de-pruebas";
import { cargarTarifasProvisorias } from "./tarifas-provisorias";

const db = clienteDePruebas();
afterAll(() => db.$disconnect());

const ANDREANI = [
  { nombre: "Tucumán", precio: 300000, plazo: "2 a 4 días hábiles" },
  { nombre: "NOA", precio: 500000, plazo: "3 a 6 días hábiles" },
  { nombre: "Resto del país", precio: 650000, plazo: "4 a 8 días hábiles" },
];

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  for (const [i, z] of ANDREANI.entries()) {
    await db.zonaEnvio.create({
      data: {
        nombre: z.nombre,
        provincias: [],
        precio: z.precio,
        orden: i + 1,
        tarifas: {
          create: [{ empresa: "andreani", precio: z.precio, plazoEstimado: z.plazo }],
        },
      },
    });
  }
});

const tarifas = () =>
  db.tarifaEnvio.findMany({
    select: {
      zona: { select: { nombre: true } },
      empresa: true,
      precio: true,
      plazoEstimado: true,
    },
    orderBy: [{ zona: { orden: "asc" } }, { empresa: "asc" }],
  });

describe("carga de tarifas provisorias de Correo Argentino", () => {
  it("agrega Correo Argentino en las tres zonas sin tocar Andreani", async () => {
    const r = await cargarTarifasProvisorias(db, TARIFAS_CORREO_ARGENTINO_PROVISORIAS);
    expect(r).toMatchObject({ creadas: 3, sinZona: 0 });
    expect(await tarifas()).toEqual([
      {
        zona: { nombre: "Tucumán" },
        empresa: "andreani",
        precio: 300000,
        plazoEstimado: "2 a 4 días hábiles",
      },
      {
        zona: { nombre: "Tucumán" },
        empresa: "correo_argentino",
        precio: 270000,
        plazoEstimado: "3 a 6 días hábiles",
      },
      {
        zona: { nombre: "NOA" },
        empresa: "andreani",
        precio: 500000,
        plazoEstimado: "3 a 6 días hábiles",
      },
      {
        zona: { nombre: "NOA" },
        empresa: "correo_argentino",
        precio: 450000,
        plazoEstimado: "5 a 8 días hábiles",
      },
      {
        zona: { nombre: "Resto del país" },
        empresa: "andreani",
        precio: 650000,
        plazoEstimado: "4 a 8 días hábiles",
      },
      {
        zona: { nombre: "Resto del país" },
        empresa: "correo_argentino",
        precio: 590000,
        plazoEstimado: "6 a 10 días hábiles",
      },
    ]);
  });

  it("correrlo de nuevo no cambia nada, ni pisa una tarifa editada en el panel", async () => {
    await cargarTarifasProvisorias(db, TARIFAS_CORREO_ARGENTINO_PROVISORIAS);
    await db.tarifaEnvio.updateMany({
      where: { empresa: "correo_argentino", zona: { nombre: "NOA" } },
      data: { precio: 480000 },
    });
    const antes = await tarifas();
    const r = await cargarTarifasProvisorias(db, TARIFAS_CORREO_ARGENTINO_PROVISORIAS);
    expect(r).toMatchObject({ creadas: 0, sinZona: 0 });
    expect(r.lineas.filter((l) => l.startsWith("Ya estaba"))).toHaveLength(3);
    expect(await tarifas()).toEqual(antes);
  });

  it("si falta una zona, carga las otras y lo informa", async () => {
    await db.zonaEnvio.deleteMany({ where: { nombre: "NOA" } });
    const r = await cargarTarifasProvisorias(db, TARIFAS_CORREO_ARGENTINO_PROVISORIAS);
    expect(r).toMatchObject({ creadas: 2, sinZona: 1 });
    expect(r.lineas).toContain("Zona no encontrada, sin cambios: NOA");
  });
});
