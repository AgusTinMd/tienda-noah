import { beforeEach, describe, expect, it } from "vitest";
import {
  cambiarEstadoArrepentimiento,
  detalleArrepentimiento,
  listarArrepentimientos,
  PANEL_ARREPENTIMIENTO,
  type DependenciasPanelArrepentimiento,
} from "./panel";
import { PanelArrepentimientosEnMemoria } from "./pruebas/en-memoria";

const DIA = 24 * 60 * 60 * 1000;
const AHORA = new Date("2026-12-13T12:00:00-03:00");
const ADMIN = { usuarioId: "u1", email: "noah@example.com" };

let repo: PanelArrepentimientosEnMemoria;
let deps: DependenciasPanelArrepentimiento;

beforeEach(() => {
  repo = new PanelArrepentimientosEnMemoria();
  deps = { repositorio: repo, reloj: { ahora: () => AHORA }, prefijoPedido: "NS" };
  repo.agregar({
    id: "a1",
    codigo: "ARR-UNO",
    numeroPedido: "ns-12",
    email: "ana@example.com",
    nombre: "Ana",
    motivo: "No me gustó",
    creadaEn: AHORA,
    pedido: {
      id: "p12",
      numero: 12,
      estado: "entregado",
      creadoEn: new Date(AHORA.getTime() - 9 * DIA),
      entregadoEn: new Date(AHORA.getTime() - 4 * DIA),
    },
  });
  repo.agregar({
    id: "a2",
    codigo: "ARR-DOS",
    numeroPedido: "99",
    email: "otra@example.com",
    nombre: "Otra",
    motivo: null,
    creadaEn: new Date(AHORA.getTime() - DIA),
    pedido: null,
  });
});

describe("listarArrepentimientos", () => {
  it("más nuevas primero, con el pedido, los días y si está dentro de los 10 días", async () => {
    const r = await listarArrepentimientos(deps, {});
    expect(r).toMatchObject({ total: 2, pagina: 1, paginas: 1, porPagina: 20 });
    expect(r.solicitudes[0]).toEqual({
      id: "a1",
      codigo: "ARR-UNO",
      creadaEn: AHORA,
      nombre: "Ana",
      email: "ana@example.com",
      numeroPedido: "ns-12",
      motivo: "No me gustó",
      estado: "pendiente",
      nota: null,
      actualizadaEn: null,
      limitada: false,
      coincide: true,
      pedido: {
        id: "p12",
        numero: "NS-0012",
        estado: "entregado",
        diasDesdeCompra: 9,
        diasDesdeEntrega: 4,
        dentroDelPlazo: true,
      },
    });
    expect(r.solicitudes[1]).toMatchObject({ id: "a2", coincide: false, pedido: null });
  });

  it("marca las que llegaron pasado el tope por email (sin emails individuales)", async () => {
    repo.agregar({
      id: "a9",
      codigo: "ARR-NUEVE",
      numeroPedido: "12",
      email: "ana@example.com",
      nombre: "Ana",
      motivo: null,
      creadaEn: new Date(AHORA.getTime() + 1000),
      pedido: null,
      limitada: true,
    });
    const [primera] = (await listarArrepentimientos(deps, {})).solicitudes;
    expect(primera).toMatchObject({ id: "a9", limitada: true });
  });

  it("el plazo cuenta desde la entrega si la hubo, o desde la compra", async () => {
    repo.agregar({
      id: "a3",
      codigo: "ARR-TRES",
      numeroPedido: "13",
      email: "b@example.com",
      nombre: "B",
      motivo: null,
      creadaEn: new Date(AHORA.getTime() + 1000),
      pedido: {
        id: "p13",
        numero: 13,
        estado: "pagado",
        creadoEn: new Date(AHORA.getTime() - 11 * DIA),
        entregadoEn: null,
      },
    });
    const [primera] = (await listarArrepentimientos(deps, {})).solicitudes;
    expect(primera.pedido).toMatchObject({
      diasDesdeCompra: 11,
      diasDesdeEntrega: null,
      dentroDelPlazo: false,
    });
  });

  it("filtra por estado y pagina", async () => {
    await cambiarEstadoArrepentimiento(deps, "a2", { estado: "en_curso", nota: "" }, ADMIN);
    const enCurso = await listarArrepentimientos(deps, { estado: "en_curso" });
    expect(enCurso.solicitudes.map((s) => s.id)).toEqual(["a2"]);
    const p2 = await listarArrepentimientos(deps, { pagina: 2, porPagina: 1 });
    expect(p2).toMatchObject({ total: 2, pagina: 2, paginas: 2, porPagina: 1 });
    expect(p2.solicitudes.map((s) => s.id)).toEqual(["a2"]);
    const mucho = await listarArrepentimientos(deps, { porPagina: 1000 });
    expect(mucho.porPagina).toBe(PANEL_ARREPENTIMIENTO.maxPorPagina);
  });

  it("una página o un tamaño inválidos no rompen ni piden de más a la base", async () => {
    const pedidos: { desde: number; cantidad: number }[] = [];
    const listar = repo.listar.bind(repo);
    repo.listar = async (f) => {
      pedidos.push({ desde: f.desde, cantidad: f.cantidad });
      return listar(f);
    };
    const P = PANEL_ARREPENTIMIENTO;
    const casos: [number | undefined, number | undefined, number, number][] = [
      // [pagina, porPagina] → [pagina, porPagina] que se usan
      [0, 0, 1, P.porPagina],
      [-3, -5, 1, P.porPagina],
      [Number.NaN, Number.NaN, 1, P.porPagina],
      [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, 1, P.porPagina],
      [2.7, 1.9, 2, 1],
      [1e15, 10, P.maxPagina, 10],
      [P.maxPagina + 1, undefined, P.maxPagina, P.porPagina],
    ];
    for (const [pagina, porPagina, esperadaPagina, esperadoTamanio] of casos) {
      const r = await listarArrepentimientos(deps, { pagina, porPagina });
      expect(r).toMatchObject({ pagina: esperadaPagina, porPagina: esperadoTamanio });
      expect(pedidos.at(-1)).toEqual({
        desde: (esperadaPagina - 1) * esperadoTamanio,
        cantidad: esperadoTamanio,
      });
    }
    // Una página más allá del final viene vacía, sin error.
    const lejos = await listarArrepentimientos(deps, { pagina: 5 });
    expect(lejos).toMatchObject({ solicitudes: [], total: 2, pagina: 5, paginas: 1 });
  });
});

