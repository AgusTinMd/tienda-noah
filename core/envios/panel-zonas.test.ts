import { beforeEach, describe, expect, it } from "vitest";
import {
  borrarZona,
  cambiarActivaZona,
  crearZona,
  editarZona,
  listarZonasPanel,
  ordenarZonas,
  provinciasSinZona,
  type DatosZona,
} from "./panel-zonas";
import { RepositorioPanelZonasEnMemoria } from "./pruebas/panel-zonas-en-memoria";
import { PROVINCIAS } from "./zonas";

const NOAH = { usuarioId: "u1", email: "noah@example.com" };
const AHORA = new Date("2026-12-10T15:00:00Z");
let repo: RepositorioPanelZonasEnMemoria;
const deps = () => ({ repositorio: repo, reloj: { ahora: () => AHORA } });

beforeEach(() => {
  repo = new RepositorioPanelZonasEnMemoria();
});

const norte: DatosZona = {
  nombre: "Norte",
  provincias: ["Salta", "jujuy", "Salta"],
  codigosPostales: [],
  precio: 270000,
  plazoEstimado: "3 a 6 días",
  activa: true,
};

async function nueva(datos: Partial<DatosZona> = {}) {
  const r = await crearZona(deps(), { ...norte, ...datos }, NOAH);
  if (!r.ok) throw new Error(r.error);
  return r.zona;
}

describe("crearZona", () => {
  it("normaliza provincias y códigos, la pone última y deja registro", async () => {
    await nueva({ nombre: "Tucumán", provincias: ["Tucumán"] });
    const z = await nueva({ codigosPostales: [" T4400ABC ", "4600 - 4699", "4400"] });
    expect(z).toMatchObject({
      provincias: ["Jujuy", "Salta"],
      codigosPostales: ["4400", "4600-4699"],
      orden: 1,
    });
    expect(repo.cambios.at(-1)).toMatchObject({ admin: NOAH, en: AHORA });
    expect(repo.cambios.at(-1)!.detalle).toBe("Zonas de envío: creó la zona Norte");
  });

  it("valida los datos", async () => {
    const error = async (d: Partial<DatosZona>) => {
      const r = await crearZona(deps(), { ...norte, ...d }, NOAH);
      return r.ok ? null : r.error;
    };
    expect(await error({ nombre: " " })).toBe("falta_nombre");
    expect(await error({ nombre: "x".repeat(61) })).toBe("nombre_largo");
    expect(await error({ precio: -1 })).toBe("precio_invalido");
    expect(await error({ precio: 10.5 })).toBe("precio_invalido");
    expect(await error({ plazoEstimado: "x".repeat(61) })).toBe("plazo_largo");
    expect(await error({ provincias: ["Narnia"] })).toBe("provincia_invalida");
    expect(await error({ codigosPostales: ["40"] })).toBe("codigo_invalido");
    expect(await error({ codigosPostales: ["4699-4600"] })).toBe("codigo_invalido");
    expect(await error({ provincias: [], codigosPostales: [] })).toBe("sin_cobertura");
    expect(repo.zonas.size).toBe(0);
  });

  it("acepta precio 0 (envío gratis)", async () => {
    expect((await nueva({ precio: 0 })).precio).toBe(0);
  });
});

describe("solapamiento de códigos postales", () => {
  it("un código no puede estar en dos zonas activas; dice cuál y en qué zona", async () => {
    await nueva({ nombre: "Capital", provincias: [], codigosPostales: ["4000-4199"] });
    const r = await crearZona(
      deps(),
      { ...norte, nombre: "Otra", codigosPostales: ["4150-4300"] },
      NOAH,
    );
    expect(r).toEqual({
      ok: false,
      error: "codigo_en_otra_zona",
      conflicto: { codigo: "4150-4300", zona: "Capital" },
    });
  });

  it("con zonas pausadas no choca, pero al activar sí", async () => {
    const pausada = await nueva({ nombre: "Capital", codigosPostales: ["4000"], activa: false });
    await nueva({ nombre: "Otra", codigosPostales: ["4000"] });
    expect(await cambiarActivaZona(deps(), pausada.id, true, NOAH)).toEqual({
      ok: false,
      error: "codigo_en_otra_zona",
      conflicto: { codigo: "4000", zona: "Otra" },
    });
  });

  it("una provincia sí puede estar en dos zonas: gana la de más arriba", async () => {
    await nueva({ nombre: "A" });
    expect((await crearZona(deps(), { ...norte, nombre: "B" }, NOAH)).ok).toBe(true);
  });

  it("editar no choca consigo misma", async () => {
    const z = await nueva({ codigosPostales: ["4400"] });
    expect((await editarZona(deps(), z.id, { codigosPostales: ["4400", "4401"] }, NOAH)).ok).toBe(
      true,
    );
  });
});

describe("editar, activar, borrar y ordenar", () => {
  it("edita solo lo que se manda y anota qué cambió", async () => {
    const z = await nueva();
    const r = await editarZona(deps(), z.id, { precio: 300000, plazoEstimado: "4 a 7 días" }, NOAH);
    expect(r).toMatchObject({ ok: true, zona: { nombre: "Norte", precio: 300000 } });
    expect(repo.cambios.at(-1)!.detalle).toBe(
      "Zonas de envío: Norte: precio $2.700 → $3.000, plazo",
    );
    expect(await editarZona(deps(), "nada", { precio: 1 }, NOAH)).toEqual({
      ok: false,
      error: "no_existe",
    });
  });

  it("pausa y reactiva", async () => {
    const z = await nueva();
    expect(await cambiarActivaZona(deps(), z.id, false, NOAH)).toMatchObject({
      ok: true,
      zona: { activa: false },
    });
    expect(repo.cambios.at(-1)!.detalle).toBe("Zonas de envío: pausó la zona Norte");
  });

  it("borra una zona sin pedidos; con pedidos, solo se pausa", async () => {
    const sin = await nueva({ nombre: "Sin" });
    const con = await nueva({ nombre: "Con" });
    repo.pedidos.set(con.id, 2);
    expect(await borrarZona(deps(), sin.id, NOAH)).toEqual({ ok: true });
    expect(await borrarZona(deps(), con.id, NOAH)).toEqual({ ok: false, error: "tiene_pedidos" });
    expect([...repo.zonas.keys()]).toEqual([con.id]);
  });

  it("ordena con la lista completa", async () => {
    const a = await nueva({ nombre: "A" });
    const b = await nueva({ nombre: "B" });
    expect(await ordenarZonas(deps(), [b.id, a.id], NOAH)).toEqual({ ok: true });
    expect((await listarZonasPanel(deps())).zonas.map((z) => z.nombre)).toEqual(["B", "A"]);
    expect(await ordenarZonas(deps(), [a.id], NOAH)).toEqual({
      ok: false,
      error: "lista_invalida",
    });
  });
});

describe("provincias sin zona", () => {
  it("lista las provincias que no tienen ninguna zona activa, en el orden de siempre", async () => {
    await nueva({ provincias: ["Salta", "Jujuy"] });
    await nueva({ nombre: "Sur", provincias: ["Neuquén"], activa: false });
    const sin = provinciasSinZona((await listarZonasPanel(deps())).zonas);
    expect(sin).toHaveLength(22);
    expect(sin).toContain("Neuquén");
    expect(sin).not.toContain("Salta");
    expect(sin[0]).toBe(PROVINCIAS[0]);
    expect((await listarZonasPanel(deps())).provinciasSinZona).toEqual(sin);
  });
});
