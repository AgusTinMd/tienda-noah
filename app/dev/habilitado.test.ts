import { describe, expect, it } from "vitest";
import { rutasDevHabilitadas } from "./habilitado";

describe("rutasDevHabilitadas", () => {
  it("en el deploy de producción de Vercel las pantallas de /dev no existen", () => {
    expect(rutasDevHabilitadas({ NODE_ENV: "production", VERCEL_ENV: "production" })).toBe(false);
  });

  it("en los previews de Vercel se ven, aunque Vercel ponga NODE_ENV=production", () => {
    expect(rutasDevHabilitadas({ NODE_ENV: "production", VERCEL_ENV: "preview" })).toBe(true);
  });

  it("en local se ven (con npm run dev o con un build local)", () => {
    expect(rutasDevHabilitadas({ NODE_ENV: "development" })).toBe(true);
    expect(rutasDevHabilitadas({ NODE_ENV: "production" })).toBe(true);
  });
});
