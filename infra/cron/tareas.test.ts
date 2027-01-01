import { beforeEach, describe, expect, it, vi } from "vitest";
import { productoDePrueba } from "@/core/catalogo/pruebas/fabricas";
import { RepositorioCatalogoEnMemoria } from "@/core/catalogo/pruebas/repositorio-en-memoria";
import { crearPedido } from "@/core/pedidos/casos-de-uso";
import { RepositorioPedidosEnMemoria } from "@/core/pedidos/pruebas/repositorio-en-memoria";
import {
  ColaEmailsEnMemoria,
  EnviadorFalso,
  plantillasDePrueba,
} from "@/core/emails/pruebas/en-memoria";
import { RegistroIntentosEnMemoria } from "@/core/cuentas/pruebas/en-memoria";
import {
  ArrepentimientosEnMemoria,
  PedidosParaArrepentimientoEnMemoria,
} from "@/core/arrepentimiento/pruebas/en-memoria";
import { autorizado, ejecutarTarea, esTareaCron, type DependenciasCron } from "./tareas";

const HORA = 60 * 60 * 1000;
let ahora: Date;
let repositorio: RepositorioPedidosEnMemoria;
let deps: DependenciasCron;
let cola: ColaEmailsEnMemoria;
let recordatorios: string[];
let intentos: RegistroIntentosEnMemoria;
let arrepentimientos: ArrepentimientosEnMemoria;

beforeEach(() => {
  ahora = new Date("2026-12-10T12:00:00-03:00");
  const reloj = { ahora: () => ahora };
  repositorio = new RepositorioPedidosEnMemoria({ pin: 3 });
  recordatorios = [];
  cola = new ColaEmailsEnMemoria();
  intentos = new RegistroIntentosEnMemoria();
  arrepentimientos = new ArrepentimientosEnMemoria();
  let token = 0;
  deps = {
    repositorio,
    reloj,
    tokens: { token: () => `t-${++token}` },
    cotizador: {
      cotizar: async () => ({
        zonaEnvioId: "z",
        nombreZona: "Z",
        opciones: [{ empresa: "andreani", costo: 100, plazoEstimado: "" }],
      }),
    },
    catalogo: {
      repositorio: new RepositorioCatalogoEnMemoria([
        productoDePrueba({ id: "pin", formatoFisico: { precio: 1000, stock: 3 } }),
      ]),
      configuracion: { diaCorteMailClub: async () => 20 },
      reloj,
    },
    avisar: async (pedido, tipo) => {
      if (tipo === "recordatorio_transferencia") recordatorios.push(pedido.id);
    },
    intentos,
    arrepentimientos: {
      repositorio: arrepentimientos,
      pedidos: new PedidosParaArrepentimientoEnMemoria(),
      intentos,
      reloj,
      generarCodigo: () => "ARR-X",
      enviador: new EnviadorFalso(),
      plantillas: {
        comprador: () => ({ asunto: "c", html: "", texto: "" }),
        noah: () => ({ asunto: "n", html: "", texto: "" }),
        resumenNoah: () => ({ asunto: "r", html: "", texto: "" }),
      },
      destinatarioNoah: async () => "noah@example.com",
      tienda: { nombre: "Tienda", prefijoPedido: "NS", url: "https://t" },
      linkPanel: (id) => `/panel/${id}`,
      linkPanelArrepentimientos: "/panel/arrepentimientos",
      enSegundoPlano: () => {},
    },
    emails: {
      cola,
      enviador: new EnviadorFalso(),
      plantillas: plantillasDePrueba,
      pedidos: repositorio,
      transferencia: { datosBancarios: async () => ({ alias: "a", cbu: "c", titular: "t" }) },
      reloj,
      tienda: { nombre: "Tienda", prefijoPedido: "NS", linkPedido: (t) => `/pedido/${t}` },
    },
  };
});

async function pedido(medioPago: "mercadopago" | "transferencia") {
  const r = await crearPedido(deps, {
    usuarioId: null,
    comprador: { email: "ana@example.com", nombre: "Ana", telefono: null },
    direccion: { calle: "x", ciudad: "x", provincia: "Tucumán", codigoPostal: "4000" },
    items: [{ productoId: "pin", formato: "fisico", cantidad: 1 }],
    empresaEnvio: "andreani",
    medioPago,
  });
  if (!r.ok) throw new Error(r.error);
  return r.pedido;
}

