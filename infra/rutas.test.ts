import { describe, expect, it } from "vitest";
import { RUTAS, urlPublica } from "./rutas";

describe("urlPublica", () => {
  it("usa URL_PUBLICA sin la barra final", () => {
    expect(urlPublica({ URL_PUBLICA: "https://tienda.test/" })).toBe("https://tienda.test");
  });

  it("en Vercel, sin URL_PUBLICA, usa el dominio de producción", () => {
    expect(urlPublica({ VERCEL_PROJECT_PRODUCTION_URL: "tienda.vercel.app" })).toBe(
      "https://tienda.vercel.app",
    );
  });

  it("falla si no hay ninguna", () => {
    expect(() => urlPublica({})).toThrow(/URL_PUBLICA/);
  });
});

describe("RUTAS.seguimiento", () => {
  it("arma la ruta del pedido con el token", () => {
    expect(RUTAS.seguimiento("abc_123-x")).toBe("/pedido/abc_123-x");
  });
});
