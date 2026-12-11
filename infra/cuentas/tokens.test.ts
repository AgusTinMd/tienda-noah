import { describe, expect, it } from "vitest";
import { generadorTokensCuenta } from "./tokens";

describe("generadorTokensCuenta", () => {
  it("tokens largos, distintos y aptos para una URL", () => {
    const a = generadorTokensCuenta.nuevo();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(generadorTokensCuenta.nuevo()).not.toBe(a);
  });

  it("el hash es SHA-256 en hexadecimal y no contiene el token", () => {
    const h = generadorTokensCuenta.hash("abc");
    expect(h).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});
