import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ResultadoNotificacion } from "@/core/pagos/casos-de-uso";
import { atenderWebhook } from "./webhook";

const SECRETO = "secreto-de-webhooks-de-prueba";
const ORDER = "ORDTST01ABC";

function firmar(dataId: string, requestId = "req-1", ts = "1765380000", secreto = SECRETO) {
  const manifiesto = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const hash = createHmac("sha256", secreto).update(manifiesto).digest("hex");
  return `ts=${ts},v1=${hash}`;
}

interface OpcionesAviso {
  dataId?: string;
  tipo?: string;
  firma?: string | null;
}

/** Aviso como lo manda Mercado Pago: firma sobre el data.id en minúsculas. */
function aviso({ dataId = ORDER, tipo = "order", firma }: OpcionesAviso = {}) {
  const url = new URL(
    `https://tienda.test/api/webhooks/mercadopago?data.id=${dataId}&type=${tipo}`,
  );
  const headers = new Headers({ "x-request-id": "req-1" });
  const valor = firma === undefined ? firmar(dataId.toLowerCase()) : firma;
  if (valor !== null) headers.set("x-signature", valor);
  return { url, headers };
}

let procesar: ReturnType<typeof vi.fn<(orderId: string) => Promise<ResultadoNotificacion>>>;

beforeEach(() => {
  procesar = vi.fn(async () => ({ resultado: "aprobado", pedidoId: "pedido-1" }) as const);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("atenderWebhook", () => {
  it("con la firma válida procesa la order y responde 200", async () => {
    const r = await atenderWebhook(aviso(), SECRETO, procesar);
    expect(r).toEqual({ status: 200, cuerpo: { resultado: "aprobado", pedidoId: "pedido-1" } });
    expect(procesar).toHaveBeenCalledWith(ORDER);
  });

  it("acepta la firma hecha sobre el id tal cual o en minúsculas", async () => {
    const tal = await atenderWebhook(aviso({ firma: firmar(ORDER) }), SECRETO, procesar);
    expect(tal.status).toBe(200);
    const minusculas = await atenderWebhook(
      aviso({ firma: firmar(ORDER.toLowerCase()) }),
      SECRETO,
      procesar,
    );
    expect(minusculas.status).toBe(200);
  });

  it("en DEV, el parámetro para pasar la protección de Vercel no afecta la firma", async () => {
    const { url, headers } = aviso();
    url.searchParams.set("x-vercel-protection-bypass", "otro-secreto");
    const r = await atenderWebhook({ url, headers }, SECRETO, procesar);
    expect(r.status).toBe(200);
    expect(procesar).toHaveBeenCalledWith(ORDER);
  });

  it("rechaza con 401 una firma hecha con otro secreto, sin procesar nada", async () => {
    const firma = firmar(ORDER.toLowerCase(), "req-1", "1765380000", "otro-secreto");
    const r = await atenderWebhook(aviso({ firma }), SECRETO, procesar);
    expect(r.status).toBe(401);
    expect(procesar).not.toHaveBeenCalled();
  });

  it("rechaza una firma de otra order (no se puede reusar para cambiar el data.id)", async () => {
    const r = await atenderWebhook(
      aviso({ dataId: "ORDOTRA", firma: firmar(ORDER.toLowerCase()) }),
      SECRETO,
      procesar,
    );
    expect(r.status).toBe(401);
    expect(procesar).not.toHaveBeenCalled();
  });

  it("rechaza avisos sin firma o con la firma mal formada", async () => {
    expect((await atenderWebhook(aviso({ firma: null }), SECRETO, procesar)).status).toBe(401);
    const malFormada = await atenderWebhook(aviso({ firma: "cualquier cosa" }), SECRETO, procesar);
    expect(malFormada.status).toBe(401);
    expect(procesar).not.toHaveBeenCalled();
  });

  it("sin secreto configurado no acepta nada", async () => {
    expect((await atenderWebhook(aviso(), undefined, procesar)).status).toBe(401);
    expect((await atenderWebhook(aviso(), "", procesar)).status).toBe(401);
    expect(procesar).not.toHaveBeenCalled();
  });

  it("acepta y descarta avisos que no son de orders", async () => {
    const r = await atenderWebhook(aviso({ tipo: "payment", dataId: "123456" }), SECRETO, procesar);
    expect(r).toEqual({ status: 200, cuerpo: { ignorado: "payment" } });
    expect(procesar).not.toHaveBeenCalled();
  });

  it("rechaza un id de order con caracteres raros", async () => {
    const r = await atenderWebhook(aviso({ dataId: "ORD-1" }), SECRETO, procesar);
    expect(r.status).toBe(400);
    expect(procesar).not.toHaveBeenCalled();
  });

  it("responde 200 a orders pendientes o rechazadas (no hay nada que reintentar)", async () => {
    procesar.mockResolvedValueOnce({ resultado: "ignorado", estado: "rechazado" });
    const r = await atenderWebhook(aviso(), SECRETO, procesar);
    expect(r).toEqual({ status: 200, cuerpo: { resultado: "ignorado", estado: "rechazado" } });
  });

  it("responde 500 para que Mercado Pago reintente si hubo conflicto o un error", async () => {
    procesar.mockResolvedValueOnce({ resultado: "reintentar" });
    expect((await atenderWebhook(aviso(), SECRETO, procesar)).status).toBe(500);

    procesar.mockRejectedValueOnce(new Error("la API no respondió"));
    expect((await atenderWebhook(aviso(), SECRETO, procesar)).status).toBe(500);
  });
});
