import { beforeEach, describe, expect, it } from "vitest";
import type { Pedido } from "../pedidos/tipos";
import { RepositorioPedidosEnMemoria } from "../pedidos/pruebas/repositorio-en-memoria";
import { avisarPedido, reintentarEmails, type DependenciasEmails } from "./casos-de-uso";
import { ColaEmailsEnMemoria, EnviadorFalso, plantillasDePrueba } from "./pruebas/en-memoria";
import { EMAILS } from "./reglas";

const MINUTO = 60_000;
const HORA = 60 * MINUTO;
/** Avanza el reloj. */
const pasan = (ms: number) => {
  ahora = new Date(ahora.getTime() + ms);
};
let ahora: Date;
let cola: ColaEmailsEnMemoria;
let enviador: EnviadorFalso;
let pedidos: RepositorioPedidosEnMemoria;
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
        formato: "digital",
        cantidad: 1,
        precioUnitario: 2500,
      },
    ],
    subtotal: 2500,
    costoEnvio: 0,
    total: 2500,
    zonaEnvioId: null,
    medioPago: "transferencia",
    estado: "pendiente_pago",
    venceEn: new Date("2026-12-12T12:00:00Z"),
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

/** Guarda el pedido en el repositorio, como lo leería un reintento del cron. */
function guardar(p: Pedido) {
  pedidos.pedidos.set(p.id, p);
  return p;
}

const datosEnviados = (i = 0) => JSON.parse(enviador.enviados[i].texto);

beforeEach(() => {
  ahora = new Date("2026-12-10T12:00:00Z");
  cola = new ColaEmailsEnMemoria();
  enviador = new EnviadorFalso();
  pedidos = new RepositorioPedidosEnMemoria();
  deps = {
    cola,
    enviador,
    plantillas: plantillasDePrueba,
    pedidos,
    transferencia: {
      datosBancarios: async () => ({ alias: "noah.mp", cbu: "000", titular: "Noah" }),
    },
    reloj: { ahora: () => ahora },
    tienda: {
      nombre: "Noah's space",
      prefijoPedido: "NS",
      linkPedido: (t) => `https://tienda/pedido/${t}`,
    },
  };
});

