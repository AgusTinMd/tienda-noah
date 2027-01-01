import { beforeEach, describe, expect, it, vi } from "vitest";

const sesion = vi.hoisted(() => ({ usuarioAdmin: vi.fn() }));
const panel = vi.hoisted(() => ({ ver: vi.fn(), guardar: vi.fn() }));
const cache = vi.hoisted(() => ({ updateTag: vi.fn() }));
vi.mock("next/cache", () => cache);
vi.mock("@/infra/sesion", () => sesion);
vi.mock("@/infra/legales", () => ({ panelDatosLegales: panel }));

import { guardarDatosLegalesPanel, verDatosLegalesPanel } from "./datos-legales";

const NOAH = { id: "u1", email: "noah@example.com", nombre: "Noah", rol: "admin", imagen: null };
const VISTA = { datos: {}, preliminar: true, actualizadaEn: null, editadoPor: null };
const ENTRADA = { datos: { razonSocial: "Noah" }, preliminar: true };

beforeEach(() => {
  vi.resetAllMocks();
  sesion.usuarioAdmin.mockResolvedValue(NOAH);
});

describe("acciones de datos legales", () => {
  it("sin sesión de admin no hacen nada", async () => {
    sesion.usuarioAdmin.mockResolvedValue(null);
    expect(await verDatosLegalesPanel()).toMatchObject({ ok: false, error: "no_autorizado" });
    expect(await guardarDatosLegalesPanel(ENTRADA)).toMatchObject({
      ok: false,
      error: "no_autorizado",
    });
    expect(panel.ver).not.toHaveBeenCalled();
    expect(panel.guardar).not.toHaveBeenCalled();
    expect(cache.updateTag).not.toHaveBeenCalled();
  });

  it("ver devuelve la vista", async () => {
    panel.ver.mockResolvedValue(VISTA);
    expect(await verDatosLegalesPanel()).toEqual({ ok: true, ...VISTA });
  });

  it("guardar pasa quién edita y actualiza las páginas cacheadas", async () => {
    panel.guardar.mockResolvedValue({ ok: true, vista: VISTA });
    expect(await guardarDatosLegalesPanel(ENTRADA)).toEqual({ ok: true, ...VISTA });
    expect(panel.guardar).toHaveBeenCalledWith(ENTRADA, {
      usuarioId: "u1",
      email: "noah@example.com",
    });
    expect(cache.updateTag).toHaveBeenCalledWith("datos-legales");
  });

  it("sin cambios no invalida el caché", async () => {
    panel.guardar.mockResolvedValue({ ok: true, vista: VISTA, sinCambios: true });
    expect(await guardarDatosLegalesPanel(ENTRADA)).toEqual({
      ok: true,
      sinCambios: true,
      ...VISTA,
    });
    expect(cache.updateTag).not.toHaveBeenCalled();
  });

  it("un error devuelve el mensaje y el campo, sin invalidar el caché", async () => {
    panel.guardar.mockResolvedValue({ ok: false, error: "cuit_invalido", campo: "cuit" });
    expect(await guardarDatosLegalesPanel(ENTRADA)).toMatchObject({
      ok: false,
      error: "cuit_invalido",
      campo: "cuit",
      mensaje: expect.stringContaining("CUIT"),
    });
    expect(cache.updateTag).not.toHaveBeenCalled();
  });
});
