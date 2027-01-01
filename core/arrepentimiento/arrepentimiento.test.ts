import { beforeEach, describe, expect, it } from "vitest";
import { RegistroIntentosEnMemoria } from "../cuentas/pruebas/en-memoria";
import { EnviadorFalso } from "../emails/pruebas/en-memoria";
import {
  ARREPENTIMIENTO,
  enviarArrepentimientosPendientes,
  numeroDePedido,
  solicitarArrepentimiento,
  type DatosEmailArrepentimiento,
  type DependenciasArrepentimiento,
} from "./arrepentimiento";
import {
  ArrepentimientosEnMemoria,
  PedidosParaArrepentimientoEnMemoria,
} from "./pruebas/en-memoria";

const HORA = 60 * 60_000;
const DIA = 24 * HORA;
let ahora: Date;
let repositorio: ArrepentimientosEnMemoria;
let enviador: EnviadorFalso;
let tareas: (() => Promise<unknown>)[];
let emailNoah: string;
let deps: DependenciasArrepentimiento;
let codigos: string[];
let generados = 0;

const plantilla = (tipo: string) => (d: DatosEmailArrepentimiento) => ({
  asunto: `${tipo} ${d.codigo}`,
  html: "<p></p>",
  texto: JSON.stringify(d),
});

beforeEach(() => {
  ahora = new Date("2026-12-13T12:00:00-03:00");
  repositorio = new ArrepentimientosEnMemoria();
  enviador = new EnviadorFalso();
  tareas = [];
  emailNoah = "noah@example.com";
  codigos = ["ARR-AAAA2222", "ARR-BBBB3333", "ARR-CCCC4444"];
  deps = {
    repositorio,
    pedidos: new PedidosParaArrepentimientoEnMemoria([
      {
        id: "p12",
        numero: 12,
        email: "ana@example.com",
        estado: "entregado",
        creadoEn: new Date(ahora.getTime() - 9 * DIA),
        entregadoEn: new Date(ahora.getTime() - 4 * DIA),
      },
    ]),
    intentos: new RegistroIntentosEnMemoria(),
    reloj: { ahora: () => ahora },
    generarCodigo: () => codigos.shift() ?? `ARR-Z${++generados}`,
    enviador,
    plantillas: {
      comprador: plantilla("comprador"),
      noah: plantilla("noah"),
      resumenNoah: (lista, resto) => ({
        asunto: `resumen ${lista.map((d) => d.codigo).join(",")}`,
        html: "<p></p>",
        texto: JSON.stringify({ lista, resto }),
      }),
    },
    destinatarioNoah: async () => emailNoah,
    tienda: { nombre: "Noah Store", prefijoPedido: "NS", url: "https://tienda.test" },
    linkPanel: (id) => `https://tienda.test/panel/pedidos/${id}`,
    linkPanelArrepentimientos: "https://tienda.test/panel/arrepentimientos",
    enSegundoPlano: (t) => void tareas.push(t),
  };
});

const datos = {
  numeroPedido: " ns-0012 ",
  email: " Ana@Example.com ",
  nombre: " Ana Pérez ",
  motivo: " Me arrepentí ",
};

async function correrTareas() {
  for (const t of tareas.splice(0)) await t();
}

describe("numeroDePedido", () => {
  it("entiende el número como figura en el email, con o sin guion y ceros", () => {
    expect(numeroDePedido("NS-0012", "NS")).toBe(12);
    expect(numeroDePedido("ns12", "NS")).toBe(12);
    expect(numeroDePedido("0012", "NS")).toBe(12);
  });

  it("con otro prefijo o sin número no es un pedido de la tienda", () => {
    expect(numeroDePedido("AB-0012", "NS")).toBeNull();
    expect(numeroDePedido("NS-", "NS")).toBeNull();
  });
});

