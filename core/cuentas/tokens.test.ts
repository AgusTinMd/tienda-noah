import { beforeEach, describe, expect, it } from "vitest";
import type { EmailSaliente } from "../emails/tipos";
import { RegistroIntentosEnMemoria, RepositorioUsuariosEnMemoria } from "./pruebas/en-memoria";
import {
  pedirRecuperacion,
  pedirVerificacion,
  restablecerContrasenia,
  TOKENS_CUENTA,
  verificarEmail,
  type DependenciasTokensCuenta,
} from "./tokens";
import { TokensCuentaEnMemoria } from "./pruebas/tokens-en-memoria";
import { sesionVigente } from "./reglas";

const MINUTO = 60_000;
let ahora: Date;
let usuarios: RepositorioUsuariosEnMemoria;
let tokens: TokensCuentaEnMemoria;
let enviados: EmailSaliente[];
let falla: boolean;
let deps: DependenciasTokensCuenta;
let n: number;

beforeEach(async () => {
  ahora = new Date("2026-12-10T15:00:00Z");
  usuarios = new RepositorioUsuariosEnMemoria();
  tokens = new TokensCuentaEnMemoria();
  enviados = [];
  falla = false;
  n = 0;
  deps = {
    usuarios,
    intentos: new RegistroIntentosEnMemoria(),
    hasheador: {
      hashear: async (c) => `hash:${c}`,
      verificar: async (c, h) => h === `hash:${c}`,
    },
    reloj: { ahora: () => ahora },
    tokens,
    generador: { nuevo: () => `tok${++n}`, hash: (t) => `sha:${t}` },
    enviador: {
      enviar: async (e) => {
        if (falla) return { ok: false, definitivo: false, error: "caído" };
        enviados.push(e);
        return { ok: true };
      },
    },
    plantillas: {
      recuperarContrasenia: (d) => ({ asunto: "Recuperar", html: d.link, texto: d.link }),
      verificarEmail: (d) => ({ asunto: "Verificar", html: d.link, texto: d.link }),
    },
    links: {
      recuperar: (t) => `https://tienda/recuperar/${t}`,
      verificar: (t) => `https://tienda/verificar-email/${t}`,
    },
    tienda: "Noah's space",
  };
  await usuarios.crear({
    email: "ana@example.com",
    nombre: "Ana",
    rol: "cliente",
    passwordHash: "hash:vieja-clave",
    emailVerificado: null,
    imagen: null,
  });
});

