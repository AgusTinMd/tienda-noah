import { describe, expect, it } from "vitest";
import { MAXIMO_NOMBRE_NEWSLETTER, revisarSuscripcion } from "./newsletter";

describe("revisarSuscripcion", () => {
  it("acepta un email válido, con o sin nombre", () => {
    expect(revisarSuscripcion({ email: "cami@ejemplo.com", nombre: "" })).toEqual({});
    expect(revisarSuscripcion({ email: " cami@ejemplo.com ", nombre: "Cami" })).toEqual({});
  });

  it("pide el email y que tenga forma de email", () => {
    expect(revisarSuscripcion({ email: "  ", nombre: "" }).email).toBe("Escribí tu email.");
    expect(revisarSuscripcion({ email: "cami.ejemplo.com", nombre: "" }).email).toMatch(/@/);
    expect(revisarSuscripcion({ email: "cami@ejemplo", nombre: "" }).email).toBeDefined();
  });

  it("usa la regla del servidor: acepta apóstrofo, rechaza signos que no van", () => {
    expect(revisarSuscripcion({ email: "d'angelo@gmail.com", nombre: "" })).toEqual({});
    expect(revisarSuscripcion({ email: "a?bcc=x@y.com", nombre: "" }).email).toBeDefined();
  });

  it("limita el largo del nombre", () => {
    const largo = "a".repeat(MAXIMO_NOMBRE_NEWSLETTER + 1);
    expect(revisarSuscripcion({ email: "cami@ejemplo.com", nombre: largo }).nombre).toBeDefined();
  });
});
