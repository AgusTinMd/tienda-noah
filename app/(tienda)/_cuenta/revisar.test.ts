import { describe, expect, it } from "vitest";
import { revisarIngreso, revisarRegistro } from "./revisar";

const registro = { nombre: "Cami", email: "cami@ejemplo.com", contrasenia: "gatitos123" };

describe("revisarRegistro", () => {
  it("deja pasar un registro completo, con apóstrofo en el email", () => {
    expect(revisarRegistro(registro)).toBeNull();
    expect(revisarRegistro({ ...registro, email: "d'angelo@gmail.com" })).toBeNull();
  });

  it("marca el primer campo con problemas, en orden", () => {
    expect(revisarRegistro({ nombre: " ", email: "x", contrasenia: "" })?.campo).toBe("nombre");
    expect(revisarRegistro({ ...registro, email: "cami@ejemplo" })).toEqual({
      campo: "email",
      mensaje: "Falta el final del email, como .com o .com.ar.",
    });
    expect(revisarRegistro({ ...registro, contrasenia: "corta" })?.campo).toBe("contrasenia");
  });

  it("rechaza en el navegador lo mismo que el servidor (emailValido)", () => {
    expect(revisarRegistro({ ...registro, email: "a?bcc=x@y.com" })?.campo).toBe("email");
    expect(revisarRegistro({ ...registro, email: "ñandú@gmail.com" })?.campo).toBe("email");
  });
});

describe("revisarIngreso", () => {
  it("acepta emails de cuentas viejas que hoy no pasarían el registro (emailUtilizable)", () => {
    expect(revisarIngreso({ email: "ñandú@gmail.com", contrasenia: "x" })).toBeNull();
    expect(revisarIngreso({ email: "a?b@empresa", contrasenia: "x" })).toBeNull();
  });

  it("pide el email, que tenga una @ y la contraseña", () => {
    expect(revisarIngreso({ email: "", contrasenia: "x" })).toEqual({
      campo: "email",
      mensaje: "Escribí tu email.",
    });
    expect(revisarIngreso({ email: "cami", contrasenia: "x" })?.mensaje).toMatch(/Le falta la @/);
    expect(revisarIngreso({ email: "cami@ejemplo.com", contrasenia: "" })?.campo).toBe(
      "contrasenia",
    );
  });
});
