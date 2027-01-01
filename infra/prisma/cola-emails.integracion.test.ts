import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { limitesDeReintento } from "@/core/emails/reglas";
import { ColaEmailsPrisma } from "./cola-emails";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";

const db = clienteDePruebas();
const cola = new ColaEmailsPrisma(db);
afterAll(() => db.$disconnect());

const AHORA = new Date("2026-12-10T15:00:00Z");
const MINUTO = 60_000;
const antes = (min: number) => new Date(AHORA.getTime() - min * MINUTO);
/** Un solo límite, igual para cualquier cantidad de intentos. */
const hasta = (min: number) => [antes(min)];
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
        cola.reclamar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA, hasta(10)),
      ),
    );
    expect(reclamos.filter(Boolean)).toHaveLength(1);
  });

  it("un reclamo viejo se puede volver a tomar; uno reciente, no", async () => {
    await cola.encolar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA);
    await cola.reclamar(
      { pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 },
      antes(5),
      hasta(30),
    );
    expect(
      await cola.reclamar(
        { pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 },
        AHORA,
        hasta(10),
      ),
    ).toBeNull();
    expect(await cola.pendientes(hasta(10), 10)).toEqual([]);
    expect(
      await cola.reclamar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA, hasta(1)),
    ).not.toBeNull();
  });

  it("después de un fallo espera según los intentos; uno definitivo lo saca de la cola", async () => {
    const clave = { pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 } as const;
    const a = (min: number) => new Date(AHORA.getTime() + min * MINUTO);
    await cola.encolar(clave, AHORA);
    const e = (await cola.reclamar(clave, AHORA, limitesDeReintento(AHORA)))!;
    await cola.marcarFallido(e.id, "500", false);

    // Un fallo: espera 15 minutos desde el intento.
    expect(await cola.pendientes(limitesDeReintento(a(14)), 10)).toEqual([]);
    expect(await cola.reclamar(clave, a(14), limitesDeReintento(a(14)))).toBeNull();
    expect(await cola.pendientes(limitesDeReintento(a(16)), 10)).toEqual([clave]);
    const segundo = (await cola.reclamar(clave, a(16), limitesDeReintento(a(16))))!;
    expect(segundo.intentos).toBe(1);
    await cola.marcarFallido(segundo.id, "500", false);

    // Dos fallos: una hora desde el segundo.
    expect(await cola.pendientes(limitesDeReintento(a(75)), 10)).toEqual([]);
    expect(await cola.pendientes(limitesDeReintento(a(77)), 10)).toEqual([clave]);

    // Con más intentos que esperas vale la última, para no dejarlo trabado.
    await db.emailPedido.update({ where: { id: e.id }, data: { intentos: 30 } });
    expect(await cola.pendientes(limitesDeReintento(a(16 + 23 * 60 - 1)), 10)).toEqual([]);
    const ultimo = a(16 + 23 * 60 + 1);
    expect(await cola.pendientes(limitesDeReintento(ultimo), 10)).toEqual([clave]);

    await cola.marcarFallido(e.id, "403", true);
    expect(await db.emailPedido.findFirstOrThrow()).toMatchObject({
      estado: "fallido",
      ultimoError: "403",
    });
    expect(await cola.pendientes(limitesDeReintento(a(100_000)), 10)).toEqual([]);
  });

  it("enviado y descartado ya no se reclaman", async () => {
    await cola.encolar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA);
    await cola.encolar({ pedidoId: pedido, tipo: "pago_confirmado", ronda: 0 }, AHORA);
    const a = (await cola.reclamar(
      { pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 },
      AHORA,
      hasta(10),
    ))!;
    await cola.marcarEnviado(a.id, AHORA);
    const b = (await cola.reclamar(
      { pedidoId: pedido, tipo: "pago_confirmado", ronda: 0 },
      AHORA,
      hasta(10),
    ))!;
    await cola.descartar(b.id, "no corresponde");
    expect(
      await cola.reclamar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA, hasta(0)),
    ).toBeNull();
    expect(await cola.pendientes([AHORA], 10)).toEqual([]);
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
      hasta(10),
    );
    expect(e?.ronda).toBe(1);
  });

  it("se borran con el pedido", async () => {
    await cola.encolar({ pedidoId: pedido, tipo: "pedido_recibido", ronda: 0 }, AHORA);
    await db.pedido.delete({ where: { id: pedido } });
    expect(await db.emailPedido.count()).toBe(0);
  });
});