describe("avisarPedido", () => {
  it("manda el email al comprador con los datos del pedido y lo marca enviado", async () => {
    await avisarPedido(deps, guardar(pedido()), "pedido_recibido");
    expect(enviador.enviados).toHaveLength(1);
    expect(enviador.enviados[0]).toMatchObject({
      para: "ana@example.com",
      asunto: "pedido_recibido NS-0012",
      claveIdempotencia: "pedido-p1-pedido_recibido",
    });
    expect(datosEnviados()).toMatchObject({
      tienda: "Noah's space",
      numero: "NS-0012",
      nombre: "Ana",
      linkPedido: "https://tienda/pedido/tok",
      medioPago: "transferencia",
      total: 2500,
      tieneDigitales: true,
      tieneFisicos: false,
      transferencia: { alias: "noah.mp", cbu: "000", titular: "Noah" },
    });
    expect(cola.de("p1", "pedido_recibido")?.estado).toBe("enviado");
  });

  it("en la cancelación dice por qué: panel con su motivo, vencimiento sin motivo", async () => {
    const cancelado = (causa: "panel" | "vencimiento", motivo: string, id: string) =>
      guardar(
        pedido({
          id,
          estado: "cancelado",
          venceEn: null,
          causaCancelacion: causa,
          motivoCancelacion: motivo,
        }),
      );
    await avisarPedido(deps, cancelado("panel", "Pedido duplicado", "p1"), "pedido_cancelado");
    await avisarPedido(deps, cancelado("vencimiento", "vencido", "p2"), "pedido_cancelado");
    expect(datosEnviados(0).cancelacion).toEqual({ causa: "panel", motivo: "Pedido duplicado" });
    expect(datosEnviados(1).cancelacion).toEqual({ causa: "vencimiento", motivo: null });
  });

  it("el pago no confirmado lleva el motivo del rechazo y los datos para transferir", async () => {
    const rechazado = guardar(
      pedido({ motivoRechazo: "El monto no coincide", rechazosComprobante: 1 }),
    );
    await avisarPedido(deps, rechazado, "pago_no_confirmado");
    expect(datosEnviados()).toMatchObject({
      motivoRechazo: "El monto no coincide",
      transferencia: { alias: "noah.mp" },
    });
    expect(cola.de("p1", "pago_no_confirmado", 1)?.estado).toBe("enviado");
  });

  it("cada comprobante rechazado abre otra ronda: el email de comprobante sale de nuevo", async () => {
    const p = guardar(pedido({ estado: "en_revision", venceEn: null }));
    await avisarPedido(deps, p, "comprobante_recibido");
    const otraVez = guardar(
      pedido({ estado: "en_revision", venceEn: null, rechazosComprobante: 1 }),
    );
    await avisarPedido(deps, otraVez, "comprobante_recibido");
    await avisarPedido(deps, otraVez, "comprobante_recibido");
    expect(enviador.enviados.map((e) => e.asunto)).toEqual([
      "comprobante_recibido NS-0012",
      "comprobante_recibido NS-0012",
    ]);
  });

  it("descarta un email de un comprobante anterior que quedó pendiente", async () => {
    guardar(pedido({ rechazosComprobante: 1 }));
    await cola.encolar({ pedidoId: "p1", tipo: "pago_no_confirmado", ronda: 0 }, ahora);
    expect(await reintentarEmails(deps)).toEqual({ enviados: 0, fallidos: 0, descartados: 1 });
  });

  it("fuera de una cancelación no lleva datos de cancelación", async () => {
    await avisarPedido(deps, guardar(pedido()), "pedido_recibido");
    expect(datosEnviados().cancelacion).toBeNull();
  });

  it("solo incluye los datos bancarios en una transferencia pendiente", async () => {
    await avisarPedido(deps, guardar(pedido({ medioPago: "mercadopago" })), "pedido_recibido");
    expect(datosEnviados().transferencia).toBeNull();
  });

  it("no manda dos veces el mismo email aunque se pida dos veces (webhook repetido)", async () => {
    const p = guardar(pedido({ estado: "pagado", venceEn: null }));
    await avisarPedido(deps, p, "pago_confirmado");
    await avisarPedido(deps, p, "pago_confirmado");
    await Promise.all([avisarPedido(deps, p, "pago_confirmado"), reintentarEmails(deps)]);
    expect(enviador.enviados).toHaveLength(1);
  });

  it("dos pedidos de envío simultáneos mandan uno solo", async () => {
    const p = guardar(pedido());
    await Promise.all([
      avisarPedido(deps, p, "pedido_recibido"),
      avisarPedido(deps, p, "pedido_recibido"),
    ]);
    expect(enviador.enviados).toHaveLength(1);
  });

  it("si el envío falla no tira error: queda pendiente para el cron", async () => {
    enviador.respuesta = async () => ({ ok: false, definitivo: false, error: "timeout" });
    await expect(avisarPedido(deps, guardar(pedido()), "pedido_recibido")).resolves.toBeUndefined();
    expect(cola.de("p1", "pedido_recibido")).toMatchObject({
      estado: "pendiente",
      intentos: 1,
      ultimoError: "timeout",
    });
  });

  it("tampoco tira si el proveedor o la base explotan", async () => {
    enviador.respuesta = async () => {
      throw new Error("se cortó la red");
    };
    await expect(avisarPedido(deps, guardar(pedido()), "pedido_recibido")).resolves.toBeUndefined();
    cola.encolar = async () => {
      throw new Error("se cortó la base");
    };
    await expect(avisarPedido(deps, pedido(), "pago_confirmado")).resolves.toBeUndefined();
  });

  it("un error definitivo (p. ej. remitente sin verificar) no se reintenta", async () => {
    enviador.respuesta = async () => ({ ok: false, definitivo: true, error: "403" });
    await avisarPedido(deps, guardar(pedido()), "pedido_recibido");
    expect(cola.de("p1", "pedido_recibido")?.estado).toBe("fallido");
    enviador.respuesta = async () => ({ ok: true });
    await reintentarEmails(deps);
    expect(enviador.enviados).toHaveLength(0);
  });

  it("no manda un email que ya no corresponde al estado del pedido", async () => {
    await avisarPedido(
      deps,
      guardar(pedido({ estado: "en_revision" })),
      "recordatorio_transferencia",
    );
    expect(enviador.enviados).toHaveLength(0);
    expect(cola.de("p1", "recordatorio_transferencia")?.estado).toBe("descartado");
  });
});

