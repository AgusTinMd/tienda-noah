import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { listarMisPedidos } from "@/core/cuentas/mi-cuenta";
import { crearDependenciasCuentas } from "../cuentas/dependencias";
import { PedidosDeCuentaPrisma } from "./pedidos-de-cuenta";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { RepositorioResenasPrisma } from "./resenas";

const db = clienteDePruebas();
afterAll(() => db.$disconnect());

const deps = () => ({
  ...crearDependenciasCuentas(db),
  pedidos: new PedidosDeCuentaPrisma(db),
  prefijoPedido: "NS",
  resenas: new RepositorioResenasPrisma(db),
});

async function pedido(token: string, email: string, usuarioId: string | null = null) {
  return db.pedido.create({
    data: {
      emailComprador: email,
      nombreComprador: "Ana",
      subtotal: 1000,
      costoEnvio: 0,
      total: 1000,
      medioPago: "transferencia",
      estado: "pagado",
      tokenSeguimiento: token,
      usuarioId,
      items: {
        create: {
          productoId: "p",
          formato: "digital",
          cantidad: 1,
          precioUnitario: 1000,
          nombreProducto: "Print",
        },
      },
    },
  });
}

let ana: string;
let beto: string;

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  await db.producto.create({ data: { id: "p", slug: "print", nombre: "Print" } });
  ana = (await db.user.create({ data: { email: "ana@example.com", name: "Ana" } })).id;
  beto = (await db.user.create({ data: { email: "beto@example.com", name: "Beto" } })).id;
});

describe("pedidos de la cuenta con Prisma", () => {
  it("con el email confirmado vincula los de invitado (sin importar mayúsculas), sin tocar otros", async () => {
    await pedido("t1", "ana@example.com");
    await pedido("t2", "Ana@Example.com");
    await pedido("t3", "beto@example.com");
    await pedido("t4", "ana@example.com", beto);

    // Sin confirmar el email, nada.
    expect(await listarMisPedidos(deps(), ana)).toEqual([]);

    await db.user.update({ where: { id: ana }, data: { emailVerified: new Date() } });
    const lista = await listarMisPedidos(deps(), ana);
    expect(lista.map((p) => p.token).sort()).toEqual(["t1", "t2"]);
    expect(lista[0]).toMatchObject({ estado: "pagado", total: 1000, productos: ["Print"] });

    const filas = await db.pedido.findMany({ orderBy: { tokenSeguimiento: "asc" } });
    expect(filas.map((f) => [f.tokenSeguimiento, f.usuarioId])).toEqual([
      ["t1", ana],
      ["t2", ana],
      ["t3", null],
      ["t4", beto],
    ]);
    // Otra vez no vincula nada más.
    expect(await new PedidosDeCuentaPrisma(db).vincularDeInvitado(ana, "ana@example.com")).toBe(0);
  });
});
