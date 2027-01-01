import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  confirmarTransferencia,
  crearPedido,
  marcarPagoRevisado,
  rechazarTransferencia,
  subirComprobante,
  vencerReservas,
  type DependenciasPedidos,
} from "@/core/pedidos/casos-de-uso";
import { crearDependencias } from "../dependencias";
import type { NuevoPedido } from "@/core/pedidos/tipos";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { ConfiguracionCatalogoPrisma, RepositorioCatalogoPrisma } from "./repositorio-catalogo";
import { RepositorioPedidosPrisma } from "./repositorio-pedidos";

const db = clienteDePruebas();
const repositorio = new RepositorioPedidosPrisma(db);

afterAll(() => db.$disconnect());

let sticker: string;
let pin: string;
let mailClub: string;
let zona: string;
let tokens = 0;

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  sticker = (
    await db.producto.create({
      data: {
        slug: "sticker",
        nombre: "Sticker",
        formatoFisico: { create: { precio: 1000, stock: 5 } },
        formatoDigital: {
          create: {
            precio: 400,
            archivos: { create: { nombre: "sticker.png", ruta: "digitales/sticker/s.png" } },
          },
        },
      },
    })
  ).id;
  pin = (
    await db.producto.create({
      data: { slug: "pin", nombre: "Pin", formatoFisico: { create: { precio: 3000, stock: 1 } } },
    })
  ).id;
  zona = (
    await db.zonaEnvio.create({
      data: {
        nombre: "Tucumán",
        provincias: ["Tucumán"],
        precio: 2500,
        tarifas: { create: [{ empresa: "andreani", precio: 2500 }] },
      },
    })
  ).id;
  mailClub = (
    await db.producto.create({
      data: {
        slug: "mail-club",
        nombre: "Mail club",
        tipo: "mail_club",
        formatoFisico: { create: { precio: 9000, stock: null } },
      },
    })
  ).id;
});

const stockDe = async (productoId: string) =>
  (await db.formatoFisico.findUniqueOrThrow({ where: { productoId } })).stock;

function nuevoPedido(items: NuevoPedido["items"], datos: Partial<NuevoPedido> = {}): NuevoPedido {
  const ahora = new Date("2026-12-10T15:00:00Z");
  return {
    usuarioId: null,
    comprador: { email: "ana@example.com", nombre: "Ana", telefono: null },
    direccion: {
      calle: "San Martín 100",
      ciudad: "San Miguel de Tucumán",
      provincia: "Tucumán",
      codigoPostal: "4000",
    },
    items,
    subtotal: 1000,
    costoEnvio: 0,
    total: 1000,
    zonaEnvioId: null,
    empresaEnvio: null,
    medioPago: "mercadopago",
    estado: "pendiente_pago",
    venceEn: new Date(ahora.getTime() + 30 * 60 * 1000),
    tokenSeguimiento: `token-${++tokens}`,
    creadoEn: ahora,
    ...datos,
  };
}

const item = (productoId: string, cantidad: number, formato: "fisico" | "digital" = "fisico") => ({
  productoId,
  nombreProducto: "x",
  formato,
  cantidad,
  precioUnitario: 1000,
});

