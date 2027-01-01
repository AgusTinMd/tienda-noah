import { describe, expect, it } from "vitest";
import { cotizarEnvio, CotizadorPorZonas, MENSAJE_SIN_ENVIO, opcionElegida } from "./casos-de-uso";
import type { ZonaEnvio } from "./tipos";

const zonas: ZonaEnvio[] = [
  {
    id: "z-tuc",
    nombre: "Tucumán",
    provincias: ["Tucumán"],
    codigosPostales: [],
    tarifas: [
      { empresa: "andreani", precio: 2500, plazoEstimado: "2 a 4 días hábiles" },
      { empresa: "correo_argentino", precio: 1800, plazoEstimado: "5 a 7 días hábiles" },
    ],
    activa: true,
    orden: 1,
  },
  {
    id: "z-sur",
    nombre: "Patagonia",
    provincias: ["Chubut"],
    codigosPostales: [],
    tarifas: [{ empresa: "correo_argentino", precio: 6000, plazoEstimado: "" }],
    activa: true,
    orden: 2,
  },
];
const cotizador = new CotizadorPorZonas({ listarActivas: async () => zonas });
const deps = { cotizador };
const tucuman = { provincia: "Tucumán", codigoPostal: "4000" };

describe("CotizadorPorZonas", () => {
  it("ofrece cada empresa con tarifa en la zona, de la más barata a la más cara", async () => {
    expect(await cotizador.cotizar(tucuman)).toEqual({
      zonaEnvioId: "z-tuc",
      nombreZona: "Tucumán",
      opciones: [
        { empresa: "correo_argentino", costo: 1800, plazoEstimado: "5 a 7 días hábiles" },
        { empresa: "andreani", costo: 2500, plazoEstimado: "2 a 4 días hábiles" },
      ],
    });
  });

  it("una empresa sin tarifa en la zona no se ofrece ahí", async () => {
    const r = await cotizador.cotizar({ provincia: "Chubut", codigoPostal: "9100" });
    expect(r?.opciones.map((o) => o.empresa)).toEqual(["correo_argentino"]);
  });

  it("a igual precio, el orden de las empresas desempata", async () => {
    const parejo = new CotizadorPorZonas({
      listarActivas: async () => [
        {
          ...zonas[0],
          tarifas: [
            { empresa: "correo_argentino", precio: 2000, plazoEstimado: "" },
            { empresa: "andreani", precio: 2000, plazoEstimado: "" },
          ],
        },
      ],
    });
    const r = await parejo.cotizar(tucuman);
    expect(r?.opciones.map((o) => o.empresa)).toEqual(["andreani", "correo_argentino"]);
  });

  it("devuelve null si no hay zona o la zona no tiene tarifas", async () => {
    expect(await cotizador.cotizar({ provincia: "Salta", codigoPostal: "4400" })).toBeNull();
    const sinTarifas = new CotizadorPorZonas({
      listarActivas: async () => [{ ...zonas[0], tarifas: [] }],
    });
    expect(await sinTarifas.cotizar(tucuman)).toBeNull();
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

  it("si hay físicos devuelve las opciones de la zona", async () => {
    const r = await cotizarEnvio(deps, { formatos: ["fisico", "digital"], destino: tucuman });
    expect(r).toMatchObject({ ok: true, requiereEnvio: true, nombreZona: "Tucumán" });
    expect(r.ok && r.requiereEnvio && r.opciones).toHaveLength(2);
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
        destino: { provincia: "Salta", codigoPostal: "4400" },
      }),
    ).toEqual({ ok: false, error: "sin_envio", mensaje: MENSAJE_SIN_ENVIO });
  });
});

describe("opcionElegida", () => {
  it("devuelve la opción de la empresa elegida, con el precio de la zona", async () => {
    const cotizacion = await cotizador.cotizar(tucuman);
    expect(opcionElegida(cotizacion!, "andreani")).toEqual({
      empresa: "andreani",
      costo: 2500,
      plazoEstimado: "2 a 4 días hábiles",
    });
  });

  it("null si la empresa no envía a esa zona", async () => {
    const cotizacion = await cotizador.cotizar({ provincia: "Chubut", codigoPostal: "9100" });
    expect(opcionElegida(cotizacion!, "andreani")).toBeNull();
  });
});
