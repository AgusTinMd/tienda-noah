import { beforeEach, describe, expect, it, vi } from "vitest";

const sesion = vi.hoisted(() => ({ usuarioAdmin: vi.fn() }));
const panel = vi.hoisted(() => ({ ver: vi.fn(), guardar: vi.fn() }));
const cache = vi.hoisted(() => ({ updateTag: vi.fn() }));
vi.mock("next/cache", () => cache);
vi.mock("@/infra/sesion", () => sesion);
vi.mock("@/infra/panel-configuracion", () => ({ panelConfiguracion: panel }));

import { guardarConfiguracionPanel, verConfiguracionPanel } from "./configuracion";

const NOAH = { id: "u1", email: "noah@example.com", nombre: "Noah", rol: "admin", imagen: null };
const ADMIN = { usuarioId: "u1", email: "noah@example.com" };

beforeEach(() => {
  vi.resetAllMocks();
  sesion.usuarioAdmin.mockResolvedValue(NOAH);
});

describe("acciones de configuración", () => {
  it("sin sesión de admin no hacen nada", async () => {
    sesion.usuarioAdmin.mockResolvedValue(null);
    expect(await verConfiguracionPanel()).toMatchObject({ ok: false, error: "no_autorizado" });
    expect(await guardarConfiguracionPanel({ alias: "x" })).toMatchObject({
      ok: false,
      error: "no_autorizado",
    });
    expect(panel.ver).not.toHaveBeenCalled();
    expect(panel.guardar).not.toHaveBeenCalled();
  });

  it("ver marca la cuenta de la sesión", async () => {
    panel.ver.mockResolvedValue({ configuracion: {}, admins: [] });
    expect(await verConfiguracionPanel()).toEqual({ ok: true, configuracion: {}, admins: [] });
    expect(panel.ver).toHaveBeenCalledWith("u1");
  });

  it("guardar pasa solo los campos conocidos y del tipo correcto", async () => {
    panel.guardar.mockResolvedValue({ ok: true, configuracion: { alias: "a" } });
    await guardarConfiguracionPanel({
      alias: "noahs.space.mp",
      cbu: "2850590940090418135201",
      umbralStockBajo: 5,
      avisosWhatsapp: true,
      avisosEmail: true as never,
      rol: "admin" as never,
    } as never);
    expect(panel.guardar).toHaveBeenCalledWith(
      {
        alias: "noahs.space.mp",
        cbu: "2850590940090418135201",
        umbralStockBajo: 5,
        avisosWhatsapp: true,
      },
      ADMIN,
    );
  });

  it("un número que no es número se rechaza como inválido", async () => {
    panel.guardar.mockResolvedValue({ ok: false, error: "umbral_invalido" });
    await guardarConfiguracionPanel({ umbralStockBajo: "5" as never });
    expect(panel.guardar.mock.calls[0][0]).toEqual({ umbralStockBajo: NaN });
  });

  it("traduce los errores con un mensaje para mostrar", async () => {
    panel.guardar.mockResolvedValue({ ok: false, error: "cbu_invalido", campo: "cbu" });
    expect(await guardarConfiguracionPanel({ cbu: "1" })).toEqual({
      ok: false,
      error: "cbu_invalido",
      campo: "cbu",
      mensaje: expect.stringContaining("CBU"),
    });
  });

  it("cambiar el día de corte renueva el banner del mail club de la portada", async () => {
    panel.guardar.mockResolvedValue({ ok: true, configuracion: {} });
    await guardarConfiguracionPanel({ alias: "noah.mp" });
    expect(cache.updateTag).not.toHaveBeenCalled();
    await guardarConfiguracionPanel({ diaCorteMailClub: 15 });
    expect(cache.updateTag).toHaveBeenCalledWith("mail-club");
  });
});
