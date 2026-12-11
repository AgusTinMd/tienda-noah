import { beforeEach, describe, expect, it } from "vitest";
import { ResenasEnMemoria } from "./pruebas/en-memoria";
import {
  aprobarResena,
  dejarResena,
  listarResenasPanel,
  miResena,
  RESENAS,
  rechazarResena,
  resenasPublicas,
  type CompraConProducto,
  type DependenciasResenas,
} from "./resenas";

const AHORA = new Date("2026-12-11T15:00:00Z");
const NOAH = { usuarioId: "admin", email: "noah@example.com" };
let repo: ResenasEnMemoria;
let compras: CompraConProducto[];
let deps: DependenciasResenas;

beforeEach(() => {
  repo = new ResenasEnMemoria();
  repo.productos.set("print", { id: "print", nombre: "Print Árbol", slug: "print-arbol" });
  repo.usuarios.set("ana", { id: "ana", email: "ana@example.com", emailVerificado: true });
  compras = [];
  deps = {
    resenas: repo,
    compras: { deUsuario: async () => compras },
    reloj: { ahora: () => AHORA },
  };
});

const entregado = (formato: "fisico" | "digital" = "fisico"): CompraConProducto => ({
  pedidoId: "ped1",
  estado: "entregado",
  formatos: [formato],
});

const datos = { productoId: "print", puntaje: 5, texto: "  Hermoso  ", nombre: " Ana " };

describe("quién puede reseñar", () => {
  it("con un pedido entregado del producto (físico)", async () => {
    compras = [{ pedidoId: "p0", estado: "despachado", formatos: ["fisico"] }];
    expect(await miResena(deps, "ana", "print")).toEqual({
      puedeResenar: false,
      motivo: "sin_compra_entregada",
      resena: null,
    });
    compras.push(entregado());
    expect(await miResena(deps, "ana", "print")).toEqual({
      puedeResenar: true,
      resena: null,
    });
  });

  it("si es digital, con la descarga disponible (pedido pago)", async () => {
    compras = [{ pedidoId: "p1", estado: "pagado", formatos: ["digital"] }];
    expect((await miResena(deps, "ana", "print")).puedeResenar).toBe(true);
    compras = [{ pedidoId: "p1", estado: "pendiente_pago", formatos: ["digital"] }];
    expect((await miResena(deps, "ana", "print")).puedeResenar).toBe(false);
  });

  it("sin compra no puede dejarla", async () => {
    expect(await dejarResena(deps, "ana", datos)).toEqual({ ok: false, error: "sin_compra" });
    expect(repo.todas()).toEqual([]);
  });

  it("un producto que no existe", async () => {
    expect(await miResena(deps, "ana", "nada")).toMatchObject({ motivo: "no_existe" });
    expect(await dejarResena(deps, "ana", { ...datos, productoId: "nada" })).toEqual({
      ok: false,
      error: "no_existe",
    });
  });
});

describe("dejar la reseña", () => {
  beforeEach(() => {
    compras = [entregado()];
  });

  it("entra pendiente, con el pedido que la habilita y los textos limpios", async () => {
    const r = await dejarResena(deps, "ana", datos);
    expect(r).toMatchObject({
      ok: true,
      resena: { puntaje: 5, texto: "Hermoso", nombre: "Ana", estado: "pendiente" },
    });
    expect(repo.todas()[0]).toMatchObject({ pedidoId: "ped1", usuarioId: "ana" });
    expect((await miResena(deps, "ana", "print")).resena).toMatchObject({ estado: "pendiente" });
  });

  it("valida puntaje, texto y nombre", async () => {
    for (const puntaje of [0, 6, 4.5, Number.NaN]) {
      expect(await dejarResena(deps, "ana", { ...datos, puntaje })).toEqual({
        ok: false,
        error: "puntaje_invalido",
        campo: "puntaje",
      });
    }
    expect(
      await dejarResena(deps, "ana", { ...datos, texto: "x".repeat(RESENAS.textoMaximo + 1) }),
    ).toEqual({ ok: false, error: "texto_largo", campo: "texto" });
    expect(await dejarResena(deps, "ana", { ...datos, nombre: "  " })).toEqual({
      ok: false,
      error: "nombre_invalido",
      campo: "nombre",
    });
    expect(repo.todas()).toEqual([]);
  });

  it("una por producto y por persona: volver a mandarla la reemplaza y vuelve a moderación", async () => {
    await dejarResena(deps, "ana", datos);
    const [primera] = repo.todas();
    await aprobarResena(deps, primera.id, NOAH);
    await dejarResena(deps, "ana", { ...datos, puntaje: 3, texto: "Cambié de opinión" });
    expect(repo.todas()).toHaveLength(1);
    expect(repo.todas()[0]).toMatchObject({
      id: primera.id,
      puntaje: 3,
      estado: "pendiente",
      motivoRechazo: null,
    });
  });
});

