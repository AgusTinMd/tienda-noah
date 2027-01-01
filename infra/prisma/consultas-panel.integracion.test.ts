import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { NuevoPedido } from "@/core/pedidos/tipos";
import type { ConsultaPedidos } from "@/core/pedidos/panel";
import { ConsultasPanelPrisma } from "./consultas-panel";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { RepositorioPedidosPrisma } from "./repositorio-pedidos";

const db = clienteDePruebas();
const consultas = new ConsultasPanelPrisma(db);
const repositorio = new RepositorioPedidosPrisma(db);
afterAll(() => db.$disconnect());

const AHORA = new Date("2026-12-10T15:00:00Z");
const HORA = 3600_000;
const en = (horas: number) => new Date(AHORA.getTime() + horas * HORA);
let tokens = 0;

function nuevo(datos: Partial<NuevoPedido> = {}): NuevoPedido {
  return {
    usuarioId: null,
    comprador: { email: "ana@example.com", nombre: "Ana López", telefono: null },
    direccion: null,
    items: [],
    subtotal: 1000,
    costoEnvio: 0,
    total: 1000,
    zonaEnvioId: null,
    empresaEnvio: null,
    medioPago: "transferencia",
    estado: "pendiente_pago",
    venceEn: en(48),
    tokenSeguimiento: `t-${++tokens}`,
    creadoEn: AHORA,
    ...datos,
  };
}

async function crear(datos: Partial<NuevoPedido> = {}, extra: Record<string, unknown> = {}) {
  const r = await repositorio.crear(nuevo(datos), []);
  if (!r.ok) throw new Error("no se creó");
  if (Object.keys(extra).length)
    await db.pedido.update({ where: { id: r.pedido.id }, data: extra });
  return r.pedido;
}

const base: ConsultaPedidos = {
  estado: null,
  soloRevision: false,
  numero: null,
  texto: null,
  desde: 0,
  cantidad: 20,
};

beforeEach(() => vaciarEsquemaDePruebas(db));

describe("ConsultasPanelPrisma.listar", () => {
  it("lista los más nuevos primero, con el total y la página pedida", async () => {
    for (let i = 0; i < 5; i++) await crear({ creadoEn: en(i) });
    const r = await consultas.listar({ ...base, desde: 1, cantidad: 2 });
    expect(r.total).toBe(5);
    expect(r.pedidos.map((p) => p.numero)).toEqual([4, 3]);
  });

  it("filtra por estado, por revisión, por número y por email o nombre", async () => {
    const ana = await crear();
    const beto = await crear(
      { comprador: { email: "beto@example.com", nombre: "Beto", telefono: null } },
      { estado: "en_revision", venceEn: null },
    );
    await crear(
      { comprador: { email: "caro@example.com", nombre: "Carolina Ana", telefono: null } },
      {
        requiereRevision: true,
      },
    );
    const numeros = async (c: Partial<ConsultaPedidos>) =>
      (await consultas.listar({ ...base, ...c })).pedidos.map((p) => p.numero).sort();
    expect(await numeros({ estado: "en_revision" })).toEqual([beto.numero]);
    expect(await numeros({ soloRevision: true })).toEqual([3]);
    expect(await numeros({ numero: ana.numero })).toEqual([ana.numero]);
    expect(await numeros({ texto: "BETO@" })).toEqual([beto.numero]);
    expect(await numeros({ texto: "ana" })).toEqual([1, 3]);
  });
});

describe("ConsultasPanelPrisma.contar", () => {
  it("cuenta comprobantes por revisar, pagados por despachar, transferencias por vencer y revisiones", async () => {
    await crear({}, { estado: "en_revision", venceEn: null });
    await crear({}, { estado: "pagado", venceEn: null });
    await crear(
      {},
      { estado: "pagado", venceEn: null, requiereRevision: true, mercadoPagoPago: "mp-1" },
    );
    await crear({ venceEn: en(5) }); // vence en 5 h
    await crear({ venceEn: en(30) }); // fuera de las 24 h
    await crear({ venceEn: en(-1) }); // ya vencido (lo cancela el cron)
    await crear({ medioPago: "mercadopago", venceEn: en(0.4) });
    expect(await consultas.contar(AHORA, en(24))).toEqual({
      comprobantesPorRevisar: 1,
      paraDespachar: 2,
      transferenciasPorVencer: 1,
      pagosParaRevisar: 1,
    });
  });
});

describe("ConsultasPanelPrisma.stockBajo", () => {
  it("el umbral sale de ConfigTienda, con 3 por defecto", async () => {
    expect(await consultas.umbralStockBajo()).toBe(3);
    await db.configTienda.create({ data: { id: 1, umbralStockBajo: 5 } });
    expect(await consultas.umbralStockBajo()).toBe(5);
  });

  it("trae los físicos visibles con stock limitado bajo el umbral, de menor a mayor", async () => {
    const producto = (slug: string, stock: number | null, visible = true) =>
      db.producto.create({
        data: { slug, nombre: slug, visible, formatoFisico: { create: { precio: 1, stock } } },
      });
    await producto("agotado", 0);
    await producto("tres", 3);
    await producto("cuatro", 4);
    await producto("ilimitado", null);
    await producto("oculto", 1, false);
    const r = await consultas.stockBajo(3);
    expect(r.map((p) => [p.slug, p.stock])).toEqual([
      ["agotado", 0],
      ["tres", 3],
    ]);
  });
});

describe("ConsultasPanelPrisma.emailsPerdidos", () => {
  it("trae solo los fallidos recientes, los más nuevos primero, con el número de pedido", async () => {
    const p = await crear();
    const email = (
      tipo: "pedido_recibido" | "pago_confirmado" | "pedido_cancelado",
      h: number,
    ) => ({
      pedidoId: p.id,
      tipo,
      creadoEn: en(h),
    });
    await db.emailPedido.createMany({
      data: [
        { ...email("pedido_recibido", -5), estado: "fallido" },
        { ...email("pago_confirmado", -2), estado: "fallido" },
        { ...email("pedido_cancelado", -1), estado: "pendiente", intentos: 2 },
        { ...email("pedido_recibido", -200), ronda: 1, estado: "fallido" },
      ],
    });
    const perdidos = await consultas.emailsPerdidos(en(-100), 10);
    expect(perdidos).toEqual([
      { ...email("pago_confirmado", -2), numeroPedido: p.numero },
      { ...email("pedido_recibido", -5), numeroPedido: p.numero },
    ]);
    expect(await consultas.emailsPerdidos(en(-100), 1)).toHaveLength(1);
  });
});
