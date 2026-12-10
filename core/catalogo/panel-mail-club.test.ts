import { beforeEach, describe, expect, it } from "vitest";
import {
  crearEdicion,
  editarEdicion,
  estadoEdicion,
  listarEdiciones,
  periodoDeVenta,
  publicarEdicion,
  type DatosEdicion,
  type DependenciasPanelMailClub,
} from "./panel-mail-club";
import { RepositorioPanelMailClubEnMemoria } from "./pruebas/panel-mail-club-en-memoria";

const NOAH = { usuarioId: "u1", email: "noah@example.com" };
/** 10 de diciembre de 2026, 12:00 en Argentina: se vende la carta de diciembre. */
const DIC_10 = new Date("2026-12-10T15:00:00Z");
/** 21 de diciembre: ya cerró diciembre, se vende la de enero. */
const DIC_21 = new Date("2026-12-21T15:00:00Z");

let ahora: Date;
let repo: RepositorioPanelMailClubEnMemoria;
let deps: DependenciasPanelMailClub;

beforeEach(() => {
  ahora = DIC_10;
  repo = new RepositorioPanelMailClubEnMemoria();
  deps = {
    repositorio: repo,
    configuracion: { diaCorteMailClub: async () => 20 },
    reloj: { ahora: () => ahora },
  };
});

const enero: DatosEdicion = {
  mes: "2027-01",
  tematica: "Verano en el cerro",
  textoBanner: "¡Unite a mi mail club de enero!",
  precioFisico: 450000,
  precioDigital: 220000,
};

async function nueva(datos: Partial<DatosEdicion> = {}) {
  const r = await crearEdicion(deps, { ...enero, ...datos }, NOAH);
  if (!r.ok) throw new Error(r.error);
  return r.edicion;
}

describe("periodo de venta y estado", () => {
  it("la carta de un mes se vende desde el día después del corte del mes anterior hasta el corte", () => {
    expect(periodoDeVenta("2027-01", 20)).toEqual({ desde: "2026-12-21", hasta: "2027-01-20" });
    expect(periodoDeVenta("2026-03", 28)).toEqual({ desde: "2026-03-01", hasta: "2026-03-28" });
  });

  it("estado según el mes de entrega de hoy, si está publicada y si es visible", () => {
    const e = (mes: string, activa: boolean) => ({ mes, activa, visible: true });
    expect(estadoEdicion(e("2026-12", true), DIC_10, 20)).toBe("a_la_venta");
    expect(estadoEdicion(e("2026-12", false), DIC_10, 20)).toBe("oculta");
    expect(estadoEdicion(e("2027-01", true), DIC_10, 20)).toBe("publicada");
    expect(estadoEdicion(e("2027-01", false), DIC_10, 20)).toBe("oculta");
    expect(estadoEdicion(e("2026-11", true), DIC_10, 20)).toBe("cerrada");
    // Pasado el corte, diciembre se cierra sola y enero queda a la venta.
    expect(estadoEdicion(e("2026-12", true), DIC_21, 20)).toBe("cerrada");
    expect(estadoEdicion(e("2027-01", true), DIC_21, 20)).toBe("a_la_venta");
  });
});

describe("crearEdicion", () => {
  it("crea la edición oculta, con nombre y slug del mes, papel sin límite y registro", async () => {
    const e = await nueva();
    expect(e).toMatchObject({
      mes: "2027-01",
      nombre: "Mail club de enero 2027",
      slug: "mail-club-2027-01",
      tematica: "Verano en el cerro",
      activa: false,
      estado: "oculta",
      precioFisico: 450000,
      precioDigital: 220000,
      periodo: { desde: "2026-12-21", hasta: "2027-01-20" },
      vendidas: 0,
    });
    expect(repo.cambios.at(-1)).toMatchObject({
      detalle: "Mail club: creó la edición de enero 2027",
      admin: NOAH,
    });
  });

  it("una edición por mes, y no de un mes que ya cerró", async () => {
    await nueva();
    expect(await crearEdicion(deps, enero, NOAH)).toEqual({ ok: false, error: "mes_repetido" });
    expect(await crearEdicion(deps, { ...enero, mes: "2026-11" }, NOAH)).toEqual({
      ok: false,
      error: "mes_cerrado",
    });
    ahora = DIC_21;
    expect(await crearEdicion(deps, { ...enero, mes: "2026-12" }, NOAH)).toEqual({
      ok: false,
      error: "mes_cerrado",
    });
  });

  it("valida mes, textos y precios", async () => {
    const error = async (d: Partial<DatosEdicion>) => {
      const r = await crearEdicion(deps, { ...enero, ...d }, NOAH);
      return r.ok ? null : r.error;
    };
    expect(await error({ mes: "2027-13" })).toBe("mes_invalido");
    expect(await error({ mes: "enero" })).toBe("mes_invalido");
    expect(await error({ tematica: "x".repeat(121) })).toBe("tematica_larga");
    expect(await error({ textoBanner: "x".repeat(201) })).toBe("texto_banner_largo");
    expect(await error({ precioFisico: 0 })).toBe("precio_invalido");
    expect(await error({ precioDigital: 1.5 })).toBe("precio_invalido");
    expect(await error({ precioFisico: null, precioDigital: null })).toBe("sin_formatos");
    expect(await error({ tematica: "" })).toBeNull();
  });
});

