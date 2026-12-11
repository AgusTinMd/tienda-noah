import { beforeEach, describe, expect, it, vi } from "vitest";

const sesion = vi.hoisted(() => ({ usuarioAdmin: vi.fn() }));
const panel = vi.hoisted(() => ({
  listar: vi.fn(),
  ver: vi.fn(),
  crear: vi.fn(),
  editar: vi.fn(),
  publicar: vi.fn(),
  prepararBanner: vi.fn(),
  prepararArchivo: vi.fn(),
  confirmarArchivo: vi.fn(),
  quitarArchivo: vi.fn(),
}));
const cache = vi.hoisted(() => ({ updateTag: vi.fn() }));
vi.mock("next/cache", () => cache);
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
      acciones.prepararBannerMailClub(),
      acciones.prepararArchivoMailClub("mc1", "a.pdf"),
      acciones.confirmarArchivoMailClub("mc1", "digitales/mc1/r1-a.pdf", "a.pdf"),
      acciones.quitarArchivoMailClub("mc1", "a1"),
    ]);
    for (const r of resultados) expect(r).toMatchObject({ ok: false, error: "no_autorizado" });
    for (const f of Object.values(panel)) expect(f).not.toHaveBeenCalled();
    expect(cache.updateTag).not.toHaveBeenCalled();
  });

  it("limpia la entrada: textos, precios en número o null", async () => {
    await acciones.crearEdicion({
      mes: " 2027-01 ",
      tematica: "Verano",
      textoBanner: undefined as never,
      precioPapel: 450000,
      precioDigital: null,
    });
    expect(panel.crear).toHaveBeenCalledWith(
      {
        mes: "2027-01",
        tematica: "Verano",
        textoBanner: "",
        precioPapel: 450000,
        precioDigital: null,
        publicada: undefined,
        rutaBanner: undefined,
      },
      ADMIN,
    );
    await acciones.editarEdicion("mc1", { precioDigital: "2" as never });
    expect(panel.editar).toHaveBeenCalledWith("mc1", { precioDigital: NaN }, ADMIN);
  });

  it("publicada y rutaBanner pasan al editar", async () => {
    await acciones.editarEdicion("mc1", { publicada: true, rutaBanner: " mail-club/r1 " });
    expect(panel.editar).toHaveBeenCalledWith(
      "mc1",
      { publicada: true, rutaBanner: "mail-club/r1" },
      ADMIN,
    );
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
    panel.crear.mockResolvedValue({ ok: false, error: "mes_repetido", campo: "mes" });
    expect(await acciones.crearEdicion({ mes: "2027-01" } as never)).toEqual({
      ok: false,
      error: "mes_repetido",
      campo: "mes",
      mensaje: expect.stringContaining("Ya hay una edición"),
    });
  });

  it("devuelve la lista", async () => {
    panel.listar.mockResolvedValue([{ id: "mc1" }]);
    expect(await acciones.listarEdiciones()).toEqual({ ok: true, ediciones: [{ id: "mc1" }] });
  });

  it("archivo digital: prepara, confirma y quita", async () => {
    panel.prepararArchivo.mockResolvedValue({ ok: true, ruta: "digitales/mc1/r1-a.pdf" });
    expect(await acciones.prepararArchivoMailClub(" mc1 ", " Carta.pdf ")).toEqual({
      ok: true,
      ruta: "digitales/mc1/r1-a.pdf",
    });
    expect(panel.prepararArchivo).toHaveBeenCalledWith("mc1", "Carta.pdf");
    await acciones.confirmarArchivoMailClub("mc1", "digitales/mc1/r1-a.pdf", "Carta.pdf");
    expect(panel.confirmarArchivo).toHaveBeenCalledWith(
      "mc1",
      "digitales/mc1/r1-a.pdf",
      "Carta.pdf",
      ADMIN,
    );
    await acciones.quitarArchivoMailClub("mc1", "a1");
    expect(panel.quitarArchivo).toHaveBeenCalledWith("mc1", "a1", ADMIN);
  });

  it("un archivo en pedidos no se quita, con su mensaje", async () => {
    panel.quitarArchivo.mockResolvedValue({
      ok: false,
      error: "archivo_en_pedidos",
      campo: "archivo",
    });
    expect(await acciones.quitarArchivoMailClub("mc1", "a1")).toEqual({
      ok: false,
      error: "archivo_en_pedidos",
      campo: "archivo",
      mensaje: expect.stringContaining("ya lo compró"),
    });
  });

  it("cada cambio que sale bien renueva la portada; leer o fallar, no", async () => {
    await acciones.crearEdicion({ mes: "2027-01" } as never);
    await acciones.editarEdicion("mc1", {});
    await acciones.publicarEdicion("mc1");
    await acciones.despublicarEdicion("mc1");
    await acciones.confirmarArchivoMailClub("mc1", "digitales/mc1/r1-a.pdf", "a.pdf");
    await acciones.quitarArchivoMailClub("mc1", "a1");
    expect(cache.updateTag.mock.calls).toEqual(Array(6).fill(["mail-club"]));

    cache.updateTag.mockClear();
    panel.editar.mockResolvedValue({ ok: false, error: "no_existe" });
    await acciones.editarEdicion("mc1", {});
    await acciones.verEdicion("mc1");
    await acciones.listarEdiciones();
    await acciones.prepararArchivoMailClub("mc1", "a.pdf");
    expect(cache.updateTag).not.toHaveBeenCalled();
  });
});
