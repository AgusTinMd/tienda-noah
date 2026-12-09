import { beforeEach, describe, expect, it } from "vitest";
import { productoDePrueba } from "../catalogo/pruebas/fabricas";
import { RepositorioCatalogoEnMemoria } from "../catalogo/pruebas/repositorio-en-memoria";
import {
  cancelarPedido,
  confirmarTransferencia,
  crearPedido,
  despacharPedido,
  entregarDespachadosAntiguos,
  marcarEntregado,
  enviarRecordatoriosTransferencia,
  rechazarTransferencia,
  registrarPagoAprobado,
  subirComprobante,
  vencerReservas,
  type DatosPedido,
  type DependenciasPedidos,
} from "./casos-de-uso";
import { MENSAJE_SIN_ENVIO } from "../envios/casos-de-uso";
import { RepositorioPedidosEnMemoria } from "./pruebas/repositorio-en-memoria";
import { PLAZOS } from "./reglas";
import type { Pedido } from "./tipos";

const MINUTO = 60 * 1000;
const HORA = 60 * MINUTO;
const DIA = 24 * HORA;

let ahora: Date;
let catalogo: RepositorioCatalogoEnMemoria;
let repositorio: RepositorioPedidosEnMemoria;
let deps: DependenciasPedidos;

function avanzar(ms: number) {
  ahora = new Date(ahora.getTime() + ms);
}

beforeEach(() => {
  ahora = new Date("2026-12-10T12:00:00-03:00");
  catalogo = new RepositorioCatalogoEnMemoria([
    productoDePrueba({
      id: "sticker",
      nombre: "Sticker",
      formatoFisico: { precio: 1000, stock: 5 },
      formatoDigital: { precio: 400, tieneArchivo: true },
    }),
    productoDePrueba({ id: "pin", nombre: "Pin", formatoFisico: { precio: 3000, stock: 1 } }),
  ]);
  repositorio = new RepositorioPedidosEnMemoria({ sticker: 5, pin: 1 });
  let token = 0;
  deps = {
    repositorio,
    reloj: { ahora: () => ahora },
    catalogo: {
      repositorio: catalogo,
      reloj: { ahora: () => ahora },
      configuracion: { diaCorteMailClub: async () => 20 },
    },
    cotizador: {
      cotizar: async ({ provincia }) =>
        provincia === "Tucumán"
          ? { zonaEnvioId: "zona-tuc", costo: 2500, nombreZona: "Tucumán", plazoEstimado: "" }
          : null,
    },
    tokens: { token: () => `token-${++token}` },
  };
});

const comprador = { email: "ana@example.com", nombre: "Ana", telefono: null };
const direccion = {
  calle: "San Martín 100",
  ciudad: "San Miguel de Tucumán",
  provincia: "Tucumán",
  codigoPostal: "4000",
};

function datos(cambios: Partial<DatosPedido> = {}): DatosPedido {
  return {
    usuarioId: null,
    comprador,
    direccion,
    items: [{ productoId: "sticker", formato: "fisico", cantidad: 2 }],
    medioPago: "mercadopago",
    ...cambios,
  };
}

async function pedidoCreado(cambios: Partial<DatosPedido> = {}): Promise<Pedido> {
  const resultado = await crearPedido(deps, datos(cambios));
  if (!resultado.ok) throw new Error(`No se pudo crear: ${JSON.stringify(resultado)}`);
  return resultado.pedido;
}

async function pedidoEnRevision(cambios: Partial<DatosPedido> = {}): Promise<Pedido> {
  const pedido = await pedidoCreado({ medioPago: "transferencia", ...cambios });
  const r = await subirComprobante(deps, pedido.tokenSeguimiento, {
    ruta: "comprobantes/1.pdf",
    tipoMime: "application/pdf",
    tamanioBytes: 1000,
  });
  if (!r.ok) throw new Error(r.error);
  return r.pedido;
}

