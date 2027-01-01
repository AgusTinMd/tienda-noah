import { describe, expect, it } from "vitest";
import { pedidoDePrueba } from "./pruebas/fabricas";
import type { EventoPedido } from "./tipos";
import { detalleDelPedidoPanel, filaDelPedidoPanel, textoDelEvento } from "./vista-panel";

const AHORA = new Date("2026-12-10T15:10:00Z");
const NOAH = { tipo: "admin" as const, usuarioId: "u", email: "noah@example.com" };

describe("filaDelPedidoPanel", () => {
  it("resume el pedido para la lista", () => {
    expect(filaDelPedidoPanel(pedidoDePrueba(), "NS", AHORA)).toEqual({
      id: "p1",
      numero: "NS-0012",
      estado: "pendiente_pago",
      estadoTexto: "Esperando el pago",
      medioPago: "mercadopago",
      comprador: { nombre: "Ana", email: "ana@example.com" },
      total: 4900,
      unidades: 3,
      tieneFisicos: true,
      tieneDigitales: true,
      creadoEn: new Date("2026-12-10T15:00:00Z"),
      venceEn: new Date("2026-12-10T15:30:00Z"),
      reservaVencida: false,
      comprobanteSubido: false,
      requiereRevision: false,
    });
  });

  it("nombra cada estado para Noah", () => {
    const texto = (cambios: Parameters<typeof pedidoDePrueba>[0]) =>
      filaDelPedidoPanel(pedidoDePrueba(cambios), "NS", AHORA).estadoTexto;
    expect(texto({ medioPago: "transferencia" })).toBe("Esperando la transferencia");
    expect(texto({ estado: "en_revision" })).toBe("Comprobante por revisar");
    expect(texto({ estado: "pagado" })).toBe("Pagado: para despachar");
    expect(texto({ estado: "despachado" })).toBe("Despachado");
    expect(texto({ estado: "entregado" })).toBe("Entregado");
    expect(texto({ estado: "cancelado" })).toBe("Cancelado");
    expect(texto({ venceEn: new Date("2026-12-10T15:05:00Z") })).toBe("Reserva vencida");
  });
});

