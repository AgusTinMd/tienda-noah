import { beforeEach, describe, expect, it } from "vitest";
import type { Pedido } from "../pedidos/tipos";
import { RepositorioPedidosEnMemoria } from "../pedidos/pruebas/repositorio-en-memoria";
import { avisarNoahPorEmail, cruzaronElUmbral } from "./avisos";
import { reintentarEmails, type DependenciasEmails } from "./casos-de-uso";
import { ColaEmailsEnMemoria, EnviadorFalso, plantillasDePrueba } from "./pruebas/en-memoria";
import type { PlantillasAvisos } from "./tipos";
import { EMAILS } from "./reglas";

let ahora: Date;
let cola: ColaEmailsEnMemoria;
let enviador: EnviadorFalso;
let pedidos: RepositorioPedidosEnMemoria;
let emailAvisos: string;
let stock: Map<string, number | null>;
let deps: DependenciasEmails;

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
        formato: "fisico",
        cantidad: 2,
        precioUnitario: 2500,
      },
      {
        productoId: "pin",
        nombreProducto: "Pin",
        formato: "fisico",
        cantidad: 1,
        precioUnitario: 1000,
      },
      {
        productoId: "print",
        nombreProducto: "Print",
        formato: "digital",
        cantidad: 1,
        precioUnitario: 900,
      },
    ],
    subtotal: 6900,
    costoEnvio: 0,
    total: 6900,
    zonaEnvioId: null,
    medioPago: "transferencia",
    estado: "pagado",
    venceEn: null,
    tokenSeguimiento: "tok",
    creadoEn: new Date("2026-12-10T12:00:00Z"),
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

const guardar = (p: Pedido) => (pedidos.pedidos.set(p.id, p), p);

/** Plantillas de prueba: el texto lleva los datos en JSON. */
const plantillasAvisos = new Proxy({} as PlantillasAvisos, {
  get: (_, tipo: string) => (d: { numero: string }) => ({
    asunto: `${tipo} ${d.numero}`,
    html: "<p>aviso</p>",
    texto: JSON.stringify(d),
  }),
});

beforeEach(() => {
  ahora = new Date("2026-12-10T12:00:00Z");
  cola = new ColaEmailsEnMemoria();
  enviador = new EnviadorFalso();
  pedidos = new RepositorioPedidosEnMemoria();
  emailAvisos = "noah@example.com";
  stock = new Map([
    ["print", 3],
    ["pin", 10],
  ]);
  deps = {
    cola,
    enviador,
    plantillas: plantillasDePrueba,
    pedidos,
    transferencia: { datosBancarios: async () => ({ alias: "a", cbu: "c", titular: "t" }) },
    reloj: { ahora: () => ahora },
    tienda: {
      nombre: "Noah's space",
      prefijoPedido: "NS",
      linkPedido: (t) => `https://t/pedido/${t}`,
    },
    avisos: {
      destinatario: async () => emailAvisos,
      umbralStockBajo: async () => 3,
      stock: async (ids) =>
        ids.map((id) => ({
          productoId: id,
          nombre: id === "print" ? "Print" : "Pin",
          stock: stock.get(id) ?? null,
        })),
      plantillas: plantillasAvisos,
      linkPanel: (id) => `https://t/panel/pedidos/${id}`,
    },
  };
});

const datos = (i = 0) => JSON.parse(enviador.enviados[i].texto);

