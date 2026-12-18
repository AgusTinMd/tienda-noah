import { describe, expect, it, vi } from "vitest";
import { datosLegalesPorDefecto } from "@/cliente/legales";
import { ERROR_LECTURA, leerParaPanel } from "./leer";

describe("leerParaPanel", () => {
  it("devuelve la vista cuando la acción responde", async () => {
    const vista = {
      datos: { ...datosLegalesPorDefecto, actualizadas: null },
      preliminar: true,
      actualizadaEn: null,
      editadoPor: null,
    };
    const r = await leerParaPanel(async () => ({ ok: true, ...vista }));
    expect(r).toEqual({ ok: true, vista: { ok: true, ...vista } });
  });

  it("pasa el mensaje de la acción (sin admin)", async () => {
    const r = await leerParaPanel(async () => ({
      ok: false,
      error: "no_autorizado",
      mensaje: "No tenés permiso.",
    }));
    expect(r).toEqual({ ok: false, mensaje: "No tenés permiso." });
  });

  it("si la base falla o falta la tabla, no lanza: devuelve el aviso", async () => {
    const consola = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await leerParaPanel(async () => {
      throw new Error('relation "datos_legales" does not exist');
    });
    expect(r).toEqual({ ok: false, mensaje: ERROR_LECTURA });
    consola.mockRestore();
  });
});
