import { describe, expect, it } from "vitest";
import type { Pedido } from "./tipos";
import { vistaDelPedido } from "./vista";

const AHORA = new Date("2026-12-10T12:00:00-03:00");
const MINUTO = 60_000;

function pedido(cambios: Partial<Pedido> = {}): Pedido {
  return {
    id: "p1",
    numero: 12,
    usuarioId: null,
    comprador: { email: "ana@example.com", nombre: "Ana", telefono: "381" },
    direccion: {
      calle: "San Martín 100",
      ciudad: "Tucumán",
      provincia: "Tucumán",
      codigoPostal: "4000",
    },
    items: [
      {
        productoId: "s",
        nombreProducto: "Sticker",
        formato: "fisico",
        cantidad: 2,
        precioUnitario: 1000,
      },
      {
        productoId: "s",
        nombreProducto: "Sticker",
        formato: "digital",
        cantidad: 1,
        precioUnitario: 400,
      },
    ],
    subtotal: 2400,
    costoEnvio: 2500,
    total: 4900,
    zonaEnvioId: "z",
    medioPago: "mercadopago",
    estado: "pendiente_pago",
    venceEn: new Date(AHORA.getTime() + 20 * MINUTO),
    tokenSeguimiento: "tok",
    creadoEn: new Date(AHORA.getTime() - 10 * MINUTO),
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
    pagadoEn: null,
    despachadoEn: null,
    entregadoEn: null,
    canceladoEn: null,
    ...cambios,
  };
}

describe("vistaDelPedido", () => {
  it("muestra lo que el cliente necesita, sin datos internos", () => {
    expect(vistaDelPedido(pedido(), "NS", AHORA)).toEqual({
      numero: "NS-0012",
      estado: "pendiente_pago",
      estadoTexto: "Esperando el pago",
      medioPago: "mercadopago",
      creadoEn: new Date(AHORA.getTime() - 10 * MINUTO),
      venceEn: new Date(AHORA.getTime() + 20 * MINUTO),
      items: [
        { nombre: "Sticker", formato: "fisico", cantidad: 2, precioUnitario: 1000, subtotal: 2000 },
        { nombre: "Sticker", formato: "digital", cantidad: 1, precioUnitario: 400, subtotal: 400 },
      ],
      subtotal: 2400,
      costoEnvio: 2500,
      total: 4900,
      comprador: { nombre: "Ana", email: "ana@example.com" },
      direccion: {
        calle: "San Martín 100",
        ciudad: "Tucumán",
        provincia: "Tucumán",
        codigoPostal: "4000",
      },
      numeroSeguimiento: null,
      empresaEnvio: "andreani",
      nombreEmpresaEnvio: "Andreani",
      urlSeguimiento: null,
      puedePagarConMercadoPago: true,
      puedeSubirComprobante: false,
      comprobanteSubido: false,
      comprobanteRechazado: null,
      descargas: [],
      descargaPendiente: false,
    });
  });

  it("suma los links de descarga que se le pasan", () => {
    const descargas = {
      descargas: [
        {
          producto: "Sticker",
          archivo: "sticker.png",
          url: "https://firmado/x",
          venceEn: new Date(AHORA.getTime() + 24 * 60 * MINUTO),
        },
      ],
      descargaPendiente: false,
    };
    const v = vistaDelPedido(pedido({ estado: "pagado", venceEn: null }), "NS", AHORA, descargas);
    expect(v).toMatchObject(descargas);
  });

  it("un pedido solo digital entregado se muestra listo para descargar", () => {
    const soloDigital = pedido().items.filter((i) => i.formato === "digital");
    const v = vistaDelPedido(
      pedido({ estado: "entregado", venceEn: null, items: soloDigital }),
      "NS",
      AHORA,
    );
    expect(v.estadoTexto).toBe("Listo para descargar");
  });

  it("con transferencia pendiente se puede subir el comprobante", () => {
    const v = vistaDelPedido(pedido({ medioPago: "transferencia" }), "NS", AHORA);
    expect(v).toMatchObject({
      estadoTexto: "Esperando la transferencia",
      puedePagarConMercadoPago: false,
      puedeSubirComprobante: true,
    });
  });

  it("con la reserva vencida no se puede pagar aunque el cron todavía no la canceló", () => {
    const vencido = { venceEn: new Date(AHORA.getTime() - MINUTO) };
    expect(vistaDelPedido(pedido(vencido), "NS", AHORA)).toMatchObject({
      estadoTexto: "La reserva venció",
      puedePagarConMercadoPago: false,
    });
    expect(
      vistaDelPedido(pedido({ ...vencido, medioPago: "transferencia" }), "NS", AHORA),
    ).toMatchObject({ estadoTexto: "La reserva venció", puedeSubirComprobante: false });
  });

  it("describe cada estado", () => {
    const texto = (cambios: Partial<Pedido>) =>
      vistaDelPedido(pedido({ venceEn: null, ...cambios }), "NS", AHORA).estadoTexto;
    expect(texto({ estado: "en_revision", comprobanteRuta: "x" })).toBe("Revisando tu comprobante");
    expect(texto({ estado: "pagado" })).toBe("Pago confirmado: lo estamos preparando");
    expect(texto({ estado: "despachado", numeroSeguimiento: "AND123" })).toBe("En camino");
    expect(texto({ estado: "entregado" })).toBe("Entregado");
    expect(texto({ estado: "cancelado" })).toBe("Cancelado");
  });

  it("indica si ya hay comprobante", () => {
    const v = vistaDelPedido(
      pedido({
        medioPago: "transferencia",
        estado: "en_revision",
        comprobanteRuta: "x",
        venceEn: null,
      }),
      "NS",
      AHORA,
    );
    expect(v).toMatchObject({ comprobanteSubido: true, puedeSubirComprobante: false });
  });

  it("después de un rechazo muestra el motivo y deja subir otro comprobante", () => {
    const v = vistaDelPedido(
      pedido({ medioPago: "transferencia", motivoRechazo: "Ilegible", rechazosComprobante: 1 }),
      "NS",
      AHORA,
    );
    expect(v).toMatchObject({ comprobanteRechazado: "Ilegible", puedeSubirComprobante: true });
    const pago = vistaDelPedido(
      pedido({ estado: "pagado", venceEn: null, motivoRechazo: "Ilegible" }),
      "NS",
      AHORA,
    );
    expect(pago.comprobanteRechazado).toBeNull();
  });
});

describe("seguimiento del envío", () => {
  it("muestra el número y la empresa cuando el pedido está en camino", () => {
    const v = vistaDelPedido(
      pedido({
        estado: "despachado",
        numeroSeguimiento: "CP123",
        empresaEnvio: "correo_argentino",
      }),
      "NS",
      AHORA,
    );
    expect(v).toMatchObject({
      estadoTexto: "En camino",
      numeroSeguimiento: "CP123",
      empresaEnvio: "correo_argentino",
      nombreEmpresaEnvio: "Correo Argentino",
    });
  });

  it("un pedido viejo sin empresa es de Andreani; uno todo digital no tiene empresa", () => {
    const viejo = vistaDelPedido(pedido({ empresaEnvio: null }), "NS", AHORA);
    expect(viejo).toMatchObject({ empresaEnvio: "andreani", nombreEmpresaEnvio: "Andreani" });
    const digital = vistaDelPedido(
      pedido({ items: pedido().items.map((i) => ({ ...i, formato: "digital" as const })) }),
      "NS",
      AHORA,
    );
    expect(digital).toMatchObject({ empresaEnvio: null, nombreEmpresaEnvio: null });
  });
});