describe("avisos por email a Noah", () => {
  it("pedido pagado: le llega a emailAvisos con el número y el link al panel", async () => {
    await avisarNoahPorEmail(deps, guardar(pedido()), "aviso_pedido_pagado");
    expect(enviador.enviados).toHaveLength(1);
    expect(enviador.enviados[0]).toMatchObject({
      para: "noah@example.com",
      asunto: "aviso_pedido_pagado NS-0012",
      claveIdempotencia: "aviso-p1-aviso_pedido_pagado",
    });
    expect(datos()).toMatchObject({
      tienda: "Noah's space",
      numero: "NS-0012",
      linkPanel: "https://t/panel/pedidos/p1",
      comprador: "Ana",
      total: 6900,
      medioPago: "transferencia",
    });
    expect(cola.de("p1", "aviso_pedido_pagado")?.estado).toBe("enviado");
  });

  it("no sale dos veces aunque se avise dos veces", async () => {
    await avisarNoahPorEmail(deps, guardar(pedido()), "aviso_pedido_pagado");
    await avisarNoahPorEmail(deps, guardar(pedido()), "aviso_pedido_pagado");
    expect(enviador.enviados).toHaveLength(1);
  });

  it("sin email de avisos cargado no encola ni falla", async () => {
    emailAvisos = "";
    await avisarNoahPorEmail(deps, guardar(pedido()), "aviso_pedido_pagado");
    expect(cola.registros).toEqual([]);
    expect(enviador.enviados).toEqual([]);
  });

  it("si al reintentar ya no hay email cargado, se descarta", async () => {
    enviador.respuesta = async () => ({ ok: false, definitivo: false, error: "caído" });
    await avisarNoahPorEmail(deps, guardar(pedido()), "aviso_pedido_pagado");
    emailAvisos = "";
    enviador.respuesta = async () => ({ ok: true });
    ahora = new Date(ahora.getTime() + EMAILS.esperasMs[0] + 1000);
    expect(await reintentarEmails(deps)).toMatchObject({ descartados: 1 });
    expect(cola.de("p1", "aviso_pedido_pagado")?.estado).toBe("descartado");
  });

  it("comprobante: uno por cada comprobante (ronda), solo mientras corresponde", async () => {
    await avisarNoahPorEmail(deps, guardar(pedido({ estado: "en_revision" })), "aviso_comprobante");
    await avisarNoahPorEmail(
      deps,
      guardar(pedido({ estado: "en_revision", rechazosComprobante: 1 })),
      "aviso_comprobante",
    );
    expect(enviador.enviados.map((e) => e.claveIdempotencia)).toEqual([
      "aviso-p1-aviso_comprobante",
      "aviso-p1-aviso_comprobante-1",
    ]);
    // Si ya se canceló cuando sale el reintento, no se manda.
    cola.registros = [];
    enviador.enviados = [];
    enviador.respuesta = async () => ({ ok: false, definitivo: false, error: "caído" });
    await avisarNoahPorEmail(deps, guardar(pedido({ estado: "en_revision" })), "aviso_comprobante");
    guardar(pedido({ estado: "cancelado" }));
    enviador.respuesta = async () => ({ ok: true });
    ahora = new Date(ahora.getTime() + EMAILS.esperasMs[0] + 1000);
    expect(await reintentarEmails(deps)).toMatchObject({ descartados: 1 });
  });

  it("pago para revisar", async () => {
    await avisarNoahPorEmail(
      deps,
      guardar(pedido({ estado: "cancelado", requiereRevision: true })),
      "aviso_pago_revisar",
    );
    expect(enviador.enviados[0].asunto).toBe("aviso_pago_revisar NS-0012");
  });

  it("pago para revisar: otro pago distinto del mismo pedido vuelve a avisar; el mismo, no", async () => {
    const marcado = (pago: string) =>
      guardar(pedido({ estado: "pendiente_pago", requiereRevision: true, mercadoPagoPago: pago }));
    await avisarNoahPorEmail(deps, marcado("111"), "aviso_pago_revisar");
    await avisarNoahPorEmail(deps, marcado("111"), "aviso_pago_revisar");
    await avisarNoahPorEmail(deps, marcado("222"), "aviso_pago_revisar");
    expect(enviador.enviados).toHaveLength(2);
    const rondas = cola.registros.map((r) => r.ronda);
    expect(new Set(rondas).size).toBe(2);
    for (const ronda of rondas) {
      expect(Number.isInteger(ronda) && ronda > 0 && ronda < 2 ** 31).toBe(true);
    }
  });

  it("stock bajo: solo si el pedido hizo cruzar el umbral, con los productos que quedaron bajos", async () => {
    // Print quedó en 3 (tenía 5): cruzó. Pin quedó en 10: no.
    await avisarNoahPorEmail(deps, guardar(pedido()), "aviso_stock_bajo");
    expect(datos().stockBajo).toEqual([{ nombre: "Print", stock: 3 }]);

    // Pin ya estaba bajo antes de este pedido: no avisa de nuevo.
    cola.registros = [];
    enviador.enviados = [];
    stock = new Map([
      ["print", 50],
      ["pin", 1],
    ]);
    await avisarNoahPorEmail(deps, guardar(pedido({ id: "p2" })), "aviso_stock_bajo");
    expect(enviador.enviados).toEqual([]);
  });
});

describe("cruzaronElUmbral", () => {
  it("cuenta las unidades físicas del pedido por producto; sin límite (null) nunca cruza", () => {
    const items = [
      { productoId: "a", formato: "fisico" as const, cantidad: 2 },
      { productoId: "a", formato: "fisico" as const, cantidad: 1 },
      { productoId: "b", formato: "digital" as const, cantidad: 5 },
      { productoId: "c", formato: "fisico" as const, cantidad: 1 },
    ];
    const stock = [
      { productoId: "a", nombre: "A", stock: 2 },
      { productoId: "b", nombre: "B", stock: 0 },
      { productoId: "c", nombre: "C", stock: null },
    ];
    expect(cruzaronElUmbral(items, stock, 3)).toEqual([{ nombre: "A", stock: 2 }]);
    expect(cruzaronElUmbral(items, [{ productoId: "a", nombre: "A", stock: 0 }], 0)).toEqual([
      { nombre: "A", stock: 0 },
    ]);
  });
});
