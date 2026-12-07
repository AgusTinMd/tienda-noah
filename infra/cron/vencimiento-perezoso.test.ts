import { describe, expect, it, vi } from "vitest";
import { crearVencimientoPerezoso } from "./vencimiento-perezoso";

function preparar() {
  let ahora = 0;
  const vencer = vi.fn(async () => ({ cancelados: 0 }));
  const alDia = crearVencimientoPerezoso({ intervaloMs: 60_000, vencer, ahora: () => ahora });
  return { alDia, vencer, avanzar: (ms: number) => (ahora += ms) };
}

describe("crearVencimientoPerezoso", () => {
  it("vence como mucho una vez por intervalo", async () => {
    const { alDia, vencer, avanzar } = preparar();
    await alDia();
    await alDia();
    expect(vencer).toHaveBeenCalledTimes(1);
    avanzar(60_001);
    await alDia();
    expect(vencer).toHaveBeenCalledTimes(2);
  });

  it("con forzar vence siempre (antes de crear un pedido)", async () => {
    const { alDia, vencer } = preparar();
    await alDia();
    await alDia({ forzar: true });
    expect(vencer).toHaveBeenCalledTimes(2);
  });

  it("si falla, lo registra y no corta la lectura", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const alDia = crearVencimientoPerezoso({
      intervaloMs: 0,
      vencer: async () => {
        throw new Error("base caída");
      },
      ahora: () => 0,
    });
    await expect(alDia()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
  });
});
