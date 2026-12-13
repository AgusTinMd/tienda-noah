import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { CotizadorPorZonas } from "@/core/envios/casos-de-uso";
import {
  borrarZona,
  cambiarActivaZona,
  crearZona,
  editarZona,
  listarZonasPanel,
  ordenarZonas,
  type DatosZona,
} from "@/core/envios/panel-zonas";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { RepositorioPanelZonasPrisma } from "./repositorio-panel-zonas";
import { RepositorioZonasPrisma } from "./repositorio-zonas";

const db = clienteDePruebas();
afterAll(() => db.$disconnect());

const AHORA = new Date("2026-12-10T15:00:00Z");
const deps = { repositorio: new RepositorioPanelZonasPrisma(db), reloj: { ahora: () => AHORA } };
let admin: { usuarioId: string; email: string };

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  const u = await db.user.create({ data: { email: "noah@example.com", rol: "admin" } });
  admin = { usuarioId: u.id, email: u.email };
});

const base: Omit<DatosZona, "nombre"> = {
  provincias: ["Tucumán"],
  codigosPostales: [],
  tarifas: [{ empresa: "andreani", precio: 190000, plazoEstimado: "2 a 4 días" }],
  activa: true,
};

describe("zonas de envío con Prisma", () => {
  it("lo que se carga en el panel lo usa el cotizador del checkout", async () => {
    await crearZona(deps, { ...base, nombre: "Tucumán" }, admin);
    await crearZona(
      deps,
      {
        ...base,
        nombre: "Capital",
        provincias: [],
        codigosPostales: ["4000-4199"],
        tarifas: [
          { empresa: "andreani", precio: 100000, plazoEstimado: "" },
          { empresa: "correo_argentino", precio: 80000, plazoEstimado: "5 días" },
        ],
      },
      admin,
    );
    const cotizador = new CotizadorPorZonas(new RepositorioZonasPrisma(db));
    expect(
      (await cotizador.cotizar({ provincia: "Tucumán", codigoPostal: "4107" }))?.opciones,
    ).toEqual([
      { empresa: "correo_argentino", costo: 80000, plazoEstimado: "5 días" },
      { empresa: "andreani", costo: 100000, plazoEstimado: "" },
    ]);
    expect(
      (await cotizador.cotizar({ provincia: "Tucumán", codigoPostal: "4200" }))?.opciones,
    ).toEqual([{ empresa: "andreani", costo: 190000, plazoEstimado: "2 a 4 días" }]);
    const { provinciasSinZona } = await listarZonasPanel(deps);
    expect(provinciasSinZona).toHaveLength(23);

    const cambios = await db.cambioConfiguracion.findMany({ orderBy: { creadoEn: "asc" } });
    expect(cambios.map((c) => c.detalle)).toEqual([
      "Zonas de envío: creó la zona Tucumán",
      "Zonas de envío: creó la zona Capital",
    ]);
  });

  it("el precio único de la zona sigue igual a la tarifa de Andreani (versión anterior)", async () => {
    const z = await crearZona(
      deps,
      {
        ...base,
        nombre: "Tucumán",
        tarifas: [
          { empresa: "correo_argentino", precio: 80000, plazoEstimado: "5 días" },
          { empresa: "andreani", precio: 190000, plazoEstimado: "2 a 4 días" },
        ],
      },
      admin,
    );
    if (!z.ok) throw new Error(z.error);
    const leer = () => db.zonaEnvio.findUniqueOrThrow({ where: { id: z.zona.id } });
    expect(await leer()).toMatchObject({ precio: 190000, plazoEstimado: "2 a 4 días" });

    await editarZona(
      deps,
      z.zona.id,
      { tarifas: [{ empresa: "correo_argentino", precio: 70000, plazoEstimado: "" }] },
      admin,
    );
    // Sin Andreani, la más barata.
    expect(await leer()).toMatchObject({ precio: 70000, plazoEstimado: "" });
  });

  it("una zona creada por la versión anterior, sin tarifas, cotiza su precio como Andreani", async () => {
    await db.zonaEnvio.create({
      data: { nombre: "Vieja", provincias: ["Salta"], precio: 99000, plazoEstimado: "3 días" },
    });
    const cotizador = new CotizadorPorZonas(new RepositorioZonasPrisma(db));
    expect(
      (await cotizador.cotizar({ provincia: "Salta", codigoPostal: "4400" }))?.opciones,
    ).toEqual([{ empresa: "andreani", costo: 99000, plazoEstimado: "3 días" }]);
  });

  it("editar las tarifas reemplaza la lista entera", async () => {
    const z = await crearZona(deps, { ...base, nombre: "Tucumán" }, admin);
    if (!z.ok) throw new Error(z.error);
    const r = await editarZona(
      deps,
      z.zona.id,
      { tarifas: [{ empresa: "correo_argentino", precio: 50000, plazoEstimado: "" }] },
      admin,
    );
    expect(r.ok && r.zona.tarifas).toEqual([
      { empresa: "correo_argentino", precio: 50000, plazoEstimado: "" },
    ]);
    expect(await db.tarifaEnvio.count()).toBe(1);
    expect((await listarZonasPanel(deps)).zonas[0].tarifas).toHaveLength(1);
  });

  it("pausa, ordena y no borra una zona que usó un pedido", async () => {
    const a = await crearZona(deps, { ...base, nombre: "A" }, admin);
    const b = await crearZona(deps, { ...base, nombre: "B", provincias: ["Salta"] }, admin);
    if (!a.ok || !b.ok) throw new Error();
    expect(await cambiarActivaZona(deps, b.zona.id, false, admin)).toMatchObject({
      ok: true,
      zona: { activa: false },
    });
    expect(await ordenarZonas(deps, [b.zona.id, a.zona.id], admin)).toEqual({ ok: true });
    expect((await listarZonasPanel(deps)).zonas.map((z) => z.nombre)).toEqual(["B", "A"]);

    await db.pedido.create({
      data: {
        emailComprador: "ana@example.com",
        nombreComprador: "Ana",
        subtotal: 100,
        costoEnvio: 190000,
        total: 190100,
        medioPago: "transferencia",
        tokenSeguimiento: "t-zona",
        zonaEnvioId: a.zona.id,
      },
    });
    expect(await borrarZona(deps, a.zona.id, admin)).toEqual({ ok: false, error: "tiene_pedidos" });
    expect(await borrarZona(deps, b.zona.id, admin)).toEqual({ ok: true });
  });
});
