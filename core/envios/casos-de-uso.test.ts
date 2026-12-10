import { describe, expect, it } from "vitest";
import { cotizarEnvio, CotizadorPorZonas, MENSAJE_SIN_ENVIO } from "./casos-de-uso";
import type { ZonaEnvio } from "./tipos";

const zonas: ZonaEnvio[] = [
  {
    id: "z-tuc",
    nombre: "Tucumán",
    provincias: ["Tucumán"],
    codigosPostales: [],
    precio: 2500,
    plazoEstimado: "2 a 4 días hábiles",
    activa: true,
    orden: 1,
  },
];
const cotizador = new CotizadorPorZonas({ listarActivas: async () => zonas });
const deps = { cotizador };
const tucuman = { provincia: "Tucumán", codigoPostal: "4000" };

describe("CotizadorPorZonas", () => {
  it("cotiza con el precio de la zona: uno solo por pedido", async () => {
    expect(await cotizador.cotizar(tucuman)).toEqual({
      zonaEnvioId: "z-tuc",
      costo: 2500,
      nombreZona: "Tucumán",
      plazoEstimado: "2 a 4 días hábiles",
    });
  });

  it("devuelve null si no hay zona", async () => {
    expect(await cotizador.cotizar({ provincia: "Chubut", codigoPostal: "9100" })).toBeNull();
  });
});

describe("cotizarEnvio (checkout)", () => {
  it("si el pedido es solo digital no hay envío y cuesta 0", async () => {
    expect(await cotizarEnvio(deps, { formatos: ["digital", "digital"], destino: null })).toEqual({
      ok: true,
      requiereEnvio: false,
      costo: 0,
    });
  });

  it("si hay físicos cotiza por zona", async () => {
    expect(await cotizarEnvio(deps, { formatos: ["fisico", "digital"], destino: tucuman })).toEqual(
      {
        ok: true,
        requiereEnvio: true,
        costo: 2500,
        zonaEnvioId: "z-tuc",
        nombreZona: "Tucumán",
        plazoEstimado: "2 a 4 días hábiles",
      },
    );
  });

  it("si hay físicos y falta la dirección, lo avisa", async () => {
    expect(await cotizarEnvio(deps, { formatos: ["fisico"], destino: null })).toEqual({
      ok: false,
      error: "falta_direccion",
    });
  });

  it("si la dirección no cae en ninguna zona, no deja seguir y trae un mensaje claro", async () => {
    expect(
      await cotizarEnvio(deps, {
        formatos: ["fisico"],
        destino: { provincia: "Chubut", codigoPostal: "9100" },
      }),
    ).toEqual({ ok: false, error: "sin_envio", mensaje: MENSAJE_SIN_ENVIO });
  });
});
