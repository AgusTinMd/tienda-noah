import { beforeEach, describe, expect, it, vi } from "vitest";

const sesion = vi.hoisted(() => ({
  sesionActual: vi.fn(),
  iniciarSesion: vi.fn(),
  dependenciasCuentas: vi.fn(() => ({
    usuarios: { porId: async () => ({ emailVerificado: null, passwordHash: "hash" }) },
  })),
}));
const miCuenta = vi.hoisted(() => ({
  descargas: vi.fn(),
  pedidos: vi.fn(),
  pedido: vi.fn(),
  vincularPedidos: vi.fn(),
  cambiarNombre: vi.fn(),
  cambiarContrasenia: vi.fn(),
}));
vi.mock("@/infra/sesion", () => sesion);
vi.mock("@/infra/mi-cuenta", () => ({ miCuenta }));

import {
  cambiarContraseniaCuenta,
  cambiarNombreCuenta,
  misDescargas,
  misPedidos,
  verMiPedido,
} from "./mi-cuenta";

const ANA = { id: "u1", email: "ana@example.com", nombre: "Ana", rol: "cliente", imagen: null };

beforeEach(() => {
  vi.clearAllMocks();
  sesion.sesionActual.mockResolvedValue(ANA);
});

describe("mi cuenta", () => {
  it("sin sesión no hace nada", async () => {
    sesion.sesionActual.mockResolvedValue(null);
    const resultados = await Promise.all([
      misPedidos(),
      misDescargas(),
      verMiPedido("t1"),
      cambiarNombreCuenta({ nombre: "Ana" }),
      cambiarContraseniaCuenta({ actual: "a", nueva: "b" }),
    ]);
    for (const r of resultados) expect(r).toMatchObject({ ok: false, error: "sin_sesion" });
    for (const f of Object.values(miCuenta)) expect(f).not.toHaveBeenCalled();
  });

  it("lista los pedidos de la cuenta de la sesión", async () => {
    miCuenta.pedidos.mockResolvedValue([{ numero: "NS-0001" }]);
    expect(await misPedidos()).toEqual({ ok: true, pedidos: [{ numero: "NS-0001" }] });
    expect(miCuenta.pedidos).toHaveBeenCalledWith("u1");
  });

  it("lista las descargas de la cuenta de la sesión", async () => {
    miCuenta.descargas.mockResolvedValue([{ archivo: "a.png", pedidoNumero: "NS-0001" }]);
    expect(await misDescargas()).toEqual({
      ok: true,
      descargas: [{ archivo: "a.png", pedidoNumero: "NS-0001" }],
    });
    expect(miCuenta.descargas).toHaveBeenCalledWith("u1");
  });

  it("el detalle de un pedido ajeno no existe", async () => {
    miCuenta.pedido.mockResolvedValue(null);
    expect(await verMiPedido(" t9 ")).toMatchObject({ ok: false, error: "no_existe" });
    expect(miCuenta.pedido).toHaveBeenCalledWith("u1", "t9");
    miCuenta.pedido.mockResolvedValue({ numero: "NS-0001" });
    expect(await verMiPedido("t1")).toEqual({ ok: true, pedido: { numero: "NS-0001" } });
  });

  it("cambiar el nombre renueva la sesión con el nombre nuevo", async () => {
    const nueva = { ...ANA, nombre: "Ana Pérez" };
    miCuenta.cambiarNombre.mockResolvedValue({ ok: true, usuario: nueva });
    expect(await cambiarNombreCuenta({ nombre: "Ana Pérez" })).toMatchObject({
      ok: true,
      usuario: { nombre: "Ana Pérez", email: "ana@example.com", tieneContrasenia: true },
    });
    expect(sesion.iniciarSesion).toHaveBeenCalledWith(nueva);
    miCuenta.cambiarNombre.mockResolvedValue({ ok: false, error: "nombre_invalido" });
    expect(await cambiarNombreCuenta({ nombre: "" })).toMatchObject({
      ok: false,
      error: "nombre_invalido",
      mensaje: expect.any(String),
    });
  });

  it("cambiar la contraseña pasa la actual y la nueva, y traduce los errores", async () => {
    const conVersionNueva = { id: "u1", email: "ana@x.com", versionSesion: 4 };
    miCuenta.cambiarContrasenia.mockResolvedValue({ ok: true, usuario: conVersionNueva });
    expect(await cambiarContraseniaCuenta({ actual: "vieja-clave", nueva: "nueva-clave" })).toEqual(
      { ok: true },
    );
    expect(miCuenta.cambiarContrasenia).toHaveBeenCalledWith("u1", "vieja-clave", "nueva-clave");
    // Las otras sesiones quedan cerradas; la de quien la cambió sigue con la versión nueva.
    expect(sesion.iniciarSesion).toHaveBeenCalledWith(conVersionNueva);
    for (const [error, campo] of [
      ["contrasenia_incorrecta", "actual"],
      ["contrasenia_invalida", "nueva"],
    ]) {
      miCuenta.cambiarContrasenia.mockResolvedValue({ ok: false, error });
      expect(await cambiarContraseniaCuenta({ actual: "x", nueva: "y" })).toMatchObject({
        ok: false,
        error,
        campo,
      });
    }
    for (const error of ["sin_contrasenia", "demasiados_intentos"]) {
      miCuenta.cambiarContrasenia.mockResolvedValue({ ok: false, error });
      expect(await cambiarContraseniaCuenta({ actual: "x", nueva: "y" })).toMatchObject({
        ok: false,
        error,
        mensaje: expect.any(String),
      });
    }
  });
});
