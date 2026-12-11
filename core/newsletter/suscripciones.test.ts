import { beforeEach, describe, expect, it } from "vitest";
import { RegistroIntentosEnMemoria } from "../cuentas/pruebas/en-memoria";
import type { EmailSaliente } from "../emails/tipos";
import { SuscriptoresEnMemoria } from "./pruebas/en-memoria";
import {
  cabecerasDeBaja,
  confirmarSuscripcion,
  darDeBaja,
  linkDeConfirmacionValido,
  NEWSLETTER,
  suscribir as suscribirSinEsperar,
  suscripcionDeBaja,
  type DependenciasNewsletter,
} from "./suscripciones";

const MINUTO = 60_000;
let ahora: Date;
let repo: SuscriptoresEnMemoria;
let enviados: EmailSaliente[];
let pendientes: Promise<unknown>[];
let deps: DependenciasNewsletter;
let n: number;

/** Suscribe y espera lo que quedó en segundo plano (el email). */
async function suscribir(...args: Parameters<typeof suscribirSinEsperar>) {
  const r = await suscribirSinEsperar(...args);
  await Promise.all(pendientes);
  return r;
}

beforeEach(() => {
  ahora = new Date("2026-12-11T15:00:00Z");
  repo = new SuscriptoresEnMemoria();
  enviados = [];
  pendientes = [];
  n = 0;
  deps = {
    suscriptores: repo,
    intentos: new RegistroIntentosEnMemoria(),
    reloj: { ahora: () => ahora },
    generador: { nuevo: () => `tok${++n}`, hash: (t) => `sha:${t}` },
    enviador: {
      enviar: async (e) => {
        enviados.push(e);
        return { ok: true };
      },
    },
    plantillas: {
      confirmarSuscripcion: (d) => ({
        asunto: "Confirmá",
        html: `${d.linkConfirmar} ${d.linkBaja}`,
        texto: `${d.linkConfirmar} ${d.linkBaja}`,
      }),
    },
    links: {
      confirmar: (t) => `https://tienda/newsletter/confirmar/${t}`,
      baja: (t) => `https://tienda/newsletter/baja/${t}`,
      bajaUnClic: (t) => `https://tienda/api/newsletter/baja?token=${t}`,
    },
    tienda: "Noah's space",
    enSegundoPlano: (tarea) => {
      pendientes.push(tarea());
    },
  };
});

const ANA = { email: " Ana@Example.com ", nombre: "Ana", origen: "portada" as const };

describe("alta", () => {
  it("guarda el pendiente con el consentimiento y manda el link (solo el hash en la base)", async () => {
    expect(await suscribir(deps, ANA, "1.1.1.1")).toEqual({ ok: true });
    const s = repo.todos()[0];
    expect(s).toMatchObject({
      email: "ana@example.com",
      nombre: "Ana",
      estado: "pendiente",
      origen: "portada",
      consentimientoEn: ahora,
      tokenConfirmacion: "sha:tok1",
      confirmacionVence: new Date(ahora.getTime() + NEWSLETTER.confirmacionMs),
      confirmadoEn: null,
    });
    expect(s.tokenBaja).toBe("tok2");
    expect(enviados).toHaveLength(1);
    expect(enviados[0]).toMatchObject({ para: "ana@example.com" });
    expect(enviados[0].texto).toContain("https://tienda/newsletter/confirmar/tok1");
    expect(enviados[0].texto).toContain("https://tienda/newsletter/baja/tok2");
    // Gmail y Yahoo: baja con un clic desde el cliente de correo.
    expect(enviados[0].cabeceras).toEqual(
      cabecerasDeBaja("https://tienda/api/newsletter/baja?token=tok2"),
    );
  });

  it("responde sin esperar el envío", async () => {
    await suscribirSinEsperar(deps, ANA, null);
    expect(pendientes).toHaveLength(1);
  });

  it("un email inválido o un origen desconocido no se guarda", async () => {
    expect(await suscribir(deps, { ...ANA, email: "nada" }, null)).toEqual({
      ok: false,
      error: "email_invalido",
    });
    expect(await suscribir(deps, { ...ANA, origen: "otro" as never }, null)).toEqual({
      ok: false,
      error: "origen_invalido",
    });
    expect(repo.todos()).toEqual([]);
  });

  it("pedirlo de nuevo renueva el link (el anterior deja de servir)", async () => {
    await suscribir(deps, ANA, null);
    await suscribir(deps, { ...ANA, origen: "checkout" }, null);
    expect(repo.todos()).toHaveLength(1);
    expect(repo.todos()[0]).toMatchObject({ tokenConfirmacion: "sha:tok3", origen: "checkout" });
    expect(await linkDeConfirmacionValido(deps, "tok1")).toEqual({
      ok: false,
      error: "token_invalido",
    });
  });

  it("si ya está confirmado responde igual y no manda nada ni cambia el alta", async () => {
    await suscribir(deps, ANA, null);
    await confirmarSuscripcion(deps, "tok1");
    enviados = [];
    expect(await suscribir(deps, { ...ANA, origen: "cuenta" }, null)).toEqual({ ok: true });
    expect(enviados).toEqual([]);
    expect(repo.todos()[0]).toMatchObject({ estado: "confirmado", origen: "portada" });
  });

  it("quien se dio de baja puede volver a suscribirse (con otra confirmación)", async () => {
    await suscribir(deps, ANA, null);
    await confirmarSuscripcion(deps, "tok1");
    await darDeBaja(deps, "tok2");
    expect(await suscribir(deps, ANA, null)).toEqual({ ok: true });
    expect(repo.todos()[0]).toMatchObject({ estado: "pendiente", tokenBaja: "tok2" });
    expect(enviados).toHaveLength(2);
  });

  it("limita los pedidos por email y por IP", async () => {
    for (let i = 0; i < NEWSLETTER.pedidosPorEmail; i++) await suscribir(deps, ANA, null);
    expect(await suscribir(deps, ANA, null)).toEqual({ ok: false, error: "demasiados_intentos" });
    for (let i = 0; i < NEWSLETTER.pedidosPorIp; i++) {
      await suscribir(deps, { ...ANA, email: `p${i}@example.com` }, "2.2.2.2");
    }
    expect(await suscribir(deps, { ...ANA, email: "otra@example.com" }, "2.2.2.2")).toEqual({
      ok: false,
      error: "demasiados_intentos",
    });
  });
});