describe("crear", () => {
  it("guarda el pedido con sus ítems y descuenta el stock", async () => {
    const r = await repositorio.crear(nuevoPedido([item(sticker, 2)]), [
      { productoId: sticker, cantidad: 2 },
    ]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.pedido.numero).toBe(1);
    expect(r.pedido.items).toEqual([item(sticker, 2)]);
    expect(r.pedido.direccion?.provincia).toBe("Tucumán");
    expect(await stockDe(sticker)).toBe(3);
    expect(await repositorio.obtenerPorToken(r.pedido.tokenSeguimiento)).toEqual(r.pedido);
  });

  it("si un producto no alcanza no guarda nada ni descuenta el resto", async () => {
    const r = await repositorio.crear(nuevoPedido([item(sticker, 1), item(pin, 2)]), [
      { productoId: sticker, cantidad: 1 },
      { productoId: pin, cantidad: 2 },
    ]);
    expect(r).toEqual({ ok: false, motivo: "sin_stock", productoIds: [pin] });
    expect(await stockDe(sticker)).toBe(5);
    expect(await stockDe(pin)).toBe(1);
    expect(await db.pedido.count()).toBe(0);
  });

  it("no toca un stock sin límite (mail club)", async () => {
    const r = await repositorio.crear(nuevoPedido([item(mailClub, 50)]), [
      { productoId: mailClub, cantidad: 50 },
    ]);
    expect(r.ok).toBe(true);
    expect(await stockDe(mailClub)).toBeNull();
  });

  it("no sobrevende: 8 compras simultáneas por la última unidad, solo una gana", async () => {
    const intentos = await Promise.all(
      Array.from({ length: 8 }, () =>
        repositorio.crear(nuevoPedido([item(pin, 1)]), [{ productoId: pin, cantidad: 1 }]),
      ),
    );
    expect(intentos.filter((r) => r.ok)).toHaveLength(1);
    expect(intentos.filter((r) => !r.ok && r.motivo === "sin_stock")).toHaveLength(7);
    expect(await stockDe(pin)).toBe(0);
    expect(await db.pedido.count()).toBe(1);
  });
});

