import { beforeEach, describe, expect, it } from "vitest";
import { pedidoDePrueba } from "../pedidos/pruebas/fabricas";
import type { Pedido } from "../pedidos/tipos";
import {
  cambiarContrasenia,
  cambiarNombre,
  listarMisPedidos,
  miPedido,
  pedidosConDescargas,
  vincularPedidosDeInvitado,
  type DependenciasMiCuenta,
  type PedidosDeCuenta,
} from "./mi-cuenta";
import { RegistroIntentosEnMemoria, RepositorioUsuariosEnMemoria } from "./pruebas/en-memoria";

class PedidosDeCuentaEnMemoria implements PedidosDeCuenta {
  pedidos: Pedido[] = [];

  async deUsuario(usuarioId: string) {
    return this.pedidos.filter((p) => p.usuarioId === usuarioId).map((p) => ({ ...p }));
  }

  async vincularDeInvitado(usuarioId: string, email: string) {
    let n = 0;
    for (const p of this.pedidos) {
      if (p.usuarioId === null && p.comprador.email.toLowerCase() === email) {
        p.usuarioId = usuarioId;
        n++;
      }
    }
    return n;
  }
}

const AHORA = new Date("2026-12-11T15:00:00Z");
let usuarios: RepositorioUsuariosEnMemoria;
let pedidos: PedidosDeCuentaEnMemoria;
let deps: DependenciasMiCuenta;
let ana: string;
let propias: {
  productoId: string;
  estado: "pendiente" | "aprobada" | "rechazada";
  puntaje: number;
}[];

beforeEach(async () => {
  propias = [];
  usuarios = new RepositorioUsuariosEnMemoria();
  pedidos = new PedidosDeCuentaEnMemoria();
  deps = {
    usuarios,
    intentos: new RegistroIntentosEnMemoria(),
    hasheador: {
      hashear: async (c) => `hash:${c}`,
      verificar: async (c, h) => h === `hash:${c}`,
    },
    reloj: { ahora: () => AHORA },
    pedidos,
    prefijoPedido: "NS",
    resenas: { delUsuario: async (id) => (id === ana ? propias : []) },
  };
  const u = await usuarios.crear({
    email: "ana@example.com",
    nombre: "Ana",
    rol: "cliente",
    passwordHash: "hash:vieja-clave",
    emailVerificado: null,
    imagen: null,
  });
  ana = u!.id;
});

const verificar = () => usuarios.actualizar(ana, { emailVerificado: AHORA });

describe("vincular pedidos de invitado", () => {
  beforeEach(() => {
    pedidos.pedidos = [
      pedidoDePrueba({ id: "a1", numero: 1, tokenSeguimiento: "t1" }),
      pedidoDePrueba({
        id: "a2",
        numero: 2,
        tokenSeguimiento: "t2",
        comprador: { email: "ANA@example.com", nombre: "Ana", telefono: null },
      }),
      pedidoDePrueba({
        id: "b1",
        numero: 3,
        tokenSeguimiento: "t3",
        comprador: { email: "beto@example.com", nombre: "Beto", telefono: null },
      }),
      pedidoDePrueba({ id: "c1", numero: 4, tokenSeguimiento: "t4", usuarioId: "otro" }),
    ];
  });

  it("con el email verificado vincula los pedidos de invitado con ese email, una sola vez", async () => {
    await verificar();
    expect(await vincularPedidosDeInvitado(deps, ana)).toBe(2);
    expect(await vincularPedidosDeInvitado(deps, ana)).toBe(0);
    expect(pedidos.pedidos.map((p) => [p.id, p.usuarioId])).toEqual([
      ["a1", ana],
      ["a2", ana],
      ["b1", null],
      ["c1", "otro"],
    ]);
  });

  it("sin el email verificado no vincula nada (cualquiera puede registrar un email ajeno)", async () => {
    expect(await vincularPedidosDeInvitado(deps, ana)).toBe(0);
    expect(pedidos.pedidos.every((p) => p.usuarioId !== ana)).toBe(true);
  });

  it("un usuario que no existe no vincula nada", async () => {
    expect(await vincularPedidosDeInvitado(deps, "nadie")).toBe(0);
  });
});

