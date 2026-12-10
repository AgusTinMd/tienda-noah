import { describe, expect, it } from "vitest";
import { diaConFecha, fechaConHora, fechaCorta, relojRestante, textoRestante } from "./tiempo";

const hora = 3_600_000;
const minuto = 60_000;

describe("relojRestante", () => {
  it("muestra horas, minutos y segundos con dos dígitos", () => {
    expect(relojRestante(47 * hora + 12 * minuto + 5_000)).toBe("47:12:05");
  });
  it("no baja de cero", () => {
    expect(relojRestante(-5_000)).toBe("00:00:00");
  });
});

describe("textoRestante", () => {
  it("dice horas y minutos", () => {
    expect(textoRestante(47 * hora + 12 * minuto)).toBe("Quedan 47 horas y 12 minutos");
    expect(textoRestante(1 * hora + 1 * minuto)).toBe("Quedan 1 hora y 1 minuto");
  });
  it("con menos de una hora dice solo los minutos", () => {
    expect(textoRestante(30 * minuto)).toBe("Quedan 30 minutos");
  });
  it("avisa cuando terminó", () => {
    expect(textoRestante(0)).toBe("Se terminó el tiempo");
  });
});

describe("fechas", () => {
  it("usan la hora de Argentina", () => {
    const fecha = new Date("2026-12-04T02:30:00Z"); // 3 de diciembre 23:30 en Argentina
    expect(fechaCorta(fecha)).toBe("3 de diciembre");
    expect(fechaConHora(fecha)).toBe("3 de diciembre a las 23:30");
  });
});

describe("diaConFecha", () => {
  it("dice el día de la semana con mayúscula, en hora de Argentina", () => {
    // 10/12 a las 2:00 UTC todavía es el miércoles 9 en Argentina.
    expect(diaConFecha(new Date("2026-12-10T02:00:00Z"))).toBe("Miércoles 9 de diciembre");
  });
});
