import { describe, expect, it } from "vitest";
import type { Pedido } from "../pedidos/tipos";
import {
  bajarDescarga,
  descargasDelPanel,
  descargasDelPedido,
  registrarDescargas,
} from "./casos-de-uso";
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
  const reloj = { ahora: () => AHORA };
  const deps = {
    repositorio,
    firmador,
    reloj,
    linkDescarga: (id: string, token: string, venceEn: Date) =>
      `https://tienda/api/descargas/${id}?t=${token}&v=${venceEn.getTime()}`,
  };
  return { deps, repositorio, firmador, reloj };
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
  it("da un link de 24 h por archivo que pasa por la tienda (para registrar la descarga)", async () => {
    const { deps, firmador } = preparar();
    await registrarDescargas(deps, pedido());
    const r = await descargasDelPedido(deps, pedido({ estado: "entregado" }));
    const v = AHORA.getTime() + 24 * HORA;
    expect(r.descargaPendiente).toBe(false);
    expect(r.descargas).toEqual([
      {
        producto: "Print",
        archivo: "print-hd.zip",
        url: `https://tienda/api/descargas/d2?t=tok&v=${v}`,
        venceEn: new Date(v),
      },
      {
        producto: "Print",
        archivo: "print.png",
        url: `https://tienda/api/descargas/d1?t=tok&v=${v}`,
        venceEn: new Date(v),
      },
    ]);
    // El link firmado de Storage se arma recién al hacer clic.
    expect(firmador.firmados).toEqual([]);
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

describe("bajarDescarga", () => {
  async function conDescargas() {
    const p = preparar();
    await registrarDescargas(p.deps, pedido());
    return p;
  }
  const vence = AHORA.getTime() + HORA;

  it("con el token del pedido: registra la bajada y da un link firmado de 5 minutos", async () => {
    const { deps, repositorio, firmador } = await conDescargas();
    const r = await bajarDescarga(deps, { descargaId: "d1", token: "tok", vence });
    expect(r).toEqual({
      ok: true,
      url: "https://firmado/digitales/print/1-print.png?s=300&d=print.png",
    });
    expect(firmador.firmados).toEqual(["digitales/print/1-print.png"]);
    expect(repositorio.estado("d1")).toEqual({ cantidad: 1, primeraDescargaEn: AHORA });
  });

  it("la primera fecha queda fija y la cantidad suma", async () => {
    const { deps, repositorio, reloj } = await conDescargas();
    await bajarDescarga(deps, { descargaId: "d1", token: "tok", vence });
    const despues = new Date(AHORA.getTime() + 10 * 60_000);
    reloj.ahora = () => despues;
    await bajarDescarga(deps, { descargaId: "d1", token: "tok", vence });
    expect(repositorio.estado("d1")).toEqual({ cantidad: 2, primeraDescargaEn: AHORA });
  });

  it("un prefetch da el link pero no cuenta como descarga", async () => {
    const { deps, repositorio } = await conDescargas();
    const r = await bajarDescarga(
      deps,
      { descargaId: "d1", token: "tok", vence },
      { contar: false },
    );
    expect(r.ok).toBe(true);
    expect(repositorio.estado("d1")).toEqual({ cantidad: 0, primeraDescargaEn: null });
  });

  it("con otro token, otra descarga o un pedido sin pagar: no existe, y no cuenta", async () => {
    const { deps, repositorio, firmador } = await conDescargas();
    const casos = [
      { descargaId: "d1", token: "otro", vence },
      { descargaId: "d9", token: "tok", vence },
      { descargaId: "", token: "", vence },
    ];
    for (const c of casos) {
      expect(await bajarDescarga(deps, c)).toEqual({ ok: false, error: "no_existe" });
    }
    repositorio.estadoDelPedido = "cancelado";
    expect(await bajarDescarga(deps, { descargaId: "d1", token: "tok", vence })).toEqual({
      ok: false,
      error: "no_existe",
    });
    expect(firmador.firmados).toEqual([]);
    expect(repositorio.estado("d1")).toEqual({ cantidad: 0, primeraDescargaEn: null });
  });

  it("vencido (o sin vencimiento válido): manda a la página del pedido, que da links nuevos", async () => {
    const { deps, repositorio } = await conDescargas();
    for (const v of [AHORA.getTime() - 1, Number.NaN]) {
      expect(await bajarDescarga(deps, { descargaId: "d1", token: "tok", vence: v })).toEqual({
        ok: false,
        error: "vencido",
        token: "tok",
      });
    }
    expect(repositorio.estado("d1").cantidad).toBe(0);
  });
});

describe("descargasDelPanel", () => {
  it("cada archivo con su producto, cuántas veces se bajó y cuándo fue la primera", async () => {
    const { deps } = preparar();
    await registrarDescargas(deps, pedido());
    await bajarDescarga(deps, { descargaId: "d1", token: "tok", vence: AHORA.getTime() + HORA });
    expect(await descargasDelPanel(deps, pedido())).toEqual([
      { producto: "Print", archivo: "print-hd.zip", cantidad: 0, primeraDescargaEn: null },
      { producto: "Print", archivo: "print.png", cantidad: 1, primeraDescargaEn: AHORA },
    ]);
  });
});
