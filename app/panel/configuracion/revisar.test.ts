import { describe, expect, it } from "vitest";
import { normalizar, revisarConfiguracion } from "./revisar";
import type { ConfiguracionPanel } from "./tipos";

const base: ConfiguracionPanel = {
  transferencia: {
    alias: "noahs.space.mp",
    cbu: "0000003100012345678901",
    titular: "Noah",
    banco: "Mercado Pago",
  },
  avisos: { email: "noah@ejemplo.com", whatsapp: true, telefono: "3815550100" },
  umbralStockBajo: 3,
};

describe("normalizar", () => {
  it("saca espacios y guiones del CBU y del teléfono", () => {
    const n = normalizar({
      ...base,
      transferencia: { ...base.transferencia, cbu: " 0000003 1000123-45678901 " },
      avisos: { ...base.avisos, telefono: "381 555-0100" },
    });
    expect(n.transferencia.cbu).toBe("0000003100012345678901");
    expect(n.avisos.telefono).toBe("3815550100");
  });
});

describe("revisarConfiguracion", () => {
  it("acepta una configuración completa", () => {
    expect(revisarConfiguracion(base, "3")).toEqual({});
  });

  it("pide los datos de la transferencia", () => {
    const e = revisarConfiguracion(
      { ...base, transferencia: { alias: "", cbu: "", titular: "", banco: "" } },
      "3",
    );
    expect(Object.keys(e).sort()).toEqual(["alias", "cbu", "titular"]);
  });

  it("revisa el largo del CBU y el formato del alias", () => {
    const e = revisarConfiguracion(
      { ...base, transferencia: { ...base.transferencia, alias: "a b", cbu: "123" } },
      "3",
    );
    expect(e.alias).toBeDefined();
    expect(e.cbu).toBe("El CBU o CVU tiene 22 números (escribiste 3).");
  });

  it("pide el teléfono solo con WhatsApp prendido", () => {
    const sinTelefono = { ...base, avisos: { ...base.avisos, telefono: "" } };
    expect(revisarConfiguracion(sinTelefono, "3").telefono).toBeDefined();
    expect(
      revisarConfiguracion(
        { ...sinTelefono, avisos: { ...sinTelefono.avisos, whatsapp: false } },
        "3",
      ).telefono,
    ).toBeUndefined();
  });

  it("pide un umbral entero", () => {
    expect(revisarConfiguracion(base, "-1").umbralStockBajo).toBeDefined();
    expect(revisarConfiguracion(base, "2,5").umbralStockBajo).toBeDefined();
    expect(revisarConfiguracion(base, "0").umbralStockBajo).toBeUndefined();
  });
});