describe("detalleDelPedidoPanel", () => {
  const historial: EventoPedido[] = [
    {
      id: "e1",
      de: null,
      a: "pendiente_pago",
      actor: { tipo: "comprador" },
      detalle: null,
      comprobanteRuta: null,
      en: AHORA,
    },
    {
      id: "e2",
      de: "pendiente_pago",
      a: "en_revision",
      actor: { tipo: "comprador" },
      detalle: null,
      comprobanteRuta: null,
      en: AHORA,
    },
  ];

  it("trae todo el pedido, el comprobante, el historial y qué acciones admite", () => {
    const pedido = pedidoDePrueba({
      medioPago: "transferencia",
      estado: "en_revision",
      venceEn: null,
      comprobanteRuta: "comprobantes/p1/x.pdf",
      comprobanteSubidoEn: AHORA,
    });
    const d = detalleDelPedidoPanel(pedido, historial, "NS", AHORA, {
      url: "https://firmado",
      duracionSegundos: 300,
    });
    expect(d).toMatchObject({
      numero: "NS-0012",
      telefono: "381",
      token: "tok",
      items: [
        { nombre: "Sticker", formato: "fisico", cantidad: 2, precioUnitario: 1000, subtotal: 2000 },
        { nombre: "Sticker", formato: "digital", cantidad: 1, precioUnitario: 400, subtotal: 400 },
      ],
      costoEnvio: 2500,
      comprobante: { url: "https://firmado", subidoEn: AHORA, duracionSegundos: 300 },
      acciones: {
        confirmarTransferencia: true,
        rechazarTransferencia: true,
        cancelar: true,
        despachar: false,
        marcarEntregado: false,
        marcarPagoRevisado: false,
      },
      comprobantesRechazados: [],
      descargas: [],
    });
    expect(d.historial.map((e) => [e.texto, e.autor])).toEqual([
      ["Pedido creado", "Comprador"],
      ["Comprobante subido", "Comprador"],
    ]);
  });

  it("lista los comprobantes rechazados con su link, motivo y fecha", () => {
    const rechazo: EventoPedido = {
      id: "e3",
      de: "en_revision",
      a: "pendiente_pago",
      actor: { tipo: "admin", usuarioId: "u1", email: "noah@example.com" },
      detalle: "Ilegible",
      comprobanteRuta: "comprobantes/p1/viejo.pdf",
      en: AHORA,
    };
    const d = detalleDelPedidoPanel(
      pedidoDePrueba({ medioPago: "transferencia" }),
      [...historial, rechazo],
      "NS",
      AHORA,
      null,
      new Map([["e3", "https://firmado/viejo"]]),
    );
    expect(d.comprobantesRechazados).toEqual([
      {
        id: "e3",
        url: "https://firmado/viejo",
        motivo: "Ilegible",
        rechazadoEn: AHORA,
        duracionSegundos: 300,
      },
    ]);
    expect(d.historial.at(-1)).toMatchObject({ id: "e3", texto: "Comprobante rechazado" });
  });

  it("ofrece marcar revisado solo un pago marcado para revisar", () => {
    const d = (requiereRevision: boolean) =>
      detalleDelPedidoPanel(pedidoDePrueba({ requiereRevision }), [], "NS", AHORA, null).acciones
        .marcarPagoRevisado;
    expect(d(true)).toBe(true);
    expect(d(false)).toBe(false);
  });

  it("solo ofrece las acciones que el estado admite", () => {
    const acciones = (estado: Parameters<typeof pedidoDePrueba>[0]) =>
      detalleDelPedidoPanel(pedidoDePrueba(estado), [], "NS", AHORA, null).acciones;
    expect(acciones({})).toEqual({
      confirmarTransferencia: false,
      rechazarTransferencia: false,
      cancelar: true,
      despachar: false,
      marcarEntregado: false,
      marcarPagoRevisado: false,
    });
    expect(acciones({ estado: "pagado" })).toMatchObject({ cancelar: false, despachar: true });
    const soloDigital = pedidoDePrueba({
      estado: "pagado",
      items: [
        {
          productoId: "p",
          nombreProducto: "Print",
          formato: "digital",
          cantidad: 1,
          precioUnitario: 100,
        },
      ],
    });
    expect(detalleDelPedidoPanel(soloDigital, [], "NS", AHORA, null).acciones.despachar).toBe(
      false,
    );
    expect(acciones({ estado: "despachado" })).toMatchObject({ marcarEntregado: true });
    expect(Object.values(acciones({ estado: "cancelado" })).some(Boolean)).toBe(false);
  });
});

describe("textoDelEvento", () => {
  const ev = (de: EventoPedido["de"], a: EventoPedido["a"], actor: EventoPedido["actor"] = NOAH) =>
    textoDelEvento({ id: "e", de, a, actor, detalle: null, comprobanteRuta: null, en: AHORA });

  it("describe cada cambio con su autor", () => {
    expect(ev("en_revision", "pagado")).toEqual({
      texto: "Transferencia confirmada",
      autor: "noah@example.com",
    });
    expect(ev("en_revision", "entregado").texto).toBe("Transferencia confirmada");
    expect(ev("pendiente_pago", "pagado", { tipo: "mercadopago" })).toEqual({
      texto: "Pago aprobado",
      autor: "Mercado Pago",
    });
    expect(ev("cancelado", "pagado", { tipo: "mercadopago" }).texto).toBe(
      "Pago tardío: pedido reactivado",
    );
    expect(ev("en_revision", "cancelado").texto).toBe("Cancelado");
    expect(ev("en_revision", "pendiente_pago").texto).toBe("Comprobante rechazado");
    expect(ev("cancelado", "cancelado").texto).toBe("Pago de Mercado Pago revisado");
    expect(ev("pendiente_pago", "cancelado", { tipo: "sistema" })).toEqual({
      texto: "Venció la reserva",
      autor: "Automático",
    });
    expect(ev("pagado", "despachado").texto).toBe("Despachado");
    expect(ev("despachado", "entregado", { tipo: "sistema" }).texto).toBe("Entregado");
  });
});

describe("descargas en el detalle del panel", () => {
  it("muestra cada archivo con cuántas veces se bajó y la primera vez", () => {
    const descargas = [
      { producto: "Sticker", archivo: "s.png", cantidad: 2, primeraDescargaEn: AHORA },
    ];
    expect(
      detalleDelPedidoPanel(pedidoDePrueba(), [], "NS", AHORA, null, new Map(), descargas)
        .descargas,
    ).toEqual(descargas);
  });
});
