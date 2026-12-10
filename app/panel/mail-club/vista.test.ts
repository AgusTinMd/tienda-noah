import { describe, expect, it } from "vitest";
import type { EdicionPanel } from "./tipos";
import {
  detalleEdicion,
  estadoEdicion,
  mesConAnio,
  mesesParaElegir,
  ventanaDeVenta,
} from "./vista";

// 10 de diciembre de 2026 al mediodía en Argentina; corte el 20.
const ahora = new Date("2026-12-10T15:00:00Z");
const despuesDelCorte = new Date("2026-12-21T15:00:00Z");

const edicion = (mes: string, publicada: boolean, vendidas = 0) =>
  ({ mes, publicada, vendidas }) as EdicionPanel;

describe("estadoEdicion", () => {
  it("la del mes, publicada, está a la venta hasta el corte", () => {
    expect(estadoEdicion(edicion("2026-12", true), ahora, 20)).toBe("a_la_venta");
    expect(estadoEdicion(edicion("2026-12", true), despuesDelCorte, 20)).toBe("cerrada");
  });

  it("después del corte, la del mes siguiente pasa a estar a la venta", () => {
    expect(estadoEdicion(edicion("2027-01", true), ahora, 20)).toBe("proxima");
    expect(estadoEdicion(edicion("2027-01", true), despuesDelCorte, 20)).toBe("a_la_venta");
  });

  it("sin publicar queda oculta, salvo que ya haya pasado", () => {
    expect(estadoEdicion(edicion("2027-01", false), ahora, 20)).toBe("oculta");
    expect(estadoEdicion(edicion("2026-11", false), ahora, 20)).toBe("cerrada");
  });
});

describe("textos", () => {
  it("la ventana de venta va del día siguiente al corte del mes anterior al corte del mes", () => {
    expect(ventanaDeVenta("2027-01", 20)).toEqual({
      desde: "21 de diciembre",
      hasta: "20 de enero",
    });
  });

  it("el detalle sigue las maquetas", () => {
    expect(detalleEdicion(edicion("2026-12", true, 18), "a_la_venta", 20)).toBe(
      "Hasta el 20 de diciembre · 18 vendidas",
    );
    expect(detalleEdicion(edicion("2027-01", false), "oculta", 20)).toBe(
      "Sale a la venta el 21 de diciembre si la publicás",
    );
    expect(detalleEdicion(edicion("2026-11", true, 1), "cerrada", 20)).toBe("1 vendida");
  });

  it("mesConAnio y mesesParaElegir", () => {
    expect(mesConAnio("2027-01")).toBe("Enero 2027");
    expect(mesesParaElegir(despuesDelCorte, 20, 3)).toEqual(["2027-01", "2027-02", "2027-03"]);
  });
});
