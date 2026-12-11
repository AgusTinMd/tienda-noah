import { beforeEach, describe, expect, it, vi } from "vitest";

const cache = vi.hoisted(() => ({ updateTag: vi.fn() }));
const sesion = vi.hoisted(() => ({ sesionActual: vi.fn(), usuarioAdmin: vi.fn() }));
const resenas = vi.hoisted(() => ({
  publicas: vi.fn(),
  dejar: vi.fn(),
  listarPanel: vi.fn(),
  aprobar: vi.fn(),
  rechazar: vi.fn(),
}));
vi.mock("next/cache", () => cache);
vi.mock("@/infra/sesion", () => sesion);
vi.mock("@/infra/resenas", () => ({ resenas, etiquetaResenasDe: (id: string) => `resenas:${id}` }));

import { aprobarResena, listarResenasPanel, rechazarResena } from "./panel/resenas";
import { dejarResena, resenasDelProducto } from "./resenas";

const datos = { pedidoToken: "tok", productoId: "p1", puntaje: 5, texto: "Muy lindo todo" };

beforeEach(() => {
  vi.clearAllMocks();
  sesion.sesionActual.mockResolvedValue({ id: "u1" });
  sesion.usuarioAdmin.mockResolvedValue({ id: "a1", email: "noah@example.com" });
});

describe("reseñas en la tienda", () => {
  it("las públicas no piden sesión", async () => {
    const vacio = { resumen: { cantidad: 0, promedio: null }, resenas: [] };
    resenas.publicas.mockResolvedValue(vacio);
    sesion.sesionActual.mockResolvedValue(null);
    expect(await resenasDelProducto("p1")).toEqual(vacio);
    expect(resenas.publicas).toHaveBeenCalledWith("p1");
  });

  it("sin sesión no puede dejarla", async () => {
    sesion.sesionActual.mockResolvedValue(null);
    expect(await dejarResena(datos)).toMatchObject({ ok: false, error: "sin_sesion" });
    expect(resenas.dejar).not.toHaveBeenCalled();
  });

  it("pasa el usuario de la sesión y los datos", async () => {
    resenas.dejar.mockResolvedValue({ ok: true });
    expect(await dejarResena(datos)).toEqual({ ok: true });
    expect(resenas.dejar).toHaveBeenCalledWith("u1", datos);
  });

  it("los errores vienen con mensaje y, los de datos, con campo", async () => {
    resenas.dejar.mockResolvedValue({ ok: false, error: "datos_invalidos", campo: "puntaje" });
    expect(await dejarResena({ ...datos, puntaje: "5" as unknown as number })).toEqual({
      ok: false,
      error: "datos_invalidos",
      campo: "puntaje",
      mensaje: expect.any(String),
    });
    expect(resenas.dejar.mock.calls[0][1].puntaje).toBeNaN();
    resenas.dejar.mockResolvedValue({ ok: false, error: "ya_resenado" });
    expect(await dejarResena(datos)).toEqual({
      ok: false,
      error: "ya_resenado",
      mensaje: expect.any(String),
    });
  });
});

describe("moderación en el panel", () => {
  it("sin admin, no_autorizado y no toca nada", async () => {
    sesion.usuarioAdmin.mockResolvedValue(null);
    expect(await listarResenasPanel()).toMatchObject({ ok: false, error: "no_autorizado" });
    expect(await aprobarResena("r1")).toMatchObject({ ok: false, error: "no_autorizado" });
    expect(await rechazarResena("r1", "x")).toMatchObject({ ok: false, error: "no_autorizado" });
    expect(resenas.aprobar).not.toHaveBeenCalled();
    expect(resenas.rechazar).not.toHaveBeenCalled();
  });

  it("filtra por estado conocido", async () => {
    resenas.listarPanel.mockResolvedValue([]);
    await listarResenasPanel({ estado: "pendiente" });
    await listarResenasPanel({ estado: "cualquiera" as never });
    expect(resenas.listarPanel.mock.calls).toEqual([["pendiente"], [undefined]]);
  });

  it("aprobar y rechazar pasan el admin y renuevan el caché del producto", async () => {
    resenas.aprobar.mockResolvedValue({ ok: true, productoId: "p1" });
    expect(await aprobarResena("r1")).toEqual({ ok: true });
    expect(resenas.aprobar).toHaveBeenCalledWith("r1", {
      usuarioId: "a1",
      email: "noah@example.com",
    });
    expect(cache.updateTag).toHaveBeenCalledWith("resenas:p1");

    resenas.rechazar.mockResolvedValue({ ok: false, error: "motivo_invalido" });
    expect(await rechazarResena("r1", " ")).toMatchObject({
      ok: false,
      error: "motivo_invalido",
      mensaje: expect.any(String),
    });
    expect(cache.updateTag).toHaveBeenCalledTimes(1);
  });
});
