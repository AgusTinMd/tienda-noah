import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { crearPedido, registrarPagoAprobado } from "@/core/pedidos/casos-de-uso";
import { crearDependencias } from "../dependencias";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { RepositorioDescargasPrisma } from "./repositorio-descargas";

const db = clienteDePruebas();
const repositorio = new RepositorioDescargasPrisma(db);

afterAll(() => db.$disconnect());

let print: string;
let archivos: { png: string; zip: string; otro: string };
let pedido: string;

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  const crear = (slug: string, nombres: string[]) =>
    db.producto.create({
      data: {
        slug,
        nombre: slug,
        formatoDigital: {
          create: {
            precio: 2500,
            archivos: {
              create: nombres.map((n) => ({ nombre: n, ruta: `digitales/${slug}/${n}` })),
            },
          },
        },
      },
      include: { formatoDigital: { include: { archivos: true } } },
    });
  const p = await crear("print", ["print.png", "print-hd.zip"]);
  const o = await crear("otro", ["otro.png"]);
  print = p.id;
  const id = (nombre: string) => p.formatoDigital!.archivos.find((a) => a.nombre === nombre)!.id;
  archivos = {
    png: id("print.png"),
    zip: id("print-hd.zip"),
    otro: o.formatoDigital!.archivos[0].id,
  };
  pedido = (
    await db.pedido.create({
      data: {
        emailComprador: "ana@example.com",
        nombreComprador: "Ana",
        subtotal: 2500,
        costoEnvio: 0,
        total: 2500,
        medioPago: "mercadopago",
        estado: "entregado",
        tokenSeguimiento: "tok",
      },
    })
  ).id;
});

describe("RepositorioDescargasPrisma", () => {
  it("lista los archivos de los productos pedidos, con su producto", async () => {
    const encontrados = await repositorio.archivosDeProductos([print]);
    expect(encontrados).toEqual([
      {
        id: archivos.zip,
        productoId: print,
        nombre: "print-hd.zip",
        ruta: "digitales/print/print-hd.zip",
      },
      {
        id: archivos.png,
        productoId: print,
        nombre: "print.png",
        ruta: "digitales/print/print.png",
      },
    ]);
  });

  it("registra las descargas una sola vez y las devuelve con su archivo", async () => {
    await repositorio.registrar(pedido, [archivos.png, archivos.zip]);
    await repositorio.registrar(pedido, [archivos.png]);
    const descargas = await repositorio.delPedido(pedido);
    expect(descargas.map((d) => d.archivo.nombre).sort()).toEqual(["print-hd.zip", "print.png"]);
    expect(descargas.every((d) => d.archivo.productoId === print)).toBe(true);
    expect(await db.descarga.count()).toBe(2);
  });

  it("no hace nada sin archivos", async () => {
    await repositorio.registrar(pedido, []);
    expect(await repositorio.delPedido(pedido)).toEqual([]);
  });

  it("registra cada bajada: suma la cantidad y la primera fecha no cambia", async () => {
    await repositorio.registrar(pedido, [archivos.png]);
    const [d] = await repositorio.delPedido(pedido);
    expect(d).toMatchObject({ cantidad: 0, primeraDescargaEn: null });

    expect(await repositorio.paraBajar(d.id)).toMatchObject({
      archivo: { nombre: "print.png", productoId: print },
      tokenPedido: "tok",
      estadoPedido: "entregado",
    });
    expect(await repositorio.paraBajar("no-existe")).toBeNull();

    const primera = new Date("2026-12-10T12:00:00Z");
    await Promise.all([
      repositorio.registrarBajada(d.id, primera),
      repositorio.registrarBajada(d.id, new Date("2026-12-10T12:00:01Z")),
    ]);
    await repositorio.registrarBajada(d.id, new Date("2026-12-11T12:00:00Z"));
    const [despues] = await repositorio.delPedido(pedido);
    expect(despues.cantidad).toBe(3);
    // Dos clics a la vez: queda la fecha de uno de ellos, nunca la del tercero.
    expect(despues.primeraDescargaEn!.getTime()).toBeLessThan(
      new Date("2026-12-11T00:00:00Z").getTime(),
    );
  });
});

describe("al pagarse un pedido digital (dependencias de la app)", () => {
  it("queda entregado y con sus descargas registradas", async () => {
    const { pedidos } = crearDependencias(db, { enviador: { enviar: async () => ({ ok: true }) } });
    const creado = await crearPedido(pedidos, {
      usuarioId: null,
      comprador: { email: "ana@example.com", nombre: "Ana", telefono: null },
      direccion: null,
      items: [{ productoId: print, formato: "digital", cantidad: 1 }],
      medioPago: "mercadopago",
    });
    if (!creado.ok) throw new Error(JSON.stringify(creado));
    const pagado = await registrarPagoAprobado(pedidos, creado.pedido.id, "pago-1");
    expect(pagado.ok && pagado.pedido.estado).toBe("entregado");
    const descargas = await repositorio.delPedido(creado.pedido.id);
    expect(descargas.map((d) => d.archivo.id).sort()).toEqual([archivos.png, archivos.zip].sort());
  });
});
