import { describe, expect, it } from "vitest";
import { CAMPOS_LEGALES, DATOS_LEGALES } from "@/app/acciones/tipos";
import { datosLegalesPorDefecto } from "@/cliente/legales";
import {
  camposVacios,
  entradaDe,
  esParrafo,
  fechaYHora,
  GRUPOS_LEGALES,
  revisarDatosLegales,
  textoContador,
  textosDe,
} from "./campos";

const textos = textosDe({ ...datosLegalesPorDefecto, cuit: "20-12345678-6" });

describe("campos del formulario", () => {
  it("las tarjetas tienen los 14 campos, una vez cada uno y en orden", () => {
    expect(GRUPOS_LEGALES.flatMap((g) => g.campos)).toEqual([...CAMPOS_LEGALES]);
  });

  it("los campos de una línea van en input; los párrafos, en textarea", () => {
    const cortos = CAMPOS_LEGALES.filter((c) => !esParrafo(c));
    expect(cortos).toEqual(["razonSocial", "cuit", "localidad", "emailContacto", "plazoCambio"]);
  });

  it("cuenta los caracteres contra el máximo de cada campo", () => {
    expect(textoContador("cuit", " 20-12345678-6 ")).toBe("13 de 13 caracteres");
    expect(textoContador("reintegro", "")).toBe("0 de 2.000 caracteres");
  });
});

describe("entradaDe", () => {
  it("manda los 14 campos y los vacíos como null", () => {
    const e = entradaDe({ ...textos, cuit: "", emailContacto: "   " }, false);
    expect(Object.keys(e.datos)).toEqual([...CAMPOS_LEGALES]);
    expect(e.datos.cuit).toBeNull();
    expect(e.datos.emailContacto).toBeNull();
    expect(e.datos.razonSocial).toBe("Noah");
    expect(e.preliminar).toBe(false);
  });

  it("textosDe pasa los null a texto vacío", () => {
    expect(textosDe(datosLegalesPorDefecto).emailContacto).toBe("");
    expect(camposVacios(textosDe(datosLegalesPorDefecto))).toEqual(["cuit", "emailContacto"]);
  });
});

describe("revisarDatosLegales", () => {
  it("deja pasar los textos por defecto y los campos vacíos", () => {
    expect(revisarDatosLegales(textos)).toEqual({});
    expect(revisarDatosLegales({ ...textos, cuit: "", emailContacto: "" })).toEqual({});
  });

  it("marca lo que pasa el máximo, diciendo por cuánto", () => {
    const largo = "x".repeat(DATOS_LEGALES.largoMaximo.reintegro + 3);
    expect(revisarDatosLegales({ ...textos, reintegro: largo }).reintegro).toBe(
      "Te pasaste por 3 caracteres: el máximo es 2.000.",
    );
  });

  it("revisa el CUIT y el email con las reglas del servidor", () => {
    expect(revisarDatosLegales({ ...textos, cuit: "20123456786" }).cuit).toMatch(/guiones/);
    expect(revisarDatosLegales({ ...textos, cuit: "20-12345678-5" }).cuit).toMatch(/no coincide/);
    expect(revisarDatosLegales({ ...textos, emailContacto: "hola@noah" }).emailContacto).toBe(
      "Falta el final del email, como .com o .com.ar.",
    );
    expect(revisarDatosLegales({ ...textos, emailContacto: "d'angelo@noah.com" })).toEqual({});
  });
});

it("fechaYHora usa la hora de Argentina", () => {
  expect(fechaYHora(new Date("2026-12-17T17:30:00Z"))).toMatch(/17 de diciembre de 2026.*14:30/);
});
