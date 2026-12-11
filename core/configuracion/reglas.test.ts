import { describe, expect, it } from "vitest";
import {
  aliasValido,
  cbuValido,
  emailValido,
  enmascararCbu,
  telefonoValido,
  campoDelProblema,
  validarConfiguracion,
} from "./reglas";
import type { Configuracion } from "./tipos";

describe("cbuValido", () => {
  it("acepta 22 dígitos con los dos dígitos verificadores correctos (CBU o CVU)", () => {
    expect(cbuValido("2850590940090418135201")).toBe(true);
    expect(cbuValido("0170099220000067797370")).toBe(true);
    expect(cbuValido("0000003100010000000009")).toBe(true);
  });

  it("rechaza el largo equivocado, letras o un verificador mal", () => {
    expect(cbuValido("285059094009041813520")).toBe(false);
    expect(cbuValido("28505909400904181352011")).toBe(false);
    expect(cbuValido("285059094009041813520a")).toBe(false);
    expect(cbuValido("2850590840090418135201")).toBe(false); // primer bloque
    expect(cbuValido("2850590940090418135202")).toBe(false); // segundo bloque
    expect(cbuValido("")).toBe(false);
  });
});

describe("aliasValido", () => {
  it("6 a 20 letras, números, puntos o guiones", () => {
    expect(aliasValido("noahs.space.mp")).toBe(true);
    expect(aliasValido("GATO-NARANJA.99")).toBe(true);
    expect(aliasValido("corto")).toBe(false);
    expect(aliasValido("a".repeat(21))).toBe(false);
    expect(aliasValido("con espacio")).toBe(false);
    expect(aliasValido("ñandú.azul")).toBe(false);
  });
});

describe("email y teléfono", () => {
  it("email con una arroba y un dominio con punto", () => {
    expect(emailValido("noah@example.com")).toBe(true);
    expect(emailValido("noah@example")).toBe(false);
    expect(emailValido("noah example.com")).toBe(false);
  });

  it("teléfono de 8 a 15 dígitos, con espacios, guiones, paréntesis o un + adelante", () => {
    expect(telefonoValido("381 555-0100")).toBe(true);
    expect(telefonoValido("+54 9 381 555 0100")).toBe(true);
    expect(telefonoValido("(0381) 4555-0100")).toBe(true);
    expect(telefonoValido("555-0100")).toBe(false);
    expect(telefonoValido("381 555 0100 ext 2")).toBe(false);
  });
});

describe("enmascararCbu", () => {
  it("deja solo los últimos 4 dígitos", () => {
    expect(enmascararCbu("2850590940090418135201")).toBe("…5201");
    expect(enmascararCbu("")).toBe("(vacío)");
  });
});

describe("validarConfiguracion", () => {
  const base: Configuracion = {
    alias: "noahs.space.mp",
    cbu: "2850590940090418135201",
    titular: "Noah Pérez",
    banco: "Macro",
    umbralStockBajo: 3,
    diaCorteMailClub: 20,
    emailAvisos: "noah@example.com",
    telefonoAvisos: "381 555-0100",
    avisosWhatsapp: false,
  };

  it("acepta una configuración completa", () => {
    expect(validarConfiguracion(base)).toBeNull();
  });

  it("los datos bancarios van los tres o ninguno; el banco es opcional", () => {
    expect(
      validarConfiguracion({ ...base, alias: "", cbu: "", titular: "", banco: "" }),
    ).toBeNull();
    expect(validarConfiguracion({ ...base, banco: "" })).toBeNull();
    expect(validarConfiguracion({ ...base, titular: "" })).toBe("datos_bancarios_incompletos");
    expect(validarConfiguracion({ ...base, cbu: "" })).toBe("datos_bancarios_incompletos");
  });

  it("valida cada campo", () => {
    expect(validarConfiguracion({ ...base, cbu: "2850590940090418135202" })).toBe("cbu_invalido");
    expect(validarConfiguracion({ ...base, alias: "no" })).toBe("alias_invalido");
    expect(validarConfiguracion({ ...base, titular: "x".repeat(101) })).toBe("titular_invalido");
    expect(validarConfiguracion({ ...base, banco: "x".repeat(61) })).toBe("banco_invalido");
    expect(validarConfiguracion({ ...base, umbralStockBajo: -1 })).toBe("umbral_invalido");
    expect(validarConfiguracion({ ...base, umbralStockBajo: 1.5 })).toBe("umbral_invalido");
    expect(validarConfiguracion({ ...base, umbralStockBajo: 1000 })).toBe("umbral_invalido");
    expect(validarConfiguracion({ ...base, diaCorteMailClub: 0 })).toBe("dia_corte_invalido");
    expect(validarConfiguracion({ ...base, diaCorteMailClub: 29 })).toBe("dia_corte_invalido");
    expect(validarConfiguracion({ ...base, emailAvisos: "noah" })).toBe("email_invalido");
    expect(validarConfiguracion({ ...base, telefonoAvisos: "12" })).toBe("telefono_invalido");
  });

  it("el WhatsApp encendido necesita el número; el email de avisos es opcional", () => {
    expect(validarConfiguracion({ ...base, emailAvisos: "" })).toBeNull();
    expect(validarConfiguracion({ ...base, telefonoAvisos: "", avisosWhatsapp: true })).toBe(
      "falta_telefono_avisos",
    );
  });
});

describe("campoDelProblema", () => {
  it("dice qué campo marcar en el formulario", () => {
    const c = { alias: "noahs.space.mp", cbu: "", titular: "Noah" };
    expect(campoDelProblema("datos_bancarios_incompletos", c)).toBe("cbu");
    expect(campoDelProblema("datos_bancarios_incompletos", { ...c, alias: "" })).toBe("alias");
    expect(campoDelProblema("cbu_invalido", c)).toBe("cbu");
    expect(campoDelProblema("umbral_invalido", c)).toBe("umbralStockBajo");
    expect(campoDelProblema("falta_telefono_avisos", c)).toBe("telefonoAvisos");
  });
});
