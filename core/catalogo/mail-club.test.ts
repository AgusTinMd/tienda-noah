import { describe, expect, it } from "vitest";
import { edicionVigente, mesDeEntrega } from "./mail-club";
import { productoDePrueba } from "./pruebas/fabricas";
import type { Producto } from "./tipos";

function edicion(mes: string, datos: Partial<Producto> = {}): Producto {
  return productoDePrueba({
    tipo: "mail_club",
    formatoFisico: { precio: 9000, stock: null },
    edicionMailClub: { mes, tematica: "", textoBanner: "", imagenBanner: null, activa: true },
    ...datos,
  });
}

describe("mesDeEntrega", () => {
  it("lo comprado hasta el día de corte entra en la carta de ese mes", () => {
    expect(mesDeEntrega(new Date("2026-12-20T23:00:00-03:00"), 20)).toBe("2026-12");
    expect(mesDeEntrega(new Date("2026-12-01T10:00:00-03:00"), 20)).toBe("2026-12");
  });

  it("lo comprado después del corte entra en la carta del mes siguiente", () => {
    expect(mesDeEntrega(new Date("2026-12-21T00:00:00-03:00"), 20)).toBe("2027-01");
  });

  it("toma el día en hora argentina", () => {
    // 21/12 01:00 UTC todavía es 20/12 en Argentina
    expect(mesDeEntrega(new Date("2026-12-21T01:00:00Z"), 20)).toBe("2026-12");
  });

  it("respeta un día de corte distinto", () => {
    expect(mesDeEntrega(new Date("2026-12-16T12:00:00-03:00"), 15)).toBe("2027-01");
  });
});

describe("edicionVigente", () => {
  const ediciones = [edicion("2026-11"), edicion("2026-12"), edicion("2027-01")];

  it("es la edición del mes de entrega", () => {
    const vigente = edicionVigente(ediciones, new Date("2026-12-10T12:00:00-03:00"), 20);
    expect(vigente?.edicionMailClub?.mes).toBe("2026-12");
  });

  it("después del corte pasa sola a la del mes siguiente si ya está cargada", () => {
    const vigente = edicionVigente(ediciones, new Date("2026-12-25T12:00:00-03:00"), 20);
    expect(vigente?.edicionMailClub?.mes).toBe("2027-01");
  });

  it("es null si la edición del mes de entrega todavía no está cargada", () => {
    const vigente = edicionVigente([edicion("2026-12")], new Date("2026-12-25T12:00:00-03:00"), 20);
    expect(vigente).toBeNull();
  });

  it("solo vende la edición del mes si está publicada (activa)", () => {
    const vigente = edicionVigente(
      [
        edicion("2026-12", {
          edicionMailClub: {
            mes: "2026-12",
            tematica: "",
            textoBanner: "",
            imagenBanner: null,
            activa: false,
          },
        }),
      ],
      new Date("2026-12-10T12:00:00-03:00"),
      20,
    );
    expect(vigente).toBeNull();
  });

  it("si la del mes siguiente está publicada pero no le toca por fecha, no se vende", () => {
    const vigente = edicionVigente([edicion("2027-01")], new Date("2026-12-10T12:00:00-03:00"), 20);
    expect(vigente).toBeNull();
  });

  it("pueden estar publicadas la actual y la siguiente a la vez", () => {
    const ediciones = [edicion("2026-12"), edicion("2027-01")];
    expect(
      edicionVigente(ediciones, new Date("2026-12-10T12:00:00-03:00"), 20)?.edicionMailClub?.mes,
    ).toBe("2026-12");
    expect(
      edicionVigente(ediciones, new Date("2026-12-21T12:00:00-03:00"), 20)?.edicionMailClub?.mes,
    ).toBe("2027-01");
  });

  it("ignora ediciones ocultas", () => {
    const vigente = edicionVigente(
      [edicion("2026-12", { visible: false })],
      new Date("2026-12-10T12:00:00-03:00"),
      20,
    );
    expect(vigente).toBeNull();
  });
});
