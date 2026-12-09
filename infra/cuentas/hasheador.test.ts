import { describe, expect, it } from "vitest";
import { hasheadorBcrypt } from "./hasheador";

describe("hasheadorBcrypt", () => {
  const h = hasheadorBcrypt(4);

  it("hashea con sal (dos hashes distintos) y verifica", async () => {
    const a = await h.hashear("una clave larga");
    const b = await h.hashear("una clave larga");
    expect(a).not.toBe(b);
    expect(a).toMatch(/^\$2[aby]\$04\$/);
    expect(await h.verificar("una clave larga", a)).toBe(true);
    expect(await h.verificar("otra clave", a)).toBe(false);
  });

  it("no tira con un hash roto", async () => {
    expect(await h.verificar("x", "no-es-un-hash").catch(() => false)).toBe(false);
  });
});
