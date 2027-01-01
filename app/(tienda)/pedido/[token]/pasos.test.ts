import { describe, expect, it } from "vitest";
import { pasosDe } from "./pasos";

const base = {
  creadoEn: new Date("2026-12-09T15:00:00Z"),
  direccion: { calle: "San Martín 100" },
  descargaPendiente: false,
  numeroSeguimiento: null,
  empresaEnvio: null,
} as unknown as Parameters<typeof pasosDe>[0];

const resumen = (estado: string, cambios = {}) =>
  pasosDe({ ...base, estado, ...cambios } as Parameters<typeof pasosDe>[0]).map(
    (p) => `${p.titulo}:${p.estado}`,
  );

describe("pasosDe", () => {
  it("hay un solo paso en curso en cada estado", () => {
    for (const estado of ["pendiente_pago", "en_revision", "pagado", "despachado"]) {
      expect(resumen(estado).filter((p) => p.endsWith(":actual"))).toHaveLength(1);
    }
    expect(resumen("entregado").filter((p) => p.endsWith(":actual"))).toHaveLength(0);
  });

  it("despachado: el paso en curso es En camino, no Entregado", () => {
    expect(resumen("despachado")).toEqual([
      "Pedido recibido:hecho",
      "Pago confirmado:hecho",
      "En camino:actual",
      "Entregado:pendiente",
    ]);
  });

  it("pagado: se está preparando el envío", () => {
    expect(resumen("pagado")).toContain("Preparando el envío:actual");
    expect(resumen("entregado")).toEqual([
      "Pedido recibido:hecho",
      "Pago confirmado:hecho",
      "En camino:hecho",
      "Entregado:hecho",
    ]);
  });

  it("En camino muestra la empresa y el número", () => {
    const [, , enCamino] = pasosDe({
      ...base,
      estado: "despachado",
      numeroSeguimiento: "CA123",
      nombreEmpresaEnvio: "Correo Argentino",
    });
    expect(enCamino.detalle).toBe("Correo Argentino, envío CA123");
    const [, , andreani] = pasosDe({ ...base, estado: "despachado", numeroSeguimiento: "360" });
    expect(andreani.detalle).toBe("Andreani, envío 360");
  });

  it("un pedido solo digital termina en Listo para descargar", () => {
    expect(resumen("entregado", { direccion: null })).toEqual([
      "Pedido recibido:hecho",
      "Pago confirmado:hecho",
      "Listo para descargar:hecho",
    ]);
  });
});
