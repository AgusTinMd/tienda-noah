import { beforeEach, describe, expect, it, vi } from "vitest";

const sesion = vi.hoisted(() => ({ ipDelCliente: vi.fn(async () => "1.1.1.1") }));
const arrepentimiento = vi.hoisted(() => ({ solicitar: vi.fn() }));
vi.mock("@/infra/sesion", () => sesion);
vi.mock("@/infra/arrepentimiento", () => ({ arrepentimiento }));

import { solicitarArrepentimiento } from "./arrepentimiento";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("solicitarArrepentimiento", () => {
  it("pasa los datos recortados y la IP, y devuelve el código", async () => {
    arrepentimiento.solicitar.mockResolvedValue({ ok: true, codigo: "ARR-7K3M9QX2" });
    expect(
      await solicitarArrepentimiento({
        numeroPedido: "NS-0012",
        email: "ana@example.com",
        nombre: "Ana",
        motivo: "x".repeat(5000),
      }),
    ).toEqual({ ok: true, codigo: "ARR-7K3M9QX2" });
    expect(arrepentimiento.solicitar).toHaveBeenCalledWith(
      {
        numeroPedido: "NS-0012",
        email: "ana@example.com",
        nombre: "Ana",
        // Se corta largo: core lo rechaza igual si pasa del máximo.
        motivo: "x".repeat(1001),
      },
      "1.1.1.1",
    );
  });

  it("los datos inválidos traen el campo y un mensaje para mostrar", async () => {
    arrepentimiento.solicitar.mockResolvedValue({
      ok: false,
      error: "datos_invalidos",
      campo: "email",
    });
    expect(await solicitarArrepentimiento({ numeroPedido: "1", email: "x", nombre: "A" })).toEqual({
      ok: false,
      error: "datos_invalidos",
      campo: "email",
      mensaje: expect.stringContaining("email"),
    });
  });

  it("demasiados intentos", async () => {
    arrepentimiento.solicitar.mockResolvedValue({ ok: false, error: "demasiados_intentos" });
    expect(await solicitarArrepentimiento({} as never)).toMatchObject({
      ok: false,
      error: "demasiados_intentos",
      mensaje: expect.any(String),
    });
  });
});
