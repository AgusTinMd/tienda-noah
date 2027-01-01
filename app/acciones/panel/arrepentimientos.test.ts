import { beforeEach, describe, expect, it, vi } from "vitest";

const sesion = vi.hoisted(() => ({ usuarioAdmin: vi.fn() }));
const panel = vi.hoisted(() => ({ listar: vi.fn(), detalle: vi.fn(), cambiarEstado: vi.fn() }));
vi.mock("@/infra/sesion", () => sesion);
vi.mock("@/infra/arrepentimiento", () => ({ panelArrepentimientos: panel }));

import {
  cambiarEstadoArrepentimiento,
  listarArrepentimientos,
  verArrepentimiento,
} from "./arrepentimientos";

const ADMIN = { id: "u1", email: "noah@example.com", nombre: "Noah", rol: "admin" };
const DETALLE = { id: "a1", estado: "en_curso", historial: [] };

beforeEach(() => {
  vi.clearAllMocks();
  sesion.usuarioAdmin.mockResolvedValue(ADMIN);
});

describe("panel de arrepentimientos", () => {
  it("sin admin no lista, no muestra ni cambia nada", async () => {
    sesion.usuarioAdmin.mockResolvedValue(null);
    for (const r of [
      await listarArrepentimientos(),
      await verArrepentimiento("a1"),
      await cambiarEstadoArrepentimiento("a1", "resuelta", ""),
    ]) {
      expect(r).toMatchObject({ ok: false, error: "no_autorizado", mensaje: expect.any(String) });
    }
    expect(panel.listar).not.toHaveBeenCalled();
    expect(panel.cambiarEstado).not.toHaveBeenCalled();
  });

  it("lista con el filtro limpio", async () => {
    panel.listar.mockResolvedValue({ solicitudes: [], total: 0 });
    expect(
      await listarArrepentimientos({ estado: "otro" as never, pagina: 2, porPagina: "x" as never }),
    ).toEqual({ ok: true, lista: { solicitudes: [], total: 0 } });
    expect(panel.listar).toHaveBeenCalledWith({ estado: null, pagina: 2, porPagina: undefined });
  });

  it("detalle, o no_existe", async () => {
    panel.detalle.mockResolvedValueOnce(DETALLE).mockResolvedValueOnce(null);
    expect(await verArrepentimiento("a1")).toEqual({ ok: true, solicitud: DETALLE });
    expect(await verArrepentimiento("a2")).toMatchObject({ ok: false, error: "no_existe" });
  });

  it("cambia el estado como el admin de la sesión y devuelve la solicitud actualizada", async () => {
    panel.cambiarEstado.mockResolvedValue({ ok: true });
    panel.detalle.mockResolvedValue(DETALLE);
    expect(await cambiarEstadoArrepentimiento("a1", "en_curso", "Le escribí")).toEqual({
      ok: true,
      solicitud: DETALLE,
    });
    expect(panel.cambiarEstado).toHaveBeenCalledWith(
      "a1",
      { estado: "en_curso", nota: "Le escribí" },
      { usuarioId: "u1", email: "noah@example.com" },
    );
  });

  it("los errores traen su mensaje", async () => {
    panel.cambiarEstado.mockResolvedValue({ ok: false, error: "nota_invalida" });
    expect(await cambiarEstadoArrepentimiento("a1", "resuelta", "x")).toEqual({
      ok: false,
      error: "nota_invalida",
      mensaje: expect.stringContaining("2000"),
    });
  });
});