describe("crearPedido", () => {
  it("crea el pedido en pendiente_pago con totales, envío y precios congelados", async () => {
    const pedido = await pedidoCreado({
      items: [
        { productoId: "sticker", formato: "fisico", cantidad: 2 },
        { productoId: "sticker", formato: "digital", cantidad: 1 },
      ],
    });
    expect(pedido.estado).toBe("pendiente_pago");
    expect(pedido.items).toEqual([
      {
        productoId: "sticker",
        nombreProducto: "Sticker",
        formato: "fisico",
        cantidad: 2,
        precioUnitario: 1000,
      },
      {
        productoId: "sticker",
        nombreProducto: "Sticker",
        formato: "digital",
        cantidad: 1,
        precioUnitario: 400,
      },
    ]);
    expect(pedido.subtotal).toBe(2400);
    expect(pedido.costoEnvio).toBe(2500);
    expect(pedido.total).toBe(4900);
    expect(pedido.zonaEnvioId).toBe("zona-tuc");
    expect(pedido.tokenSeguimiento).toBe("token-1");
  });

  it("descuenta el stock físico al crear (reserva)", async () => {
    await pedidoCreado();
    expect(repositorio.stock.get("sticker")).toBe(3);
  });

  it("vence a los 30 minutos con Mercado Pago y a las 48 horas con transferencia", async () => {
    const mp = await pedidoCreado({ medioPago: "mercadopago" });
    const transferencia = await pedidoCreado({ medioPago: "transferencia" });
    expect(mp.venceEn).toEqual(new Date(ahora.getTime() + 30 * MINUTO));
    expect(transferencia.venceEn).toEqual(new Date(ahora.getTime() + 48 * HORA));
  });

  it("un pedido solo digital no lleva envío ni dirección", async () => {
    const pedido = await pedidoCreado({
      direccion: null,
      items: [{ productoId: "sticker", formato: "digital", cantidad: 1 }],
    });
    expect(pedido.costoEnvio).toBe(0);
    expect(pedido.direccion).toBeNull();
    expect(pedido.zonaEnvioId).toBeNull();
    expect(repositorio.stock.get("sticker")).toBe(5);
  });

  it("descarta la dirección si no hay ítems físicos", async () => {
    const pedido = await pedidoCreado({
      items: [{ productoId: "sticker", formato: "digital", cantidad: 1 }],
    });
    expect(pedido.direccion).toBeNull();
  });

  it("exige dirección si hay ítems físicos", async () => {
    expect(await crearPedido(deps, datos({ direccion: null }))).toEqual({
      ok: false,
      error: "falta_direccion",
    });
  });

  it("falla si no hay envío a la provincia", async () => {
    const resultado = await crearPedido(
      deps,
      datos({ direccion: { ...direccion, provincia: "Tierra del Fuego" } }),
    );
    expect(resultado).toEqual({ ok: false, error: "sin_envio", mensaje: MENSAJE_SIN_ENVIO });
  });

  it("valida el email y el nombre del comprador", async () => {
    expect(
      await crearPedido(deps, datos({ comprador: { ...comprador, email: "no-es-email" } })),
    ).toEqual({ ok: false, error: "comprador_invalido" });
    expect(await crearPedido(deps, datos({ comprador: { ...comprador, nombre: "  " } }))).toEqual({
      ok: false,
      error: "comprador_invalido",
    });
  });

  it("normaliza el email del comprador", async () => {
    const pedido = await pedidoCreado({ comprador: { ...comprador, email: " Ana@Example.COM " } });
    expect(pedido.comprador.email).toBe("ana@example.com");
  });

  it("no crea el pedido si algún ítem no se puede vender", async () => {
    const resultado = await crearPedido(
      deps,
      datos({ items: [{ productoId: "pin", formato: "fisico", cantidad: 2 }] }),
    );
    expect(resultado).toEqual({
      ok: false,
      error: "items_no_disponibles",
      problemas: [{ productoId: "pin", formato: "fisico", motivo: "stock_insuficiente", stock: 1 }],
    });
    expect(repositorio.pedidos.size).toBe(0);
  });

  it("no vende stock que no existe aunque el catálogo esté desactualizado", async () => {
    repositorio.stock.set("pin", 0); // otro pedido se llevó el último entre la lectura y la reserva
    const resultado = await crearPedido(
      deps,
      datos({ items: [{ productoId: "pin", formato: "fisico", cantidad: 1 }] }),
    );
    expect(resultado).toEqual({ ok: false, error: "sin_stock", productoIds: ["pin"] });
    expect(repositorio.pedidos.size).toBe(0);
  });
});

