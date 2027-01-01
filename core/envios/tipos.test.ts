import { describe, expect, it } from "vitest";
import { empresaDesdeTexto, precioHeredado, tarifasDeZona, textoDeEmpresa } from "./tipos";

describe("empresa de envío guardada como texto (compatible con la versión anterior)", () => {
  it("se guarda con el nombre para mostrar, como la guardaba el despacho anterior", () => {
    expect(textoDeEmpresa("andreani")).toBe("Andreani");
    expect(textoDeEmpresa("correo_argentino")).toBe("Correo Argentino");
    expect(textoDeEmpresa(null)).toBeNull();
  });

  it("se lee sin importar mayúsculas, espacios ni guiones, y acepta el código", () => {
    expect(empresaDesdeTexto("Andreani")).toBe("andreani");
    expect(empresaDesdeTexto(" correo argentino ")).toBe("correo_argentino");
    expect(empresaDesdeTexto("correo_argentino")).toBe("correo_argentino");
    expect(empresaDesdeTexto("CORREO-ARGENTINO")).toBe("correo_argentino");
  });

  it("vacío es ninguna; un texto libre que no es una empresa conocida queda como Andreani", () => {
    expect(empresaDesdeTexto(null)).toBeNull();
    expect(empresaDesdeTexto("  ")).toBeNull();
    expect(empresaDesdeTexto("OCA")).toBe("andreani");
  });
});

describe("precio único de la zona (columnas de la versión anterior)", () => {
  const andreani = { empresa: "andreani", precio: 2500, plazoEstimado: "2 días" } as const;
  const correo = { empresa: "correo_argentino", precio: 1800, plazoEstimado: "5 días" } as const;

  it("se mantiene igual a la tarifa de Andreani, la que cotizaba la versión anterior", () => {
    expect(precioHeredado([correo, andreani])).toEqual({ precio: 2500, plazoEstimado: "2 días" });
  });

  it("sin Andreani en la zona, toma la tarifa más barata", () => {
    expect(precioHeredado([correo])).toEqual({ precio: 1800, plazoEstimado: "5 días" });
  });

  it("una zona sin tarifas (creada por la versión anterior) usa su precio único como Andreani", () => {
    expect(tarifasDeZona([], { precio: 900, plazoEstimado: "" })).toEqual([
      { empresa: "andreani", precio: 900, plazoEstimado: "" },
    ]);
    expect(tarifasDeZona([correo], { precio: 900, plazoEstimado: "" })).toEqual([correo]);
  });
});
