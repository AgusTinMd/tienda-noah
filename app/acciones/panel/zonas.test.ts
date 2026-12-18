import { beforeEach, describe, expect, it, vi } from "vitest";

const sesion = vi.hoisted(() => ({ usuarioAdmin: vi.fn() }));
const panel = vi.hoisted(() => ({
  listar: vi.fn(),
  crear: vi.fn(),
  editar: vi.fn(),
  cambiarActiva: vi.fn(),
  borrar: vi.fn(),
  ordenar: vi.fn(),
}));
vi.mock("@/infra/sesion", () => sesion);
vi.mock("@/infra/panel-zonas", () => ({ panelZonas: panel }));

import * as acciones from "./zonas";

const NOAH = { id: "u1", email: "noah@example.com", nombre: "Noah", rol: "admin", imagen: null };
const ADMIN = { usuarioId: "u1", email: "noah@example.com" };

beforeEach(() => {
  vi.resetAllMocks();
  sesion.usuarioAdmin.mockResolvedValue(NOAH);
  for (const f of Object.values(panel)) f.mockResolvedValue({ ok: true });
});

describe("acciones de zonas de envío", () => {
  it("sin sesión de admin no hacen nada", async () => {
    sesion.usuarioAdmin.mockResolvedValue(null);
    const resultados = await Promise.all([
      acciones.listarZonas(),
      acciones.crearZona({ nombre: "x" } as never),
      acciones.editarZona("z1", {}),
      acciones.activarZona("z1"),
      acciones.pausarZona("z1"),
      acciones.borrarZona("z1"),
      acciones.ordenarZonas(["z1"]),
    ]);
    for (const r of resultados) expect(r).toMatchObject({ ok: false, error: "no_autorizado" });
    for (const f of Object.values(panel)) expect(f).not.toHaveBeenCalled();
  });

  it("limpia la entrada: listas de textos, números y la zona activa por defecto", async () => {
    await acciones.crearZona({
      nombre: "Norte",
      provincias: ["Salta", 3 as never],
      codigosPostales: "4400" as never,
      tarifas: [
        { empresa: "andreani", precio: 270000, plazoEstimado: "3 a 6 días" },
        { empresa: "correo_argentino", precio: "1" as never, plazoEstimado: 5 as never },
        "basura" as never,
      ],
    });
    expect(panel.crear).toHaveBeenCalledWith(
      {
        nombre: "Norte",
        provincias: ["Salta"],
        codigosPostales: [],
        tarifas: [
          { empresa: "andreani", precio: 270000, plazoEstimado: "3 a 6 días" },
          { empresa: "correo_argentino", precio: NaN, plazoEstimado: "" },
          { empresa: "", precio: NaN, plazoEstimado: "" },
        ],
        activa: true,
      },
      ADMIN,
    );
    await acciones.editarZona("z1", { nombre: "Sur" });
    expect(panel.editar).toHaveBeenCalledWith("z1", { nombre: "Sur" }, ADMIN);
  });

  it("el error de una tarifa trae la empresa para marcar la fila", async () => {
    panel.editar.mockResolvedValue({
      ok: false,
      error: "precio_invalido",
      empresa: "correo_argentino",
    });
    expect(await acciones.editarZona("z1", { tarifas: [] })).toEqual({
      ok: false,
      error: "precio_invalido",
      empresa: "correo_argentino",
      mensaje: expect.any(String),
    });
  });

  it("activar y pausar", async () => {
    await acciones.activarZona("z1");
    await acciones.pausarZona("z1");
    expect(panel.cambiarActiva.mock.calls).toEqual([
      ["z1", true, ADMIN],
      ["z1", false, ADMIN],
    ]);
  });

  it("el solapamiento trae el código, la zona y un mensaje claro", async () => {
    panel.crear.mockResolvedValue({
      ok: false,
      error: "codigo_en_otra_zona",
      conflicto: { codigo: "4000-4199", zona: "Capital" },
    });
    expect(await acciones.crearZona({ nombre: "x" } as never)).toEqual({
      ok: false,
      error: "codigo_en_otra_zona",
      conflicto: { codigo: "4000-4199", zona: "Capital" },
      mensaje: "El código postal 4000-4199 ya está en la zona Capital. Sacalo de una de las dos.",
    });
  });

  it("devuelve la lista con las provincias sin zona", async () => {
    panel.listar.mockResolvedValue({ zonas: [], provinciasSinZona: ["Salta"] });
    expect(await acciones.listarZonas()).toEqual({
      ok: true,
      zonas: [],
      provinciasSinZona: ["Salta"],
    });
  });
});
