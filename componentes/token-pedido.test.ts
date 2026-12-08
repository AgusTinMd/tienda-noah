import { describe, expect, it } from "vitest";
import { tokenDesdeTexto } from "./token-pedido";

describe("tokenDesdeTexto", () => {
  it("saca el token del link completo", () => {
    expect(tokenDesdeTexto("https://tienda.com/pedido/abc123XYZ_-9?pago=aprobado")).toBe(
      "abc123XYZ_-9",
    );
  });
  it("acepta el código solo, con espacios alrededor", () => {
    expect(tokenDesdeTexto("  abc123XYZ  ")).toBe("abc123XYZ");
  });
  it("rechaza texto vacío o que no parece un código", () => {
    expect(tokenDesdeTexto("")).toBeNull();
    expect(tokenDesdeTexto("NS 12")).toBeNull();
    expect(tokenDesdeTexto("<script>")).toBeNull();
  });
});
