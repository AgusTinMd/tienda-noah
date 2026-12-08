import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PreferenciaPago } from "@/core/pagos/puertos";
import { crearPasarelaMercadoPago, estadoDePago } from "./pasarela";

/** API de Mercado Pago simulada: el SDK hace todas sus llamadas con fetch. */
let llamadas: { url: string; metodo: string; cuerpo: unknown; auth: string | null }[];
let respuesta: (url: string) => { status: number; body: unknown };

beforeEach(() => {
  llamadas = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const headers = new Headers(init.headers);
    llamadas.push({
      url,
      metodo: init.method ?? "GET",
      cuerpo: init.body ? JSON.parse(String(init.body)) : null,
      auth: headers.get("authorization"),
    });
    const r = respuesta(url);
    return new Response(JSON.stringify(r.body), {
      status: r.status,
      headers: { "content-type": "application/json" },
    });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const pasarela = () =>
  crearPasarelaMercadoPago({
    accessToken: "TEST-token-de-prueba",
    urlPublica: "https://tienda.test",
  });

const preferencia: PreferenciaPago = {
  referenciaExterna: "pedido-1",
  tokenSeguimiento: "tok_123",
  numero: 7,
  items: [
    { id: "sticker-fisico", titulo: "Sticker", cantidad: 2, precioUnitario: 1050 },
    { id: "envio", titulo: "Envío", cantidad: 1, precioUnitario: 2500 },
  ],
  comprador: { email: "ana@example.com", nombre: "Ana" },
  venceEn: new Date("2026-12-10T15:30:00.000Z"),
};

describe("crearPreferencia", () => {
  it("crea la preferencia de Checkout Pro y devuelve el link de pago", async () => {
    respuesta = () => ({
      status: 201,
      body: { id: "pref-1", init_point: "https://www.mercadopago.com.ar/checkout/v1/redirect?x" },
    });

    const r = await pasarela().crearPreferencia(preferencia);

    expect(r).toEqual({ urlPago: "https://www.mercadopago.com.ar/checkout/v1/redirect?x" });
    expect(llamadas).toHaveLength(1);
    const [llamada] = llamadas;
    expect(llamada.metodo).toBe("POST");
    expect(llamada.url).toMatch(/^https:\/\/api\.mercadopago\.com\/checkout\/preferences\/?$/);
    expect(llamada.auth).toBe("Bearer TEST-token-de-prueba");
    expect(llamada.cuerpo).toEqual({
      items: [
        {
          id: "sticker-fisico",
          title: "Sticker",
          quantity: 2,
          unit_price: 10.5,
          currency_id: "ARS",
        },
        { id: "envio", title: "Envío", quantity: 1, unit_price: 25, currency_id: "ARS" },
      ],
      payer: { email: "ana@example.com", name: "Ana" },
      external_reference: "pedido-1",
      back_urls: {
        success: "https://tienda.test/pedido/tok_123?pago=aprobado",
        pending: "https://tienda.test/pedido/tok_123?pago=pendiente",
        failure: "https://tienda.test/pedido/tok_123?pago=rechazado",
      },
      auto_return: "approved",
      notification_url: "https://tienda.test/api/webhooks/mercadopago?source_news=webhooks",
      payment_methods: { excluded_payment_types: [{ id: "ticket" }, { id: "atm" }] },
      binary_mode: true,
      expires: true,
      expiration_date_to: "2026-12-10T15:30:00.000Z",
    });
  });

  it("falla si la API rechaza la preferencia", async () => {
    respuesta = () => ({ status: 400, body: { message: "invalid items", status: 400 } });
    await expect(pasarela().crearPreferencia(preferencia)).rejects.toThrow();
  });
});

describe("consultarPago", () => {
  it("lee el pago de la API y lo traduce a core", async () => {
    respuesta = () => ({
      status: 200,
      body: {
        id: 123456789,
        status: "approved",
        external_reference: "pedido-1",
        transaction_amount: 46,
        currency_id: "ARS",
      },
    });

    const pago = await pasarela().consultarPago("123456789");

    expect(llamadas[0].url).toBe("https://api.mercadopago.com/v1/payments/123456789");
    expect(llamadas[0].metodo).toBe("GET");
    expect(pago).toEqual({
      id: "123456789",
      estado: "aprobado",
      referenciaExterna: "pedido-1",
      monto: 4600,
      moneda: "ARS",
    });
  });

  it("redondea bien los centavos", async () => {
    respuesta = () => ({
      status: 200,
      body: { id: 1, status: "approved", transaction_amount: 10.29, currency_id: "ARS" },
    });
    const pago = await pasarela().consultarPago("1");
    expect(pago?.monto).toBe(1029);
    expect(pago?.referenciaExterna).toBeNull();
  });

  it("devuelve null si el pago no existe", async () => {
    respuesta = () => ({ status: 404, body: { message: "Payment not found", status: 404 } });
    expect(await pasarela().consultarPago("999")).toBeNull();
  });
});

describe("estadoDePago", () => {
  it.each([
    ["approved", "aprobado"],
    ["pending", "pendiente"],
    ["in_process", "pendiente"],
    ["authorized", "pendiente"],
    ["in_mediation", "pendiente"],
    ["rejected", "rechazado"],
    ["cancelled", "rechazado"],
    ["refunded", "devuelto"],
    ["charged_back", "devuelto"],
    [undefined, "pendiente"],
  ])("%s → %s", (status, esperado) => {
    expect(estadoDePago(status)).toBe(esperado);
  });
});
