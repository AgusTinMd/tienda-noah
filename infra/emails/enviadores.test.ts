import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enviadorDelEntorno, enviadorLog, enviadorResend } from "./enviadores";

let llamadas: { url: string; init: RequestInit }[];
let respuesta: () => Promise<Response>;

beforeEach(() => {
  llamadas = [];
  respuesta = async () => new Response(JSON.stringify({ id: "re_1" }), { status: 200 });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    llamadas.push({ url, init });
    return respuesta();
  });
});
afterEach(() => vi.unstubAllGlobals());

const email = {
  para: "ana@example.com",
  asunto: "Recibimos tu pedido NS-0012",
  html: "<p>Hola</p>",
  texto: "Hola",
  claveIdempotencia: "pedido-p1-pedido_recibido",
};

const resend = () =>
  enviadorResend({
    apiKey: "re_clave",
    remitente: "Noah's space <onboarding@resend.dev>",
    responderA: "noah@example.com",
  });

describe("enviadorResend", () => {
  it("manda las cabeceras extra del email (List-Unsubscribe) en el campo headers de Resend", async () => {
    const cabeceras = {
      "List-Unsubscribe": "<https://t/api/newsletter/baja?token=x>",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    };
    await resend().enviar({ ...email, cabeceras });
    expect(JSON.parse(llamadas[0].init.body as string).headers).toEqual(cabeceras);
  });

  it("manda el email a la API de Resend con la clave, el remitente y la clave de idempotencia", async () => {
    expect(await resend().enviar(email)).toEqual({ ok: true });
    const { url, init } = llamadas[0];
    expect(url).toBe("https://api.resend.com/emails");
    const headers = new Headers(init.headers);
    expect(headers.get("authorization")).toBe("Bearer re_clave");
    expect(headers.get("idempotency-key")).toBe("pedido-p1-pedido_recibido");
    expect(JSON.parse(init.body as string)).toEqual({
      from: "Noah's space <onboarding@resend.dev>",
      to: ["ana@example.com"],
      subject: "Recibimos tu pedido NS-0012",
      html: "<p>Hola</p>",
      text: "Hola",
      reply_to: "noah@example.com",
    });
  });

  it("un 403 (remitente de prueba a otro destinatario) es definitivo", async () => {
    respuesta = async () =>
      new Response('{"message":"You can only send testing emails to your own email address"}', {
        status: 403,
      });
    const r = await resend().enviar(email);
    expect(r).toMatchObject({ ok: false, definitivo: true });
    expect(!r.ok && r.error).toContain("403");
  });

  it("el límite de envíos (429), los 5xx y los cortes de red se reintentan", async () => {
    for (const status of [429, 500, 503]) {
      respuesta = async () => new Response("", { status });
      expect(await resend().enviar(email)).toMatchObject({ ok: false, definitivo: false });
    }
    respuesta = async () => {
      throw new TypeError("fetch failed");
    };
    expect(await resend().enviar(email)).toMatchObject({ ok: false, definitivo: false });
  });
});

describe("enviadorDelEntorno", () => {
  it("sin RESEND_API_KEY solo escribe en el log y no llama a Resend", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    const enviador = enviadorDelEntorno("Noah's space", {});
    expect(enviador).toBe(enviadorLog);
    expect(await enviador.enviar(email)).toEqual({ ok: true });
    expect(llamadas).toEqual([]);
    expect(log.mock.calls[0][0]).not.toContain("ana@example.com");
    log.mockRestore();
  });

  it("con clave usa Resend y, sin remitente configurado, el de prueba con el nombre de la tienda", async () => {
    await enviadorDelEntorno("Noah's space", { RESEND_API_KEY: "re_x" }).enviar(email);
    expect(JSON.parse(llamadas[0].init.body as string).from).toBe(
      "Noah's space <onboarding@resend.dev>",
    );
  });
});
