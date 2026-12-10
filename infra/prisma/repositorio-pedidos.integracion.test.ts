import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { crearPedido, vencerReservas, type DependenciasPedidos } from "@/core/pedidos/casos-de-uso";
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
      data: { nombre: "Tucumán", provincias: ["Tucumán"], precio: 2500 },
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
          costo: 2500,
          nombreZona: "Tucumán",
          plazoEstimado: "",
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
      medioPago: "mercadopago",
    });
    expect(r.ok && r.pedido.total).toBe(2 * 1000 + 400 + 2500);
    expect(r.ok && r.pedido.zonaEnvioId).toBe(zona);
    expect(await stockDe(sticker)).toBe(3);

    ahora = new Date(ahora.getTime() + 31 * 60 * 1000);
    expect(await vencerReservas(deps)).toEqual({ cancelados: 1 });
    expect(await stockDe(sticker)).toBe(5);
  });
});
