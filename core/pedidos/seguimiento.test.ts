import { describe, expect, it } from "vitest";
import { EMPRESA_POR_DEFECTO, urlSeguimiento } from "./seguimiento";

describe("seguimiento del envío", () => {
  it("la empresa por defecto es Andreani", () => {
    expect(EMPRESA_POR_DEFECTO).toBe("Andreani");
  });

  it("sin número no hay link", () => {
    expect(urlSeguimiento("Andreani", null)).toBeNull();
  });

  it("por ahora ninguna empresa tiene link: el formato de Andreani queda para su tarea", () => {
    expect(urlSeguimiento("Andreani", "360002123456789")).toBeNull();
    expect(urlSeguimiento("Correo Argentino", "CP123")).toBeNull();
  });

  it("con una plantilla, arma el link con el número codificado", () => {
    const plantillas = { andreani: "https://seguimiento.test/{numero}" };
    expect(urlSeguimiento(" ANDREANI ", "36 0002", plantillas)).toBe(
      "https://seguimiento.test/36%200002",
    );
    expect(urlSeguimiento(null, "36", plantillas)).toBe("https://seguimiento.test/36");
  });
});
