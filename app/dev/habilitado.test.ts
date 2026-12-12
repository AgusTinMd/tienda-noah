import { describe, expect, it } from "vitest";
import { rutasDevHabilitadas } from "./habilitado";

describe("rutasDevHabilitadas", () => {
  it("en producción las pantallas de /dev no existen", () => {
    expect(rutasDevHabilitadas("production")).toBe(false);
  });

  it.each(["development", "test", undefined])("con NODE_ENV %s se ven", (entorno) => {
    expect(rutasDevHabilitadas(entorno)).toBe(true);
  });
});
