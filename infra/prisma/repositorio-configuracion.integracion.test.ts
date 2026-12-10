import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { guardarConfiguracion, verConfiguracion } from "@/core/configuracion/casos-de-uso";
import { CONFIGURACION } from "@/core/configuracion/reglas";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { ConfiguracionTransferenciaPrisma } from "./configuracion-transferencia";
import { ConsultasPanelPrisma } from "./consultas-panel";
import { ConfiguracionCatalogoPrisma } from "./repositorio-catalogo";
import { RepositorioConfiguracionPrisma } from "./repositorio-configuracion";

const db = clienteDePruebas();
afterAll(() => db.$disconnect());

const AHORA = new Date("2026-12-10T15:00:00Z");
const deps = { repositorio: new RepositorioConfiguracionPrisma(db), reloj: { ahora: () => AHORA } };
let admin: { usuarioId: string; email: string };

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  const u = await db.user.create({
    data: { email: "noah@example.com", name: "Noah", rol: "admin" },
  });
  await db.user.create({ data: { email: "ana@example.com", rol: "cliente" } });
  admin = { usuarioId: u.id, email: u.email };
});

describe("configuración con Prisma", () => {
  it("sin fila devuelve los valores por defecto y lista solo los admins", async () => {
    const v = await verConfiguracion(deps, admin.usuarioId);
    expect(v.configuracion).toEqual(CONFIGURACION.porDefecto);
    expect(v.admins).toEqual([{ nombre: "Noah", email: "noah@example.com", sosVos: true }]);
  });

  it("guarda (creando la fila), registra el cambio y lo leen transferencia, catálogo y panel", async () => {
    const r = await guardarConfiguracion(
      deps,
      {
        alias: "noahs.space.mp",
        cbu: "2850590940090418135201",
        titular: "Noah Pérez",
        banco: "Macro",
        umbralStockBajo: 5,
        diaCorteMailClub: 15,
        emailAvisos: "noah@example.com",
        telefonoAvisos: "381 555-0100",
        avisosWhatsapp: true,
      },
      admin,
    );
    expect(r.ok).toBe(true);
    expect(await new ConfiguracionTransferenciaPrisma(db).datosBancarios()).toEqual({
      alias: "noahs.space.mp",
      cbu: "2850590940090418135201",
      titular: "Noah Pérez",
      banco: "Macro",
    });
    expect(await new ConfiguracionCatalogoPrisma(db).diaCorteMailClub()).toBe(15);
    expect(await new ConsultasPanelPrisma(db).umbralStockBajo()).toBe(5);

    const cambios = await db.cambioConfiguracion.findMany();
    expect(cambios).toHaveLength(1);
    expect(cambios[0]).toMatchObject({ usuarioId: admin.usuarioId, email: "noah@example.com" });
    expect(cambios[0].detalle).toContain("…5201");
    expect(cambios[0].detalle).not.toContain("2850590940090418135201");

    await guardarConfiguracion(deps, { avisosWhatsapp: false }, admin);
    expect((await deps.repositorio.leer()).avisosWhatsapp).toBe(false);
    expect(await db.cambioConfiguracion.count()).toBe(2);
  });
});
