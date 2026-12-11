import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { CotizadorPorZonas } from "@/core/envios/casos-de-uso";
import {
  borrarZona,
  cambiarActivaZona,
  crearZona,
  listarZonasPanel,
  ordenarZonas,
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

const base = {
  provincias: ["Tucumán"],
  codigosPostales: [],
  precio: 190000,
  plazoEstimado: "2 a 4 días",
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
        precio: 100000,
      },
      admin,
    );
    const cotizador = new CotizadorPorZonas(new RepositorioZonasPrisma(db));
    expect((await cotizador.cotizar({ provincia: "Tucumán", codigoPostal: "4107" }))?.costo).toBe(
      100000,
    );
    expect((await cotizador.cotizar({ provincia: "Tucumán", codigoPostal: "4200" }))?.costo).toBe(
      190000,
    );
    const { provinciasSinZona } = await listarZonasPanel(deps);
    expect(provinciasSinZona).toHaveLength(23);

    const cambios = await db.cambioConfiguracion.findMany({ orderBy: { creadoEn: "asc" } });
    expect(cambios.map((c) => c.detalle)).toEqual([
      "Zonas de envío: creó la zona Tucumán",
      "Zonas de envío: creó la zona Capital",
    ]);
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