describe("registrarPagoAprobado (Mercado Pago)", () => {
  it("pasa el pedido a pagado y guarda el id del pago", async () => {
    const pedido = await pedidoCreado();
    const r = await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(r.ok && r.pedido.estado).toBe("pagado");
    expect(r.ok && r.pedido.mercadoPagoPago).toBe("pago-1");
    expect(r.ok && r.pedido.pagadoEn).toEqual(ahora);
    expect(r.ok && r.pedido.venceEn).toBeNull();
  });

  it("un pedido solo digital pasa directo a entregado", async () => {
    const pedido = await pedidoCreado({
      direccion: null,
      items: [{ productoId: "sticker", formato: "digital", cantidad: 1 }],
    });
    const r = await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(r.ok && r.pedido.estado).toBe("entregado");
    expect(r.ok && r.pedido.entregadoEn).toEqual(ahora);
  });

  it("es idempotente: un webhook repetido no cambia nada", async () => {
    const pedido = await pedidoCreado();
    await registrarPagoAprobado(deps, pedido.id, "pago-1");
    const r = await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(r).toMatchObject({ ok: true, sinCambios: true });
    expect(repositorio.stock.get("sticker")).toBe(3);
  });

  it("si llega para un pedido cancelado y hay stock, lo reactiva y vuelve a reservar", async () => {
    const pedido = await pedidoCreado();
    avanzar(31 * MINUTO);
    await vencerReservas(deps);
    expect(repositorio.stock.get("sticker")).toBe(5);
    const r = await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(r.ok && r.pedido.estado).toBe("pagado");
    expect(r.ok && r.pedido.canceladoEn).toBeNull();
    expect(repositorio.stock.get("sticker")).toBe(3);
  });

  it("si llega para un pedido cancelado y no hay stock, lo marca para revisión", async () => {
    const pedido = await pedidoCreado({
      items: [{ productoId: "pin", formato: "fisico", cantidad: 1 }],
    });
    avanzar(31 * MINUTO);
    await vencerReservas(deps);
    repositorio.stock.set("pin", 0);
    const r = await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(r.ok && r.pedido.estado).toBe("cancelado");
    expect(r.ok && r.pedido.requiereRevision).toBe(true);
    expect(r.ok && r.pedido.mercadoPagoPago).toBe("pago-1");
  });

  it("rechaza pedidos por transferencia y pedidos inexistentes", async () => {
    const pedido = await pedidoCreado({ medioPago: "transferencia" });
    expect(await registrarPagoAprobado(deps, pedido.id, "pago-1")).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
    expect(await registrarPagoAprobado(deps, "no-existe", "pago-1")).toEqual({
      ok: false,
      error: "no_existe",
    });
  });
});

describe("alPagar (descargas)", () => {
  let pagados: string[];

  beforeEach(() => {
    pagados = [];
    deps.alPagar = async (pedido) => {
      pagados.push(`${pedido.id}:${pedido.estado}`);
    };
  });

  it("avisa una vez cuando Mercado Pago aprueba el pago", async () => {
    const pedido = await pedidoCreado({
      items: [{ productoId: "sticker", formato: "digital", cantidad: 1 }],
    });
    await registrarPagoAprobado(deps, pedido.id, "pago-1");
    await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(pagados).toEqual([`${pedido.id}:entregado`]);
  });

  it("avisa al reactivar un pedido cancelado que se pagó tarde", async () => {
    const pedido = await pedidoCreado();
    avanzar(31 * MINUTO);
    await vencerReservas(deps);
    await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(pagados).toEqual([`${pedido.id}:pagado`]);
  });

  it("no avisa si el pago tardío quedó para revisión", async () => {
    const pedido = await pedidoCreado({
      items: [{ productoId: "pin", formato: "fisico", cantidad: 1 }],
    });
    avanzar(31 * MINUTO);
    await vencerReservas(deps);
    repositorio.stock.set("pin", 0);
    await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(pagados).toEqual([]);
  });

  it("avisa cuando se confirma una transferencia", async () => {
    const pedido = await pedidoEnRevision();
    await confirmarTransferencia(deps, pedido.id);
    expect(pagados).toEqual([`${pedido.id}:pagado`]);
  });

  it("si el aviso falla, el pago queda registrado igual", async () => {
    deps.alPagar = async () => {
      throw new Error("se cortó la base");
    };
    const pedido = await pedidoCreado();
    const r = await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(r.ok && r.pedido.estado).toBe("pagado");
  });
});

