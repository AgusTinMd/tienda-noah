import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ConfiguracionTransferenciaPrisma } from "./configuracion-transferencia";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";

const db = clienteDePruebas();
const configuracion = new ConfiguracionTransferenciaPrisma(db);

afterAll(() => db.$disconnect());
beforeEach(() => vaciarEsquemaDePruebas(db));

describe("ConfiguracionTransferenciaPrisma", () => {
  it("lee alias, CBU y titular de ConfigTienda", async () => {
    await db.configTienda.create({
      data: {
        id: 1,
        aliasTransferencia: "EJEMPLO.ALIAS",
        cbu: "0000000000000000000000",
        titularCuenta: "Titular",
        banco: "Macro",
      },
    });
    expect(await configuracion.datosBancarios()).toEqual({
      alias: "EJEMPLO.ALIAS",
      cbu: "0000000000000000000000",
      titular: "Titular",
      banco: "Macro",
    });
  });

  it("sin configuración devuelve datos vacíos", async () => {
    expect(await configuracion.datosBancarios()).toEqual({
      alias: "",
      cbu: "",
      titular: "",
      banco: "",
    });
  });
});
