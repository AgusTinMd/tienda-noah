import { describe, expect, it } from "vitest";
import { detalleEdicion, diaYMes, digitalSinArchivo, mesConAnio, mesesParaElegir } from "./vista";

const periodo = { desde: "2026-12-21", hasta: "2027-01-20" };

describe("detalleEdicion", () => {
  it("sigue las maquetas en cada estado", () => {
    expect(detalleEdicion({ estado: "a_la_venta", periodo, vendidas: 18 })).toBe(
      "Hasta el 20 de enero · 18 vendidas",
    );
    expect(detalleEdicion({ estado: "publicada", periodo, vendidas: 0 })).toBe(
      "Sale a la venta el 21 de diciembre",
    );
    expect(detalleEdicion({ estado: "oculta", periodo, vendidas: 0 })).toBe(
      "Sale a la venta el 21 de diciembre si la publicás",
    );
    expect(detalleEdicion({ estado: "cerrada", periodo, vendidas: 1 })).toBe("1 vendida");
  });
});

describe("textos y meses", () => {
  it("diaYMes y mesConAnio", () => {
    expect(diaYMes("2027-01-05")).toBe("5 de enero");
    expect(mesConAnio("2027-01")).toBe("Enero 2027");
  });

  it("los meses para elegir arrancan en el de entrega", () => {
    expect(mesesParaElegir(new Date("2026-12-21T15:00:00Z"), 20, 3)).toEqual([
      "2027-01",
      "2027-02",
      "2027-03",
    ]);
    expect(mesesParaElegir(new Date("2026-12-10T15:00:00Z"), 20, 1)).toEqual(["2026-12"]);
  });

  it("avisa del digital sin archivo", () => {
    expect(digitalSinArchivo({ precioDigital: 220000, archivosDigitales: 0 })).toBe(true);
    expect(digitalSinArchivo({ precioDigital: null, archivosDigitales: 0 })).toBe(false);
    expect(digitalSinArchivo({ precioDigital: 220000, archivosDigitales: 1 })).toBe(false);
  });
});
