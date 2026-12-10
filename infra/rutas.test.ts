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

  it("en un despliegue de previsualización usa la URL fija de la rama (DEV), no la del dominio de producción", () => {
    expect(
      urlPublica({
        VERCEL_ENV: "preview",
        VERCEL_BRANCH_URL: "tienda-noah-git-dev-equipo.vercel.app",
        VERCEL_URL: "tienda-noah-abc123-equipo.vercel.app",
        VERCEL_PROJECT_PRODUCTION_URL: "tienda.vercel.app",
      }),
    ).toBe("https://tienda-noah-git-dev-equipo.vercel.app");
  });

  it("en producción usa el dominio de producción aunque Vercel también exponga la URL de la rama", () => {
    expect(
      urlPublica({
        VERCEL_ENV: "production",
        VERCEL_BRANCH_URL: "tienda-noah-git-main-equipo.vercel.app",
        VERCEL_PROJECT_PRODUCTION_URL: "tienda.vercel.app",
      }),
    ).toBe("https://tienda.vercel.app");
  });

  it("URL_PUBLICA manda en cualquier entorno", () => {
    expect(
      urlPublica({
        URL_PUBLICA: "https://noahs.space",
        VERCEL_ENV: "preview",
        VERCEL_BRANCH_URL: "tienda-noah-git-dev-equipo.vercel.app",
      }),
    ).toBe("https://noahs.space");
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
