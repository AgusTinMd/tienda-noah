import { afterEach, describe, expect, it, vi } from "vitest";
import { baseE2E } from "@/e2e/apoyo/entorno";
import { esquemaDeLaApp } from "../prisma/cliente";
import { modoE2E } from "./modo";

describe("base de las pruebas de punta a punta", () => {
  it("en CI, el Postgres local del job; en local, el esquema pruebas", () => {
    expect(baseE2E({ CI: "true", DATABASE_URL: "postgresql://u:p@localhost:5432/tienda" })).toEqual(
      {
        url: "postgresql://u:p@localhost:5432/tienda",
        esquema: undefined,
      },
    );
    expect(baseE2E({ DIRECT_URL: "postgresql://u:p@remoto.example.com:5432/postgres" })).toEqual({
      url: "postgresql://u:p@remoto.example.com:5432/postgres",
      esquema: "pruebas",
    });
  });

  it("fuera de localhost, solo el esquema pruebas", () => {
    expect(() =>
      baseE2E({
        DIRECT_URL: "postgresql://u:p@remoto.example.com/postgres",
        E2E_ESQUEMA: "public",
      }),
    ).toThrow(/esquema `pruebas`/);
  });

  it("rechaza host y hostaddr en la query, que pisan el host de la URL", () => {
    for (const url of [
      "postgresql://u:p@localhost/tienda?host=remoto.example.com",
      "postgresql://u:p@localhost/tienda?sslmode=disable&hostaddr=10.0.0.1",
      "postgresql://u:p@127.0.0.1/tienda?HOST=/var/run/postgresql",
    ]) {
      expect(() => baseE2E({ CI: "true", DATABASE_URL: url }), url).toThrow(/pisa el host/);
    }
  });
});

describe("esquema de la app", () => {
  afterEach(() => vi.restoreAllMocks());

  it("DB_SCHEMA solo vale en modo E2E, nunca en Vercel", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(esquemaDeLaApp({ E2E: "1", DB_SCHEMA: "pruebas" })).toBe("pruebas");
    expect(esquemaDeLaApp({ DB_SCHEMA: "pruebas" })).toBeUndefined();
    expect(esquemaDeLaApp({ E2E: "1", DB_SCHEMA: "pruebas", VERCEL: "1" })).toBeUndefined();
    expect(esquemaDeLaApp({ E2E: "1", DB_SCHEMA: "" })).toBeUndefined();
  });

  it("E2E=1 en Vercel se ignora con un aviso", () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(modoE2E({ E2E: "1", VERCEL_ENV: "preview" })).toBe(false);
    expect(modoE2E({ E2E: "1", VERCEL: "1" })).toBe(false);
    // Un solo aviso por proceso (el test anterior ya pudo haberlo mostrado).
    expect(aviso.mock.calls.length).toBeLessThanOrEqual(1);
  });
});