describe("actualizar", () => {
  async function creado(datos: Partial<NuevoPedido> = {}) {
    const r = await repositorio.crear(nuevoPedido([item(sticker, 2)], datos), [
      { productoId: sticker, cantidad: 2 },
    ]);
    if (!r.ok) throw new Error("no se creó");
    return r.pedido;
  }

  it("aplica los cambios si el estado es el esperado y devuelve el stock", async () => {
    const pedido = await creado();
    const ahora = new Date();
    const r = await repositorio.actualizar(
      pedido.id,
      "pendiente_pago",
      { estado: "cancelado", canceladoEn: ahora, motivoCancelacion: "vencido", venceEn: null },
      { devolver: [{ productoId: sticker, cantidad: 2 }] },
    );
    expect(r.ok && r.pedido.estado).toBe("cancelado");
    expect(r.ok && r.pedido.canceladoEn).toEqual(ahora);
    expect(await stockDe(sticker)).toBe(5);
  });

  it("guarda la empresa como texto, como la versión anterior, y lee lo que esa versión escribió", async () => {
    const pedido = await creado({ estado: "pagado", venceEn: null });
    await repositorio.actualizar(pedido.id, "pagado", { empresaEnvio: "correo_argentino" });
    const fila = await db.pedido.findUniqueOrThrow({ where: { id: pedido.id } });
    expect(fila.empresaEnvio).toBe("Correo Argentino");

    for (const [texto, empresa] of [
      ["Andreani", "andreani"],
      [" correo argentino ", "correo_argentino"],
      ["OCA", "andreani"],
      [null, null],
    ] as const) {
      await db.pedido.update({ where: { id: pedido.id }, data: { empresaEnvio: texto } });
      expect((await repositorio.obtenerPorId(pedido.id))?.empresaEnvio).toBe(empresa);
    }
  });

  it("guarda el despacho con número y empresa de envío", async () => {
    const pedido = await creado({ estado: "pagado", venceEn: null });
    const ahora = new Date();
    const r = await repositorio.actualizar(pedido.id, "pagado", {
      estado: "despachado",
      numeroSeguimiento: "AND123",
      empresaEnvio: "correo_argentino",
      despachadoEn: ahora,
    });
    expect(r.ok).toBe(true);
    expect(await repositorio.obtenerPorId(pedido.id)).toMatchObject({
      estado: "despachado",
      numeroSeguimiento: "AND123",
      empresaEnvio: "correo_argentino",
      despachadoEn: ahora,
    });
  });

  it("devuelve conflicto y no toca nada si el estado cambió", async () => {
    const pedido = await creado();
    const r = await repositorio.actualizar(
      pedido.id,
      "en_revision",
      { estado: "pagado" },
      { devolver: [{ productoId: sticker, cantidad: 2 }] },
    );
    expect(r).toEqual({ ok: false, motivo: "conflicto" });
    expect((await repositorio.obtenerPorId(pedido.id))?.estado).toBe("pendiente_pago");
    expect(await stockDe(sticker)).toBe(3);
  });

  it("si al reservar no alcanza, deshace también el cambio de estado", async () => {
    const pedido = await creado({ estado: "cancelado" });
    await db.formatoFisico.update({ where: { productoId: sticker }, data: { stock: 1 } });
    const r = await repositorio.actualizar(
      pedido.id,
      "cancelado",
      { estado: "pagado" },
      { reservar: [{ productoId: sticker, cantidad: 2 }] },
    );
    expect(r).toEqual({ ok: false, motivo: "sin_stock", productoIds: [sticker] });
    expect((await repositorio.obtenerPorId(pedido.id))?.estado).toBe("cancelado");
    expect(await stockDe(sticker)).toBe(1);
  });

  it("dos transiciones simultáneas desde el mismo estado: solo una se aplica", async () => {
    const pedido = await creado();
    const [a, b] = await Promise.all([
      repositorio.actualizar(pedido.id, "pendiente_pago", { estado: "pagado" }),
      repositorio.actualizar(
        pedido.id,
        "pendiente_pago",
        { estado: "cancelado" },
        { devolver: [{ productoId: sticker, cantidad: 2 }] },
      ),
    ]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
    const final = await repositorio.obtenerPorId(pedido.id);
    expect(await stockDe(sticker)).toBe(final?.estado === "cancelado" ? 5 : 3);
  });
});

describe("reclamarRecordatorio", () => {
  it("lo reclama una sola vez aunque lleguen dos pedidos a la vez, y se puede liberar", async () => {
    const r = await repositorio.crear(
      nuevoPedido([item(sticker, 1, "digital")], { medioPago: "transferencia" }),
      [],
    );
    if (!r.ok) throw new Error("no se creó");
    const ahora = new Date();
    const reclamos = await Promise.all([
      repositorio.reclamarRecordatorio(r.pedido.id, ahora),
      repositorio.reclamarRecordatorio(r.pedido.id, ahora),
    ]);
    expect(reclamos.filter(Boolean)).toHaveLength(1);
    expect((await repositorio.obtenerPorId(r.pedido.id))?.recordatorioEnviadoEn).toEqual(ahora);

    expect(await repositorio.reclamarRecordatorio(r.pedido.id, null)).toBe(true);
    expect((await repositorio.obtenerPorId(r.pedido.id))?.recordatorioEnviadoEn).toBeNull();
  });

  it("no reclama un pedido que ya no está pendiente de pago", async () => {
    const r = await repositorio.crear(
      nuevoPedido([item(sticker, 1, "digital")], {
        medioPago: "transferencia",
        estado: "en_revision",
      }),
      [],
    );
    if (!r.ok) throw new Error("no se creó");
    expect(await repositorio.reclamarRecordatorio(r.pedido.id, new Date())).toBe(false);
  });
});

describe("guardarLinkPago", () => {
  it("con dos clics a la vez guarda un solo link y los dos leen ese", async () => {
    const r = await repositorio.crear(nuevoPedido([item(sticker, 1, "digital")]), []);
    if (!r.ok) throw new Error("no se creó");
    const [a, b] = await Promise.all([
      repositorio.guardarLinkPago(r.pedido.id, "https://mp.test/a"),
      repositorio.guardarLinkPago(r.pedido.id, "https://mp.test/b"),
    ]);
    expect(a).toBe(b);
    expect(["https://mp.test/a", "https://mp.test/b"]).toContain(a);
    expect((await repositorio.obtenerPorId(r.pedido.id))?.mercadoPagoPreferencia).toBe(a);
  });

  it("no guarda ni devuelve el link de un pedido que ya no está pendiente de pago", async () => {
    const r = await repositorio.crear(
      nuevoPedido([item(sticker, 1, "digital")], { estado: "cancelado" }),
      [],
    );
    if (!r.ok) throw new Error("no se creó");
    expect(await repositorio.guardarLinkPago(r.pedido.id, "https://mp.test/a")).toBeNull();
    expect((await repositorio.obtenerPorId(r.pedido.id))?.mercadoPagoPreferencia).toBeNull();
  });
});

describe("listados", () => {
  it("lista vencidos, transferencias para recordatorio y despachados viejos", async () => {
    const base = new Date("2026-12-10T15:00:00Z");
    const vencido = await repositorio.crear(
      nuevoPedido([item(sticker, 1, "digital")], { venceEn: new Date(base.getTime() - 1000) }),
      [],
    );
    const transferencia = await repositorio.crear(
      nuevoPedido([item(sticker, 1, "digital")], {
        medioPago: "transferencia",
        creadoEn: new Date(base.getTime() - 25 * 3600 * 1000),
        venceEn: new Date(base.getTime() + 3600 * 1000),
      }),
      [],
    );
    const despachado = await repositorio.crear(
      nuevoPedido([item(sticker, 1, "digital")], { estado: "despachado", venceEn: null }),
      [],
    );
    if (!vencido.ok || !transferencia.ok || !despachado.ok) throw new Error("no se crearon");
    await db.pedido.update({
      where: { id: despachado.pedido.id },
      data: { despachadoEn: new Date(base.getTime() - 16 * 24 * 3600 * 1000) },
    });

    expect((await repositorio.listarVencidos(base)).map((p) => p.id)).toEqual([vencido.pedido.id]);
    expect(
      (await repositorio.listarParaRecordatorio(new Date(base.getTime() - 24 * 3600 * 1000))).map(
        (p) => p.id,
      ),
    ).toEqual([transferencia.pedido.id]);
    expect(
      (
        await repositorio.listarDespachadosAntesDe(new Date(base.getTime() - 15 * 24 * 3600 * 1000))
      ).map((p) => p.id),
    ).toEqual([despachado.pedido.id]);
  });
});

describe("casos de uso de core sobre Prisma", () => {
  it("crea un pedido y al vencer devuelve el stock", async () => {
    let ahora = new Date("2026-12-10T12:00:00-03:00");
    const reloj = { ahora: () => ahora };
    const deps: DependenciasPedidos = {
      repositorio,
      reloj,
      tokens: { token: () => `token-${++tokens}` },
      cotizador: {
        cotizar: async () => ({
          zonaEnvioId: zona,
          nombreZona: "Tucumán",
          opciones: [{ empresa: "correo_argentino", costo: 2500, plazoEstimado: "" }],
        }),
      },
      catalogo: {
        repositorio: new RepositorioCatalogoPrisma(db),
        configuracion: new ConfiguracionCatalogoPrisma(db),
        reloj,
      },
    };
    const r = await crearPedido(deps, {
      usuarioId: null,
      comprador: { email: "ana@example.com", nombre: "Ana", telefono: null },
      direccion: {
        calle: "San Martín 100",
        ciudad: "San Miguel de Tucumán",
        provincia: "Tucumán",
        codigoPostal: "4000",
      },
      items: [
        { productoId: sticker, formato: "fisico", cantidad: 2 },
        { productoId: sticker, formato: "digital", cantidad: 1 },
      ],
      empresaEnvio: "correo_argentino",
      medioPago: "mercadopago",
    });
    expect(r.ok && r.pedido.total).toBe(2 * 1000 + 400 + 2500);
    expect(r.ok && r.pedido.zonaEnvioId).toBe(zona);
    expect(r.ok && r.pedido.empresaEnvio).toBe("correo_argentino");
    expect(await stockDe(sticker)).toBe(3);

    ahora = new Date(ahora.getTime() + 31 * 60 * 1000);
    expect(await vencerReservas(deps)).toEqual({ cancelados: 1 });
    expect(await stockDe(sticker)).toBe(5);
  });
});

describe("historial", () => {
  const EN = new Date("2026-12-10T15:00:00Z");
  const despues = (min: number) => new Date(EN.getTime() + min * 60_000);

  it("guarda la creación y cada cambio de estado con su autor, en la misma transacción", async () => {
    const noah = await db.user.create({ data: { email: "noah@example.com", name: "Noah" } });
    const admin = { tipo: "admin" as const, usuarioId: noah.id, email: "noah@example.com" };
    const r = await repositorio.crear(nuevoPedido([item(sticker, 1)]), [], {
      actor: { tipo: "comprador" },
      en: EN,
    });
    if (!r.ok) throw new Error("no se creó");
    const id = r.pedido.id;
    await repositorio.actualizar(id, "pendiente_pago", { estado: "cancelado" }, undefined, {
      actor: admin,
      en: despues(5),
      detalle: "Duplicado",
    });
    expect(await repositorio.historial(id)).toMatchObject([
      {
        de: null,
        a: "pendiente_pago",
        actor: { tipo: "comprador" },
        detalle: null,
        comprobanteRuta: null,
        en: EN,
      },
      {
        de: "pendiente_pago",
        a: "cancelado",
        actor: admin,
        detalle: "Duplicado",
        comprobanteRuta: null,
        en: despues(5),
      },
    ]);

    // Si se borra la cuenta de Noah, el evento queda con su email.
    await db.user.delete({ where: { id: noah.id } });
    expect((await repositorio.historial(id))[1].actor).toEqual({
      tipo: "admin",
      usuarioId: "",
      email: "noah@example.com",
    });
  });

  it("un conflicto o un cambio deshecho por falta de stock no dejan evento", async () => {
    const r = await repositorio.crear(nuevoPedido([item(pin, 1)]), [
      { productoId: pin, cantidad: 1 },
    ]);
    if (!r.ok) throw new Error("no se creó");
    const id = r.pedido.id;
    const registro = { actor: { tipo: "sistema" as const }, en: EN };
    await repositorio.actualizar(id, "en_revision", { estado: "pagado" }, undefined, registro);
    await repositorio.actualizar(
      id,
      "pendiente_pago",
      { estado: "pagado" },
      { reservar: [{ productoId: pin, cantidad: 5 }] },
      registro,
    );
    expect(await repositorio.historial(id)).toEqual([]);
    expect((await repositorio.obtenerPorId(id))?.estado).toBe("pendiente_pago");
  });

  it("guarda y lee la causa de la cancelación", async () => {
    const r = await repositorio.crear(nuevoPedido([item(sticker, 1)]), []);
    if (!r.ok) throw new Error("no se creó");
    const c = await repositorio.actualizar(r.pedido.id, "pendiente_pago", {
      estado: "cancelado",
      causaCancelacion: "panel",
      motivoCancelacion: "No llegó",
    });
    expect(c.ok && c.pedido.causaCancelacion).toBe("panel");
  });
});

describe("panel: confirmar y rechazar sobre Prisma", () => {
  const NOAH = { tipo: "admin" as const, usuarioId: "u-noah", email: "noah@example.com" };
  beforeEach(async () => {
    await db.user.create({ data: { id: "u-noah", email: "noah@example.com", rol: "admin" } });
  });

  async function enRevision(deps: DependenciasPedidos) {
    const r = await crearPedido(deps, {
      usuarioId: null,
      comprador: { email: "ana@example.com", nombre: "Ana", telefono: null },
      direccion: {
        calle: "San Martín 100",
        ciudad: "San Miguel de Tucumán",
        provincia: "Tucumán",
        codigoPostal: "4000",
      },
      items: [
        { productoId: sticker, formato: "fisico", cantidad: 2 },
        { productoId: sticker, formato: "digital", cantidad: 1 },
      ],
      empresaEnvio: "andreani",
      medioPago: "transferencia",
    });
    if (!r.ok) throw new Error(r.error);
    const c = await subirComprobante(deps, r.pedido.tokenSeguimiento, {
      ruta: "comprobantes/x.pdf",
      tipoMime: "application/pdf",
      tamanioBytes: 100,
    });
    if (!c.ok) throw new Error(c.error);
    return c.pedido;
  }

  const dependencias = () =>
    crearDependencias(db, { enviador: { enviar: async () => ({ ok: true }) } }).pedidos;

  it("rechazar vuelve a pendiente con el stock reservado, guarda el comprobante y avisa", async () => {
    const deps = dependencias();
    const pedido = await enRevision(deps);
    expect(await stockDe(sticker)).toBe(3);
    const r = await rechazarTransferencia(deps, pedido.id, "El monto no coincide", NOAH);
    expect(r.ok && r.pedido).toMatchObject({
      estado: "pendiente_pago",
      comprobanteRuta: null,
      motivoRechazo: "El monto no coincide",
      rechazosComprobante: 1,
    });
    expect(await stockDe(sticker)).toBe(3);
    expect((await repositorio.historial(pedido.id)).at(-1)).toMatchObject({
      de: "en_revision",
      a: "pendiente_pago",
      actor: NOAH,
      detalle: "El monto no coincide",
      comprobanteRuta: "comprobantes/x.pdf",
    });

    // Sube otro comprobante: es otra ronda, así que el email de comprobante sale de nuevo.
    const otro = await subirComprobante(deps, pedido.tokenSeguimiento, {
      ruta: "comprobantes/y.pdf",
      tipoMime: "application/pdf",
      tamanioBytes: 100,
    });
    expect(otro.ok && otro.pedido.estado).toBe("en_revision");
    const emails = await db.emailPedido.findMany({
      where: { pedidoId: pedido.id },
      orderBy: [{ tipo: "asc" }, { ronda: "asc" }],
    });
    expect(emails.map((e) => [e.tipo, e.ronda])).toEqual([
      ["pedido_recibido", 0],
      ["comprobante_recibido", 0],
      ["comprobante_recibido", 1],
      ["pago_no_confirmado", 1],
    ]);
  });

  it("marcar un pago revisado deja el evento sin cambio de estado y saca la marca", async () => {
    const deps = dependencias();
    const pedido = await enRevision(deps);
    await db.pedido.update({ where: { id: pedido.id }, data: { requiereRevision: true } });
    const r = await marcarPagoRevisado(deps, pedido.id, "Resuelto por MP", NOAH);
    expect(r.ok && r.pedido.requiereRevision).toBe(false);
    expect((await repositorio.historial(pedido.id)).at(-1)).toMatchObject({
      de: "en_revision",
      a: "en_revision",
      actor: NOAH,
      detalle: "Resuelto por MP",
    });
  });

  it("confirmar pasa a pagado, registra las descargas y encola el email de pago", async () => {
    const deps = dependencias();
    const pedido = await enRevision(deps);
    const r = await confirmarTransferencia(deps, pedido.id, NOAH);
    expect(r.ok && r.pedido.estado).toBe("pagado");
    expect(await db.descarga.count({ where: { pedidoId: pedido.id } })).toBe(1);
    expect(
      await db.emailPedido.count({ where: { pedidoId: pedido.id, tipo: "pago_confirmado" } }),
    ).toBe(1);
    expect((await repositorio.historial(pedido.id)).at(-1)).toMatchObject({
      de: "en_revision",
      a: "pagado",
      actor: NOAH,
    });
  });
});
