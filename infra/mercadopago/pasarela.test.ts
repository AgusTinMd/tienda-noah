import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SolicitudCobro } from "@/core/pagos/puertos";
import {
  crearPasarelaMercadoPago,
  cuerpoDeOrder,
  descriptorDeTarjeta,
  duracionHasta,
  estadoDeOrder,
} from "./pasarela";

/** API de Orders de Mercado Pago simulada: el SDK hace todas sus llamadas con fetch. */
let llamadas: {
  url: string;
  metodo: string;
  cuerpo: unknown;
  auth: string | null;
  idempotencia: string | null;
}[];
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
      idempotencia: headers.get("x-idempotency-key"),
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

const AHORA = new Date("2026-12-10T15:00:00.000Z");

const pasarela = () =>
  crearPasarelaMercadoPago({
    accessToken: "TEST-token-de-prueba",
    urlPublica: "https://tienda.test",
    nombreTienda: "Noah's space",
    ahora: () => AHORA,
  });

const cobro: SolicitudCobro = {
  referenciaExterna: "pedido-1",
  tokenSeguimiento: "tok_123",
  numero: 7,
  items: [
    { id: "sticker-fisico", titulo: "Sticker", cantidad: 2, precioUnitario: 1050 },
    { id: "envio", titulo: "Envío", cantidad: 1, precioUnitario: 2500 },
  ],
  comprador: { email: "ana@example.com", nombre: "Ana María Pérez" },
  venceEn: new Date("2026-12-10T15:30:00.000Z"),
};

describe("crearCobro", () => {
  it("crea la order de Checkout Pro y devuelve el checkout_url", async () => {
    respuesta = () => ({
      status: 201,
      body: {
        id: "ORDTST01ABC",
        status: "created",
        checkout_url: "https://www.mercadopago.com.ar/checkout/v1/redirect?order_id=ORDTST01ABC",
      },
    });

    const r = await pasarela().crearCobro(cobro);

    expect(r).toEqual({
      urlPago: "https://www.mercadopago.com.ar/checkout/v1/redirect?order_id=ORDTST01ABC",
    });
    expect(llamadas).toHaveLength(1);
    const [llamada] = llamadas;
    expect(llamada.metodo).toBe("POST");
    expect(llamada.url).toBe("https://api.mercadopago.com/v1/orders");
    expect(llamada.auth).toBe("Bearer TEST-token-de-prueba");
    expect(llamada.idempotencia).toBeTruthy();
    expect(llamada.cuerpo).toEqual({
      type: "online",
      processing_mode: "manual",
      capture_mode: "automatic",
      external_reference: "pedido-1",
      total_amount: "46.00",
      expiration_time: "PT30M",
      description: "Pedido 7",
      items: [
        {
          external_code: "sticker-fisico",
          title: "Sticker",
          description: "Sticker",
          quantity: 2,
          unit_price: "10.50",
        },
        {
          external_code: "envio",
          title: "Envío",
          description: "Envío",
          quantity: 1,
          unit_price: "25.00",
        },
      ],
      payer: { email: "ana@example.com", first_name: "Ana", last_name: "María Pérez" },
      config: {
        statement_descriptor: "NOAHS SPACE",
        online: {
          success_url: "https://tienda.test/pedido/tok_123?pago=aprobado",
          pending_url: "https://tienda.test/pedido/tok_123?pago=pendiente",
          failure_url: "https://tienda.test/pedido/tok_123?pago=rechazado",
          auto_return: "approved",
        },
        payment_method: { not_allowed_types: ["ticket", "atm"] },
      },
    });
  });

  it("cada intento usa una clave de idempotencia distinta", async () => {
    respuesta = () => ({ status: 201, body: { id: "ORD", checkout_url: "https://mp.test/x" } });
    await pasarela().crearCobro(cobro);
    await pasarela().crearCobro(cobro);
    expect(llamadas[0].idempotencia).not.toBe(llamadas[1].idempotencia);
  });

  it("falla si la API rechaza la order", async () => {
    respuesta = () => ({
      status: 400,
      body: { errors: [{ code: "order_items_total_amount_mismatch" }] },
    });
    await expect(pasarela().crearCobro(cobro)).rejects.toThrow();
  });
});

