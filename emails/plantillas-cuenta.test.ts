import { describe, expect, it } from "vitest";
import { plantillasCuenta } from "./plantillas-cuenta";

const datos = {
  tienda: "Noah's space",
  nombre: "Ana <b>",
  link: "https://t/recuperar/x?a=1&b=2",
  minutos: 60,
};

describe("plantillas de cuenta", () => {
  it("recuperar: link, duración y datos escapados", () => {
    const e = plantillasCuenta.recuperarContrasenia(datos);
    expect(e.asunto).toContain("contraseña");
    expect(e.html).toContain('href="https://t/recuperar/x?a=1&amp;b=2"');
    expect(e.html).toContain("Ana &lt;b&gt;");
    expect(e.texto).toContain("1 hora");
    expect(e.texto).toContain("https://t/recuperar/x?a=1&b=2");
  });

  it("verificar: duración en horas", () => {
    const e = plantillasCuenta.verificarEmail({ ...datos, minutos: 1440 });
    expect(e.asunto).toContain("Confirmá tu email");
    expect(e.texto).toContain("24 horas");
  });
});
