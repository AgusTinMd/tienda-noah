import { describe, expect, it } from "vitest";
import { emailUtilizable, emailValido } from "./reglas";

describe("emailValido", () => {
  it("acepta los emails comunes, con puntos, +, guiones y subdominios", () => {
    for (const email of [
      "ana@example.com",
      "Ana.Perez@Example.com",
      "ana+tienda@gmail.com",
      "ana_perez-2@mail.example.com.ar",
      "a@b.co",
      "d'angelo@empresa.com",
    ]) {
      expect(emailValido(email), email).toBe(true);
    }
  });

  it("rechaza los caracteres que permiten inyectar un mailto o un link (?, &, =, #, /, %, :)", () => {
    for (const email of [
      "a?bcc=x@y.com",
      "a@y.com?bcc=otro@z.com",
      "a&b@y.com",
      "a=b@y.com",
      "a#b@y.com",
      "a/b@y.com",
      "a%0Ab@y.com",
      "a:b@y.com",
      "a@y.com/x",
      "a@y.com#x",
    ]) {
      expect(emailValido(email), email).toBe(false);
    }
  });

  it("rechaza comillas, ángulos, comas, punto y coma, espacios y saltos de línea", () => {
    for (const email of [
      '"a"@y.com',
      "<a@y.com>",
      "a,b@y.com",
      "a;b@y.com",
      "a b@y.com",
      "a@y.com\nbcc: x@z.com",
      "a@y.com\r\n",
    ]) {
      expect(emailValido(email), JSON.stringify(email)).toBe(false);
    }
  });

  it("rechaza formas rotas: sin dominio, puntos de más, guion al borde, TLD sin letras", () => {
    for (const email of [
      "a@y",
      "@y.com",
      "a@.com",
      ".a@y.com",
      "a.@y.com",
      "a..b@y.com",
      "a@y..com",
      "a@-y.com",
      "a@y-.com",
      "a@y.c",
      "a@y.123",
      "a@@y.com",
    ]) {
      expect(emailValido(email), email).toBe(false);
    }
  });

  it("rechaza los de más de 254 caracteres", () => {
    expect(emailValido(`${"a".repeat(64)}@${"b".repeat(186)}.com`)).toBe(false);
  });
});

describe("emailUtilizable (buscar una cuenta o confiar en el email de Google)", () => {
  it("acepta lo que acepta emailValido y también formas raras pero válidas", () => {
    for (const email of ["ana@example.com", "a!b@empresa.com", "a%b@y.com", "ana@empresa"]) {
      expect(emailUtilizable(email), email).toBe(true);
    }
  });

  it("rechaza sin @, con más de una, con espacios o caracteres de control, y los muy largos", () => {
    for (const email of [
      "",
      "ana",
      "@y.com",
      "ana@",
      "a@b@y.com",
      "a b@y.com",
      "a@y.com\n",
      "a\u0000@y.com",
      `${"a".repeat(250)}@y.com`,
    ]) {
      expect(emailUtilizable(email), JSON.stringify(email)).toBe(false);
    }
  });
});