describe("subirComprobante (transferencia)", () => {
  it("pasa el pedido a en_revision y ya no vence solo", async () => {
    const pedido = await pedidoEnRevision();
    expect(pedido.estado).toBe("en_revision");
    expect(pedido.comprobanteRuta).toBe("comprobantes/1.pdf");
    expect(pedido.comprobanteSubidoEn).toEqual(ahora);
    expect(pedido.venceEn).toBeNull();
    avanzar(3 * DIA);
    expect(await vencerReservas(deps)).toEqual({ cancelados: 0 });
  });

  it("valida el tipo y el tamaño del archivo", async () => {
    const pedido = await pedidoCreado({ medioPago: "transferencia" });
    const subir = (tipoMime: string, tamanioBytes: number) =>
      subirComprobante(deps, pedido.tokenSeguimiento, { ruta: "x", tipoMime, tamanioBytes });
    expect(await subir("application/zip", 1000)).toEqual({
      ok: false,
      error: "comprobante_invalido",
    });
    expect(await subir("image/png", 6 * 1024 * 1024)).toEqual({
      ok: false,
      error: "comprobante_invalido",
    });
    expect((await subir("image/png", 5 * 1024 * 1024)).ok).toBe(true);
  });

  it("no acepta comprobantes después del vencimiento", async () => {
    const pedido = await pedidoCreado({ medioPago: "transferencia" });
    avanzar(48 * HORA + MINUTO);
    const r = await subirComprobante(deps, pedido.tokenSeguimiento, {
      ruta: "x",
      tipoMime: "image/png",
      tamanioBytes: 10,
    });
    expect(r).toEqual({ ok: false, error: "vencido" });
  });

  it("solo aplica a transferencias pendientes de pago", async () => {
    const mp = await pedidoCreado({ medioPago: "mercadopago" });
    const r = await subirComprobante(deps, mp.tokenSeguimiento, {
      ruta: "x",
      tipoMime: "image/png",
      tamanioBytes: 10,
    });
    expect(r).toEqual({ ok: false, error: "transicion_invalida" });
    expect(
      await subirComprobante(deps, "token-inexistente", {
        ruta: "x",
        tipoMime: "image/png",
        tamanioBytes: 10,
      }),
    ).toEqual({ ok: false, error: "no_existe" });
  });
});

