import { beforeEach, describe, expect, it } from "vitest";
import { ResenasEnMemoria } from "./pruebas/en-memoria";
import {
  aprobarResena,
  autorPublico,
  dejarResena,
  listarResenasPanel,
  productosParaResenar,
  RESENAS,
  rechazarResena,
  resenasPublicas,
  type DependenciasResenas,
  type PedidoParaResenar,
} from "./resenas";

const AHORA = new Date("2026-12-11T15:00:00Z");
const NOAH = { usuarioId: "admin", email: "noah@example.com" };
const ANA = {
  id: "ana",
  email: "ana@example.com",
  nombre: "Ana María López",
  emailVerificado: true,
};
let repo: ResenasEnMemoria;
let deps: DependenciasResenas;

const pedido = (cambios: Partial<PedidoParaResenar> = {}): PedidoParaResenar => ({
  id: "ped1",
  numero: 12,
  token: "tok1",
  usuarioId: "ana",
  emailComprador: "ana@example.com",
  estado: "entregado",
  items: [{ productoId: "print", nombre: "Print Árbol", formato: "fisico" }],
  ...cambios,
});

beforeEach(() => {
  repo = new ResenasEnMemoria();
  repo.productos.set("print", { id: "print", nombre: "Print Árbol", slug: "print-arbol" });
  repo.usuarios.set("ana", ANA);
  repo.pedidos.set("tok1", pedido());
  deps = { resenas: repo, reloj: { ahora: () => AHORA }, prefijoPedido: "NS" };
});

const datos = {
  pedidoToken: "tok1",
  productoId: "print",
  puntaje: 5,
  texto: "  Hermoso, llegó perfecto  ",
};

describe("autor público", () => {
  it("solo el primer nombre; sin nombre, «Cliente»", () => {
    expect(autorPublico("  ana maría ")).toBe("Ana");
    expect(autorPublico("")).toBe("Cliente");
  });
});

describe("dejar la reseña", () => {
  it("con un pedido entregado propio: entra pendiente, con el primer nombre y el texto limpio", async () => {
    expect(await dejarResena(deps, "ana", datos)).toEqual({ ok: true });
    expect(repo.todas()[0]).toMatchObject({
      pedidoId: "ped1",
      usuarioId: "ana",
      productoId: "print",
      autor: "Ana",
      texto: "Hermoso, llegó perfecto",
      estado: "pendiente",
      creadaEn: AHORA,
    });
  });

  it("valida puntaje y texto (de 10 a 1000 caracteres)", async () => {
    for (const puntaje of [0, 6, 4.5, Number.NaN]) {
      expect(await dejarResena(deps, "ana", { ...datos, puntaje })).toEqual({
        ok: false,
        error: "datos_invalidos",
        campo: "puntaje",
      });
    }
    for (const texto of ["  corto   ", "x".repeat(RESENAS.textoMaximo + 1)]) {
      expect(await dejarResena(deps, "ana", { ...datos, texto })).toEqual({
        ok: false,
        error: "datos_invalidos",
        campo: "texto",
      });
    }
    expect(repo.todas()).toEqual([]);
  });

  it("no_entregado: pedido sin entregar, ajeno, inexistente o sin ese producto", async () => {
    repo.pedidos.set("t2", pedido({ token: "t2", estado: "despachado" }));
    repo.pedidos.set(
      "t3",
      pedido({ token: "t3", usuarioId: "beto", emailComprador: "beto@example.com" }),
    );
    for (const pedidoToken of ["t2", "t3", "nada"]) {
      expect(await dejarResena(deps, "ana", { ...datos, pedidoToken })).toEqual({
        ok: false,
        error: "no_entregado",
      });
    }
    expect(await dejarResena(deps, "ana", { ...datos, productoId: "otro" })).toEqual({
      ok: false,
      error: "no_entregado",
    });
  });

  it("un digital alcanza con el pedido pago; uno de invitado, con el email confirmado", async () => {
    repo.pedidos.set(
      "dig",
      pedido({
        token: "dig",
        usuarioId: null,
        emailComprador: "ANA@example.com",
        estado: "pagado",
        items: [{ productoId: "print", nombre: "Print Árbol", formato: "digital" }],
      }),
    );
    repo.usuarios.set("ana", { ...ANA, emailVerificado: false });
    expect(await dejarResena(deps, "ana", { ...datos, pedidoToken: "dig" })).toMatchObject({
      error: "no_entregado",
    });
    repo.usuarios.set("ana", ANA);
    expect(await dejarResena(deps, "ana", { ...datos, pedidoToken: "dig" })).toMatchObject({
      ok: true,
    });
  });

  it("una por producto y por persona: la segunda es ya_resenado", async () => {
    await dejarResena(deps, "ana", datos);
    repo.pedidos.set("t4", pedido({ id: "ped4", token: "t4" }));
    expect(await dejarResena(deps, "ana", { ...datos, pedidoToken: "t4" })).toEqual({
      ok: false,
      error: "ya_resenado",
    });
    expect(repo.todas()).toHaveLength(1);
  });
});

