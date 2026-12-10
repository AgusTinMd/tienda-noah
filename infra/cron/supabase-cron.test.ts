import { describe, expect, it } from "vitest";
import { comandoDelCron, urlDelCron } from "./supabase-cron";

describe("urlDelCron", () => {
  it("arma la URL de /api/cron/todas a partir del dominio del despliegue", () => {
    expect(urlDelCron("https://tienda-noah.vercel.app")).toBe(
      "https://tienda-noah.vercel.app/api/cron/todas",
    );
    expect(urlDelCron("https://tienda-noah.vercel.app/")).toBe(
      "https://tienda-noah.vercel.app/api/cron/todas",
    );
  });

  it("descarta ruta, query y fragmento: solo usa el origen", () => {
    expect(urlDelCron("https://tienda-noah.vercel.app/algo?x=1#y")).toBe(
      "https://tienda-noah.vercel.app/api/cron/todas",
    );
  });

  it("rechaza URLs que no son https o no son URLs", () => {
    expect(() => urlDelCron("http://tienda-noah.vercel.app")).toThrow();
    expect(() => urlDelCron("tienda-noah.vercel.app")).toThrow();
    expect(() => urlDelCron("")).toThrow();
  });
});

describe("comandoDelCron", () => {
  const comando = comandoDelCron("https://tienda-noah.vercel.app/api/cron/todas");

  it("llama a la URL con pg_net y lee el secreto de Vault, sin incluirlo en el comando", () => {
    expect(comando).toContain("net.http_get");
    expect(comando).toContain("'https://tienda-noah.vercel.app/api/cron/todas'");
    expect(comando).toContain("vault.decrypted_secrets");
    expect(comando).toContain("'Bearer '");
  });

  it("da tiempo de sobra a la función (pg_net corta a los 2 s por defecto)", () => {
    expect(comando).toContain("timeout_milliseconds := 30000");
  });
});
