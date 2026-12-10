import { describe, expect, it } from "vitest";
import { numeroLegible } from "./numero";

describe("numeroLegible", () => {
  it("antepone el prefijo y completa con ceros hasta 4 dígitos", () => {
    expect(numeroLegible("NS", 1)).toBe("NS-0001");
    expect(numeroLegible("NS", 12345)).toBe("NS-12345");
  });
});
