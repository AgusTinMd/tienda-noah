import { beforeEach, describe, expect, it, vi } from "vitest";

const sesion = vi.hoisted(() => ({ usuarioAdmin: vi.fn() }));
const panel = vi.hoisted(() => ({
  listar: vi.fn(),
  ver: vi.fn(),
  crear: vi.fn(),
  editar: vi.fn(),
  publicar: vi.fn(),
}));
vi.mock("@/infra/sesion", () => sesion);
vi.mock("@/infra/panel-mail-club", () => ({ panelMailClub: panel }));

import * as acciones from "./mail-club";

const NOAH = { id: "u1", email: "noah@example.com", nombre: "Noah", rol: "admin", imagen: null };
const ADMIN = { usuarioId: "u1", email: "noah@example.com" };

beforeEach(() => {
  vi.resetAllMocks();
  sesion.usuarioAdmin.mockResolvedValue(NOAH);
  for (const f of Object.values(panel)) f.mockResolvedValue({ ok: true, edicion: { id: "mc1" } });
});

describe("acciones del mail club", () => {
  it("sin sesión de admin no hacen nada", async () => {
    sesion.usuarioAdmin.mockResolvedValue(null);
    const resultados = await Promise.all([
      acciones.listarEdiciones(),
      acciones.verEdicion("mc1"),
      acciones.crearEdicion({ mes: "2027-01" } as never),
      acciones.editarEdicion("mc1", {}),
      acciones.publicarEdicion("mc1"),
      acciones.despublicarEdicion("mc1"),
    ]);
    for (const r of resultados) expect(r).toMatchObject({ ok: false, error: "no_autorizado" });
    for (const f of Object.values(panel)) expect(f).not.toHaveBeenCalled();
  });

  it("limpia la entrada: textos, precios en número o null", async () => {
    await acciones.crearEdicion({
      mes: " 2027-01 ",
      tematica: "Verano",
      textoBanner: undefined as never,
      precioFisico: 450000,
      precioDigital: null,
    });
    expect(panel.crear).toHaveBeenCalledWith(
      {
        mes: "2027-01",
        tematica: "Verano",
        textoBanner: "",
        precioFisico: 450000,
        precioDigital: null,
      },
      ADMIN,
    );
    await acciones.editarEdicion("mc1", { precioDigital: "2" as never });
    expect(panel.editar).toHaveBeenCalledWith("mc1", { precioDigital: NaN }, ADMIN);
  });

  it("publicar y despublicar", async () => {
    await acciones.publicarEdicion("mc1");
    await acciones.despublicarEdicion("mc1");
    expect(panel.publicar.mock.calls).toEqual([
      ["mc1", true, ADMIN],
      ["mc1", false, ADMIN],
    ]);
  });

  it("traduce los errores con su mensaje", async () => {
    panel.crear.mockResolvedValue({ ok: false, error: "mes_repetido" });
    expect(await acciones.crearEdicion({ mes: "2027-01" } as never)).toEqual({
      ok: false,
      error: "mes_repetido",
      mensaje: expect.stringContaining("Ya hay una edición"),
    });
  });

  it("devuelve la lista", async () => {
    panel.listar.mockResolvedValue([{ id: "mc1" }]);
    expect(await acciones.listarEdiciones()).toEqual({ ok: true, ediciones: [{ id: "mc1" }] });
  });
});
