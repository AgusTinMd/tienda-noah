import { beforeEach, describe, expect, it, vi } from "vitest";

const cache = vi.hoisted(() => ({ updateTag: vi.fn() }));
const sesion = vi.hoisted(() => ({
  sesionActual: vi.fn(),
  usuarioAdmin: vi.fn(),
}));
const resenas = vi.hoisted(() => ({
  publicas: vi.fn(),
  mia: vi.fn(),
  dejar: vi.fn(),
  listarPanel: vi.fn(),
  aprobar: vi.fn(),
  rechazar: vi.fn(),
}));
vi.mock("next/cache", () => cache);
vi.mock("@/infra/sesion", () => sesion);
vi.mock("@/infra/resenas", () => ({ resenas, etiquetaResenasDe: (id: string) => `resenas:${id}` }));

import { aprobarResena, listarResenasPanel, rechazarResena } from "./panel/resenas";
import { dejarResena, miResenaDelProducto, resenasDelProducto } from "./resenas";

const ADMIN = { id: "a1", email: "noah@example.com" };

beforeEach(() => {
  vi.clearAllMocks();
  sesion.sesionActual.mockResolvedValue({ id: "u1" });
  sesion.usuarioAdmin.mockResolvedValue(ADMIN);
});

describe("reseñas en la tienda", () => {
  it("las públicas no piden sesión", async () => {
    resenas.publicas.mockResolvedValue({ cantidad: 0, promedio: null, resenas: [] });
    sesion.sesionActual.mockResolvedValue(null);
    expect(await resenasDelProducto("p1")).toEqual({ cantidad: 0, promedio: null, resenas: [] });
    expect(resenas.publicas).toHaveBeenCalledWith("p1");
  });

  it("sin sesión no puede ver la suya ni dejarla", async () => {
    sesion.sesionActual.mockResolvedValue(null);
    expect(await miResenaDelProducto("p1")).toMatchObject({ ok: false, error: "sin_sesion" });
    expect(await dejarResena({ productoId: "p1", puntaje: 5, nombre: "Ana" })).toMatchObject({
      ok: false,
      error: "sin_sesion",
    });
    expect(resenas.dejar).not.toHaveBeenCalled();
  });

  it("dejarla pasa el usuario de la sesión y renueva el caché de la ficha", async () => {
    resenas.dejar.mockResolvedValue({ ok: true, resena: { estado: "pendiente" } });
    expect(await dejarResena({ productoId: "p1", puntaje: 5, nombre: "Ana" })).toMatchObject({
      ok: true,
    });
    expect(resenas.dejar).toHaveBeenCalledWith("u1", {
      productoId: "p1",
      puntaje: 5,
      texto: "",
      nombre: "Ana",
    });
    expect(cache.updateTag).toHaveBeenCalledWith("resenas:p1");
  });

  it("los errores vienen con mensaje y campo", async () => {
    resenas.dejar.mockResolvedValue({ ok: false, error: "puntaje_invalido", campo: "puntaje" });
    expect(
      await dejarResena({ productoId: "p1", puntaje: "5" as unknown as number, nombre: "A" }),
    ).toEqual({
      ok: false,
      error: "puntaje_invalido",
      campo: "puntaje",
      mensaje: expect.any(String),
    });
    expect(resenas.dejar.mock.calls[0][1].puntaje).toBeNaN();
    expect(cache.updateTag).not.toHaveBeenCalled();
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
    resenas.aprobar.mockResolvedValue({ ok: true, resena: { productoId: "p1" } });
    expect(await aprobarResena("r1")).toMatchObject({ ok: true });
    expect(resenas.aprobar).toHaveBeenCalledWith("r1", {
      usuarioId: "a1",
      email: "noah@example.com",
    });
    expect(cache.updateTag).toHaveBeenCalledWith("resenas:p1");

    resenas.rechazar.mockResolvedValue({ ok: false, error: "falta_motivo" });
    expect(await rechazarResena("r1", " ")).toMatchObject({
      ok: false,
      error: "falta_motivo",
      mensaje: expect.any(String),
    });
    expect(cache.updateTag).toHaveBeenCalledTimes(1);
  });
});
