import { beforeEach, describe, expect, it, vi } from "vitest";

const usuarios = vi.hoisted(() => ({ porId: vi.fn() }));
const sesion = vi.hoisted(() => ({
  dependenciasCuentas: vi.fn(() => ({ usuarios })),
  dependenciasTokensCuenta: vi.fn(),
  iniciarSesion: vi.fn(),
  cerrarSesion: vi.fn(),
  ipDelCliente: vi.fn(async () => null),
  sesionActual: vi.fn(),
}));
const tokens = vi.hoisted(() => ({ restablecerContrasenia: vi.fn() }));
const vinculacion = vi.hoisted(() => ({ vincularPedidosSinFallar: vi.fn() }));
vi.mock("@/infra/cuentas/vincular-pedidos", () => vinculacion);
vi.mock("@/infra/sesion", () => sesion);
vi.mock("@/core/cuentas/tokens", () => tokens);

import { restablecerContrasenia, sesionActual } from "./cuenta";

const ANA = { id: "u1", email: "ana@example.com", nombre: "Ana", rol: "cliente", imagen: null };
const enBase = (emailVerificado: Date | null) => ({ ...ANA, passwordHash: "h", emailVerificado });

beforeEach(() => {
  vi.clearAllMocks();
});

describe("emailVerificado en el usuario de la sesión", () => {
  it("se lee de la base, no de la cookie", async () => {
    sesion.sesionActual.mockResolvedValue(ANA);
    usuarios.porId.mockResolvedValue(enBase(null));
    expect(await sesionActual()).toMatchObject({
      email: "ana@example.com",
      emailVerificado: false,
    });
    usuarios.porId.mockResolvedValue(enBase(new Date()));
    expect(await sesionActual()).toMatchObject({ emailVerificado: true });
    expect(usuarios.porId).toHaveBeenCalledWith("u1");
  });

  it("sin sesión, o si la cuenta ya no existe, no hay usuario", async () => {
    sesion.sesionActual.mockResolvedValue(null);
    expect(await sesionActual()).toBeNull();
    sesion.sesionActual.mockResolvedValue(ANA);
    usuarios.porId.mockResolvedValue(null);
    expect(await sesionActual()).toBeNull();
  });

  it("las acciones que devuelven el usuario también lo traen", async () => {
    tokens.restablecerContrasenia.mockResolvedValue({ ok: true, usuario: ANA });
    usuarios.porId.mockResolvedValue(enBase(new Date()));
    expect(
      await restablecerContrasenia({ token: "t", contrasenia: "nueva-clave-1" }),
    ).toMatchObject({
      ok: true,
      usuario: { emailVerificado: true },
    });
  });
});

describe("rol del usuario de la sesión", () => {
  it("se lee de la base: recibir o perder el rol se ve sin volver a ingresar", async () => {
    sesion.sesionActual.mockResolvedValue(ANA);
    usuarios.porId.mockResolvedValue({ ...enBase(null), rol: "admin" });
    expect(await sesionActual()).toMatchObject({ rol: "admin", esAdmin: true });

    sesion.sesionActual.mockResolvedValue({ ...ANA, rol: "admin" });
    usuarios.porId.mockResolvedValue(enBase(null));
    expect(await sesionActual()).toMatchObject({ rol: "cliente", esAdmin: false });
  });
});