describe("consultarCobro", () => {
  it("lee la order de la API y la traduce a core", async () => {
    respuesta = () => ({
      status: 200,
      body: {
        id: "ORDTST01ABC",
        status: "processed",
        status_detail: "accredited",
        external_reference: "pedido-1",
        total_amount: "46.00",
        total_paid_amount: "46.00",
        currency: "ARS",
      },
    });

    const r = await pasarela().consultarCobro("ORDTST01ABC");

    expect(llamadas[0].url).toBe("https://api.mercadopago.com/v1/orders/ORDTST01ABC");
    expect(llamadas[0].metodo).toBe("GET");
    expect(r).toEqual({
      id: "ORDTST01ABC",
      estado: "aprobado",
      referenciaExterna: "pedido-1",
      monto: 4600,
      moneda: "ARS",
    });
  });

  it("toma lo pagado, no el total pedido, y redondea bien los centavos", async () => {
    respuesta = () => ({
      status: 200,
      body: {
        id: "ORD1",
        status: "processed",
        total_amount: "10.29",
        total_paid_amount: "10.29",
        currency: "ARS",
      },
    });
    const r = await pasarela().consultarCobro("ORD1");
    expect(r?.monto).toBe(1029);
    expect(r?.referenciaExterna).toBeNull();
  });

  it("devuelve null si la order no existe", async () => {
    respuesta = () => ({ status: 404, body: { errors: [{ code: "order_not_found" }] } });
    expect(await pasarela().consultarCobro("ORD999")).toBeNull();
  });
});

describe("estadoDeOrder", () => {
  it.each([
    ["processed", "accredited", "aprobado"],
    ["processed", "partially_refunded", "devuelto"],
    ["refunded", "refunded", "devuelto"],
    ["charged_back", "settled", "devuelto"],
    ["failed", "rejected_by_issuer", "rechazado"],
    ["canceled", "canceled", "rechazado"],
    ["expired", undefined, "rechazado"],
    ["created", "created", "pendiente"],
    ["processing", "in_process", "pendiente"],
    ["action_required", "waiting_capture", "pendiente"],
    [undefined, undefined, "pendiente"],
  ])("%s / %s → %s", (status, detalle, esperado) => {
    expect(estadoDeOrder(status, detalle)).toBe(esperado);
  });
});

describe("duracionHasta", () => {
  it("redondea hacia abajo a minutos, para vencer antes que la reserva", () => {
    expect(duracionHasta(new Date("2026-12-10T15:29:59Z"), AHORA)).toBe("PT29M");
    expect(duracionHasta(new Date("2026-12-10T15:30:00Z"), AHORA)).toBe("PT30M");
  });

  it("nunca baja de un minuto", () => {
    expect(duracionHasta(new Date("2026-12-10T15:00:20Z"), AHORA)).toBe("PT1M");
  });
});

describe("datos para la calidad de la integración", () => {
  it("con un nombre de una sola palabra no manda apellido", () => {
    const cuerpo = cuerpoDeOrder(
      { ...cobro, comprador: { email: "ana@example.com", nombre: "Ana" } },
      "https://tienda.test",
      AHORA,
      "Noah's space",
    );
    expect(cuerpo.payer).toEqual({ email: "ana@example.com", first_name: "Ana" });
  });

  it("recorta el código del ítem a los 30 caracteres que acepta Mercado Pago", () => {
    const id = "cmx9qprpo0004zwsm1dnpua27-digital"; // id de producto (cuid) + formato: 33
    const cuerpo = cuerpoDeOrder(
      {
        ...cobro,
        items: [{ id, titulo: "Sticker (digital)", cantidad: 1, precioUnitario: 80000 }],
      },
      "https://tienda.test",
      AHORA,
      "Noah's space",
    );
    expect(cuerpo.items[0].external_code).toBe("cmx9qprpo0004zwsm1dnpua27-digi");
    expect(cuerpo.items[0].external_code).toHaveLength(30);
  });

  it("el resumen de la tarjeta queda en mayúsculas, sin símbolos y con 22 caracteres como mucho", () => {
    expect(descriptorDeTarjeta("Noah's space")).toBe("NOAHS SPACE");
    expect(descriptorDeTarjeta("Tienda de Ñandú y Compañía Ilimitada")).toBe(
      "TIENDA DE NANDU Y COMP",
    );
  });
});
