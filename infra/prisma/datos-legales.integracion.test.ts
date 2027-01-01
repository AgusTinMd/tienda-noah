import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  guardarDatosLegales,
  leerDatosLegales,
  type DependenciasDatosLegales,
} from "@/core/legales/datos-legales";
import { datosLegalesPorDefecto, preliminarPorDefecto } from "@/cliente/legales";
import { RepositorioDatosLegalesPrisma } from "./datos-legales";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";

const db = clienteDePruebas();
afterAll(() => db.$disconnect());

const AHORA = new Date("2026-12-17T15:00:00Z");
let deps: DependenciasDatosLegales;
let admin: { usuarioId: string; email: string };

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  const u = await db.user.create({ data: { email: "noah@example.com", rol: "admin" } });
  admin = { usuarioId: u.id, email: u.email };
  deps = {
    repositorio: new RepositorioDatosLegalesPrisma(db),
    reloj: { ahora: () => AHORA },
    porDefecto: { datos: datosLegalesPorDefecto, preliminar: preliminarPorDefecto },
  };
});

describe("datos legales con Prisma", () => {
  it("sin fila, los valores por defecto", async () => {
    const v = await leerDatosLegales(deps);
    expect(v.datos).toEqual({ ...datosLegalesPorDefecto, actualizadas: null });
    expect(v.preliminar).toBe(true);
  });

  it("guarda la fila única con quién y cuándo, y una línea de auditoría", async () => {
    const r = await guardarDatosLegales(
      deps,
      {
        datos: { ...datosLegalesPorDefecto, cuit: "20-12345678-6", emailContacto: "hola@noah.ar" },
        preliminar: false,
      },
      admin,
    );
    expect(r.ok).toBe(true);
    expect(await db.datosLegales.count()).toBe(1);
    const v = await leerDatosLegales(deps);
    expect(v).toMatchObject({
      preliminar: false,
      actualizadaEn: AHORA,
      editadoPor: "noah@example.com",
      datos: {
        cuit: "20-12345678-6",
        emailContacto: "hola@noah.ar",
        actualizadas: "17 de diciembre de 2026",
      },
    });
    const auditoria = await db.cambioConfiguracion.findMany();
    expect(auditoria).toEqual([
      expect.objectContaining({
        usuarioId: admin.usuarioId,
        email: "noah@example.com",
        detalle: "Datos legales: CUIT, email de contacto, versión confirmada",
      }),
    ]);
  });

  it("un segundo guardado actualiza la misma fila; vacío pasa a null", async () => {
    await guardarDatosLegales(deps, { datos: { razonSocial: "Noah" }, preliminar: true }, admin);
    await guardarDatosLegales(deps, { datos: { razonSocial: "  " }, preliminar: true }, admin);
    expect(await db.datosLegales.count()).toBe(1);
    expect((await db.datosLegales.findUnique({ where: { id: 1 } }))?.razonSocial).toBeNull();
  });

  it("la base no admite una segunda fila", async () => {
    await expect(db.datosLegales.create({ data: { id: 2 } })).rejects.toThrow();
  });
});