describe("moderación", () => {
  beforeEach(async () => {
    compras = [entregado()];
    await dejarResena(deps, "ana", datos);
  });

  it("lista las pendientes con el producto y el email de quien la dejó", async () => {
    const lista = await listarResenasPanel(deps, { estado: "pendiente" });
    expect(lista).toEqual([
      expect.objectContaining({
        producto: { id: "print", nombre: "Print Árbol", slug: "print-arbol" },
        email: "ana@example.com",
        nombre: "Ana",
        estado: "pendiente",
      }),
    ]);
    expect(await listarResenasPanel(deps, { estado: "aprobada" })).toEqual([]);
  });

  it("aprobar y rechazar (con motivo) quedan auditados", async () => {
    const [r] = repo.todas();
    expect(await rechazarResena(deps, r.id, "  ", NOAH)).toEqual({
      ok: false,
      error: "falta_motivo",
    });
    const rechazada = await rechazarResena(deps, r.id, "Tiene datos personales", NOAH);
    expect(rechazada).toMatchObject({
      ok: true,
      resena: { estado: "rechazada", motivoRechazo: "Tiene datos personales", moderadoEn: AHORA },
    });
    const aprobada = await aprobarResena(deps, r.id, NOAH);
    expect(aprobada).toMatchObject({
      ok: true,
      resena: { estado: "aprobada", motivoRechazo: null },
    });
    expect(repo.cambios.map((c) => c.detalle)).toEqual([
      "Reseñas: rechazó la reseña de Ana sobre Print Árbol (Tiene datos personales)",
      "Reseñas: aprobó la reseña de Ana sobre Print Árbol",
    ]);
    expect(repo.cambios[0].admin).toEqual(NOAH);
    expect(await aprobarResena(deps, "nada", NOAH)).toEqual({ ok: false, error: "no_existe" });
  });
});

describe("página del producto", () => {
  it("solo las aprobadas, de la más nueva a la más vieja, con promedio y cantidad", async () => {
    repo.usuarios.set("beto", { id: "beto", email: "beto@example.com", emailVerificado: true });
    repo.usuarios.set("caro", { id: "caro", email: "caro@example.com", emailVerificado: true });
    compras = [entregado()];
    let n = 0;
    deps.reloj = { ahora: () => new Date(AHORA.getTime() + ++n * 60_000) };
    await dejarResena(deps, "ana", { ...datos, puntaje: 5 });
    await dejarResena(deps, "beto", { ...datos, puntaje: 4, nombre: "Beto" });
    await dejarResena(deps, "caro", { ...datos, puntaje: 1, nombre: "Caro" });
    const [a, b] = repo.todas();
    await aprobarResena(deps, a.id, NOAH);
    await aprobarResena(deps, b.id, NOAH);

    const r = await resenasPublicas(deps, "print");
    expect(r).toMatchObject({ cantidad: 2, promedio: 4.5 });
    expect(r.resenas.map((x) => x.nombre)).toEqual(["Beto", "Ana"]);
    expect(r.resenas[0]).toEqual({
      nombre: "Beto",
      puntaje: 4,
      texto: "Hermoso",
      fecha: expect.any(Date),
    });
  });

  it("sin reseñas: promedio null", async () => {
    expect(await resenasPublicas(deps, "print")).toEqual({
      cantidad: 0,
      promedio: null,
      resenas: [],
    });
  });
});