describe("reintentarEmails (cron)", () => {
  it("reenvía los pendientes que fallaron y los marca enviados", async () => {
    const p = guardar(pedido());
    enviador.respuesta = async () => ({ ok: false, definitivo: false, error: "500" });
    await avisarPedido(deps, p, "pedido_recibido");
    enviador.respuesta = async () => ({ ok: true });
    pasan(16 * MINUTO);
    expect(await reintentarEmails(deps)).toEqual({ enviados: 1, fallidos: 0, descartados: 0 });
    expect(cola.de("p1", "pedido_recibido")?.estado).toBe("enviado");
  });

  it("lee el pedido actualizado: si ya no corresponde, lo descarta", async () => {
    const p = guardar(pedido());
    enviador.respuesta = async () => ({ ok: false, definitivo: false, error: "500" });
    await avisarPedido(deps, p, "pedido_recibido");
    guardar({ ...p, estado: "pagado", venceEn: null });
    enviador.respuesta = async () => ({ ok: true });
    pasan(16 * MINUTO);
    expect(await reintentarEmails(deps)).toEqual({ enviados: 0, fallidos: 0, descartados: 1 });
  });

  it("espacia los reintentos desde el último intento y, agotados, lo da por perdido", async () => {
    guardar(pedido());
    const inicio = ahora;
    const intentos: number[] = [];
    enviador.respuesta = async () => {
      intentos.push((ahora.getTime() - inicio.getTime()) / HORA);
      return { ok: false, definitivo: false, error: "500" };
    };
    await avisarPedido(deps, pedido(), "pedido_recibido");
    // El cron corre cada 15 minutos durante 4 días, con el proveedor caído todo el tiempo.
    for (let i = 0; i < 4 * 24 * 4; i++) {
      pasan(15 * MINUTO);
      await reintentarEmails(deps);
    }
    expect(intentos).toHaveLength(EMAILS.maxIntentos);
    const esperas = intentos.slice(1).map((h, i) => h - intentos[i]);
    // Cada espera se cumple entera, y se pasa como mucho una corrida del cron.
    EMAILS.esperasMs.forEach((ms, i) => {
      expect(esperas[i]).toBeGreaterThanOrEqual(ms / HORA);
      expect(esperas[i]).toBeLessThanOrEqual(ms / HORA + 0.25);
    });
    expect(cola.de("p1", "pedido_recibido")).toMatchObject({
      estado: "fallido",
      intentos: EMAILS.maxIntentos,
      ultimoError: "500",
    });
  });

  it("una caída del proveedor de 12 horas no pierde el email ni lo duplica", async () => {
    guardar(pedido());
    const vuelve = ahora.getTime() + 12 * HORA;
    enviador.respuesta = async () =>
      ahora.getTime() < vuelve ? { ok: false, definitivo: false, error: "503" } : { ok: true };
    await avisarPedido(deps, pedido(), "pedido_recibido");
    for (let i = 0; i < 2 * 24 * 4; i++) {
      pasan(15 * MINUTO);
      await reintentarEmails(deps);
    }
    expect(enviador.enviados).toHaveLength(1);
    expect(cola.de("p1", "pedido_recibido")?.estado).toBe("enviado");
  });

  it("un aviso repetido del mismo email no adelanta el reintento", async () => {
    const p = guardar(pedido());
    enviador.respuesta = async () => ({ ok: false, definitivo: false, error: "500" });
    await avisarPedido(deps, p, "pedido_recibido");
    pasan(5 * MINUTO);
    await avisarPedido(deps, p, "pedido_recibido");
    expect(cola.de("p1", "pedido_recibido")?.intentos).toBe(1);
  });

  it("no toma un email que otro proceso está mandando, salvo que el reclamo sea viejo", async () => {
    guardar(pedido());
    await cola.encolar({ pedidoId: "p1", tipo: "pedido_recibido", ronda: 0 }, ahora);
    await cola.reclamar({ pedidoId: "p1", tipo: "pedido_recibido", ronda: 0 }, ahora, [ahora]);
    expect(await reintentarEmails(deps)).toEqual({ enviados: 0, fallidos: 0, descartados: 0 });
    ahora = new Date(ahora.getTime() + EMAILS.reclamoMs + MINUTO);
    expect(await reintentarEmails(deps)).toEqual({ enviados: 1, fallidos: 0, descartados: 0 });
  });

  it("descarta los emails de un pedido que ya no existe", async () => {
    await cola.encolar({ pedidoId: "borrado", tipo: "pedido_recibido", ronda: 0 }, ahora);
    expect(await reintentarEmails(deps)).toEqual({ enviados: 0, fallidos: 0, descartados: 1 });
  });
});

describe("qué email corresponde a cada estado", () => {
  const casos: [Parameters<typeof avisarPedido>[2], Partial<Pedido>, boolean][] = [
    ["pedido_recibido", { estado: "pendiente_pago" }, true],
    ["pedido_recibido", { estado: "pagado" }, false],
    ["recordatorio_transferencia", { estado: "pendiente_pago" }, true],
    ["recordatorio_transferencia", { estado: "pendiente_pago", medioPago: "mercadopago" }, false],
    ["comprobante_recibido", { estado: "en_revision" }, true],
    ["comprobante_recibido", { estado: "cancelado" }, false],
    ["pago_no_confirmado", { estado: "pendiente_pago", rechazosComprobante: 1 }, true],
    ["pago_no_confirmado", { estado: "pendiente_pago" }, false],
    ["pago_no_confirmado", { estado: "en_revision", rechazosComprobante: 1 }, false],
    ["pago_confirmado", { estado: "entregado" }, true],
    ["pago_confirmado", { estado: "cancelado" }, false],
    ["pedido_cancelado", { estado: "cancelado" }, true],
    ["pedido_cancelado", { estado: "pagado" }, false],
    ["pedido_despachado", { estado: "despachado", numeroSeguimiento: "AND1" }, true],
    ["pedido_despachado", { estado: "pagado" }, false],
  ];

  it.each(casos)("%s con %o: %s", async (tipo, cambios, sale) => {
    await avisarPedido(deps, guardar(pedido(cambios)), tipo);
    expect(enviador.enviados).toHaveLength(sale ? 1 : 0);
  });
});
