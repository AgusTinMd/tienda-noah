import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  enviarArrepentimientosPendientes,
  solicitarArrepentimiento,
  type DependenciasArrepentimiento,
} from "@/core/arrepentimiento/arrepentimiento";
import type { EmailSaliente } from "@/core/emails/tipos";
import {
  cambiarEstadoArrepentimiento,
  detalleArrepentimiento,
  listarArrepentimientos,
} from "@/core/arrepentimiento/panel";
import {
  ArrepentimientosPrisma,
  PanelArrepentimientosPrisma,
  PedidosParaArrepentimientoPrisma,
} from "./arrepentimientos";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { RegistroIntentosPrisma } from "./repositorio-usuarios";

const db = clienteDePruebas();
afterAll(() => db.$disconnect());

let enviados: EmailSaliente[];
let pendientes: Promise<unknown>[];
let codigo = 0;
const deps = (): DependenciasArrepentimiento => ({
  repositorio: new ArrepentimientosPrisma(db),
  pedidos: new PedidosParaArrepentimientoPrisma(db),
  intentos: new RegistroIntentosPrisma(db),
  reloj: { ahora: () => new Date() },
  generarCodigo: () => `ARR-PRUEBA${++codigo}`,
  enviador: { enviar: async (e) => (enviados.push(e), { ok: true }) },
  plantillas: {
    comprador: (d) => ({ asunto: `comprador ${d.codigo}`, html: "", texto: "" }),
    noah: (d) => ({ asunto: `noah ${d.pedido?.numero ?? "sin pedido"}`, html: "", texto: "" }),
    resumenNoah: (l) => ({ asunto: `resumen ${l.length}`, html: "", texto: "" }),
  },
  destinatarioNoah: async () => "noah@example.com",
  tienda: { nombre: "Tienda", prefijoPedido: "NS", url: "https://tienda.test" },
  linkPanel: (id) => `https://t/panel/${id}`,
  linkPanelArrepentimientos: "https://t/panel/arrepentimientos",
  enSegundoPlano: (tarea) => void pendientes.push(tarea()),
});

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  enviados = [];
  pendientes = [];
});

async function pedido(email: string) {
  return db.pedido.create({
    data: {
      emailComprador: email,
      nombreComprador: "Ana",
      subtotal: 1000,
      costoEnvio: 0,
      total: 1000,
      medioPago: "transferencia",
      estado: "entregado",
      entregadoEn: new Date(),
      tokenSeguimiento: `t-${email}`,
    },
  });
}

describe("solicitudes de arrepentimiento con Prisma", () => {
  it("guarda la solicitud vinculada al pedido por número y email, y marca los emails enviados", async () => {
    const p = await pedido("ana@example.com");
    const r = await solicitarArrepentimiento(
      deps(),
      {
        numeroPedido: `NS-${String(p.numero).padStart(4, "0")}`,
        email: "ANA@example.com",
        nombre: "Ana",
      },
      "1.1.1.1",
    );
    expect(r).toMatchObject({ ok: true });
    await Promise.all(pendientes);

    const guardada = await db.solicitudArrepentimiento.findFirstOrThrow();
    expect(guardada).toMatchObject({ pedidoId: p.id, email: "ana@example.com", motivo: null });
    expect(guardada.emailCompradorEn).not.toBeNull();
    expect(guardada.avisoNoahEn).not.toBeNull();
    expect(enviados.map((e) => e.asunto)).toEqual([
      `comprador ${guardada.codigo}`,
      `noah NS-${String(p.numero).padStart(4, "0")}`,
    ]);
  });

  it("si el email no es el del pedido, la guarda igual, sin vincular", async () => {
    const p = await pedido("ana@example.com");
    await solicitarArrepentimiento(
      deps(),
      { numeroPedido: String(p.numero), email: "otra@example.com", nombre: "Otra" },
      null,
    );
    expect((await db.solicitudArrepentimiento.findFirstOrThrow()).pedidoId).toBeNull();
  });

  it("el código no se repite y el cron reintenta solo lo que falta", async () => {
    const repo = new ArrepentimientosPrisma(db);
    const base = {
      numeroPedido: "NS-1",
      email: "a@b.co",
      nombre: "A",
      motivo: null,
      pedidoId: null,
      creadaEn: new Date(),
    };
    expect(await repo.crear({ ...base, codigo: "ARR-UNO" })).not.toBeNull();
    expect(await repo.crear({ ...base, codigo: "ARR-UNO" })).toBeNull();

    expect(await enviarArrepentimientosPendientes(deps())).toEqual({ enviados: 2, pendientes: 0 });
    expect(await enviarArrepentimientosPendientes(deps())).toEqual({ enviados: 0, pendientes: 0 });
  });
});