describe("recuperar contraseña", () => {
  it("manda un link de un solo uso que vence en 1 hora; guarda solo el hash", async () => {
    expect(await pedirRecuperacion(deps, " ANA@example.com ", "1.1.1.1")).toEqual({ ok: true });
    expect(enviados).toHaveLength(1);
    expect(enviados[0]).toMatchObject({
      para: "ana@example.com",
      texto: "https://tienda/recuperar/tok1",
    });
    expect(tokens.guardados).toEqual([
      {
        identificador: "recuperar:ana@example.com",
        hash: "sha:tok1",
        vence: new Date(ahora.getTime() + TOKENS_CUENTA.recuperarMs),
      },
    ]);
    expect(TOKENS_CUENTA.recuperarMs).toBe(60 * MINUTO);
  });

  it("si el email no tiene cuenta responde igual y no manda nada", async () => {
    expect(await pedirRecuperacion(deps, "nadie@example.com", null)).toEqual({ ok: true });
    expect(enviados).toEqual([]);
    expect(tokens.guardados).toEqual([]);
  });

  it("un pedido nuevo anula el link anterior", async () => {
    await pedirRecuperacion(deps, "ana@example.com", null);
    await pedirRecuperacion(deps, "ana@example.com", null);
    expect(tokens.guardados.map((t) => t.hash)).toEqual(["sha:tok2"]);
    expect(await restablecerContrasenia(deps, "tok1", "nueva-clave-1")).toEqual({
      ok: false,
      error: "token_invalido",
    });
  });

  it("limita los pedidos por email y por IP", async () => {
    for (let i = 0; i < TOKENS_CUENTA.pedidosPorEmail; i++) {
      await pedirRecuperacion(deps, "ana@example.com", null);
    }
    expect(await pedirRecuperacion(deps, "ana@example.com", null)).toEqual({
      ok: false,
      error: "demasiados_intentos",
    });
  });

  it("con el link cambia la contraseña, verifica el email y el link deja de servir", async () => {
    await pedirRecuperacion(deps, "ana@example.com", null);
    const r = await restablecerContrasenia(deps, "tok1", "nueva-clave-1");
    expect(r).toMatchObject({ ok: true, usuario: { email: "ana@example.com" } });
    const ana = await usuarios.porEmail("ana@example.com");
    expect(ana).toMatchObject({ passwordHash: "hash:nueva-clave-1", emailVerificado: ahora });
    expect(await restablecerContrasenia(deps, "tok1", "otra-clave-12")).toEqual({
      ok: false,
      error: "token_invalido",
    });
  });

  it("cierra las otras sesiones: sube la versión de sesión de la cuenta", async () => {
    const antes = (await usuarios.porEmail("ana@example.com"))!;
    expect(antes.versionSesion).toBe(0);
    await pedirRecuperacion(deps, "ana@example.com", null);
    expect((await restablecerContrasenia(deps, "tok1", "nueva-clave-1")).ok).toBe(true);
    const ana = (await usuarios.porEmail("ana@example.com"))!;
    expect(ana.versionSesion).toBe(1);
    expect(sesionVigente(0, ana)).toBe(false);
    expect(sesionVigente(1, ana)).toBe(true);
  });

  it("valida la contraseña nueva sin gastar el link", async () => {
    await pedirRecuperacion(deps, "ana@example.com", null);
    expect(await restablecerContrasenia(deps, "tok1", "corta")).toEqual({
      ok: false,
      error: "contrasenia_invalida",
    });
    expect((await restablecerContrasenia(deps, "tok1", "nueva-clave-1")).ok).toBe(true);
  });

  it("un link vencido o de verificación no sirve para cambiar la contraseña", async () => {
    await pedirRecuperacion(deps, "ana@example.com", null);
    ahora = new Date(ahora.getTime() + 61 * MINUTO);
    expect(await restablecerContrasenia(deps, "tok1", "nueva-clave-1")).toEqual({
      ok: false,
      error: "token_invalido",
    });
    const ana = await usuarios.porEmail("ana@example.com");
    await pedirVerificacion(deps, ana!.id);
    expect(await restablecerContrasenia(deps, "tok2", "nueva-clave-1")).toEqual({
      ok: false,
      error: "token_invalido",
    });
  });

  it("si el email no sale, igual responde ok (no revela si la cuenta existe)", async () => {
    falla = true;
    expect(await pedirRecuperacion(deps, "ana@example.com", null)).toEqual({ ok: true });
  });
});

describe("verificar email", () => {
  it("manda el link (24 h) y al abrirlo queda verificado", async () => {
    const ana = (await usuarios.porEmail("ana@example.com"))!;
    expect(await pedirVerificacion(deps, ana.id)).toEqual({ ok: true });
    expect(enviados[0]).toMatchObject({
      para: "ana@example.com",
      texto: "https://tienda/verificar-email/tok1",
    });
    expect(tokens.guardados[0].vence).toEqual(new Date(ahora.getTime() + 24 * 60 * MINUTO));
    expect(await verificarEmail(deps, "tok1")).toMatchObject({ ok: true, usuario: { id: ana.id } });
    expect((await usuarios.porId(ana.id))?.emailVerificado).toEqual(ahora);
    expect(await verificarEmail(deps, "tok1")).toEqual({ ok: false, error: "token_invalido" });
  });

  it("una cuenta ya verificada no pide otro link", async () => {
    const ana = (await usuarios.porEmail("ana@example.com"))!;
    await usuarios.actualizar(ana.id, { emailVerificado: ahora });
    expect(await pedirVerificacion(deps, ana.id)).toEqual({ ok: false, error: "ya_verificado" });
  });

  it("si el email no sale, lo dice (la cuenta es de quien lo pide)", async () => {
    const ana = (await usuarios.porEmail("ana@example.com"))!;
    falla = true;
    expect(await pedirVerificacion(deps, ana.id)).toEqual({
      ok: false,
      error: "no_se_pudo_enviar",
    });
  });

  it("limita los pedidos por cuenta", async () => {
    const ana = (await usuarios.porEmail("ana@example.com"))!;
    for (let i = 0; i < TOKENS_CUENTA.pedidosPorEmail; i++) await pedirVerificacion(deps, ana.id);
    expect(await pedirVerificacion(deps, ana.id)).toEqual({
      ok: false,
      error: "demasiados_intentos",
    });
  });
});