describe("solicitarArrepentimiento", () => {
  it("guarda la solicitud con los datos limpios, la vincula al pedido y devuelve el código", async () => {
    const r = await solicitarArrepentimiento(deps, datos, "1.1.1.1");

    expect(r).toEqual({ ok: true, codigo: "ARR-AAAA2222" });
    expect(repositorio.filas).toEqual([
      {
        id: "a1",
        codigo: "ARR-AAAA2222",
        numeroPedido: "ns-0012",
        email: "ana@example.com",
        nombre: "Ana Pérez",
        motivo: "Me arrepentí",
        pedidoId: "p12",
        creadaEn: ahora,
        emailCompradorEn: null,
        avisoNoahEn: null,
        limitada: false,
      },
    ]);
  });

  it("no la rechaza aunque el pedido no coincida o hayan pasado los 10 días: lo evalúa Noah", async () => {
    const otroEmail = await solicitarArrepentimiento(
      deps,
      { ...datos, email: "otra@example.com" },
      null,
    );
    const inexistente = await solicitarArrepentimiento(
      deps,
      { ...datos, numeroPedido: "NS-9999" },
      null,
    );
    expect(otroEmail.ok && inexistente.ok).toBe(true);
    expect(repositorio.filas.map((s) => s.pedidoId)).toEqual([null, null]);

    ahora = new Date(ahora.getTime() + 30 * DIA);
    expect((await solicitarArrepentimiento(deps, datos, null)).ok).toBe(true);
  });

  it("el motivo es opcional", async () => {
    await solicitarArrepentimiento(deps, { ...datos, motivo: "  " }, null);
    await solicitarArrepentimiento(
      deps,
      { numeroPedido: "NS-12", email: "a@b.co", nombre: "A" },
      null,
    );
    expect(repositorio.filas.map((s) => s.motivo)).toEqual([null, null]);
  });

  it("valida los datos y dice qué campo marcar", async () => {
    const error = async (cambios: Record<string, unknown>) => {
      const r = await solicitarArrepentimiento(deps, { ...datos, ...cambios } as never, null);
      return r.ok ? null : [r.error, "campo" in r ? r.campo : undefined];
    };
    expect(await error({ numeroPedido: " " })).toEqual(["datos_invalidos", "numeroPedido"]);
    expect(await error({ numeroPedido: "x".repeat(21) })).toEqual([
      "datos_invalidos",
      "numeroPedido",
    ]);
    expect(await error({ email: "no-es-email" })).toEqual(["datos_invalidos", "email"]);
    // Parámetros de mailto: escondidos en el email (el panel lo muestra como link).
    expect(await error({ email: "a?bcc=x@y.com" })).toEqual(["datos_invalidos", "email"]);
    expect(await error({ nombre: "" })).toEqual(["datos_invalidos", "nombre"]);
    expect(await error({ nombre: "x".repeat(121) })).toEqual(["datos_invalidos", "nombre"]);
    expect(await error({ motivo: "x".repeat(1001) })).toEqual(["datos_invalidos", "motivo"]);
    expect(await error({ email: 3 })).toEqual(["datos_invalidos", "email"]);
    expect(repositorio.filas).toHaveLength(0);
  });

  it("limita las solicitudes por IP", async () => {
    for (let i = 0; i < ARREPENTIMIENTO.solicitudesPorIp; i++) {
      expect((await solicitarArrepentimiento(deps, datos, "9.9.9.9")).ok).toBe(true);
    }
    expect(await solicitarArrepentimiento(deps, datos, "9.9.9.9")).toEqual({
      ok: false,
      error: "demasiados_intentos",
    });
    expect((await solicitarArrepentimiento(deps, datos, "8.8.8.8")).ok).toBe(true);
    ahora = new Date(ahora.getTime() + ARREPENTIMIENTO.ventanaMs + 1);
    expect((await solicitarArrepentimiento(deps, datos, "9.9.9.9")).ok).toBe(true);
  });

  it("pasado el tope de 3 por día por email: la guarda igual, marcada, y no manda emails", async () => {
    const variantes = ["ana@example.com", " ANA@example.com ", "Ana@Example.com"];
    for (const email of variantes) {
      expect((await solicitarArrepentimiento(deps, { ...datos, email }, null)).ok).toBe(true);
    }
    await correrTareas();
    const enviadosAntes = enviador.enviados.length;

    // La cuarta responde igual, con su código real, y queda guardada: un arrepentimiento
    // legítimo no se pierde aunque alguien haya agotado el tope de ese email.
    const r = await solicitarArrepentimiento(
      deps,
      { ...datos, email: "ana@EXAMPLE.com" },
      "7.7.7.7",
    );
    await correrTareas();
    expect(repositorio.filas).toHaveLength(4);
    const cuarta = repositorio.filas[3];
    expect(r).toEqual({ ok: true, codigo: cuarta.codigo });
    expect(cuarta).toMatchObject({ limitada: true, emailCompradorEn: null, avisoNoahEn: null });
    // Ni el código al comprador ni el aviso individual a Noah.
    expect(enviador.enviados).toHaveLength(enviadosAntes);
    expect(repositorio.filas.slice(0, 3).every((s) => !s.limitada)).toBe(true);

    // Otro email no se ve afectado, y al día siguiente vuelve a ser normal.
    await solicitarArrepentimiento(deps, { ...datos, email: "otra@example.com" }, null);
    expect(repositorio.filas[4].limitada).toBe(false);
    ahora = new Date(ahora.getTime() + ARREPENTIMIENTO.ventanaEmailMs + 1);
    await solicitarArrepentimiento(deps, datos, null);
    expect(repositorio.filas[5].limitada).toBe(false);
  });

  it("si el código ya existe, genera otro", async () => {
    codigos = ["ARR-AAAA2222", "ARR-AAAA2222", "ARR-BBBB3333"];
    await solicitarArrepentimiento(deps, datos, null);
    expect(await solicitarArrepentimiento(deps, datos, null)).toEqual({
      ok: true,
      codigo: "ARR-BBBB3333",
    });
  });
});

