import { describe, expect, it } from "vitest";
import { emailUtilizable, emailValido } from "@/core/cuentas/reglas";
import { errorDeEmail } from "./email";

describe("errorDeEmail", () => {
  it("acepta exactamente lo que acepta el servidor para datos nuevos (emailValido)", () => {
    const casos = [
      "noah@example.com",
      "d'angelo@gmail.com",
      "nombre.apellido+tienda@mail.com.ar",
      "A_B-c@sub.dominio.io",
      "a?bcc=x@y.com",
      "nombre@gmail",
      "nombre@@gmail.com",
      "a..b@gmail.com",
      ".a@gmail.com",
      "a@-gmail.com",
      'a"b@gmail.com',
      "ñandú@gmail.com",
      "a@b.c",
    ];
    for (const email of casos) {
      expect(errorDeEmail(email) === undefined, email).toBe(emailValido(email));
    }
  });

  it("para buscar una cuenta usa la regla del servidor para ingresar (emailUtilizable)", () => {
    const casos = [
      "noah@example.com",
      "ñandú@gmail.com",
      'a"b@x',
      "a?b@x.com",
      "a b@x.com",
      "sin-arroba",
      "a@b@c",
    ];
    for (const email of casos) {
      expect(errorDeEmail(email, { regla: "existente" }) === undefined, email).toBe(
        emailUtilizable(email),
      );
    }
  });

  it("ignora los espacios de los costados, como el servidor", () => {
    expect(errorDeEmail("  noah@example.com \n")).toBeUndefined();
  });

  it("explica qué falta, en español", () => {
    expect(errorDeEmail("")).toBe("Escribí tu email.");
    expect(errorDeEmail("   ", { vacio: "Escribí el email de la compra." })).toBe(
      "Escribí el email de la compra.",
    );
    expect(errorDeEmail("noah.gmail.com")).toMatch(/Le falta la @/);
    expect(errorDeEmail("no ah@gmail.com")).toMatch(/espacios/);
    expect(errorDeEmail("noah@@gmail.com")).toMatch(/más de una @/);
    expect(errorDeEmail("@gmail.com")).toMatch(/antes de la @/);
    expect(errorDeEmail("noah@")).toMatch(/después de la @/);
    expect(errorDeEmail("noah@gmail")).toMatch(/\.com/);
    expect(errorDeEmail("a?bcc=x@y.com")).toMatch(/solo letras, números/);
    expect(errorDeEmail(`${"a".repeat(250)}@x.com`)).toMatch(/hasta 254/);
  });
});