describe("panel de solicitudes con Prisma", () => {
  it("lista con el pedido, cambia el estado con nota y deja el evento con el admin", async () => {
    const p = await pedido("ana@example.com");
    await solicitarArrepentimiento(
      deps(),
      { numeroPedido: String(p.numero), email: "ana@example.com", nombre: "Ana" },
      null,
    );
    await solicitarArrepentimiento(
      deps(),
      { numeroPedido: "999", email: "otra@example.com", nombre: "Otra" },
      null,
    );
    await Promise.all(pendientes);
    const admin = await db.user.create({ data: { email: "noah@example.com", rol: "admin" } });
    const panel = {
      repositorio: new PanelArrepentimientosPrisma(db),
      reloj: { ahora: () => new Date() },
      prefijoPedido: "NS",
    };

    const lista = await listarArrepentimientos(panel, {});
    expect(lista.total).toBe(2);
    expect(lista.solicitudes.map((s) => [s.nombre, s.coincide, s.estado])).toEqual([
      ["Otra", false, "pendiente"],
      ["Ana", true, "pendiente"],
    ]);
    const ana = lista.solicitudes[1];
    expect(ana.pedido).toMatchObject({ id: p.id, estado: "entregado", dentroDelPlazo: true });

    expect(
      await cambiarEstadoArrepentimiento(
        panel,
        ana.id,
        { estado: "en_curso", nota: "Le escribí" },
        { usuarioId: admin.id, email: admin.email },
      ),
    ).toEqual({ ok: true });
    const d = await detalleArrepentimiento(panel, ana.id);
    expect(d).toMatchObject({ estado: "en_curso", nota: "Le escribí" });
    expect(d?.historial).toMatchObject([
      { de: "pendiente", a: "en_curso", nota: "Le escribí", autor: "noah@example.com" },
    ]);
    expect((await listarArrepentimientos(panel, { estado: "en_curso" })).total).toBe(1);
  });
});

describe("tope por email con Prisma", () => {
  it("pasado el tope la guarda limitada y el cron la manda en el resumen, una sola vez", async () => {
    const d = { numeroPedido: "NS-1", email: "ana@example.com", nombre: "Ana" };
    for (let i = 0; i < 4; i++) await solicitarArrepentimiento(deps(), d, null);
    await Promise.all(pendientes);
    const filas = await db.solicitudArrepentimiento.findMany({ orderBy: { creadaEn: "asc" } });
    expect(filas.map((f) => f.limitada)).toEqual([false, false, false, true]);
    expect(filas[3]).toMatchObject({ emailCompradorEn: null, avisoNoahEn: null });

    enviados = [];
    expect(await enviarArrepentimientosPendientes(deps())).toEqual({ enviados: 1, pendientes: 0 });
    expect(enviados.map((e) => e.asunto)).toEqual(["resumen 1"]);
    expect(await enviarArrepentimientosPendientes(deps())).toEqual({ enviados: 0, pendientes: 0 });

    // Otra limitada el mismo día espera; cuando pasó un día del último resumen, sale.
    await solicitarArrepentimiento(deps(), d, null);
    expect(await enviarArrepentimientosPendientes(deps())).toEqual({ enviados: 0, pendientes: 0 });
    await db.solicitudArrepentimiento.updateMany({
      where: { limitada: true, avisoNoahEn: { not: null } },
      data: { avisoNoahEn: new Date(Date.now() - 24 * 3600_000 - 60_000) },
    });
    expect(await enviarArrepentimientosPendientes(deps())).toEqual({ enviados: 1, pendientes: 0 });
    expect(
      await db.solicitudArrepentimiento.count({ where: { limitada: true, avisoNoahEn: null } }),
    ).toBe(0);
  });
});
