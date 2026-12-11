import { beforeEach, describe, expect, it, vi } from "vitest";

const sesion = vi.hoisted(() => ({
  dependenciasCuentas: vi.fn(() => ({
    usuarios: { porId: async () => ({ emailVerificado: new Date() }) },
  })),
  dependenciasTokensCuenta: vi.fn(() => ({ deps: true })),
  iniciarSesion: vi.fn(),
  cerrarSesion: vi.fn(),
  ipDelCliente: vi.fn(async () => "1.1.1.1"),
  sesionActual: vi.fn(),
}));
const tokens = vi.hoisted(() => ({
  pedirRecuperacion: vi.fn(),
  restablecerContrasenia: vi.fn(),
  pedirVerificacion: vi.fn(),
  verificarEmail: vi.fn(),
  linkDeVerificacionValido: vi.fn(),
}));
const vinculacion = vi.hoisted(() => ({ vincularPedidosSinFallar: vi.fn() }));
vi.mock("@/infra/cuentas/vincular-pedidos", () => vinculacion);
vi.mock("@/infra/sesion", () => sesion);
vi.mock("@/core/cuentas/tokens", () => tokens);

import {
  confirmarEmail,
  pedirRecuperacionContrasenia,
  pedirVerificacionEmail,
  restablecerContrasenia,
  revisarLinkConfirmarEmail,
} from "./cuenta";

const ANA = { id: "u1", email: "ana@example.com", nombre: "Ana", rol: "cliente", imagen: null };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("recuperar contraseña y verificar email", () => {
  it("pedir recuperación pasa el email y la IP, y siempre responde igual", async () => {
    tokens.pedirRecuperacion.mockResolvedValue({ ok: true });
    expect(await pedirRecuperacionContrasenia({ email: "ana@example.com" })).toEqual({ ok: true });
    expect(tokens.pedirRecuperacion).toHaveBeenCalledWith(
      { deps: true },
      "ana@example.com",
      "1.1.1.1",
    );
    tokens.pedirRecuperacion.mockResolvedValue({ ok: false, error: "demasiados_intentos" });
    expect(await pedirRecuperacionContrasenia({ email: "x" })).toMatchObject({
      ok: false,
      error: "demasiados_intentos",
      mensaje: expect.any(String),
    });
  });

  it("restablecer inicia la sesión con la contraseña nueva", async () => {
    tokens.restablecerContrasenia.mockResolvedValue({ ok: true, usuario: ANA });
    expect(
      await restablecerContrasenia({ token: "t", contrasenia: "nueva-clave-1" }),
    ).toMatchObject({
      ok: true,
      usuario: { email: "ana@example.com", esAdmin: false, emailVerificado: true },
    });
    expect(sesion.iniciarSesion).toHaveBeenCalledWith(ANA);
    tokens.restablecerContrasenia.mockResolvedValue({ ok: false, error: "token_invalido" });
    expect(await restablecerContrasenia({ token: "t", contrasenia: "x" })).toMatchObject({
      ok: false,
      error: "token_invalido",
      mensaje: expect.stringContaining("link"),
    });
  });

  it("pedir verificación necesita sesión", async () => {
    sesion.sesionActual.mockResolvedValue(null);
    expect(await pedirVerificacionEmail()).toMatchObject({ ok: false, error: "sin_sesion" });
    expect(tokens.pedirVerificacion).not.toHaveBeenCalled();
    sesion.sesionActual.mockResolvedValue(ANA);
    tokens.pedirVerificacion.mockResolvedValue({ ok: true });
    expect(await pedirVerificacionEmail()).toEqual({ ok: true });
    expect(tokens.pedirVerificacion).toHaveBeenCalledWith({ deps: true }, "u1");
  });

  it("confirmar el email no inicia sesión: solo verifica", async () => {
    tokens.verificarEmail.mockResolvedValue({ ok: true, usuario: ANA });
    expect(await confirmarEmail("t")).toEqual({ ok: true });
    expect(sesion.iniciarSesion).not.toHaveBeenCalled();
    // Con el email confirmado, los pedidos de invitado con ese email pasan a la cuenta.
    expect(vinculacion.vincularPedidosSinFallar).toHaveBeenCalledWith("u1");
  });

  it("revisar el link de confirmación no lo gasta: no llama a verificarEmail", async () => {
    tokens.linkDeVerificacionValido.mockResolvedValue({ ok: false, error: "token_invalido" });
    expect(await revisarLinkConfirmarEmail("t")).toMatchObject({
      ok: false,
      error: "token_invalido",
      mensaje: expect.any(String),
    });
    tokens.linkDeVerificacionValido.mockResolvedValue({ ok: true });
    expect(await revisarLinkConfirmarEmail("t")).toEqual({ ok: true });
    expect(tokens.linkDeVerificacionValido).toHaveBeenCalledWith({ deps: true }, "t");
    expect(tokens.verificarEmail).not.toHaveBeenCalled();
  });
});
