import { describe, expect, it } from "vitest";
import { empresaDesdeTexto, textoDeEmpresa } from "./tipos";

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