describe("publicar y despublicar", () => {
  it("pueden estar publicadas varias a la vez", async () => {
    const dic = await nueva({ mes: "2026-12" });
    const ene = await nueva();
    expect(await publicarEdicion(deps, dic.id, true, NOAH)).toMatchObject({
      ok: true,
      edicion: { activa: true, estado: "a_la_venta" },
    });
    expect(await publicarEdicion(deps, ene.id, true, NOAH)).toMatchObject({
      ok: true,
      edicion: { activa: true, estado: "publicada" },
    });
    expect(repo.cambios.at(-1)!.detalle).toBe("Mail club: publicó la edición de enero 2027");
    expect(await publicarEdicion(deps, dic.id, false, NOAH)).toMatchObject({
      ok: true,
      edicion: { estado: "oculta" },
    });
  });

  it("una edición cerrada no se publica ni se edita", async () => {
    const dic = await nueva({ mes: "2026-12" });
    ahora = DIC_21;
    expect(await publicarEdicion(deps, dic.id, true, NOAH)).toEqual({
      ok: false,
      error: "edicion_cerrada",
    });
    expect(await editarEdicion(deps, dic.id, { tematica: "x" }, NOAH)).toEqual({
      ok: false,
      error: "edicion_cerrada",
    });
  });
});

describe("editarEdicion", () => {
  it("cambia temática, banner y precios, y registra qué cambió", async () => {
    const e = await nueva();
    const r = await editarEdicion(deps, e.id, { tematica: "Sorpresa", precioFisico: 500000 }, NOAH);
    expect(r).toMatchObject({ ok: true, edicion: { tematica: "Sorpresa", precioFisico: 500000 } });
    expect(repo.cambios.at(-1)!.detalle).toBe(
      "Mail club: enero 2027: temática, precio en papel $4.500 → $5.000",
    );
  });

  it("puede cambiar de mes si no tiene pedidos y el mes nuevo está libre", async () => {
    const e = await nueva();
    await nueva({ mes: "2027-02" });
    expect(await editarEdicion(deps, e.id, { mes: "2027-02" }, NOAH)).toEqual({
      ok: false,
      error: "mes_repetido",
    });
    const r = await editarEdicion(deps, e.id, { mes: "2027-03" }, NOAH);
    expect(r).toMatchObject({
      ok: true,
      edicion: { mes: "2027-03", nombre: "Mail club de marzo 2027", slug: "mail-club-2027-03" },
    });
    repo.ediciones.get(e.id)!.enPedidos = 1;
    expect(await editarEdicion(deps, e.id, { mes: "2027-04" }, NOAH)).toEqual({
      ok: false,
      error: "tiene_pedidos",
    });
  });

  it("con pedidos no se le quita un formato (los compradores siguen con sus descargas)", async () => {
    const e = await nueva();
    repo.ediciones.get(e.id)!.enPedidos = 1;
    expect(await editarEdicion(deps, e.id, { precioDigital: null }, NOAH)).toEqual({
      ok: false,
      error: "tiene_pedidos",
    });
    expect((await editarEdicion(deps, e.id, { precioDigital: 250000 }, NOAH)).ok).toBe(true);
  });

  it("no existe si el id no es de una edición", async () => {
    expect(await editarEdicion(deps, "nada", { tematica: "x" }, NOAH)).toEqual({
      ok: false,
      error: "no_existe",
    });
  });
});

describe("listarEdiciones", () => {
  it("de la más nueva a la más vieja, con estado, periodo y vendidas", async () => {
    await nueva({ mes: "2026-12" });
    await nueva();
    repo.sembrarCerrada("2026-11", 31);
    const lista = await listarEdiciones(deps);
    expect(lista.map((e) => [e.mes, e.estado, e.vendidas])).toEqual([
      ["2027-01", "oculta", 0],
      ["2026-12", "oculta", 0],
      ["2026-11", "cerrada", 31],
    ]);
  });
});
