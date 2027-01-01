import { describe, expect, it } from "vitest";
import { hrefMailto } from "./mailto";

const parametros = (href: string) => new URL(href).searchParams;

describe("hrefMailto", () => {
  it("arma el link con el email y el asunto", () => {
    expect(hrefMailto("ana@tienda.test")).toBe("mailto:ana%40tienda.test");
    const href = hrefMailto(" ana@tienda.test ", { asunto: "Tu arrepentimiento ARR-1 & más" });
    expect(href).toBe(
      "mailto:ana%40tienda.test?subject=Tu%20arrepentimiento%20ARR-1%20%26%20m%C3%A1s",
    );
    expect(decodeURIComponent(new URL(href).pathname)).toBe("ana@tienda.test");
    expect(parametros(href).get("subject")).toBe("Tu arrepentimiento ARR-1 & más");
  });

  it("un email con ?, & o # no agrega destinatarios, cuerpo ni otros parámetros", () => {
    const malicioso = "a?bcc=x@y.com&body=hola&cc=z@y.com#f";
    for (const href of [hrefMailto(malicioso), hrefMailto(malicioso, { asunto: "Hola" })]) {
      const url = new URL(href);
      expect(url.hash).toBe("");
      expect(decodeURIComponent(url.pathname)).toBe(malicioso);
      expect([...url.searchParams.keys()].filter((k) => k !== "subject")).toEqual([]);
    }
    expect(parametros(hrefMailto(malicioso, { asunto: "Hola" })).get("subject")).toBe("Hola");
  });

  it("tampoco deja pasar saltos de línea", () => {
    expect(hrefMailto("a@b.c\r\nBcc: x@y.com")).not.toMatch(/[\r\n]/);
  });
});