describe("confirmar y rechazar transferencia", () => {
  it("confirmar pasa a pagado", async () => {
    const pedido = await pedidoEnRevision();
    const r = await confirmarTransferencia(deps, pedido.id);
    expect(r.ok && r.pedido.estado).toBe("pagado");
    expect(r.ok && r.pedido.pagadoEn).toEqual(ahora);
  });

  it("confirmar un pedido solo digital lo deja entregado", async () => {
    const pedido = await pedidoEnRevision({
      direccion: null,
      items: [{ productoId: "sticker", formato: "digital", cantidad: 1 }],
    });
    const r = await confirmarTransferencia(deps, pedido.id);
    expect(r.ok && r.pedido.estado).toBe("entregado");
  });

  it("rechazar cancela, guarda el motivo y devuelve el stock", async () => {
    const pedido = await pedidoEnRevision();
    expect(repositorio.stock.get("sticker")).toBe(3);
    const r = await rechazarTransferencia(deps, pedido.id, "El comprobante no corresponde");
    expect(r.ok && r.pedido.estado).toBe("cancelado");
    expect(r.ok && r.pedido.motivoCancelacion).toBe("El comprobante no corresponde");
    expect(repositorio.stock.get("sticker")).toBe(5);
  });

  it("no se puede confirmar sin comprobante", async () => {
    const pedido = await pedidoCreado({ medioPago: "transferencia" });
    expect(await confirmarTransferencia(deps, pedido.id)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
  });
});

describe("cancelarPedido", () => {
  it("cancela un pedido previo al pago y devuelve el stock", async () => {
    const pedido = await pedidoCreado();
    const r = await cancelarPedido(deps, pedido.id, "Pedido duplicado");
    expect(r.ok && r.pedido.estado).toBe("cancelado");
    expect(r.ok && r.pedido.canceladoEn).toEqual(ahora);
    expect(repositorio.stock.get("sticker")).toBe(5);
  });

  it("no cancela un pedido pagado", async () => {
    const pedido = await pedidoCreado();
    await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(await cancelarPedido(deps, pedido.id, "x")).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
  });
});

describe("despacho y entrega", () => {
  async function pedidoPagado() {
    const pedido = await pedidoCreado();
    const r = await registrarPagoAprobado(deps, pedido.id, "pago-1");
    if (!r.ok) throw new Error(r.error);
    return r.pedido;
  }

  it("despachar exige número de seguimiento y pasa a despachado", async () => {
    const pedido = await pedidoPagado();
    expect(await despacharPedido(deps, pedido.id, "  ")).toEqual({
      ok: false,
      error: "falta_seguimiento",
    });
    const r = await despacharPedido(deps, pedido.id, " AND123 ");
    expect(r.ok && r.pedido.estado).toBe("despachado");
    expect(r.ok && r.pedido.numeroSeguimiento).toBe("AND123");
    expect(r.ok && r.pedido.despachadoEn).toEqual(ahora);
  });

  it("no despacha un pedido sin pagar", async () => {
    const pedido = await pedidoCreado();
    expect(await despacharPedido(deps, pedido.id, "AND123")).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
  });

  it("marcar entregado solo desde despachado", async () => {
    const pedido = await pedidoPagado();
    expect(await marcarEntregado(deps, pedido.id)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
    await despacharPedido(deps, pedido.id, "AND123");
    const r = await marcarEntregado(deps, pedido.id);
    expect(r.ok && r.pedido.estado).toBe("entregado");
  });

  it("los despachados hace más de 15 días se marcan entregados solos", async () => {
    const viejo = await pedidoPagado();
    await despacharPedido(deps, viejo.id, "AND1");
    avanzar(10 * DIA);
    const nuevo = await pedidoPagado();
    await despacharPedido(deps, nuevo.id, "AND2");
    avanzar(5 * DIA + MINUTO);
    expect(await entregarDespachadosAntiguos(deps)).toEqual({ entregados: 1 });
    expect((await repositorio.obtenerPorId(viejo.id))?.estado).toBe("entregado");
    expect((await repositorio.obtenerPorId(nuevo.id))?.estado).toBe("despachado");
  });
});

describe("vencerReservas", () => {
  it("cancela los pendientes vencidos y devuelve su stock", async () => {
    await pedidoCreado({ medioPago: "mercadopago" });
    await pedidoCreado({ medioPago: "transferencia" });
    expect(repositorio.stock.get("sticker")).toBe(1);
    avanzar(31 * MINUTO);
    expect(await vencerReservas(deps)).toEqual({ cancelados: 1 });
    expect(repositorio.stock.get("sticker")).toBe(3);
    avanzar(48 * HORA);
    expect(await vencerReservas(deps)).toEqual({ cancelados: 1 });
    expect(repositorio.stock.get("sticker")).toBe(5);
    const motivos = [...repositorio.pedidos.values()].map((p) => p.motivoCancelacion);
    expect(motivos).toEqual(["vencido", "vencido"]);
  });

  it("no pisa un pedido que otro proceso cambió entre la lectura y la cancelación", async () => {
    const pedido = await pedidoCreado();
    avanzar(31 * MINUTO);
    const vencidos = await repositorio.listarVencidos(ahora);
    await registrarPagoAprobado(deps, pedido.id, "pago-1"); // el webhook llega justo antes
    repositorio.listarVencidos = async () => vencidos;
    expect(await vencerReservas(deps)).toEqual({ cancelados: 0 });
    expect((await repositorio.obtenerPorId(pedido.id))?.estado).toBe("pagado");
  });
});

describe("enviarRecordatoriosTransferencia", () => {
  let avisos: string[];

  beforeEach(() => {
    avisos = [];
    deps.avisar = async (pedido, tipo) => {
      if (tipo === "recordatorio_transferencia") avisos.push(pedido.id);
    };
  });

  it("el umbral es de 24 horas, la mitad del plazo para subir el comprobante", () => {
    expect(PLAZOS.recordatorioTransferenciaMs).toBe(24 * HORA);
    // Con Supabase Cron cada 15 minutos, el aviso sale a lo sumo 15 minutos después del umbral.
    expect(PLAZOS.recordatorioTransferenciaMs + 15 * 60 * 1000).toBeLessThan(
      PLAZOS.reservaTransferenciaMs,
    );
  });

  it("avisa a las transferencias sin comprobante que pasaron el umbral", async () => {
    const pedido = await pedidoCreado({ medioPago: "transferencia" });
    await pedidoCreado({ medioPago: "mercadopago" });

    avanzar(PLAZOS.recordatorioTransferenciaMs - HORA);
    expect(await enviarRecordatoriosTransferencia(deps)).toEqual({ avisados: 0 });
    avanzar(2 * HORA);
    expect(await enviarRecordatoriosTransferencia(deps)).toEqual({ avisados: 1 });
    expect(avisos).toEqual([pedido.id]);
    expect((await repositorio.obtenerPorId(pedido.id))?.recordatorioEnviadoEn).toEqual(ahora);
  });

  it("no pide dos veces el mismo recordatorio, aunque corra varias veces o en paralelo", async () => {
    await pedidoCreado({ medioPago: "transferencia" });
    avanzar(25 * HORA);
    await Promise.all([
      enviarRecordatoriosTransferencia(deps),
      enviarRecordatoriosTransferencia(deps),
    ]);
    await enviarRecordatoriosTransferencia(deps);
    expect(avisos).toHaveLength(1);
  });

  it("no avisa si el pedido ya tiene comprobante", async () => {
    await pedidoEnRevision();
    avanzar(25 * HORA);
    await enviarRecordatoriosTransferencia(deps);
    expect(avisos).toEqual([]);
  });
});

describe("avisos por email al comprador", () => {
  let avisos: string[];

  beforeEach(() => {
    avisos = [];
    deps.avisar = async (pedido, tipo) => {
      avisos.push(`${tipo}:${pedido.estado}`);
    };
  });

  it("al crear el pedido avisa que se recibió", async () => {
    await pedidoCreado();
    expect(avisos).toEqual(["pedido_recibido:pendiente_pago"]);
  });

  it("al subir el comprobante avisa que se recibió", async () => {
    await pedidoEnRevision();
    expect(avisos).toEqual(["pedido_recibido:pendiente_pago", "comprobante_recibido:en_revision"]);
  });

  it("al pagarse avisa el pago, tanto por Mercado Pago como por transferencia", async () => {
    const mp = await pedidoCreado();
    await registrarPagoAprobado(deps, mp.id, "pago-1");
    const tr = await pedidoEnRevision();
    await confirmarTransferencia(deps, tr.id);
    expect(avisos.filter((a) => a.startsWith("pago_confirmado"))).toEqual([
      "pago_confirmado:pagado",
      "pago_confirmado:pagado",
    ]);
  });

  it("al vencer la reserva avisa la cancelación", async () => {
    await pedidoCreado();
    avanzar(31 * MINUTO);
    await vencerReservas(deps);
    expect(avisos).toContain("pedido_cancelado:cancelado");
  });

  it("al despachar avisa con el número de seguimiento", async () => {
    const pedido = await pedidoCreado();
    await registrarPagoAprobado(deps, pedido.id, "pago-1");
    await despacharPedido(deps, pedido.id, "AND123");
    expect(avisos).toContain("pedido_despachado:despachado");
  });

  it("si el aviso falla, el cambio de estado queda hecho igual", async () => {
    deps.avisar = async () => {
      throw new Error("Resend caído");
    };
    const pedido = await pedidoCreado();
    const r = await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(r.ok && r.pedido.estado).toBe("pagado");
  });

  it("no avisa cuando la operación no cambió nada", async () => {
    const pedido = await pedidoCreado();
    await registrarPagoAprobado(deps, pedido.id, "pago-1");
    await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(avisos.filter((a) => a.startsWith("pago_confirmado"))).toHaveLength(1);
  });
});
