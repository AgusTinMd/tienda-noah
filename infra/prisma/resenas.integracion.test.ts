import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  aprobarResena,
  dejarResena,
  listarResenasPanel,
  miResena,
  rechazarResena,
  resenasPublicas,
  type DependenciasResenas,
} from "@/core/resenas/resenas";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { ComprasParaResenarPrisma, RepositorioResenasPrisma } from "./resenas";

const db = clienteDePruebas();
afterAll(() => db.$disconnect());

const deps = (): DependenciasResenas => ({
  resenas: new RepositorioResenasPrisma(db),
  compras: new ComprasParaResenarPrisma(db),
  reloj: { ahora: () => new Date() },
});

let print: string;
let ana: string;
let admin: { usuarioId: string; email: string };

async function pedido(datos: {
  usuarioId?: string | null;
  email?: string;
  estado: "pagado" | "despachado" | "entregado";
  formato: "fisico" | "digital";
}) {
  return db.pedido.create({
    data: {
      usuarioId: datos.usuarioId ?? null,
      emailComprador: datos.email ?? "ana@example.com",
      nombreComprador: "Ana",
      subtotal: 1000,
      costoEnvio: 0,
      total: 1000,
      medioPago: "mercadopago",
      estado: datos.estado,
      tokenSeguimiento: `tok-${Math.random()}`,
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
}

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  print = (await db.producto.create({ data: { slug: "print", nombre: "Print" } })).id;
  ana = (await db.user.create({ data: { email: "ana@example.com" } })).id;
  const noah = await db.user.create({ data: { email: "noah@example.com", rol: "admin" } });
  admin = { usuarioId: noah.id, email: noah.email };
});

describe("reseñas con Prisma", () => {
  it("habilita con un pedido entregado de la cuenta, no con uno despachado", async () => {
    await pedido({ usuarioId: ana, estado: "despachado", formato: "fisico" });
    expect((await miResena(deps(), ana, print)).puedeResenar).toBe(false);
    await pedido({ usuarioId: ana, estado: "entregado", formato: "fisico" });
    expect((await miResena(deps(), ana, print)).puedeResenar).toBe(true);
  });

  it("un pedido de invitado cuenta solo con el email confirmado; digital pago alcanza", async () => {
    await pedido({ email: "ANA@example.com", estado: "pagado", formato: "digital" });
    expect((await miResena(deps(), ana, print)).puedeResenar).toBe(false);
    await db.user.update({ where: { id: ana }, data: { emailVerified: new Date() } });
    expect((await miResena(deps(), ana, print)).puedeResenar).toBe(true);
  });

  it("una por persona y producto, moderación auditada y solo aprobadas en la ficha", async () => {
    await pedido({ usuarioId: ana, estado: "entregado", formato: "fisico" });
    await dejarResena(deps(), ana, {
      productoId: print,
      puntaje: 4,
      texto: "Linda",
      nombre: "Ana",
    });
    await dejarResena(deps(), ana, { productoId: print, puntaje: 5, texto: "Más", nombre: "Ana" });
    const [r] = await listarResenasPanel(deps(), { estado: "pendiente" });
    expect(await db.resena.count()).toBe(1);
    expect(r).toMatchObject({ puntaje: 5, email: "ana@example.com", producto: { slug: "print" } });
    expect((await resenasPublicas(deps(), print)).cantidad).toBe(0);

    await rechazarResena(deps(), r.id, "Spam", admin);
    expect(await db.resena.findUniqueOrThrow({ where: { id: r.id } })).toMatchObject({
      estado: "rechazada",
      motivoRechazo: "Spam",
      moderador: "noah@example.com",
    });
    await aprobarResena(deps(), r.id, admin);
    expect(await resenasPublicas(deps(), print)).toMatchObject({ cantidad: 1, promedio: 5 });
    const cambios = await db.cambioConfiguracion.findMany();
    expect(cambios.map((c) => c.email)).toEqual(["noah@example.com", "noah@example.com"]);
    expect(cambios.map((c) => c.detalle).sort()).toEqual([
      "Reseñas: aprobó la reseña de Ana sobre Print",
      "Reseñas: rechazó la reseña de Ana sobre Print (Spam)",
    ]);
  });
});
