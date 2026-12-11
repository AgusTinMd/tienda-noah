import type { DescargaDeCuenta, PedidoDeCuenta } from "@/app/(tienda)/cuenta/tipos";

// Pedidos y descargas de ejemplo para la vista previa de "Mi cuenta". No salen de la base.

export const pedidosDePrueba: PedidoDeCuenta[] = [
  {
    token: "prueba-1043",
    numero: "NS-1043",
    creadoEn: new Date("2026-12-03T15:20:00-03:00"),
    estado: "despachado",
    productosParaResenar: [],
    estadoTexto: "En camino",
    unidades: 4,
    medioPago: "mercadopago",
    total: 1_285_000,
    productos: ["Print café", "Carta de diciembre", "Gato con corona (PNG)"],
  },
  {
    token: "prueba-1031",
    numero: "NS-1031",
    creadoEn: new Date("2026-11-18T10:05:00-03:00"),
    estado: "pendiente_pago",
    productosParaResenar: [],
    estadoTexto: "Falta el comprobante",
    unidades: 1,
    medioPago: "transferencia",
    total: 450_000,
    productos: ["Print amigas"],
  },
  {
    token: "prueba-1012",
    numero: "NS-1012",
    creadoEn: new Date("2026-11-02T21:40:00-03:00"),
    estado: "pagado",
    productosParaResenar: [
      {
        productoId: "p-gris",
        nombre: "Gato gris (PNG)",
        resena: { estado: "aprobada", puntaje: 5 },
      },
      { productoId: "p-negro", nombre: "Gato negro (PNG)", resena: null },
    ],
    estadoTexto: "Pagado",
    unidades: 2,
    medioPago: "mercadopago",
    total: 160_000,
    productos: ["Gato gris (PNG)", "Gato negro (PNG)"],
  },
  {
    token: "prueba-0987",
    numero: "NS-0987",
    creadoEn: new Date("2026-10-02T12:00:00-03:00"),
    estado: "entregado",
    productosParaResenar: [
      { productoId: "p-naranja", nombre: "Gato naranja", resena: null },
      { productoId: "p-gris-f", nombre: "Gato gris", resena: { estado: "pendiente", puntaje: 4 } },
      { productoId: "p-luna", nombre: "Llavero luna", resena: { estado: "rechazada", puntaje: 2 } },
    ],
    estadoTexto: "Entregado",
    unidades: 6,
    medioPago: "transferencia",
    total: 980_000,
    productos: ["Gato naranja", "Gato gris", "Llavero luna", "Pin estrella", "Print árbol"],
  },
  {
    token: "prueba-0950",
    numero: "NS-0950",
    creadoEn: new Date("2026-09-14T09:30:00-03:00"),
    estado: "cancelado",
    productosParaResenar: [],
    estadoTexto: "Cancelado",
    unidades: 1,
    medioPago: "transferencia",
    total: 300_000,
    productos: ["Sticker sol"],
  },
];

const vence = new Date("2026-12-12T15:20:00-03:00");

export const descargasDePrueba: DescargaDeCuenta[] = [
  {
    producto: "Gato con corona",
    archivo: "gato-con-corona.png",
    url: "#descarga-1",
    venceEn: vence,
    pedidoNumero: "NS-1043",
    pedidoToken: "prueba-1043",
  },
  {
    producto: "Gato gris",
    archivo: "gato-gris.png",
    url: "#descarga-2",
    venceEn: vence,
    pedidoNumero: "NS-1012",
    pedidoToken: "prueba-1012",
  },
  {
    producto: "Gato negro",
    archivo: "gato-negro-con-fondo-de-estrellas.png",
    url: "#descarga-3",
    venceEn: vence,
    pedidoNumero: "NS-1012",
    pedidoToken: "prueba-1012",
  },
];