describe("mis pedidos", () => {
  it("lista los pedidos de la cuenta, del más nuevo al más viejo, con lo que muestra la lista", async () => {
    pedidos.pedidos = [
      pedidoDePrueba({
        id: "a1",
        numero: 7,
        usuarioId: ana,
        tokenSeguimiento: "t7",
        estado: "pagado",
        creadoEn: new Date("2026-12-01T12:00:00Z"),
      }),
      pedidoDePrueba({
        id: "a2",
        numero: 9,
        usuarioId: ana,
        tokenSeguimiento: "t9",
        empresaEnvio: "correo_argentino",
        creadoEn: new Date("2026-12-11T14:50:00Z"),
        venceEn: new Date("2026-12-11T15:20:00Z"),
      }),
      pedidoDePrueba({ id: "x", numero: 8, usuarioId: "otro", tokenSeguimiento: "tx" }),
    ];
    expect(await listarMisPedidos(deps, ana)).toEqual([
      {
        numero: "NS-0009",
        token: "t9",
        creadoEn: new Date("2026-12-11T14:50:00Z"),
        estado: "pendiente_pago",
        estadoTexto: "Esperando el pago",
        medioPago: "mercadopago",
        total: 4900,
        unidades: 3,
        productos: ["Sticker"],
        empresaEnvio: "correo_argentino",
        nombreEmpresaEnvio: "Correo Argentino",
        productosParaResenar: [],
      },
      {
        numero: "NS-0007",
        token: "t7",
        creadoEn: new Date("2026-12-01T12:00:00Z"),
        estado: "pagado",
        estadoTexto: "Pago confirmado: lo estamos preparando",
        medioPago: "mercadopago",
        total: 4900,
        unidades: 3,
        productos: ["Sticker"],
        // Pedido viejo, sin empresa guardada: Andreani.
        empresaEnvio: "andreani",
        nombreEmpresaEnvio: "Andreani",
        // Pago y con el digital: ya se puede reseñar.
        productosParaResenar: [{ productoId: "s", nombre: "Sticker", resena: null }],
      },
    ]);
  });

  it("cada pedido que habilita trae sus productos para reseñar, con la reseña propia si ya la dejó", async () => {
    pedidos.pedidos = [
      pedidoDePrueba({ id: "e", usuarioId: ana, tokenSeguimiento: "te", estado: "entregado" }),
      pedidoDePrueba({ id: "d", usuarioId: ana, tokenSeguimiento: "td", estado: "despachado" }),
    ];
    pedidos.pedidos[1].items = pedidos.pedidos[1].items.filter((i) => i.formato === "fisico");
    propias = [{ productoId: "s", estado: "rechazada", puntaje: 2 }];
    const lista = await listarMisPedidos(deps, ana);
    expect(Object.fromEntries(lista.map((p) => [p.token, p.productosParaResenar]))).toEqual({
      te: [
        {
          productoId: "s",
          nombre: "Sticker",
          resena: { estado: "rechazada", puntaje: 2 },
        },
      ],
      td: [],
    });
  });

  it("antes de listar vincula los pedidos de invitado (si el email está verificado)", async () => {
    pedidos.pedidos = [pedidoDePrueba({ id: "a1", tokenSeguimiento: "t1" })];
    expect(await listarMisPedidos(deps, ana)).toEqual([]);
    await verificar();
    expect((await listarMisPedidos(deps, ana)).map((p) => p.token)).toEqual(["t1"]);
  });

  it("el detalle solo es de un pedido de la cuenta", async () => {
    pedidos.pedidos = [
      pedidoDePrueba({ id: "a1", usuarioId: ana, tokenSeguimiento: "t1" }),
      pedidoDePrueba({ id: "x", usuarioId: "otro", tokenSeguimiento: "tx" }),
      pedidoDePrueba({ id: "g", tokenSeguimiento: "tg" }),
    ];
    expect((await miPedido(deps, ana, "t1"))?.id).toBe("a1");
    expect(await miPedido(deps, ana, "tx")).toBeNull();
    expect(await miPedido(deps, ana, "tg")).toBeNull();
    expect(await miPedido(deps, ana, "nada")).toBeNull();
  });
});

