import type { Pedido } from "../tipos";

/** Un pedido completo para tests: físico y digital por Mercado Pago, pendiente de pago. */
export function pedidoDePrueba(cambios: Partial<Pedido> = {}): Pedido {
  const creadoEn = new Date("2026-12-10T15:00:00Z");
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
    venceEn: new Date(creadoEn.getTime() + 30 * 60_000),
    tokenSeguimiento: "tok",
    creadoEn,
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