describe("autorizado", () => {
  const secreto = "un-secreto-largo-de-prueba-1234";

  it("acepta solo el encabezado Bearer con el secreto exacto", () => {
    expect(autorizado(`Bearer ${secreto}`, secreto)).toBe(true);
    expect(autorizado(`Bearer ${secreto}x`, secreto)).toBe(false);
    expect(autorizado(secreto, secreto)).toBe(false);
    expect(autorizado(null, secreto)).toBe(false);
  });

  it("rechaza todo si el secreto no está configurado o es corto", () => {
    expect(autorizado("Bearer ", undefined)).toBe(false);
    expect(autorizado("Bearer ", "")).toBe(false);
    expect(autorizado("Bearer corto", "corto")).toBe(false);
  });
});

describe("esTareaCron", () => {
  it("reconoce las tareas y rechaza cualquier otra cosa", () => {
    expect(esTareaCron("vencer-reservas")).toBe(true);
    expect(esTareaCron("recordatorios")).toBe(true);
    expect(esTareaCron("entregas")).toBe(true);
    expect(esTareaCron("emails")).toBe(true);
    expect(esTareaCron("todas")).toBe(true);
    expect(esTareaCron("borrar-todo")).toBe(false);
  });
});

describe("ejecutarTarea", () => {
  it("vence las reservas y se puede correr dos veces sin efectos dobles", async () => {
    await pedido("mercadopago");
    ahora = new Date(ahora.getTime() + 31 * 60 * 1000);
    expect(await ejecutarTarea("vencer-reservas", deps)).toEqual({
      "vencer-reservas": { cancelados: 1 },
    });
    expect(await ejecutarTarea("vencer-reservas", deps)).toEqual({
      "vencer-reservas": { cancelados: 0 },
    });
    expect(repositorio.stock.get("pin")).toBe(3);
  });

  it("'todas' vence primero y después recuerda, así no avisa a un pedido ya cancelado", async () => {
    const vieja = await pedido("transferencia");
    ahora = new Date(ahora.getTime() + 30 * HORA);
    const nueva = await pedido("transferencia");
    ahora = new Date(ahora.getTime() + 25 * HORA); // vieja: 55 h (vence); nueva: 25 h
    expect(await ejecutarTarea("todas", deps)).toEqual({
      "vencer-reservas": { cancelados: 1 },
      recordatorios: { avisados: 1 },
      entregas: { entregados: 0 },
      emails: { enviados: 0, fallidos: 0, descartados: 0 },
      intentos: { borrados: 0 },
      arrepentimientos: { enviados: 0, pendientes: 0 },
    });
    expect(recordatorios).toEqual([nueva.id]);
    expect((await repositorio.obtenerPorId(vieja.id))?.estado).toBe("cancelado");
  });

  it("si una tarea falla, las demás corren igual y el error queda informado", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    repositorio.listarVencidos = async () => {
      throw new Error("base caída");
    };
    const resultado = await ejecutarTarea("todas", deps);
    expect(resultado["vencer-reservas"]).toEqual({ error: "base caída" });
    expect(resultado.entregas).toEqual({ entregados: 0 });
  });

  it("'intentos' purga los intentos de ingreso de más de un día", async () => {
    await intentos.registrar("ingreso:ip:1.1.1.1", new Date(ahora.getTime() - 25 * HORA));
    await intentos.registrar("ingreso:ip:1.1.1.1", new Date(ahora.getTime() - HORA));
    expect(await ejecutarTarea("intentos", deps)).toEqual({ intentos: { borrados: 1 } });
  });

  it("'arrepentimientos' manda los emails que faltan de las solicitudes", async () => {
    await arrepentimientos.crear({
      codigo: "ARR-1",
      numeroPedido: "NS-1",
      email: "a@b.co",
      nombre: "A",
      motivo: null,
      pedidoId: null,
      creadaEn: ahora,
    });
    expect(await ejecutarTarea("arrepentimientos", deps)).toEqual({
      arrepentimientos: { enviados: 2, pendientes: 0 },
    });
  });

  it("'emails' reintenta los emails pendientes", async () => {
    const p = await pedido("transferencia");
    await cola.encolar({ pedidoId: p.id, tipo: "pedido_recibido", ronda: 0 }, ahora);
    expect(await ejecutarTarea("emails", deps)).toEqual({
      emails: { enviados: 1, fallidos: 0, descartados: 0 },
    });
  });
});
