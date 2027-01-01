import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { crearPedido, registrarPagoAprobado } from "@/core/pedidos/casos-de-uso";
import type { EmailSaliente } from "@/core/emails/tipos";
import { crearDependencias } from "./dependencias";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./prisma/pruebas/base-de-pruebas";

const db = clienteDePruebas();
// Los links de los emails necesitan la URL pública; en los tests, una de prueba.
process.env.URL_PUBLICA ||= "http://localhost:3000";
afterAll(() => db.$disconnect());

let enviados: EmailSaliente[];
let sticker: string;
const deps = () =>
  crearDependencias(db, { enviador: { enviar: async (e) => (enviados.push(e), { ok: true }) } });

const direccion = { calle: "A 1", ciudad: "SMT", provincia: "Tucumán", codigoPostal: "4000" };
const datosPedido = (cantidad = 1) => ({
  usuarioId: null,
  comprador: { email: "ana@example.com", nombre: "Ana", telefono: null },
  direccion,
  items: [{ productoId: sticker, formato: "fisico" as const, cantidad }],
  empresaEnvio: "andreani" as const,
  medioPago: "mercadopago" as const,
});

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  enviados = [];
  const p = await db.producto.create({
    data: {
      slug: "sticker",
      nombre: "Sticker",
      formatoFisico: { create: { precio: 1000, stock: 100 } },
    },
  });
  sticker = p.id;
  await db.zonaEnvio.create({
    data: {
      nombre: "Tucumán",
      provincias: ["Tucumán"],
      precio: 1900,
      tarifas: { create: [{ empresa: "andreani", precio: 1900 }] },
    },
  });
});

describe("avisos a Noah por email (dependencias de la app)", () => {
  it("con email de avisos cargado: un aviso por pedido pagado, por la cola y sin repetir", async () => {
    await db.configTienda.create({ data: { id: 1, emailAvisos: "noah@example.com" } });
    const { pedidos } = deps();
    const creado = await crearPedido(pedidos, datosPedido());
    if (!creado.ok) throw new Error(JSON.stringify(creado));
    await registrarPagoAprobado(pedidos, creado.pedido.id, "pago-1");
    await registrarPagoAprobado(pedidos, creado.pedido.id, "pago-1");

    const aNoah = enviados.filter((e) => e.para === "noah@example.com");
    expect(aNoah).toHaveLength(1);
    expect(aNoah[0].asunto).toContain("Pedido pagado");
    expect(aNoah[0].texto).toContain(`/panel/pedidos/${creado.pedido.id}`);
    const fila = await db.emailPedido.findFirst({ where: { tipo: "aviso_pedido_pagado" } });
    expect(fila).toMatchObject({ pedidoId: creado.pedido.id, estado: "enviado" });
  });

  it("sin email de avisos cargado no encola nada", async () => {
    const { pedidos } = deps();
    const creado = await crearPedido(pedidos, datosPedido());
    if (!creado.ok) throw new Error();
    await registrarPagoAprobado(pedidos, creado.pedido.id, "pago-1");
    expect(enviados.some((e) => e.para === "noah@example.com")).toBe(false);
    const avisos = [
      "aviso_pedido_pagado",
      "aviso_comprobante",
      "aviso_pago_revisar",
      "aviso_stock_bajo",
    ] as const;
    expect(await db.emailPedido.count({ where: { tipo: { in: [...avisos] } } })).toBe(0);
  });

  it("avisa el stock bajo solo cuando el pedido cruza el umbral", async () => {
    await db.configTienda.create({
      data: { id: 1, emailAvisos: "noah@example.com", umbralStockBajo: 3 },
    });
    await db.formatoFisico.update({ where: { productoId: sticker }, data: { stock: 4 } });
    const { pedidos } = deps();
    // 4 → 2: cruza el umbral (3).
    expect((await crearPedido(pedidos, datosPedido(2))).ok).toBe(true);
    // 2 → 1: ya estaba bajo, no avisa de nuevo.
    expect((await crearPedido(pedidos, datosPedido(1))).ok).toBe(true);
    const avisos = enviados.filter((e) => e.asunto.startsWith("Stock bajo"));
    expect(avisos).toHaveLength(1);
    expect(avisos[0].texto).toContain("Sticker: quedan 2");
  });
});
