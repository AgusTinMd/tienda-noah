import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  aprobarResena,
  dejarResena,
  listarResenasPanel,
  productosParaResenar,
  rechazarResena,
  resenasPublicas,
  type DependenciasResenas,
} from "@/core/resenas/resenas";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { RepositorioResenasPrisma } from "./resenas";

const db = clienteDePruebas();
afterAll(() => db.$disconnect());

const repo = new RepositorioResenasPrisma(db);
const deps = (): DependenciasResenas => ({
  resenas: repo,
  reloj: { ahora: () => new Date() },
  prefijoPedido: "NS",
});

let print: string;
let ana: string;
let admin: { usuarioId: string; email: string };
let n = 0;

async function pedido(datos: {
  usuarioId?: string | null;
  email?: string;
  estado: "pagado" | "despachado" | "entregado";
  formato: "fisico" | "digital";
}) {
  const token = `tok-${++n}`;
  await db.pedido.create({
    data: {
      usuarioId: datos.usuarioId ?? null,
      emailComprador: datos.email ?? "ana@example.com",
      nombreComprador: "Ana",
      subtotal: 1000,
      costoEnvio: 0,
      total: 1000,
      medioPago: "mercadopago",
      estado: datos.estado,
      tokenSeguimiento: token,
      items: {
        create: {
          productoId: print,
          formato: datos.formato,
          cantidad: 1,
          precioUnitario: 1000,
          nombreProducto: "Print",
        },
      },
    },
  });
  return token;
}

const resena = (pedidoToken: string, puntaje = 5) => ({
  pedidoToken,
  productoId: print,
  puntaje,
  texto: "Llegó perfecto, gracias",
});

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  print = (await db.producto.create({ data: { slug: "print", nombre: "Print" } })).id;
  ana = (await db.user.create({ data: { email: "ana@example.com", name: "ana maría" } })).id;
  const noah = await db.user.create({ data: { email: "noah@example.com", rol: "admin" } });
  admin = { usuarioId: noah.id, email: noah.email };
});

describe("reseñas con Prisma", () => {
  it("habilita con un pedido entregado propio, no con uno despachado", async () => {
    const despachado = await pedido({ usuarioId: ana, estado: "despachado", formato: "fisico" });
    expect(await dejarResena(deps(), ana, resena(despachado))).toMatchObject({
      error: "no_entregado",
    });
    const entregado = await pedido({ usuarioId: ana, estado: "entregado", formato: "fisico" });
    const p = (await repo.pedidoPorToken(entregado))!;
    expect(productosParaResenar(p, [])).toEqual([
      { productoId: print, nombre: "Print", resena: null },
    ]);
    expect(await dejarResena(deps(), ana, resena(entregado))).toEqual({ ok: true });
    expect(productosParaResenar(p, await repo.delUsuario(ana))[0].resena).toEqual({
      estado: "pendiente",
      puntaje: 5,
    });
  });

  it("un pedido de invitado cuenta solo con el email confirmado; digital pago alcanza", async () => {
    const t = await pedido({ email: "ANA@example.com", estado: "pagado", formato: "digital" });
    expect(await dejarResena(deps(), ana, resena(t))).toMatchObject({ error: "no_entregado" });
    await db.user.update({ where: { id: ana }, data: { emailVerified: new Date() } });
    expect(await dejarResena(deps(), ana, resena(t))).toEqual({ ok: true });
  });

  it("una por persona y producto, moderación auditada y solo aprobadas en la ficha", async () => {
    const t1 = await pedido({ usuarioId: ana, estado: "entregado", formato: "fisico" });
    const t2 = await pedido({ usuarioId: ana, estado: "entregado", formato: "fisico" });
    expect(await dejarResena(deps(), ana, resena(t1, 4))).toEqual({ ok: true });
    expect(await dejarResena(deps(), ana, resena(t2))).toEqual({
      ok: false,
      error: "ya_resenado",
    });
    const [r] = await listarResenasPanel(deps(), { estado: "pendiente" });
    expect(r).toMatchObject({
      autor: "Ana",
      email: "ana@example.com",
      producto: { slug: "print" },
      pedidoNumero: expect.stringMatching(/^NS-\d{4}$/),
    });
    expect((await resenasPublicas(deps(), print)).resumen.cantidad).toBe(0);

    await rechazarResena(deps(), r.id, "Spam", admin);
    expect(await db.resena.findUniqueOrThrow({ where: { id: r.id } })).toMatchObject({
      estado: "rechazada",
      motivoRechazo: "Spam",
      moderador: "noah@example.com",
    });
    await aprobarResena(deps(), r.id, admin);
    const publicas = await resenasPublicas(deps(), print);
    expect(publicas.resumen).toEqual({ cantidad: 1, promedio: 4 });
    expect(publicas.resenas[0]).toMatchObject({ autor: "Ana", puntaje: 4 });
    const cambios = await db.cambioConfiguracion.findMany();
    expect(cambios.map((c) => c.detalle).sort()).toEqual([
      "Reseñas: aprobó la reseña de Ana sobre Print",
      "Reseñas: rechazó la reseña de Ana sobre Print (Spam)",
    ]);
  });
});
