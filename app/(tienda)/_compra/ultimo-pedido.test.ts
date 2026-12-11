import { describe, expect, it } from "vitest";
import {
  CLAVE,
  VIGENCIA_MS,
  abierto,
  leerUltimoPedido,
  olvidarPedido,
  recordarPedido,
} from "./ultimo-pedido";

function almacenFalso(inicial: Record<string, string> = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    datos,
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    removeItem: (k: string) => void datos.delete(k),
  };
}

const bloqueado = {
  getItem: () => {
    throw new Error("bloqueado");
  },
  setItem: () => {
    throw new Error("bloqueado");
  },
  removeItem: () => {
    throw new Error("bloqueado");
  },
};

const AHORA = 1_800_000_000_000;

describe("último pedido del navegador", () => {
  it("recuerda el token y el número, y los devuelve", () => {
    const a = almacenFalso();
    recordarPedido({ token: "tok-1", numero: "NS-0023" }, AHORA, a);
    expect(leerUltimoPedido(AHORA + 1000, a)).toEqual({
      token: "tok-1",
      numero: "NS-0023",
      guardado: AHORA,
    });
  });

  it("guarda solo token y número, aunque reciba el resultado entero del checkout", () => {
    const a = almacenFalso();
    const resultado = { token: "tok-1", numero: "NS-0023", total: 1000, urlPago: "https://mp" };
    recordarPedido(resultado, AHORA, a);
    expect(JSON.parse(a.datos.get(CLAVE)!)).toEqual({
      token: "tok-1",
      numero: "NS-0023",
      guardado: AHORA,
    });
  });

  it("vence a las 48 horas, lo que dura la reserva, y se borra", () => {
    const a = almacenFalso();
    recordarPedido({ token: "tok-1", numero: "NS-0023" }, AHORA, a);
    expect(leerUltimoPedido(AHORA + VIGENCIA_MS - 1, a)).not.toBeNull();
    expect(leerUltimoPedido(AHORA + VIGENCIA_MS, a)).toBeNull();
    expect(a.datos.has(CLAVE)).toBe(false);
  });

  it("ignora y borra valores rotos o incompletos", () => {
    for (const roto of ["{", '{"token":""}', '{"token":"t","numero":3,"guardado":1}', "null"]) {
      const a = almacenFalso({ [CLAVE]: roto });
      expect(leerUltimoPedido(AHORA, a)).toBeNull();
    }
    const a = almacenFalso({ [CLAVE]: '{"token":"t"}' });
    leerUltimoPedido(AHORA, a);
    expect(a.datos.has(CLAVE)).toBe(false);
  });

  it("olvida solo el pedido indicado: uno más nuevo queda guardado", () => {
    const a = almacenFalso();
    recordarPedido({ token: "nuevo", numero: "NS-0024" }, AHORA, a);
    olvidarPedido("viejo", a);
    expect(leerUltimoPedido(AHORA, a)?.token).toBe("nuevo");
    olvidarPedido("nuevo", a);
    expect(leerUltimoPedido(AHORA, a)).toBeNull();
  });

  it("con el almacenamiento bloqueado o sin navegador no rompe nada", () => {
    expect(() => recordarPedido({ token: "t", numero: "n" }, AHORA, bloqueado)).not.toThrow();
    expect(leerUltimoPedido(AHORA, bloqueado)).toBeNull();
    expect(() => olvidarPedido("t", bloqueado)).not.toThrow();
    expect(leerUltimoPedido(AHORA, null)).toBeNull();
    expect(() => recordarPedido({ token: "t", numero: "n" }, AHORA, null)).not.toThrow();
  });

  it("un pedido sigue abierto mientras espera el pago o su revisión", () => {
    expect(abierto("pendiente_pago")).toBe(true);
    expect(abierto("en_revision")).toBe(true);
    for (const e of ["pagado", "despachado", "entregado", "cancelado"] as const) {
      expect(abierto(e)).toBe(false);
    }
  });
});