describe("cambiarEstadoArrepentimiento", () => {
  it("cambia el estado y la nota, y deja un evento con quién y cuándo", async () => {
    const r = await cambiarEstadoArrepentimiento(
      deps,
      "a1",
      { estado: "resuelta", nota: "  Devolví el dinero por MP.  " },
      ADMIN,
    );
    expect(r).toEqual({ ok: true });
    const d = await detalleArrepentimiento(deps, "a1");
    expect(d).toMatchObject({
      estado: "resuelta",
      nota: "Devolví el dinero por MP.",
      actualizadaEn: AHORA,
      historial: [
        {
          de: "pendiente",
          a: "resuelta",
          nota: "Devolví el dinero por MP.",
          autor: "noah@example.com",
          en: AHORA,
        },
      ],
    });
  });

  it("sin nota la deja vacía (null); se puede cambiar solo la nota", async () => {
    await cambiarEstadoArrepentimiento(deps, "a1", { estado: "en_curso", nota: "x" }, ADMIN);
    await cambiarEstadoArrepentimiento(deps, "a1", { estado: "en_curso", nota: "" }, ADMIN);
    const d = await detalleArrepentimiento(deps, "a1");
    expect(d?.nota).toBeNull();
    expect(d?.historial.map((e) => [e.de, e.a])).toEqual([
      ["pendiente", "en_curso"],
      ["en_curso", "en_curso"],
    ]);
  });

  it("valida el estado, la nota y que exista", async () => {
    expect(
      await cambiarEstadoArrepentimiento(deps, "a1", { estado: "otro" as never, nota: "" }, ADMIN),
    ).toEqual({ ok: false, error: "estado_invalido" });
    expect(
      await cambiarEstadoArrepentimiento(
        deps,
        "a1",
        { estado: "resuelta", nota: "x".repeat(PANEL_ARREPENTIMIENTO.notaMaxima + 1) },
        ADMIN,
      ),
    ).toEqual({ ok: false, error: "nota_invalida" });
    expect(
      await cambiarEstadoArrepentimiento(deps, "no", { estado: "resuelta", nota: "" }, ADMIN),
    ).toEqual({ ok: false, error: "no_existe" });
    expect((await detalleArrepentimiento(deps, "a1"))?.historial).toEqual([]);
  });
});

describe("detalleArrepentimiento", () => {
  it("null si no existe", async () => {
    expect(await detalleArrepentimiento(deps, "no")).toBeNull();
  });
});