describe("emails de la solicitud", () => {
  it("después de responder, manda el código al comprador y le avisa a Noah", async () => {
    await solicitarArrepentimiento(deps, datos, null);
    expect(enviador.enviados).toHaveLength(0);
    await correrTareas();

    expect(enviador.enviados.map((e) => [e.para, e.asunto])).toEqual([
      ["ana@example.com", "comprador ARR-AAAA2222"],
      ["noah@example.com", "noah ARR-AAAA2222"],
    ]);
    const paraNoah = JSON.parse(enviador.enviados[1].texto) as DatosEmailArrepentimiento;
    expect(paraNoah).toMatchObject({
      tienda: "Noah Store",
      codigo: "ARR-AAAA2222",
      numeroPedido: "ns-0012",
      nombre: "Ana Pérez",
      email: "ana@example.com",
      motivo: "Me arrepentí",
      pedido: {
        numero: "NS-0012",
        estado: "entregado",
        diasDesdeEntrega: 4,
        linkPanel: "https://tienda.test/panel/pedidos/p12",
      },
    });
    expect(enviador.enviados.every((e) => e.claveIdempotencia)).toBe(true);
    expect(repositorio.filas[0]).toMatchObject({ emailCompradorEn: ahora, avisoNoahEn: ahora });
  });

  it("si el pedido no coincide, el aviso a Noah lo dice", async () => {
    await solicitarArrepentimiento(deps, { ...datos, numeroPedido: "NS-0099" }, null);
    await correrTareas();
    const paraNoah = JSON.parse(enviador.enviados[1].texto) as DatosEmailArrepentimiento;
    expect(paraNoah.pedido).toBeNull();
  });

  it("lo que falla queda pendiente y el cron lo reintenta, sin repetir lo ya enviado", async () => {
    enviador.respuesta = async () => ({ ok: false, definitivo: false, error: "caído" });
    await solicitarArrepentimiento(deps, datos, null);
    await correrTareas();
    expect(repositorio.filas[0]).toMatchObject({ emailCompradorEn: null, avisoNoahEn: null });

    enviador.respuesta = async () => ({ ok: true });
    emailNoah = "";
    ahora = new Date(ahora.getTime() + HORA);
    expect(await enviarArrepentimientosPendientes(deps)).toEqual({ enviados: 1, pendientes: 1 });
    expect(repositorio.filas[0].emailCompradorEn).toEqual(ahora);
    expect(repositorio.filas[0].avisoNoahEn).toBeNull();

    emailNoah = "noah@example.com";
    expect(await enviarArrepentimientosPendientes(deps)).toEqual({ enviados: 1, pendientes: 0 });
    expect(enviador.enviados.map((e) => e.para)).toEqual(["ana@example.com", "noah@example.com"]);
    expect(await enviarArrepentimientosPendientes(deps)).toEqual({ enviados: 0, pendientes: 0 });
  });

  it("el cron le manda a Noah un solo resumen con las limitadas, y no las repite", async () => {
    for (let i = 0; i < ARREPENTIMIENTO.solicitudesPorEmail + 2; i++) {
      await solicitarArrepentimiento(deps, datos, null);
    }
    await correrTareas();
    const limitadas = repositorio.filas.filter((s) => s.limitada);
    expect(limitadas).toHaveLength(2);
    const antes = enviador.enviados.length;

    expect(await enviarArrepentimientosPendientes(deps)).toEqual({ enviados: 1, pendientes: 0 });
    const nuevos = enviador.enviados.slice(antes);
    expect(nuevos).toHaveLength(1);
    expect(nuevos[0]).toMatchObject({
      para: "noah@example.com",
      asunto: `resumen ${limitadas.map((s) => s.codigo).join(",")}`,
    });
    expect(nuevos[0].claveIdempotencia).toMatch(/^arrepentimiento-resumen-/);
    expect(limitadas.every((s) => s.avisoNoahEn?.getTime() === ahora.getTime())).toBe(true);
    // Al comprador no le llega nada de las limitadas.
    expect(limitadas.every((s) => s.emailCompradorEn === null)).toBe(true);

    expect(await enviarArrepentimientosPendientes(deps)).toEqual({ enviados: 0, pendientes: 0 });
  });

  it("el resumen muestra hasta el tope de filas; el resto va como cantidad, con el link al panel", async () => {
    const extra = 2;
    for (
      let i = 0;
      i < ARREPENTIMIENTO.solicitudesPorEmail + ARREPENTIMIENTO.resumenMaximo + extra;
      i++
    ) {
      await solicitarArrepentimiento(deps, datos, null);
    }
    await correrTareas();
    const limitadas = repositorio.filas.filter((s) => s.limitada);
    expect(limitadas).toHaveLength(ARREPENTIMIENTO.resumenMaximo + extra);
    const antes = enviador.enviados.length;

    expect(await enviarArrepentimientosPendientes(deps)).toEqual({ enviados: 1, pendientes: 0 });
    const [resumen] = enviador.enviados.slice(antes);
    const { lista, resto } = JSON.parse(resumen.texto) as {
      lista: DatosEmailArrepentimiento[];
      resto: { cantidad: number; linkPanel: string };
    };
    // Las más viejas primero, hasta el tope.
    expect(lista.map((d) => d.codigo)).toEqual(
      limitadas.slice(0, ARREPENTIMIENTO.resumenMaximo).map((s) => s.codigo),
    );
    expect(resto).toEqual({
      cantidad: extra,
      linkPanel: "https://tienda.test/panel/arrepentimientos",
    });
    // Todas quedan avisadas: las que no entraron se ven en el panel.
    expect(limitadas.every((s) => s.avisoNoahEn?.getTime() === ahora.getTime())).toBe(true);
    expect(await enviarArrepentimientosPendientes(deps)).toEqual({ enviados: 0, pendientes: 0 });
  });

  it("con el cron cada 15 minutos sale un solo resumen por día y no se pierde ninguna", async () => {
    const MIN_15 = HORA / 4;
    const pedir = async (veces: number) => {
      for (let i = 0; i < veces; i++) await solicitarArrepentimiento(deps, datos, null);
      await correrTareas();
    };
    const resumenes: { en: number; codigos: string[] }[] = [];
    const inicio = ahora.getTime();
    await pedir(ARREPENTIMIENTO.solicitudesPorEmail + 1);
    // Dos días de corridas; entre medio llegan más limitadas.
    for (let i = 0; i < 2 * 24 * 4; i++) {
      if (i === 4 || i === 20) await pedir(1);
      const antes = enviador.enviados.length;
      await enviarArrepentimientosPendientes(deps);
      for (const e of enviador.enviados.slice(antes)) {
        const { lista } = JSON.parse(e.texto) as { lista: DatosEmailArrepentimiento[] };
        resumenes.push({ en: ahora.getTime() - inicio, codigos: lista.map((d) => d.codigo) });
      }
      ahora = new Date(ahora.getTime() + MIN_15);
    }
    expect(resumenes.map((r) => r.en)).toEqual([0, 24 * HORA]);
    expect(resumenes.map((r) => r.codigos.length)).toEqual([1, 2]);
    const limitadas = repositorio.filas.filter((s) => s.limitada);
    expect(resumenes.flatMap((r) => r.codigos)).toEqual(limitadas.map((s) => s.codigo));
    expect(limitadas.every((s) => s.avisoNoahEn !== null)).toBe(true);
  });

  it("el límite diario es solo del resumen: los emails individuales salen igual", async () => {
    for (let i = 0; i <= ARREPENTIMIENTO.solicitudesPorEmail; i++) {
      await solicitarArrepentimiento(deps, datos, null);
    }
    await correrTareas();
    await enviarArrepentimientosPendientes(deps);
    const antes = enviador.enviados.length;
    await solicitarArrepentimiento(deps, { ...datos, email: "beto@example.com" }, null);
    await correrTareas();
    expect(enviador.enviados.slice(antes).map((e) => e.para)).toEqual([
      "beto@example.com",
      "noah@example.com",
    ]);
  });

  it("una limitada vieja entra en el resumen aunque haya pasado la semana de reintentos", async () => {
    for (let i = 0; i <= ARREPENTIMIENTO.solicitudesPorEmail; i++) {
      await solicitarArrepentimiento(deps, datos, null);
    }
    await correrTareas();
    ahora = new Date(ahora.getTime() + ARREPENTIMIENTO.reintentoMs + HORA);
    expect(await enviarArrepentimientosPendientes(deps)).toEqual({ enviados: 1, pendientes: 0 });
  });

  it("si el resumen no sale (o no hay email de avisos), las limitadas quedan para la próxima", async () => {
    for (let i = 0; i <= ARREPENTIMIENTO.solicitudesPorEmail; i++) {
      await solicitarArrepentimiento(deps, datos, null);
    }
    await correrTareas();
    emailNoah = "";
    expect(await enviarArrepentimientosPendientes(deps)).toEqual({ enviados: 0, pendientes: 1 });
    emailNoah = "noah@example.com";
    enviador.respuesta = async () => ({ ok: false, definitivo: false, error: "caído" });
    expect(await enviarArrepentimientosPendientes(deps)).toEqual({ enviados: 0, pendientes: 1 });
    enviador.respuesta = async () => ({ ok: true });
    expect(await enviarArrepentimientosPendientes(deps)).toEqual({ enviados: 1, pendientes: 0 });
  });

  it("el cron deja de reintentar las solicitudes de hace más de una semana", async () => {
    enviador.respuesta = async () => ({ ok: false, definitivo: false, error: "caído" });
    await solicitarArrepentimiento(deps, datos, null);
    enviador.respuesta = async () => ({ ok: true });
    ahora = new Date(ahora.getTime() + ARREPENTIMIENTO.reintentoMs + 1);
    expect(await enviarArrepentimientosPendientes(deps)).toEqual({ enviados: 0, pendientes: 0 });
  });
});
