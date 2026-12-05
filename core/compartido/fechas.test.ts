import { describe, expect, it } from "vitest";
import { fechaEnArgentina, sumarMeses } from "./fechas";

describe("fechaEnArgentina", () => {
  it("usa la hora de Argentina (UTC-3), no la UTC", () => {
    // 2 de diciembre 01:30 UTC = 1 de diciembre 22:30 en Argentina
    expect(fechaEnArgentina(new Date("2026-12-02T01:30:00Z"))).toEqual({
      anio: 2026,
      mes: 12,
      dia: 1,
    });
  });

  it("devuelve el mismo día cuando la hora UTC ya pasó las 3", () => {
    expect(fechaEnArgentina(new Date("2026-12-20T15:00:00Z"))).toEqual({
      anio: 2026,
      mes: 12,
      dia: 20,
    });
  });
});

describe("sumarMeses", () => {
  it("suma meses en formato AAAA-MM y cruza el año", () => {
    expect(sumarMeses("2026-11", 1)).toBe("2026-12");
    expect(sumarMeses("2026-12", 1)).toBe("2027-01");
    expect(sumarMeses("2027-01", -1)).toBe("2026-12");
  });
});