describe("confirmación", () => {
  it("revisar el link no lo gasta; confirmarlo sí, una sola vez", async () => {
    await suscribir(deps, ANA, null);
    expect(await linkDeConfirmacionValido(deps, "tok1")).toEqual({ ok: true });
    expect(await linkDeConfirmacionValido(deps, "tok1")).toEqual({ ok: true });
    expect(repo.todos()[0].estado).toBe("pendiente");
    const dos = await Promise.all([
      confirmarSuscripcion(deps, "tok1"),
      confirmarSuscripcion(deps, "tok1"),
    ]);
    expect(dos.filter((r) => r.ok)).toHaveLength(1);
    expect(repo.todos()[0]).toMatchObject({
      estado: "confirmado",
      confirmadoEn: ahora,
      tokenConfirmacion: null,
    });
    expect(await linkDeConfirmacionValido(deps, "tok1")).toEqual({
      ok: false,
      error: "token_invalido",
    });
  });

  it("un link vencido no sirve", async () => {
    await suscribir(deps, ANA, null);
    ahora = new Date(ahora.getTime() + NEWSLETTER.confirmacionMs + MINUTO);
    expect(await linkDeConfirmacionValido(deps, "tok1")).toEqual({
      ok: false,
      error: "token_invalido",
    });
    expect(await confirmarSuscripcion(deps, "tok1")).toEqual({
      ok: false,
      error: "token_invalido",
    });
    expect(await confirmarSuscripcion(deps, "")).toEqual({ ok: false, error: "token_invalido" });
  });
});

describe("baja", () => {
  it("con el link de baja, sin sesión; repetirla no falla", async () => {
    await suscribir(deps, ANA, null);
    await confirmarSuscripcion(deps, "tok1");
    expect(await suscripcionDeBaja(deps, "tok2")).toEqual({
      ok: true,
      email: "a**@example.com",
      estado: "confirmado",
    });
    expect(await darDeBaja(deps, "tok2")).toEqual({ ok: true });
    expect(repo.todos()[0]).toMatchObject({ estado: "baja", bajaEn: ahora });
    expect(await darDeBaja(deps, "tok2")).toEqual({ ok: true });
    expect(await suscripcionDeBaja(deps, "tok2")).toMatchObject({ estado: "baja" });
  });

  it("un token de baja desconocido no sirve", async () => {
    expect(await darDeBaja(deps, "nada")).toEqual({ ok: false, error: "token_invalido" });
    expect(await suscripcionDeBaja(deps, "")).toEqual({ ok: false, error: "token_invalido" });
  });

  it("las cabeceras de baja con un clic (RFC 8058)", () => {
    expect(cabecerasDeBaja("https://t/api/newsletter/baja?token=x")).toEqual({
      "List-Unsubscribe": "<https://t/api/newsletter/baja?token=x>",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
  });
});
