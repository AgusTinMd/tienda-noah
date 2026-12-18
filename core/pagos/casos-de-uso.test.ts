import { SISTEMA, type Actor } from "../pedidos/tipos";

const NOAH_ADMIN: Actor = { tipo: "admin", usuarioId: "u1", email: "noah@example.com" };
import { beforeEach, describe, expect, it } from "vitest";
import { productoDePrueba } from "../catalogo/pruebas/fabricas";
import { RepositorioCatalogoEnMemoria } from "../catalogo/pruebas/repositorio-en-memoria";
import {
  cancelarPedido,
  crearPedido,
  marcarPagoRevisado,
  type DatosPedido,
  type DependenciasPedidos,
} from "../pedidos/casos-de-uso";
import { RepositorioPedidosEnMemoria } from "../pedidos/pruebas/repositorio-en-memoria";
import { PLAZOS } from "../pedidos/reglas";
import type { Pedido } from "../pedidos/tipos";
import { iniciarPagoMercadoPago, procesarNotificacionPago } from "./casos-de-uso";
import type { PagoInformado, PasarelaMercadoPago, SolicitudCobro } from "./puertos";

const MINUTO = 60 * 1000;

let ahora: Date;
let repositorio: RepositorioPedidosEnMemoria;
let pedidos: DependenciasPedidos;
let pasarela: PasarelaFalsa;

class PasarelaFalsa implements PasarelaMercadoPago {
  cobros: SolicitudCobro[] = [];
  pagos = new Map<string, PagoInformado>();
  async crearCobro(cobro: SolicitudCobro) {
    this.cobros.push(cobro);
    // Cada order es distinta, como en Mercado Pago: dos cobros del mismo pedido no comparten link.
    return { urlPago: `https://mp.test/checkout/${cobro.referenciaExterna}/${this.cobros.length}` };
  }
  async consultarCobro(id: string) {
    return this.pagos.get(id) ?? null;
  }
}

