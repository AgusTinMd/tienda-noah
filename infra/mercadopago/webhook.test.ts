import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ResultadoNotificacion } from "@/core/pagos/casos-de-uso";
import { atenderWebhook } from "./webhook";

const SECRETO = "secreto-de-webhooks-de-prueba";

function firmar(dataId: string, requestId: string, ts = "1765380000", secreto = SECRETO) {
  const manifiesto = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const hash = createHmac("sha256", secreto).update(manifiesto).digest("hex");
  return `ts=${ts},v1=${hash}`;
}

function aviso({
  dataId = "123456",
  tipo = "payment",
  firma,
}: { dataId?: string; tipo?: string; firma?: string } = {}) {
  const url = new URL(
    `https://tienda.test/api/webhooks/mercadopago?source_news=webhooks&data.id=${dataId}&type=${tipo}`,
  );
  const headers = new Headers({ "x-request-id": "req-1" });
  headers.set("x-signature", firma ?? firmar(dataId, "req-1"));
  return { url, headers };
}

let procesar: ReturnType<typeof vi.fn<(pagoId: string) => Promise<ResultadoNotificacion>>>;

beforeEach(() => {
  procesar = vi.fn(async () => ({ resultado: "aprobado", pedidoId: "pedido-1" }) as const);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("atenderWebhook", () => {
  it("con la firma válida procesa el pago y responde 200", async () => {
    const r = await atenderWebhook(aviso(), SECRETO, procesar);
    expect(r).toEqual({ status: 200, cuerpo: { resultado: "aprobado", pedidoId: "pedido-1" } });
    expect(procesar).toHaveBeenCalledWith("123456");
  });

  it("rechaza con 401 una firma hecha con otro secreto, sin procesar nada", async () => {
    const r = await atenderWebhook(
      aviso({ firma: firmar("123456", "req-1", "1765380000", "otro-secreto") }),
      SECRETO,
      procesar,
    );
    expect(r.status).toBe(401);
    expect(procesar).not.toHaveBeenCalled();
  });

  it("rechaza una firma de otro pago (no se puede reusar para cambiar el data.id)", async () => {
    const r = await atenderWebhook(
      aviso({ dataId: "999", firma: firmar("123456", "req-1") }),
      SECRETO,
      procesar,
    );
    expect(r.status).toBe(401);
    expect(procesar).not.toHaveBeenCalled();
  });

  it("rechaza avisos sin firma o con la firma mal formada", async () => {
    const sinFirma = aviso();
    sinFirma.headers.delete("x-signature");
    expect((await atenderWebhook(sinFirma, SECRETO, procesar)).status).toBe(401);
    expect(
      (await atenderWebhook(aviso({ firma: "cualquier cosa" }), SECRETO, procesar)).status,
    ).toBe(401);
    expect(procesar).not.toHaveBeenCalled();
  });

  it("sin secreto configurado no acepta nada", async () => {
    expect((await atenderWebhook(aviso(), undefined, procesar)).status).toBe(401);
    expect((await atenderWebhook(aviso(), "", procesar)).status).toBe(401);
    expect(procesar).not.toHaveBeenCalled();
  });

  it("acepta y descarta avisos que no son de pagos", async () => {
    const r = await atenderWebhook(aviso({ tipo: "merchant_order" }), SECRETO, procesar);
    expect(r).toEqual({ status: 200, cuerpo: { ignorado: "merchant_order" } });
    expect(procesar).not.toHaveBeenCalled();
  });

  it("rechaza un id de pago que no es numérico", async () => {
    const r = await atenderWebhook(aviso({ dataId: "abc" }), SECRETO, procesar);
    expect(r.status).toBe(400);
    expect(procesar).not.toHaveBeenCalled();
  });

  it("responde 200 a pagos pendientes o rechazados (no hay nada que reintentar)", async () => {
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
