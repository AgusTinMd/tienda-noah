import { describe, expect, it } from "vitest";
import {
  CLAVE_COOKIES,
  guardarDecision,
  leerDecision,
  VERSION_CON_OPCIONALES,
  VERSION_SOLO_NECESARIAS,
} from "./decision-cookies";

function almacen(inicial: Record<string, string> = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
  };
}

describe("decisión de cookies", () => {
  it("recuerda lo elegido para la misma versión", () => {
    const a = almacen();
    expect(leerDecision(VERSION_SOLO_NECESARIAS, a)).toBeNull();
    guardarDecision(VERSION_SOLO_NECESARIAS, "necesarias", 1, a);
    expect(leerDecision(VERSION_SOLO_NECESARIAS, a)).toBe("necesarias");
  });

  it("con otra versión (por ejemplo al sumar analítica) vuelve a preguntar", () => {
    const a = almacen();
    guardarDecision(VERSION_SOLO_NECESARIAS, "necesarias", 1, a);
    expect(leerDecision(VERSION_CON_OPCIONALES, a)).toBeNull();
  });

  it("ignora valores rotos y sigue si el almacenamiento falla", () => {
    expect(leerDecision(VERSION_SOLO_NECESARIAS, almacen({ [CLAVE_COOKIES]: "{no" }))).toBeNull();
    const roto = {
      getItem: () => {
        throw new Error("bloqueado");
      },
      setItem: () => {
        throw new Error("lleno");
      },
    };
    expect(leerDecision(VERSION_SOLO_NECESARIAS, roto)).toBeNull();
    expect(() => guardarDecision(VERSION_SOLO_NECESARIAS, "todas", 1, roto)).not.toThrow();
  });
});
