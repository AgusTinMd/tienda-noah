import { beforeEach, describe, expect, it, vi } from "vitest";

const descargas = vi.hoisted(() => ({ bajar: vi.fn() }));
vi.mock("@/infra/descargas", () => ({ descargas }));

import { GET, HEAD } from "./route";

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const pedir = (headers: Record<string, string> = {}) =>
  new Request("https://tienda.test/api/descargas/d1?t=tok&v=1700000000000", { headers });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/descargas/[id]", () => {
  it("registra la descarga y redirige al archivo, sin caché ni referer", async () => {
    descargas.bajar.mockResolvedValue({ ok: true, url: "https://storage/firmado" });
    const r = await GET(pedir(), ctx("d1"));
    expect(descargas.bajar).toHaveBeenCalledWith(
      { descargaId: "d1", token: "tok", vence: 1700000000000 },
      true,
    );
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe("https://storage/firmado");
    expect(r.headers.get("cache-control")).toContain("no-store");
    expect(r.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("un prefetch del navegador no cuenta como descarga", async () => {
    descargas.bajar.mockResolvedValue({ ok: true, url: "https://storage/firmado" });
    await GET(pedir({ "sec-purpose": "prefetch;prerender" }), ctx("d1"));
    await GET(pedir({ purpose: "prefetch" }), ctx("d1"));
    await GET(pedir({ "next-router-prefetch": "1" }), ctx("d1"));
    expect(descargas.bajar.mock.calls.map((c) => c[1])).toEqual([false, false, false]);
  });

  it("vencido: lleva a la página del pedido, que da links nuevos", async () => {
    descargas.bajar.mockResolvedValue({ ok: false, error: "vencido", token: "tok" });
    const r = await GET(pedir(), ctx("d1"));
    expect(r.status).toBe(307);
    expect(r.headers.get("location")).toBe("https://tienda.test/pedido/tok");
  });

  it("si no existe, 404", async () => {
    descargas.bajar.mockResolvedValue({ ok: false, error: "no_existe" });
    expect((await GET(pedir(), ctx("d1"))).status).toBe(404);
  });

  it("HEAD no registra nada", async () => {
    expect((await HEAD()).status).toBe(204);
    expect(descargas.bajar).not.toHaveBeenCalled();
  });
});
