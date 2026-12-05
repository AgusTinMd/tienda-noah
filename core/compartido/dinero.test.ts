import { describe, expect, it } from "vitest";
import { multiplicar, pesos, sumar } from "./dinero";

describe("dinero", () => {
  it("convierte pesos a centavos enteros", () => {
    expect(pesos(1500)).toBe(150000);
    expect(pesos(12.5)).toBe(1250);
  });

  it("suma montos en centavos", () => {
    expect(sumar([pesos(100), pesos(250.5), 0])).toBe(35050);
  });

  it("multiplica un monto por una cantidad entera", () => {
    expect(multiplicar(pesos(800), 3)).toBe(pesos(2400));
  });

  it("rechaza cantidades no enteras o negativas", () => {
    expect(() => multiplicar(pesos(800), 1.5)).toThrow();
    expect(() => multiplicar(pesos(800), -1)).toThrow();
  });
});
