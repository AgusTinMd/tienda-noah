import { describe, expect, it } from "vitest";
import type { Pedido } from "../pedidos/tipos";
import { descargasDelPedido, registrarDescargas } from "./casos-de-uso";
import { FirmadorFalso, RepositorioDescargasEnMemoria } from "./pruebas/en-memoria";

const AHORA = new Date("2026-12-10T12:00:00-03:00");
const HORA = 3_600_000;

function pedido(cambios: Partial<Pedido> = {}): Pedido {
  return {
    id: "p1",
    numero: 12,
    usuarioId: null,
    comprador: { email: "ana@example.com", nombre: "Ana", telefono: null },
    direccion: null,
    items: [
      {
        productoId: "print",
        nombreProducto: "Print",
        formato: "digital",
        cantidad: 1,
        precioUnitario: 2500,
      },
      {
        productoId: "sticker",
        nombreProducto: "Sticker",
        formato: "fisico",
        cantidad: 2,
        precioUnitario: 1000,
      },
    ],
    subtotal: 4500,
    costoEnvio: 0,
    total: 4500,
    zonaEnvioId: null,
    medioPago: "mercadopago",
    estado: "pagado",
    venceEn: null,
    tokenSeguimiento: "tok",
    creadoEn: AHORA,
    comprobanteRuta: null,
    comprobanteSubidoEn: null,
    recordatorioEnviadoEn: null,
    mercadoPagoPreferencia: null,
    mercadoPagoPago: null,
    numeroSeguimiento: null,
    empresaEnvio: null,
    requiereRevision: false,
    motivoCancelacion: null,
    causaCancelacion: null,
    motivoRechazo: null,
    rechazosComprobante: 0,
    pagadoEn: AHORA,
    despachadoEn: null,
    entregadoEn: null,
    canceladoEn: null,
    ...cambios,
  };
}

function preparar() {
  const repositorio = new RepositorioDescargasEnMemoria([
    { id: "a1", productoId: "print", nombre: "print.png", ruta: "digitales/print/1-print.png" },
    { id: "a2", productoId: "print", nombre: "print-hd.zip", ruta: "digitales/print/2-hd.zip" },
    { id: "a3", productoId: "sticker", nombre: "sticker.png", ruta: "digitales/sticker/s.png" },
  ]);
  const firmador = new FirmadorFalso();
  const deps = { repositorio, firmador, reloj: { ahora: () => AHORA } };
  return { deps, repositorio, firmador };
}

describe("registrarDescargas", () => {
  it("crea una descarga por cada archivo de los productos comprados en digital", async () => {
    const { deps, repositorio } = preparar();
    await registrarDescargas(deps, pedido());
    expect(repositorio.registradas("p1")).toEqual(["a1", "a2"]);
  });

  it("no crea nada si el pedido no está pago", async () => {
    const { deps, repositorio } = preparar();
    for (const estado of ["pendiente_pago", "en_revision", "cancelado"] as const) {
      await registrarDescargas(deps, pedido({ estado }));
    }
    expect(repositorio.registradas("p1")).toEqual([]);
  });

  it("es idempotente: llamarla dos veces no duplica", async () => {
    const { deps, repositorio } = preparar();
    await registrarDescargas(deps, pedido());
    await registrarDescargas(deps, pedido({ estado: "entregado" }));
    expect(repositorio.registradas("p1")).toEqual(["a1", "a2"]);
  });
});

describe("descargasDelPedido", () => {
  it("da un link firmado de 24 h por archivo, con el nombre del producto y del archivo", async () => {
    const { deps, firmador } = preparar();
    await registrarDescargas(deps, pedido());
    const r = await descargasDelPedido(deps, pedido({ estado: "entregado" }));
    expect(r.descargaPendiente).toBe(false);
    expect(r.descargas).toEqual([
      {
        producto: "Print",
        archivo: "print-hd.zip",
        url: "https://firmado/digitales/print/2-hd.zip?s=86400&d=print-hd.zip",
        venceEn: new Date(AHORA.getTime() + 24 * HORA),
      },
      {
        producto: "Print",
        archivo: "print.png",
        url: "https://firmado/digitales/print/1-print.png?s=86400&d=print.png",
        venceEn: new Date(AHORA.getTime() + 24 * HORA),
      },
    ]);
    expect(firmador.firmados).toHaveLength(2);
  });

  it("no da links si el pedido no está pago", async () => {
    const { deps, firmador } = preparar();
    for (const estado of ["pendiente_pago", "en_revision", "cancelado"] as const) {
      expect(await descargasDelPedido(deps, pedido({ estado }))).toEqual({
        descargas: [],
        descargaPendiente: false,
      });
    }
    expect(firmador.firmados).toEqual([]);
  });

  it("crea las descargas si al pagarse no se llegaron a registrar", async () => {
    const { deps, repositorio } = preparar();
    const r = await descargasDelPedido(deps, pedido());
    expect(r.descargas.map((d) => d.archivo)).toEqual(["print-hd.zip", "print.png"]);
    expect(repositorio.registradas("p1")).toEqual(["a1", "a2"]);
  });

  it("un pedido sin ítems digitales no tiene descargas ni nada pendiente", async () => {
    const { deps } = preparar();
    const soloFisico = pedido({ items: pedido().items.filter((i) => i.formato === "fisico") });
    expect(await descargasDelPedido(deps, soloFisico)).toEqual({
      descargas: [],
      descargaPendiente: false,
    });
  });

  it("marca pendiente si un producto comprado en digital no tiene archivo", async () => {
    const { deps } = preparar();
    const conOtro = pedido({
      items: [
        ...pedido().items,
        {
          productoId: "sin-archivo",
          nombreProducto: "Fondo",
          formato: "digital",
          cantidad: 1,
          precioUnitario: 900,
        },
      ],
    });
    const r = await descargasDelPedido(deps, conOtro);
    expect(r.descargaPendiente).toBe(true);
    expect(r.descargas.map((d) => d.archivo)).toEqual(["print-hd.zip", "print.png"]);
  });
});
