import { describe, expect, it } from "vitest";
import { plantillasNewsletter } from "./plantillas-newsletter";

const datos = {
  tienda: "Noah's space",
  nombre: "Ana <b>",
  linkConfirmar: "https://t/newsletter/confirmar/x?a=1&b=2",
  linkBaja: "https://t/newsletter/baja/y",
  horas: 48,
};

describe("plantilla de confirmación del newsletter", () => {
  it("lleva el link de confirmar, la duración y el link de baja, con los datos escapados", () => {
    const e = plantillasNewsletter.confirmarSuscripcion(datos);
    expect(e.asunto).toContain("Confirmá");
    expect(e.html).toContain('href="https://t/newsletter/confirmar/x?a=1&amp;b=2"');
    expect(e.html).toContain('href="https://t/newsletter/baja/y"');
    expect(e.html).toContain("Ana &lt;b&gt;");
    expect(e.texto).toContain("48 horas");
    expect(e.texto).toContain("https://t/newsletter/confirmar/x?a=1&b=2");
    expect(e.texto).toContain("https://t/newsletter/baja/y");
  });

  it("sin nombre saluda igual", () => {
    const e = plantillasNewsletter.confirmarSuscripcion({ ...datos, nombre: null });
    expect(e.texto).toContain("¡Hola!");
  });
});