describe("productos para reseñar (Mi cuenta)", () => {
  it("de un pedido entregado: cada producto una vez, con su reseña si ya la dejó", async () => {
    const p = pedido({
      items: [
        { productoId: "print", nombre: "Print Árbol", formato: "fisico" },
        { productoId: "print", nombre: "Print Árbol", formato: "digital" },
        { productoId: "sticker", nombre: "Sticker", formato: "fisico" },
      ],
    });
    await dejarResena(deps, "ana", { ...datos, puntaje: 4 });
    expect(productosParaResenar(p, await repo.delUsuario("ana"))).toEqual([
      { productoId: "print", nombre: "Print Árbol", resena: { estado: "pendiente", puntaje: 4 } },
      { productoId: "sticker", nombre: "Sticker", resena: null },
    ]);
  });

  it("un pedido que no habilita no trae productos", () => {
    expect(productosParaResenar(pedido({ estado: "despachado" }), [])).toEqual([]);
  });
});

describe("moderación", () => {
  beforeEach(async () => {
    await dejarResena(deps, "ana", datos);
  });

  it("lista con producto, autor, email y número de pedido", async () => {
    const [r] = repo.todas();
    expect(await listarResenasPanel(deps, { estado: "pendiente" })).toEqual([
      {
        id: r.id,
        producto: { nombre: "Print Árbol", slug: "print-arbol" },
        autor: "Ana",
        email: "ana@example.com",
        pedidoNumero: "NS-0012",
        puntaje: 5,
        texto: "Hermoso, llegó perfecto",
        creadaEn: AHORA,
        estado: "pendiente",
        motivoRechazo: null,
      },
    ]);
    expect(await listarResenasPanel(deps, { estado: "aprobada" })).toEqual([]);
  });

  it("aprobar y rechazar (motivo de 1 a 300) quedan auditados", async () => {
    const [r] = repo.todas();
    for (const motivo of ["  ", "x".repeat(RESENAS.motivoMaximo + 1)]) {
      expect(await rechazarResena(deps, r.id, motivo, NOAH)).toEqual({
        ok: false,
        error: "motivo_invalido",
      });
    }
    expect(await rechazarResena(deps, r.id, "Tiene datos personales", NOAH)).toEqual({
      ok: true,
      productoId: "print",
    });
    expect(repo.todas()[0]).toMatchObject({
      estado: "rechazada",
      motivoRechazo: "Tiene datos personales",
      moderadoEn: AHORA,
      moderador: "noah@example.com",
    });
    expect(await aprobarResena(deps, r.id, NOAH)).toEqual({ ok: true, productoId: "print" });
    expect(repo.todas()[0]).toMatchObject({ estado: "aprobada", motivoRechazo: null });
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
    let n = 0;
    deps.reloj = { ahora: () => new Date(AHORA.getTime() + ++n * 60_000) };
    for (const [id, nombre, puntaje] of [
      ["ana", "Ana", 5],
      ["beto", "Beto Gómez", 4],
      ["caro", "Caro", 1],
    ] as const) {
      repo.usuarios.set(id, { id, email: `${id}@example.com`, nombre, emailVerificado: true });
      repo.pedidos.set(`t-${id}`, pedido({ id: `p-${id}`, token: `t-${id}`, usuarioId: id }));
      await dejarResena(deps, id, { ...datos, pedidoToken: `t-${id}`, puntaje });
    }
    const [a, b] = repo.todas();
    await aprobarResena(deps, a.id, NOAH);
    await aprobarResena(deps, b.id, NOAH);

    const r = await resenasPublicas(deps, "print");
    expect(r.resumen).toEqual({ cantidad: 2, promedio: 4.5 });
    expect(r.resenas).toEqual([
      {
        id: b.id,
        autor: "Beto",
        puntaje: 4,
        texto: "Hermoso, llegó perfecto",
        creadaEn: b.creadaEn,
      },
      {
        id: a.id,
        autor: "Ana",
        puntaje: 5,
        texto: "Hermoso, llegó perfecto",
        creadaEn: a.creadaEn,
      },
    ]);
  });

  it("sin reseñas: promedio null", async () => {
    expect(await resenasPublicas(deps, "print")).toEqual({
      resumen: { cantidad: 0, promedio: null },
      resenas: [],
    });
  });
});
