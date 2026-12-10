import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ColaEmailsPrisma } from "./cola-emails";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";

const db = clienteDePruebas();
const cola = new ColaEmailsPrisma(db);
afterAll(() => db.$disconnect());

const AHORA = new Date("2026-12-10T15:00:00Z");
const MINUTO = 60_000;
const antes = (min: number) => new Date(AHORA.getTime() - min * MINUTO);
let pedido: string;

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  pedido = (
    await db.pedido.create({
      data: {
        emailComprador: "ana@example.com",
        nombreComprador: "Ana",
        subtotal: 1,
        costoEnvio: 0,
        total: 1,
        medioPago: "transferencia",
        tokenSeguimiento: "tok",
      },
    })
  ).id;
});

describe("ColaEmailsPrisma", () => {
  it("encola una sola vez por pedido y tipo", async () => {
    await cola.encolar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA);
    await cola.encolar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA);
    await cola.encolar({ pedidoId: pedido, tipo: "pago_confirmado", ronda: 0 }, AHORA);
    expect(await db.emailPedido.count()).toBe(2);
  });

  it("solo un reclamo gana, aunque sean simultáneos", async () => {
    await cola.encolar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA);
    const reclamos = await Promise.all(
      Array.from({ length: 5 }, () =>
        cola.reclamar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA, antes(10)),
      ),
    );
    expect(reclamos.filter(Boolean)).toHaveLength(1);
  });

  it("un reclamo viejo se puede volver a tomar; uno reciente, no", async () => {
    await cola.encolar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA);
    await cola.reclamar(
      { pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 },
      antes(5),
      antes(30),
    );
    expect(
      await cola.reclamar(
        { pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 },
        AHORA,
        antes(10),
      ),
    ).toBeNull();
    expect(await cola.pendientes(antes(10), 10)).toEqual([]);
    expect(
      await cola.reclamar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA, antes(1)),
    ).not.toBeNull();
  });

  it("un fallo suma un intento y libera el reclamo; uno definitivo lo saca de la cola", async () => {
    await cola.encolar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA);
    const e = (await cola.reclamar(
      { pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 },
      AHORA,
      antes(10),
    ))!;
    await cola.marcarFallido(e.id, "500", false);
    expect(await cola.pendientes(antes(10), 10)).toEqual([
      { pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 },
    ]);
    const otra = (await cola.reclamar(
      { pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 },
      AHORA,
      antes(10),
    ))!;
    expect(otra.intentos).toBe(1);
    await cola.marcarFallido(otra.id, "403", true);
    expect(await db.emailPedido.findFirstOrThrow()).toMatchObject({
      estado: "fallido",
      intentos: 2,
      ultimoError: "403",
    });
    expect(await cola.pendientes(antes(10), 10)).toEqual([]);
  });

  it("enviado y descartado ya no se reclaman", async () => {
    await cola.encolar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA);
    await cola.encolar({ pedidoId: pedido, tipo: "pago_confirmado", ronda: 0 }, AHORA);
    const a = (await cola.reclamar(
      { pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 },
      AHORA,
      antes(10),
    ))!;
    await cola.marcarEnviado(a.id, AHORA);
    const b = (await cola.reclamar(
      { pedidoId: pedido, tipo: "pago_confirmado", ronda: 0 },
      AHORA,
      antes(10),
    ))!;
    await cola.descartar(b.id, "no corresponde");
    expect(
      await cola.reclamar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA, antes(0)),
    ).toBeNull();
    expect(await cola.pendientes(AHORA, 10)).toEqual([]);
    expect((await db.emailPedido.findUniqueOrThrow({ where: { id: a.id } })).enviadoEn).toEqual(
      AHORA,
    );
  });

  it("cada ronda es un email aparte", async () => {
    await cola.encolar({ pedidoId: pedido, tipo: "comprobante_recibido", ronda: 0 }, AHORA);
    await cola.encolar({ pedidoId: pedido, tipo: "comprobante_recibido", ronda: 1 }, AHORA);
    await cola.encolar({ pedidoId: pedido, tipo: "comprobante_recibido", ronda: 1 }, AHORA);
    expect(await db.emailPedido.count()).toBe(2);
    const e = await cola.reclamar(
      { pedidoId: pedido, tipo: "comprobante_recibido", ronda: 1 },
      AHORA,
      antes(10),
    );
    expect(e?.ronda).toBe(1);
  });

  it("se borran con el pedido", async () => {
    await cola.encolar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA);
    await db.pedido.delete({ where: { id: pedido } });
    expect(await db.emailPedido.count()).toBe(0);
  });
});