beforeEach(() => {
  ahora = new Date("2026-12-10T12:00:00-03:00");
  const catalogo = new RepositorioCatalogoEnMemoria([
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
  pedidos = {
    repositorio,
    reloj: { ahora: () => ahora },
    catalogo: {
      repositorio: catalogo,
      reloj: { ahora: () => ahora },
      configuracion: { diaCorteMailClub: async () => 20 },
    },
    cotizador: {
      cotizar: async () => ({
        zonaEnvioId: "zona-tuc",
        nombreZona: "Tucumán",
        opciones: [{ empresa: "andreani", costo: 2500, plazoEstimado: "" }],
      }),
    },
    tokens: { token: () => `token-${++token}` },
  };
  pasarela = new PasarelaFalsa();
});

const deps = () => ({ pedidos, pasarela });

function datos(cambios: Partial<DatosPedido> = {}): DatosPedido {
  return {
    usuarioId: null,
    comprador: { email: "ana@example.com", nombre: "Ana", telefono: null },
    direccion: {
      calle: "San Martín 100",
      ciudad: "San Miguel de Tucumán",
      provincia: "Tucumán",
      codigoPostal: "4000",
    },
    items: [
      { productoId: "sticker", formato: "fisico", cantidad: 2 },
      { productoId: "pin", formato: "fisico", cantidad: 1 },
    ],
    empresaEnvio: "andreani",
    medioPago: "mercadopago",
    ...cambios,
  };
}

async function pedidoNuevo(cambios: Partial<DatosPedido> = {}): Promise<Pedido> {
  const r = await crearPedido(pedidos, datos(cambios));
  if (!r.ok) throw new Error(`No se creó el pedido: ${r.error}`);
  return r.pedido;
}

function pagoInformado(pedido: Pedido, cambios: Partial<PagoInformado> = {}): PagoInformado {
  return {
    id: "pago-1",
    estado: "aprobado",
    referenciaExterna: pedido.id,
    monto: pedido.total,
    moneda: "ARS",
    ...cambios,
  };
}

describe("iniciarPagoMercadoPago", () => {
  it("arma el cobro con los ítems, el envío, el comprador y el vencimiento de la reserva", async () => {
    const pedido = await pedidoNuevo();

    const r = await iniciarPagoMercadoPago(deps(), pedido.id);

    expect(r).toEqual({ ok: true, urlPago: `https://mp.test/checkout/${pedido.id}/1` });
    expect(pasarela.cobros).toEqual([
      {
        referenciaExterna: pedido.id,
        tokenSeguimiento: pedido.tokenSeguimiento,
        numero: pedido.numero,
        items: [
          { id: "sticker-fisico", titulo: "Sticker", cantidad: 2, precioUnitario: 1000 },
          { id: "pin-fisico", titulo: "Pin", cantidad: 1, precioUnitario: 3000 },
          { id: "envio", titulo: "Envío", cantidad: 1, precioUnitario: 2500 },
        ],
        comprador: { email: "ana@example.com", nombre: "Ana" },
        venceEn: new Date(ahora.getTime() + PLAZOS.reservaMercadoPagoMs),
      },
    ]);
  });

  it("la suma del cobro es el total del pedido", async () => {
    const pedido = await pedidoNuevo();
    await iniciarPagoMercadoPago(deps(), pedido.id);
    const suma = pasarela.cobros[0].items.reduce(
      (total, i) => total + i.precioUnitario * i.cantidad,
      0,
    );
    expect(suma).toBe(pedido.total);
  });

  it("sin ítems físicos no agrega envío", async () => {
    const pedido = await pedidoNuevo({
      direccion: null,
      items: [{ productoId: "sticker", formato: "digital", cantidad: 1 }],
    });
    await iniciarPagoMercadoPago(deps(), pedido.id);
    expect(pasarela.cobros[0].items).toEqual([
      { id: "sticker-digital", titulo: "Sticker (digital)", cantidad: 1, precioUnitario: 400 },
    ]);
  });

  it("no inicia el pago de una transferencia", async () => {
    const pedido = await pedidoNuevo({ medioPago: "transferencia" });
    expect(await iniciarPagoMercadoPago(deps(), pedido.id)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
    expect(pasarela.cobros).toEqual([]);
  });

  it("no inicia el pago de un pedido cancelado o con la reserva vencida", async () => {
    const cancelado = await pedidoNuevo({
      items: [{ productoId: "sticker", formato: "fisico", cantidad: 1 }],
    });
    await cancelarPedido(pedidos, cancelado.id, "a mano", SISTEMA);
    expect(await iniciarPagoMercadoPago(deps(), cancelado.id)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });

    const vencido = await pedidoNuevo({
      items: [{ productoId: "sticker", formato: "fisico", cantidad: 1 }],
    });
    ahora = new Date(ahora.getTime() + PLAZOS.reservaMercadoPagoMs);
    expect(await iniciarPagoMercadoPago(deps(), vencido.id)).toEqual({
      ok: false,
      error: "vencido",
    });
  });

  it("avisa si el pedido no existe", async () => {
    expect(await iniciarPagoMercadoPago(deps(), "nada")).toEqual({
      ok: false,
      error: "no_existe",
    });
  });
});

describe("doble clic en Pagar", () => {
  it("reusa la order mientras la reserva sigue viva: un solo cobro y el mismo link", async () => {
    const pedido = await pedidoNuevo();

    const primero = await iniciarPagoMercadoPago(deps(), pedido.id);
    ahora = new Date(ahora.getTime() + 5 * MINUTO);
    const segundo = await iniciarPagoMercadoPago(deps(), pedido.id);

    expect(pasarela.cobros).toHaveLength(1);
    expect(primero).toEqual({ ok: true, urlPago: expect.any(String) });
    expect(segundo).toEqual(primero);
    expect((await repositorio.obtenerPorId(pedido.id))?.mercadoPagoPreferencia).toBe(
      primero.ok && primero.urlPago,
    );
  });

  it("con dos clics al mismo tiempo, los dos reciben el mismo link", async () => {
    const pedido = await pedidoNuevo();

    const [a, b] = await Promise.all([
      iniciarPagoMercadoPago(deps(), pedido.id),
      iniciarPagoMercadoPago(deps(), pedido.id),
    ]);

    expect(a.ok && b.ok).toBe(true);
    expect(a).toEqual(b);
  });

  it("vencida la reserva no devuelve el link guardado", async () => {
    const pedido = await pedidoNuevo();
    await iniciarPagoMercadoPago(deps(), pedido.id);
    ahora = new Date(ahora.getTime() + PLAZOS.reservaMercadoPagoMs);

    expect(await iniciarPagoMercadoPago(deps(), pedido.id)).toEqual({
      ok: false,
      error: "vencido",
    });
  });
});

describe("dos pagos aprobados del mismo pedido", () => {
  let avisos: string[];
  let emails: string[];

  beforeEach(() => {
    avisos = [];
    emails = [];
    pedidos.avisarNoah = async (p, tipo) => void avisos.push(tipo);
    pedidos.avisar = async (p, tipo) => void emails.push(tipo);
  });

  async function pagadoDosVeces(montoSegundo?: number) {
    const pedido = await pedidoNuevo();
    pasarela.pagos.set("pago-1", pagoInformado(pedido));
    pasarela.pagos.set(
      "pago-2",
      pagoInformado(pedido, { id: "pago-2", monto: montoSegundo ?? pedido.total }),
    );
    await procesarNotificacionPago(deps(), "pago-1");
    avisos.length = 0;
    emails.length = 0;
    return pedido;
  }

  it("el segundo queda registrado sin cambiar el estado y se avisa a Noah para devolverlo", async () => {
    const pedido = await pagadoDosVeces();

    const r = await procesarNotificacionPago(deps(), "pago-2");

    expect(r).toEqual({ resultado: "pago_duplicado", pedidoId: pedido.id });
    const guardado = await repositorio.obtenerPorId(pedido.id);
    expect(guardado?.estado).toBe("pagado");
    expect(guardado?.mercadoPagoPago).toBe("pago-2");
    expect(guardado?.requiereRevision).toBe(true);
    expect(avisos).toEqual(["aviso_pago_revisar"]);
    // Al comprador no se le vuelve a confirmar el pago.
    expect(emails).toEqual([]);
    const ultimo = (await repositorio.historial(pedido.id)).at(-1);
    expect(ultimo).toMatchObject({ de: "pagado", a: "pagado" });
    expect(ultimo?.detalle).toContain("pago-1");
    expect(ultimo?.detalle).toContain("pago-2");
  });

  it("aunque el segundo sea por otro monto, es un cobro de más del pedido ya pagado", async () => {
    const pedido = await pagadoDosVeces(500);

    expect(await procesarNotificacionPago(deps(), "pago-2")).toEqual({
      resultado: "pago_duplicado",
      pedidoId: pedido.id,
    });
    expect((await repositorio.obtenerPorId(pedido.id))?.estado).toBe("pagado");
  });

  it("las notificaciones repetidas de cualquiera de los dos no vuelven a avisar", async () => {
    const pedido = await pagadoDosVeces();
    await procesarNotificacionPago(deps(), "pago-2");
    await marcarPagoRevisado(pedidos, pedido.id, "devuelto", NOAH_ADMIN);
    avisos.length = 0;

    await procesarNotificacionPago(deps(), "pago-1");
    await procesarNotificacionPago(deps(), "pago-2");

    expect(avisos).toEqual([]);
    const guardado = await repositorio.obtenerPorId(pedido.id);
    expect(guardado?.mercadoPagoPago).toBe("pago-2");
    expect(guardado?.requiereRevision).toBe(false);
  });
});

describe("procesarNotificacionPago", () => {
  it("con el pago aprobado por el total, el pedido pasa a pagado", async () => {
    const pedido = await pedidoNuevo();
    pasarela.pagos.set("pago-1", pagoInformado(pedido));

    const r = await procesarNotificacionPago(deps(), "pago-1");

    expect(r).toEqual({ resultado: "aprobado", pedidoId: pedido.id });
    const guardado = await repositorio.obtenerPorId(pedido.id);
    expect(guardado?.estado).toBe("pagado");
    expect(guardado?.mercadoPagoPago).toBe("pago-1");
  });

  it("es idempotente: la misma notificación dos veces deja el pedido igual", async () => {
    const pedido = await pedidoNuevo();
    pasarela.pagos.set("pago-1", pagoInformado(pedido));

    await procesarNotificacionPago(deps(), "pago-1");
    const r = await procesarNotificacionPago(deps(), "pago-1");

    expect(r).toEqual({ resultado: "aprobado", pedidoId: pedido.id });
    expect((await repositorio.obtenerPorId(pedido.id))?.estado).toBe("pagado");
  });

  it("si el pago aprobado llega tarde, reactiva el pedido cancelado (caso de uso de pedidos)", async () => {
    const pedido = await pedidoNuevo({
      items: [{ productoId: "sticker", formato: "fisico", cantidad: 1 }],
    });
    await cancelarPedido(pedidos, pedido.id, "vencido", SISTEMA);
    pasarela.pagos.set("pago-1", pagoInformado(pedido));

    await procesarNotificacionPago(deps(), "pago-1");

    expect((await repositorio.obtenerPorId(pedido.id))?.estado).toBe("pagado");
  });

  it.each(["pendiente", "rechazado", "devuelto"] as const)(
    "un pago %s no cambia el pedido",
    async (estado) => {
      const pedido = await pedidoNuevo();
      pasarela.pagos.set("pago-1", pagoInformado(pedido, { estado }));

      const r = await procesarNotificacionPago(deps(), "pago-1");

      expect(r).toEqual({ resultado: "ignorado", estado });
      expect(await repositorio.obtenerPorId(pedido.id)).toEqual(pedido);
    },
  );

  it("si el monto no coincide, no lo da por pagado y lo marca para que Noah lo revise", async () => {
    const pedido = await pedidoNuevo();
    pasarela.pagos.set("pago-1", pagoInformado(pedido, { monto: pedido.total - 100 }));

    const r = await procesarNotificacionPago(deps(), "pago-1");

    expect(r).toEqual({ resultado: "monto_distinto", pedidoId: pedido.id });
    const guardado = await repositorio.obtenerPorId(pedido.id);
    expect(guardado?.estado).toBe("pendiente_pago");
    expect(guardado?.requiereRevision).toBe(true);
    expect(guardado?.mercadoPagoPago).toBe("pago-1");
  });

  it("al marcarlo para revisar le avisa a Noah", async () => {
    const avisos: string[] = [];
    pedidos.avisarNoah = async (p, tipo) => void avisos.push(`${tipo}:${p.id}`);
    const pedido = await pedidoNuevo();
    avisos.length = 0;
    pasarela.pagos.set("pago-1", pagoInformado(pedido, { monto: pedido.total - 100 }));
    await procesarNotificacionPago(deps(), "pago-1");
    expect(avisos).toEqual([`aviso_pago_revisar:${pedido.id}`]);
  });

  it("una vez revisado por Noah, el mismo pago repetido no lo vuelve a marcar", async () => {
    const pedido = await pedidoNuevo();
    pasarela.pagos.set("pago-1", pagoInformado(pedido, { monto: pedido.total - 100 }));
    await procesarNotificacionPago(deps(), "pago-1");
    await marcarPagoRevisado(pedidos, pedido.id, "", NOAH_ADMIN);
    expect(await procesarNotificacionPago(deps(), "pago-1")).toEqual({
      resultado: "monto_distinto",
      pedidoId: pedido.id,
    });
    expect((await repositorio.obtenerPorId(pedido.id))?.requiereRevision).toBe(false);
  });

  it("si la moneda no es pesos, tampoco", async () => {
    const pedido = await pedidoNuevo();
    pasarela.pagos.set("pago-1", pagoInformado(pedido, { moneda: "USD" }));
    expect(await procesarNotificacionPago(deps(), "pago-1")).toEqual({
      resultado: "monto_distinto",
      pedidoId: pedido.id,
    });
  });

  it("ignora pagos que no existen, sin referencia o de pedidos desconocidos", async () => {
    expect(await procesarNotificacionPago(deps(), "nada")).toEqual({
      resultado: "pago_inexistente",
    });

    const pedido = await pedidoNuevo();
    pasarela.pagos.set("sin-ref", pagoInformado(pedido, { referenciaExterna: null }));
    expect(await procesarNotificacionPago(deps(), "sin-ref")).toEqual({
      resultado: "sin_pedido",
    });

    pasarela.pagos.set("otro", pagoInformado(pedido, { referenciaExterna: "otro-pedido" }));
    expect(await procesarNotificacionPago(deps(), "otro")).toEqual({ resultado: "sin_pedido" });
  });

  it("pide reintentar si otro proceso cambió el pedido al mismo tiempo", async () => {
    const pedido = await pedidoNuevo();
    pasarela.pagos.set("pago-1", pagoInformado(pedido));
    const actualizar = repositorio.actualizar.bind(repositorio);
    repositorio.actualizar = async () => ({ ok: false, motivo: "conflicto" });

    expect(await procesarNotificacionPago(deps(), "pago-1")).toEqual({ resultado: "reintentar" });

    repositorio.actualizar = actualizar;
    expect(await procesarNotificacionPago(deps(), "pago-1")).toEqual({
      resultado: "aprobado",
      pedidoId: pedido.id,
    });
  });
});

describe("vencimiento del cobro", () => {
  it("vence junto con la reserva de 30 minutos", async () => {
    const pedido = await pedidoNuevo();
    ahora = new Date(ahora.getTime() + 10 * MINUTO);
    await iniciarPagoMercadoPago(deps(), pedido.id);
    expect(pasarela.cobros[0].venceEn).toEqual(pedido.venceEn);
  });
});
