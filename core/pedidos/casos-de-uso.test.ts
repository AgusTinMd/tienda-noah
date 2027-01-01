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
  marcarPagoRevisado,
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
import type { Actor, Pedido } from "./tipos";

const MINUTO = 60 * 1000;
const HORA = 60 * MINUTO;
const DIA = 24 * HORA;
const NOAH: Actor = { tipo: "admin", usuarioId: "u-noah", email: "noah@example.com" };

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
          ? {
              zonaEnvioId: "zona-tuc",
              nombreZona: "Tucumán",
              opciones: [
                { empresa: "correo_argentino", costo: 1800, plazoEstimado: "" },
                { empresa: "andreani", costo: 2500, plazoEstimado: "" },
              ],
            }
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
    empresaEnvio: "andreani",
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

  it("guarda la empresa elegida y su costo, con el precio que da el servidor", async () => {
    const pedido = await pedidoCreado({ empresaEnvio: "correo_argentino" });
    expect(pedido.empresaEnvio).toBe("correo_argentino");
    expect(pedido.costoEnvio).toBe(1800);
    expect(pedido.total).toBe(2000 + 1800);
  });

  it("con físicos exige elegir empresa, y que envíe a esa dirección", async () => {
    expect(await crearPedido(deps, datos({ empresaEnvio: null }))).toEqual({
      ok: false,
      error: "falta_empresa_envio",
    });
    expect(
      await crearPedido(deps, datos({ empresaEnvio: "oca" as unknown as "andreani" })),
    ).toEqual({ ok: false, error: "empresa_envio_no_disponible" });
    deps.cotizador = {
      cotizar: async () => ({
        zonaEnvioId: "zona-sur",
        nombreZona: "Sur",
        opciones: [{ empresa: "correo_argentino", costo: 6000, plazoEstimado: "" }],
      }),
    };
    expect(await crearPedido(deps, datos({ empresaEnvio: "andreani" }))).toEqual({
      ok: false,
      error: "empresa_envio_no_disponible",
    });
    expect(repositorio.stock.get("sticker")).toBe(5);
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
    expect(pedido.empresaEnvio).toBeNull();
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
    expect(
      await crearPedido(deps, datos({ comprador: { ...comprador, email: "a?bcc=x@y.com" } })),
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

  it("si Noah ya revisó el pago tardío, el mismo pago repetido no lo reactiva ni lo vuelve a marcar", async () => {
    const pedido = await pedidoCreado({
      items: [{ productoId: "pin", formato: "fisico", cantidad: 1 }],
    });
    avanzar(31 * MINUTO);
    await vencerReservas(deps);
    repositorio.stock.set("pin", 0);
    await registrarPagoAprobado(deps, pedido.id, "pago-1");
    await marcarPagoRevisado(deps, pedido.id, "Le devolví la plata desde MP", NOAH);
    repositorio.stock.set("pin", 5);
    const r = await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(r.ok && r.pedido).toMatchObject({ estado: "cancelado", requiereRevision: false });
    expect(repositorio.stock.get("pin")).toBe(5);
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
    await confirmarTransferencia(deps, pedido.id, NOAH);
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
    const r = await confirmarTransferencia(deps, pedido.id, NOAH);
    expect(r.ok && r.pedido.estado).toBe("pagado");
    expect(r.ok && r.pedido.pagadoEn).toEqual(ahora);
  });

  it("confirmar un pedido solo digital lo deja entregado", async () => {
    const pedido = await pedidoEnRevision({
      direccion: null,
      items: [{ productoId: "sticker", formato: "digital", cantidad: 1 }],
    });
    const r = await confirmarTransferencia(deps, pedido.id, NOAH);
    expect(r.ok && r.pedido.estado).toBe("entregado");
  });

  it("rechazar vuelve a pendiente de pago dentro de las 48 h originales, sin liberar el stock", async () => {
    const pedido = await pedidoEnRevision();
    avanzar(10 * HORA);
    const r = await rechazarTransferencia(deps, pedido.id, " El monto no coincide ", NOAH);
    expect(r.ok && r.pedido).toMatchObject({
      estado: "pendiente_pago",
      venceEn: new Date(pedido.creadoEn.getTime() + PLAZOS.reservaTransferenciaMs),
      comprobanteRuta: null,
      comprobanteSubidoEn: null,
      motivoRechazo: "El monto no coincide",
      rechazosComprobante: 1,
    });
    expect(repositorio.stock.get("sticker")).toBe(3);
  });

  it("después del rechazo se puede subir otro comprobante; si no llega, vence igual", async () => {
    const pedido = await pedidoEnRevision();
    await rechazarTransferencia(deps, pedido.id, "Ilegible", NOAH);
    const otro = await subirComprobante(deps, pedido.tokenSeguimiento, {
      ruta: "comprobantes/2.pdf",
      tipoMime: "application/pdf",
      tamanioBytes: 1000,
    });
    expect(otro.ok && otro.pedido.estado).toBe("en_revision");
    await rechazarTransferencia(deps, pedido.id, "Sigue sin llegar", NOAH);
    avanzar(48 * HORA + MINUTO);
    expect(await vencerReservas(deps)).toEqual({ cancelados: 1 });
    expect(repositorio.stock.get("sticker")).toBe(5);
  });

  it("rechazar exige un motivo", async () => {
    const pedido = await pedidoEnRevision();
    expect(await rechazarTransferencia(deps, pedido.id, "   ", NOAH)).toEqual({
      ok: false,
      error: "falta_motivo",
    });
    expect((await repositorio.obtenerPorId(pedido.id))?.estado).toBe("en_revision");
  });

  it("solo se rechaza un pedido con comprobante en revisión", async () => {
    const pedido = await pedidoCreado({ medioPago: "transferencia" });
    expect(await rechazarTransferencia(deps, pedido.id, "x", NOAH)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
  });

  it("no se puede confirmar sin comprobante", async () => {
    const pedido = await pedidoCreado({ medioPago: "transferencia" });
    expect(await confirmarTransferencia(deps, pedido.id, NOAH)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
  });
});

describe("cancelarPedido", () => {
  it("cancela un pedido previo al pago y devuelve el stock", async () => {
    const pedido = await pedidoCreado();
    const r = await cancelarPedido(deps, pedido.id, "Pedido duplicado", NOAH);
    expect(r.ok && r.pedido.estado).toBe("cancelado");
    expect(r.ok && r.pedido.canceladoEn).toEqual(ahora);
    expect(r.ok && r.pedido.causaCancelacion).toBe("panel");
    expect(repositorio.stock.get("sticker")).toBe(5);
  });

  it("también cancela una transferencia en revisión", async () => {
    const pedido = await pedidoEnRevision();
    const r = await cancelarPedido(deps, pedido.id, "Lo pidió la clienta", NOAH);
    expect(r.ok && r.pedido.estado).toBe("cancelado");
    expect(repositorio.stock.get("sticker")).toBe(5);
  });

  it("exige un motivo", async () => {
    const pedido = await pedidoCreado();
    expect(await cancelarPedido(deps, pedido.id, "", NOAH)).toEqual({
      ok: false,
      error: "falta_motivo",
    });
  });

  it("no cancela dos veces", async () => {
    const pedido = await pedidoCreado();
    await cancelarPedido(deps, pedido.id, "x", NOAH);
    expect(await cancelarPedido(deps, pedido.id, "x", NOAH)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
    expect(repositorio.stock.get("sticker")).toBe(5);
  });

  it("no cancela un pedido pagado", async () => {
    const pedido = await pedidoCreado();
    await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(await cancelarPedido(deps, pedido.id, "x", NOAH)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
  });
});

describe("despacho y entrega", () => {
  async function pedidoPagado(cambios: Partial<DatosPedido> = {}) {
    const pedido = await pedidoCreado(cambios);
    const r = await registrarPagoAprobado(deps, pedido.id, "pago-1");
    if (!r.ok) throw new Error(r.error);
    return r.pedido;
  }

  it("despachar exige número de seguimiento y pasa a despachado", async () => {
    const pedido = await pedidoPagado();
    expect(await despacharPedido(deps, pedido.id, "  ", NOAH)).toEqual({
      ok: false,
      error: "falta_seguimiento",
    });
    const r = await despacharPedido(deps, pedido.id, " AND123 ", NOAH);
    expect(r.ok && r.pedido.estado).toBe("despachado");
    expect(r.ok && r.pedido.numeroSeguimiento).toBe("AND123");
    expect(r.ok && r.pedido.empresaEnvio).toBe("andreani");
    expect(r.ok && r.pedido.despachadoEn).toEqual(ahora);
    expect((await repositorio.historial(pedido.id)).at(-1)).toMatchObject({
      de: "pagado",
      a: "despachado",
      actor: NOAH,
      detalle: "Andreani: AND123",
    });
  });

  it("despachar sin empresa deja la que eligió el cliente; con otra, la cambia", async () => {
    const elegida = await pedidoPagado({ empresaEnvio: "correo_argentino" });
    const r = await despacharPedido(deps, elegida.id, "CP123", NOAH);
    expect(r.ok && r.pedido.empresaEnvio).toBe("correo_argentino");
    expect((await repositorio.historial(elegida.id)).at(-1)?.detalle).toBe(
      "Correo Argentino: CP123",
    );
    const otro = await pedidoPagado({ empresaEnvio: "correo_argentino" });
    const cambiada = await despacharPedido(deps, otro.id, "AND124", NOAH, "andreani");
    expect(cambiada.ok && cambiada.pedido.empresaEnvio).toBe("andreani");
  });

  it("un pedido viejo sin empresa se despacha por Andreani", async () => {
    const pedido = await pedidoPagado();
    await repositorio.actualizar(pedido.id, "pagado", { empresaEnvio: null });
    const r = await despacharPedido(deps, pedido.id, "AND125", NOAH);
    expect(r.ok && r.pedido.empresaEnvio).toBe("andreani");
  });

  it("despachar avisa al comprador y un pedido mixto conserva sus descargas del pago", async () => {
    const pagos: string[] = [];
    const avisos: string[] = [];
    deps.alPagar = async (p) => void pagos.push(p.id);
    deps.avisar = async (p, tipo) => void avisos.push(`${tipo}:${p.numeroSeguimiento ?? ""}`);
    const pedido = await pedidoCreado({
      items: [
        { productoId: "sticker", formato: "fisico", cantidad: 1 },
        { productoId: "sticker", formato: "digital", cantidad: 1 },
      ],
    });
    const pagado = await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(pagado.ok && pagado.pedido.estado).toBe("pagado");
    expect(pagos).toEqual([pedido.id]);

    await despacharPedido(deps, pedido.id, "AND123", NOAH);
    expect(pagos).toEqual([pedido.id]);
    expect(avisos.at(-1)).toBe("pedido_despachado:AND123");
    // Despachar dos veces no cambia nada ni repite el email.
    expect(await despacharPedido(deps, pedido.id, "AND999", NOAH)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
    expect(avisos.filter((a) => a.startsWith("pedido_despachado"))).toHaveLength(1);
  });

  it("un pedido solo digital no se despacha: queda entregado al pagarse", async () => {
    const pedido = await pedidoCreado({
      direccion: null,
      items: [{ productoId: "sticker", formato: "digital", cantidad: 1 }],
    });
    await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(await despacharPedido(deps, pedido.id, "AND123", NOAH)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
  });

  it("no despacha un pedido pagado sin productos físicos", async () => {
    const pedido = await pedidoPagado();
    repositorio.pedidos.set(pedido.id, {
      ...(await repositorio.obtenerPorId(pedido.id))!,
      items: [
        {
          productoId: "sticker",
          nombreProducto: "Sticker",
          formato: "digital",
          cantidad: 1,
          precioUnitario: 400,
        },
      ],
    });
    expect(await despacharPedido(deps, pedido.id, "AND123", NOAH)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
  });

  it("no despacha un pedido sin pagar", async () => {
    const pedido = await pedidoCreado();
    expect(await despacharPedido(deps, pedido.id, "AND123", NOAH)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
  });

  it("marcar entregado solo desde despachado", async () => {
    const pedido = await pedidoPagado();
    expect(await marcarEntregado(deps, pedido.id, NOAH)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
    await despacharPedido(deps, pedido.id, "AND123", NOAH);
    const r = await marcarEntregado(deps, pedido.id, NOAH);
    expect(r.ok && r.pedido.estado).toBe("entregado");
  });

  it("el entregado automático cuenta desde el despacho, no desde el pago", async () => {
    const pedido = await pedidoPagado();
    avanzar(20 * DIA);
    await despacharPedido(deps, pedido.id, "AND1", NOAH);
    avanzar(14 * DIA);
    expect(await entregarDespachadosAntiguos(deps)).toEqual({ entregados: 0 });
    avanzar(DIA + MINUTO);
    expect(await entregarDespachadosAntiguos(deps)).toEqual({ entregados: 1 });
  });

  it("los despachados hace más de 15 días se marcan entregados solos (cuenta desde el despacho)", async () => {
    const viejo = await pedidoPagado();
    await despacharPedido(deps, viejo.id, "AND1", NOAH);
    avanzar(10 * DIA);
    const nuevo = await pedidoPagado();
    await despacharPedido(deps, nuevo.id, "AND2", NOAH);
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
    await confirmarTransferencia(deps, tr.id, NOAH);
    expect(avisos.filter((a) => a.startsWith("pago_confirmado"))).toEqual([
      "pago_confirmado:pagado",
      "pago_confirmado:pagado",
    ]);
  });

  it("al rechazar el comprobante avisa que no se pudo confirmar el pago", async () => {
    const rechazado = await pedidoEnRevision();
    await rechazarTransferencia(deps, rechazado.id, "No llegó la plata", NOAH);
    expect(avisos.at(-1)).toBe("pago_no_confirmado:pendiente_pago");
  });

  it("al cancelar desde el panel avisa la cancelación", async () => {
    const cancelado = await pedidoCreado();
    await cancelarPedido(deps, cancelado.id, "Duplicado", NOAH);
    expect(avisos.at(-1)).toBe("pedido_cancelado:cancelado");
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
    await despacharPedido(deps, pedido.id, "AND123", NOAH);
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

describe("historial del pedido (auditoría)", () => {
  const historial = async (id: string) =>
    (await repositorio.historial(id)).map((e) => ({
      de: e.de,
      a: e.a,
      actor: e.actor.tipo === "admin" ? e.actor.email : e.actor.tipo,
      detalle: e.detalle,
    }));

  it("marcar un pago revisado le saca la marca y deja un evento con la nota, sin cambiar el estado", async () => {
    const pedido = await pedidoCreado();
    await repositorio.actualizar(pedido.id, "pendiente_pago", {
      requiereRevision: true,
      mercadoPagoPago: "pago-1",
    });
    const r = await marcarPagoRevisado(
      deps,
      pedido.id,
      "  Pagó de menos, le pedí la diferencia ",
      NOAH,
    );
    expect(r.ok && r.pedido).toMatchObject({ estado: "pendiente_pago", requiereRevision: false });
    expect((await historial(pedido.id)).at(-1)).toEqual({
      de: "pendiente_pago",
      a: "pendiente_pago",
      actor: "noah@example.com",
      detalle: "Pagó de menos, le pedí la diferencia",
    });
  });

  it("la nota es opcional y solo se marca revisado un pedido marcado", async () => {
    const pedido = await pedidoCreado();
    expect(await marcarPagoRevisado(deps, pedido.id, "", NOAH)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
    await repositorio.actualizar(pedido.id, "pendiente_pago", { requiereRevision: true });
    await marcarPagoRevisado(deps, pedido.id, "   ", NOAH);
    expect((await historial(pedido.id)).at(-1)?.detalle).toBeNull();
    expect(await marcarPagoRevisado(deps, "no-existe", "", NOAH)).toEqual({
      ok: false,
      error: "no_existe",
    });
  });

  it("registra cada cambio con quién lo hizo y cuándo", async () => {
    const pedido = await pedidoEnRevision();
    avanzar(HORA);
    await confirmarTransferencia(deps, pedido.id, NOAH);
    await despacharPedido(deps, pedido.id, "AND123", NOAH);
    expect(await historial(pedido.id)).toEqual([
      { de: null, a: "pendiente_pago", actor: "comprador", detalle: null },
      { de: "pendiente_pago", a: "en_revision", actor: "comprador", detalle: null },
      { de: "en_revision", a: "pagado", actor: "noah@example.com", detalle: null },
      { de: "pagado", a: "despachado", actor: "noah@example.com", detalle: "Andreani: AND123" },
    ]);
    const eventos = await repositorio.historial(pedido.id);
    expect(eventos[2].en).toEqual(ahora);
  });

  it("guarda el motivo del rechazo y el comprobante rechazado", async () => {
    const rechazado = await pedidoEnRevision();
    await rechazarTransferencia(deps, rechazado.id, "El monto no coincide", NOAH);
    expect((await historial(rechazado.id)).at(-1)).toEqual({
      de: "en_revision",
      a: "pendiente_pago",
      actor: "noah@example.com",
      detalle: "El monto no coincide",
    });
    expect((await repositorio.historial(rechazado.id)).at(-1)?.comprobanteRuta).toBe(
      "comprobantes/1.pdf",
    );
  });

  it("Mercado Pago y el cron quedan como autores de sus cambios", async () => {
    const pagado = await pedidoCreado();
    await registrarPagoAprobado(deps, pagado.id, "pago-1");
    const vencido = await pedidoCreado();
    avanzar(31 * MINUTO);
    await vencerReservas(deps);
    expect((await historial(pagado.id)).at(-1)?.actor).toBe("mercadopago");
    expect((await historial(vencido.id)).at(-1)).toMatchObject({
      actor: "sistema",
      a: "cancelado",
    });
  });

  it("una operación rechazada no deja rastro", async () => {
    const pedido = await pedidoCreado();
    await despacharPedido(deps, pedido.id, "AND1", NOAH);
    expect(await historial(pedido.id)).toHaveLength(1);
  });
});

describe("avisos a Noah", () => {
  let avisos: string[];
  beforeEach(() => {
    avisos = [];
    deps.avisarNoah = async (p, tipo) => void avisos.push(`${tipo}:${p.id}`);
  });

  it("al crear un pedido, avisa por si dejó algún producto en stock bajo", async () => {
    const pedido = await pedidoCreado();
    expect(avisos).toEqual([`aviso_stock_bajo:${pedido.id}`]);
  });

  it("cuando entra un pago, aprobado o transferencia confirmada", async () => {
    const mp = await pedidoCreado();
    await registrarPagoAprobado(deps, mp.id, "pago-1");
    const transferencia = await pedidoEnRevision();
    await confirmarTransferencia(deps, transferencia.id, NOAH);
    expect(avisos.filter((a) => a.startsWith("aviso_pedido_pagado"))).toEqual([
      `aviso_pedido_pagado:${mp.id}`,
      `aviso_pedido_pagado:${transferencia.id}`,
    ]);
  });

  it("cuando un comprador sube el comprobante", async () => {
    const pedido = await pedidoEnRevision();
    expect(avisos).toContain(`aviso_comprobante:${pedido.id}`);
  });

  it("cuando un pago tardío queda para revisar", async () => {
    const pedido = await pedidoCreado({
      items: [{ productoId: "pin", formato: "fisico", cantidad: 1 }],
    });
    avanzar(31 * MINUTO);
    await vencerReservas(deps);
    repositorio.stock.set("pin", 0);
    await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(avisos).toContain(`aviso_pago_revisar:${pedido.id}`);
    expect(avisos).not.toContain(`aviso_pedido_pagado:${pedido.id}`);
  });

  it("si el aviso falla, el pedido sigue igual", async () => {
    deps.avisarNoah = async () => {
      throw new Error("caído");
    };
    const pedido = await pedidoCreado();
    const r = await registrarPagoAprobado(deps, pedido.id, "pago-1");
    expect(r.ok && r.pedido.estado).toBe("pagado");
  });
});
