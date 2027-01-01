import { afterEach, describe, expect, it, vi } from "vitest";
import { baseE2E } from "@/e2e/apoyo/entorno";
import { esquemaDeLaApp } from "../prisma/cliente";
import { modoE2E } from "./modo";

describe("base de las pruebas de punta a punta", () => {
  const ACTIONS = { CI: "true", GITHUB_ACTIONS: "true" };
  const LOCAL = "postgresql://u:p@localhost:5432/tienda";
  const REMOTA = "postgresql://u:p@remoto.example.com:5432/postgres";

  it("en CI, el Postgres local del job en public", () => {
    expect(baseE2E({ ...ACTIONS, DATABASE_URL: LOCAL })).toEqual({
      url: LOCAL,
      esquema: undefined,
    });
  });

  it("con CI definida pero fuera de GitHub Actions, el esquema pruebas", () => {
    for (const env of [
      { CI: "true" },
      { CI: "1", GITHUB_ACTIONS: "false" },
      { GITHUB_ACTIONS: "true" },
    ]) {
      expect(baseE2E({ ...env, DATABASE_URL: REMOTA, DIRECT_URL: LOCAL })).toEqual({
        url: LOCAL,
        esquema: "pruebas",
      });
      expect(() => baseE2E({ ...env, DIRECT_URL: LOCAL, E2E_ESQUEMA: "public" })).toThrow(
        /esquema `pruebas`/,
      );
    }
  });

  it("fuera del CI, siempre el esquema pruebas, aunque la URL diga localhost", () => {
    expect(baseE2E({ DIRECT_URL: REMOTA })).toEqual({ url: REMOTA, esquema: "pruebas" });
    // Un túnel de localhost:5432 a la base compartida no puede vaciar public.
    expect(baseE2E({ DIRECT_URL: LOCAL })).toEqual({ url: LOCAL, esquema: "pruebas" });
    expect(() => baseE2E({ DIRECT_URL: LOCAL, E2E_ESQUEMA: "public" })).toThrow(
      /esquema `pruebas`/,
    );
    expect(() => baseE2E({ DIRECT_URL: REMOTA, E2E_ESQUEMA: "public" })).toThrow(
      /esquema `pruebas`/,
    );
    // En CI pero con una base que no es la del job: también pruebas.
    expect(baseE2E({ ...ACTIONS, DATABASE_URL: REMOTA })).toEqual({
      url: REMOTA,
      esquema: "pruebas",
    });
  });

  it("rechaza host, hostaddr y options en la query, sin importar mayúsculas", () => {
    for (const url of [
      `${LOCAL}?host=remoto.example.com`,
      `${LOCAL}?sslmode=disable&hostaddr=10.0.0.1`,
      "postgresql://u:p@127.0.0.1/tienda?HOST=/var/run/postgresql",
      `${LOCAL}?options=-c%20search_path%3Dpublic`,
      `${REMOTA}?Options=-csearch_path=public`,
    ]) {
      expect(() => baseE2E({ ...ACTIONS, DATABASE_URL: url }), url).toThrow(/parámetro/);
      expect(() => baseE2E({ DIRECT_URL: url }), url).toThrow(/parámetro/);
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