describe("pedidos con descargas", () => {
  it("solo los pagos con algo digital, del más nuevo al más viejo (vinculando antes)", async () => {
    await verificar();
    const soloFisico = pedidoDePrueba({
      id: "f",
      usuarioId: ana,
      estado: "pagado",
      items: [
        {
          productoId: "s",
          nombreProducto: "Sticker",
          formato: "fisico",
          cantidad: 1,
          precioUnitario: 1000,
        },
      ],
    });
    pedidos.pedidos = [
      pedidoDePrueba({
        id: "viejo",
        usuarioId: ana,
        estado: "entregado",
        creadoEn: new Date("2026-11-01T12:00:00Z"),
      }),
      pedidoDePrueba({ id: "sin-pagar", usuarioId: ana, estado: "pendiente_pago" }),
      soloFisico,
      // De invitado con su email: se vincula y aparece.
      pedidoDePrueba({ id: "invitado", estado: "pagado" }),
      pedidoDePrueba({ id: "ajeno", usuarioId: "otro", estado: "pagado" }),
    ];
    expect((await pedidosConDescargas(deps, ana)).map((p) => p.id)).toEqual(["invitado", "viejo"]);
  });
});

describe("datos de la cuenta", () => {
  it("cambia el nombre (sin espacios de más) y valida el largo", async () => {
    expect(await cambiarNombre(deps, ana, "  Ana Pérez ")).toMatchObject({
      ok: true,
      usuario: { id: ana, nombre: "Ana Pérez" },
    });
    expect(await cambiarNombre(deps, ana, "   ")).toEqual({ ok: false, error: "nombre_invalido" });
    expect(await cambiarNombre(deps, ana, "x".repeat(121))).toEqual({
      ok: false,
      error: "nombre_invalido",
    });
    expect(await cambiarNombre(deps, "nadie", "Ana")).toEqual({ ok: false, error: "no_existe" });
  });

  it("cambia la contraseña con la actual y cierra las demás sesiones", async () => {
    const antes = (await usuarios.porId(ana))!.versionSesion;
    const r = await cambiarContrasenia(deps, ana, "vieja-clave", "nueva-clave-1");
    // Devuelve el usuario para emitir de nuevo la cookie de quien la cambió.
    expect(r).toMatchObject({ ok: true, usuario: { id: ana } });
    const despues = await usuarios.porId(ana);
    expect(despues?.passwordHash).toBe("hash:nueva-clave-1");
    expect(despues?.versionSesion).toBe(antes + 1);
  });

  it("con la actual equivocada no la cambia, y limita los intentos", async () => {
    for (let i = 0; i < 5; i++) {
      expect(await cambiarContrasenia(deps, ana, "otra", "nueva-clave-1")).toEqual({
        ok: false,
        error: "contrasenia_incorrecta",
      });
    }
    expect(await cambiarContrasenia(deps, ana, "vieja-clave", "nueva-clave-1")).toEqual({
      ok: false,
      error: "demasiados_intentos",
    });
    expect((await usuarios.porId(ana))?.passwordHash).toBe("hash:vieja-clave");
  });

  it("valida la nueva antes de mirar la actual", async () => {
    expect(await cambiarContrasenia(deps, ana, "vieja-clave", "corta")).toEqual({
      ok: false,
      error: "contrasenia_invalida",
    });
  });

  it("una cuenta solo de Google no tiene contraseña para cambiar", async () => {
    await usuarios.actualizar(ana, { passwordHash: null });
    expect(await cambiarContrasenia(deps, ana, "", "nueva-clave-1")).toEqual({
      ok: false,
      error: "sin_contrasenia",
    });
  });
});
