import { beforeEach, describe, expect, it } from "vitest";
import {
  asignarAdmin,
  esAdmin,
  ingresarConContrasenia,
  ingresarConGoogle,
  purgarIntentosViejos,
  registrarse,
  type DependenciasCuentas,
} from "./casos-de-uso";
import { RepositorioUsuariosEnMemoria, RegistroIntentosEnMemoria } from "./pruebas/en-memoria";
import { LIMITES_CUENTAS, sesionVigente } from "./reglas";

const MINUTO = 60_000;
let ahora: Date;
let usuarios: RepositorioUsuariosEnMemoria;
let intentos: RegistroIntentosEnMemoria;
let verificaciones: string[];
let deps: DependenciasCuentas;

/** Hash falso y transparente: alcanza para probar la lógica (el real es bcrypt, en infra). */
const hasheador = {
  hashear: async (c: string) => `hash:${c}`,
  verificar: async (c: string, hash: string) => {
    verificaciones.push(hash);
    return hash === `hash:${c}`;
  },
};

beforeEach(() => {
  ahora = new Date("2026-12-10T12:00:00-03:00");
  usuarios = new RepositorioUsuariosEnMemoria();
  intentos = new RegistroIntentosEnMemoria();
  verificaciones = [];
  deps = { usuarios, intentos, hasheador, reloj: { ahora: () => ahora } };
});

const datos = { nombre: "Ana Pérez", email: "Ana@Example.com ", contrasenia: "una clave larga" };

describe("registrarse", () => {
  it("crea una cuenta de cliente con el email normalizado y la contraseña hasheada", async () => {
    const r = await registrarse(deps, datos, "1.1.1.1");

    expect(r).toMatchObject({
      ok: true,
      usuario: { email: "ana@example.com", nombre: "Ana Pérez", rol: "cliente" },
    });
    const guardado = await usuarios.porEmail("ana@example.com");
    expect(guardado?.passwordHash).toBe("hash:una clave larga");
    expect(guardado?.emailVerificado).toBeNull();
  });

  it("valida nombre, email y largo de la contraseña", async () => {
    const casos = [
      [{ ...datos, nombre: "  " }, "nombre"],
      [{ ...datos, email: "no-es-un-email" }, "email"],
      [{ ...datos, contrasenia: "corta" }, "contrasenia"],
      [
        { ...datos, contrasenia: "x".repeat(LIMITES_CUENTAS.contraseniaMaximaBytes + 1) },
        "contrasenia",
      ],
      // 37 eñes = 74 bytes en UTF-8: bcrypt corta a los 72 bytes, no a los 72 caracteres.
      [{ ...datos, contrasenia: "ñ".repeat(37) }, "contrasenia"],
    ] as const;
    for (const [entrada, campo] of casos) {
      expect(await registrarse(deps, entrada, "1.1.1.1")).toEqual({
        ok: false,
        error: "datos_invalidos",
        campo,
      });
    }
    expect(usuarios.todos()).toEqual([]);
  });

  it("si el email ya tiene cuenta no la pisa y da un error que no dice cuál es el problema", async () => {
    await registrarse(deps, datos, "1.1.1.1");
    const r = await registrarse(deps, { ...datos, contrasenia: "otra clave larga" }, "2.2.2.2");

    expect(r).toEqual({ ok: false, error: "no_se_pudo_registrar" });
    expect((await usuarios.porEmail("ana@example.com"))?.passwordHash).toBe("hash:una clave larga");
  });

  it("limita los registros por IP", async () => {
    for (let i = 0; i < LIMITES_CUENTAS.registrosPorIp; i++) {
      await registrarse(deps, { ...datos, email: `ana${i}@example.com` }, "1.1.1.1");
    }
    expect(await registrarse(deps, { ...datos, email: "otra@example.com" }, "1.1.1.1")).toEqual({
      ok: false,
      error: "demasiados_intentos",
    });
    ahora = new Date(ahora.getTime() + LIMITES_CUENTAS.ventanaRegistroMs + 1);
    expect((await registrarse(deps, { ...datos, email: "otra@example.com" }, "1.1.1.1")).ok).toBe(
      true,
    );
  });
});

describe("ingresarConContrasenia", () => {
  beforeEach(async () => {
    await registrarse(deps, datos, "9.9.9.9");
  });

  it("ingresa con email (sin importar mayúsculas) y contraseña", async () => {
    const r = await ingresarConContrasenia(
      deps,
      { email: " ANA@example.com", contrasenia: "una clave larga" },
      "1.1.1.1",
    );
    expect(r).toMatchObject({ ok: true, usuario: { email: "ana@example.com", rol: "cliente" } });
  });

  it("encuentra una cuenta aunque su email no pase el formato estricto del registro", async () => {
    await usuarios.crear({
      email: "a!b@empresa.com",
      nombre: "AB",
      rol: "cliente",
      passwordHash: "hash:una clave larga",
      emailVerificado: null,
      imagen: null,
    });
    const r = await ingresarConContrasenia(
      deps,
      { email: "A!B@empresa.com", contrasenia: "una clave larga" },
      "1.1.1.1",
    );
    expect(r).toMatchObject({ ok: true, usuario: { email: "a!b@empresa.com" } });
  });

  it("el mismo error si la contraseña está mal o si el email no existe", async () => {
    const mal = await ingresarConContrasenia(
      deps,
      { email: "ana@example.com", contrasenia: "otra cosa" },
      "1.1.1.1",
    );
    const noExiste = await ingresarConContrasenia(
      deps,
      { email: "nadie@example.com", contrasenia: "otra cosa" },
      "1.1.1.1",
    );
    expect(mal).toEqual({ ok: false, error: "credenciales_invalidas" });
    expect(noExiste).toEqual(mal);
    // También verifica un hash cuando el email no existe, para tardar parecido.
    expect(verificaciones).toHaveLength(2);
  });

  it("una cuenta solo de Google no ingresa con contraseña", async () => {
    await ingresarConGoogle(deps, {
      idGoogle: "g-1",
      email: "solo-google@example.com",
      emailVerificado: true,
      nombre: "Solo Google",
      imagen: null,
    });
    expect(
      await ingresarConContrasenia(
        deps,
        { email: "solo-google@example.com", contrasenia: "lo que sea" },
        "1.1.1.1",
      ),
    ).toEqual({ ok: false, error: "credenciales_invalidas" });
  });

  it("bloquea el email después de varios intentos fallidos, aunque cambie la IP", async () => {
    for (let i = 0; i < LIMITES_CUENTAS.fallidosPorEmail; i++) {
      await ingresarConContrasenia(
        deps,
        { email: "ana@example.com", contrasenia: "mal" },
        `1.1.1.${i}`,
      );
    }
    const r = await ingresarConContrasenia(
      deps,
      { email: "ana@example.com", contrasenia: "una clave larga" },
      "5.5.5.5",
    );
    expect(r).toEqual({ ok: false, error: "demasiados_intentos" });

    ahora = new Date(ahora.getTime() + LIMITES_CUENTAS.ventanaIngresoMs + 1);
    expect(
      (
        await ingresarConContrasenia(
          deps,
          { email: "ana@example.com", contrasenia: "una clave larga" },
          "5.5.5.5",
        )
      ).ok,
    ).toBe(true);
  });

  it("bloquea una IP que prueba muchos emails", async () => {
    for (let i = 0; i < LIMITES_CUENTAS.fallidosPorIp; i++) {
      await ingresarConContrasenia(
        deps,
        { email: `x${i}@example.com`, contrasenia: "mal" },
        "6.6.6.6",
      );
    }
    expect(
      await ingresarConContrasenia(
        deps,
        { email: "ana@example.com", contrasenia: "una clave larga" },
        "6.6.6.6",
      ),
    ).toEqual({ ok: false, error: "demasiados_intentos" });
  });

  it("un ingreso correcto limpia los fallidos de ese email", async () => {
    for (let i = 0; i < LIMITES_CUENTAS.fallidosPorEmail - 1; i++) {
      await ingresarConContrasenia(
        deps,
        { email: "ana@example.com", contrasenia: "mal" },
        "1.1.1.1",
      );
    }
    await ingresarConContrasenia(
      deps,
      { email: "ana@example.com", contrasenia: "una clave larga" },
      "1.1.1.1",
    );
    await ingresarConContrasenia(deps, { email: "ana@example.com", contrasenia: "mal" }, "1.1.1.1");
    expect(
      (
        await ingresarConContrasenia(
          deps,
          { email: "ana@example.com", contrasenia: "una clave larga" },
          "1.1.1.1",
        )
      ).ok,
    ).toBe(true);
  });
});

describe("ingresarConGoogle", () => {
  const google = {
    idGoogle: "g-123",
    email: "Ana@Example.com",
    emailVerificado: true,
    nombre: "Ana P.",
    imagen: "https://lh3.googleusercontent.com/a/foto",
  };

  it("crea la cuenta con el email verificado la primera vez", async () => {
    const r = await ingresarConGoogle(deps, google);

    expect(r).toMatchObject({ ok: true, usuario: { email: "ana@example.com", rol: "cliente" } });
    const u = await usuarios.porEmail("ana@example.com");
    expect(u).toMatchObject({ nombre: "Ana P.", imagen: google.imagen, passwordHash: null });
    expect(u?.emailVerificado).toEqual(ahora);
    expect(await usuarios.porCuentaGoogle("g-123")).toMatchObject({ id: u?.id });
  });

  it("la segunda vez entra a la misma cuenta por su id de Google", async () => {
    const a = await ingresarConGoogle(deps, google);
    const b = await ingresarConGoogle(deps, { ...google, email: "cambio-de-mail@example.com" });
    expect(a.ok && b.ok && a.usuario.id === b.usuario.id).toBe(true);
  });

  it("confía en el email que verificó Google aunque no sea común (d'angelo, a!b de Workspace)", async () => {
    for (const [i, email] of ["D'Angelo@Empresa.com", "a!b@empresa.com"].entries()) {
      const r = await ingresarConGoogle(deps, { ...google, idGoogle: `g-${i}`, email });
      expect(r).toMatchObject({ ok: true, usuario: { email: email.toLowerCase() } });
    }
  });

  it("pero rechaza un email de Google sin forma de email (sin @, con espacios)", async () => {
    for (const email of ["sin-arroba", "a b@y.com", "a@b@y.com"]) {
      expect(await ingresarConGoogle(deps, { ...google, email })).toEqual({
        ok: false,
        error: "datos_invalidos",
      });
    }
  });

  it("no acepta emails que Google no verificó", async () => {
    expect(await ingresarConGoogle(deps, { ...google, emailVerificado: false })).toEqual({
      ok: false,
      error: "email_no_verificado",
    });
    expect(usuarios.todos()).toEqual([]);
  });

  it("se vincula a la cuenta con contraseña del mismo email", async () => {
    const r1 = await registrarse(deps, datos, "1.1.1.1");
    const r2 = await ingresarConGoogle(deps, google);
    expect(r1.ok && r2.ok && r1.usuario.id === r2.usuario.id).toBe(true);
    expect(await usuarios.porCuentaGoogle("g-123")).toMatchObject({ email: "ana@example.com" });
  });

  it("al vincular una cuenta con email sin verificar, borra la contraseña (pudo crearla otro)", async () => {
    await registrarse(deps, datos, "1.1.1.1");
    await ingresarConGoogle(deps, google);

    const u = await usuarios.porEmail("ana@example.com");
    expect(u?.passwordHash).toBeNull();
    expect(u?.emailVerificado).toEqual(ahora);
    expect(
      await ingresarConContrasenia(
        deps,
        { email: "ana@example.com", contrasenia: "una clave larga" },
        "1.1.1.1",
      ),
    ).toEqual({ ok: false, error: "credenciales_invalidas" });
  });

  it("al vincular una cuenta con email sin verificar, cierra las sesiones abiertas de esa cuenta", async () => {
    // Alguien registró el email de Ana con su propia contraseña y tiene una sesión abierta.
    const r = await registrarse(deps, datos, "1.1.1.1");
    if (!r.ok) throw new Error("no se registró");
    const versionDelIntruso = (await usuarios.porId(r.usuario.id))!.versionSesion;

    // Ana entra con Google: la cuenta pasa a ser suya.
    const g = await ingresarConGoogle(deps, google);

    const u = await usuarios.porEmail("ana@example.com");
    expect(sesionVigente(versionDelIntruso, u)).toBe(false);
    // La sesión nueva de Ana sale con la versión actual.
    expect(g.ok && sesionVigente(u!.versionSesion, u)).toBe(true);
  });

  it("si la cuenta ya estaba verificada, entrar con Google no cierra las otras sesiones", async () => {
    await registrarse(deps, datos, "1.1.1.1");
    const antes = await usuarios.porEmail("ana@example.com");
    await usuarios.actualizar(antes!.id, { emailVerificado: new Date("2026-12-01T00:00:00Z") });
    await ingresarConGoogle(deps, google);
    expect((await usuarios.porEmail("ana@example.com"))?.versionSesion).toBe(antes!.versionSesion);
  });

  it("si el email ya estaba verificado, la contraseña se mantiene", async () => {
    await registrarse(deps, datos, "1.1.1.1");
    const u = await usuarios.porEmail("ana@example.com");
    await usuarios.actualizar(u!.id, { emailVerificado: new Date("2026-12-01T00:00:00Z") });

    await ingresarConGoogle(deps, google);

    expect((await usuarios.porEmail("ana@example.com"))?.passwordHash).toBe("hash:una clave larga");
  });

  it("mantiene el rol de la cuenta existente", async () => {
    await ingresarConGoogle(deps, google);
    const u = await usuarios.porEmail("ana@example.com");
    await usuarios.actualizar(u!.id, { rol: "admin" });
    expect(await ingresarConGoogle(deps, google)).toMatchObject({ usuario: { rol: "admin" } });
  });
});

describe("asignarAdmin", () => {
  it("da el rol admin a una cuenta con email verificado (entró con Google)", async () => {
    await ingresarConGoogle(deps, {
      idGoogle: "g-1",
      email: "noah@example.com",
      emailVerificado: true,
      nombre: "Noah",
      imagen: null,
    });
    expect(await asignarAdmin(deps, " NOAH@example.com ")).toMatchObject({
      ok: true,
      usuario: { email: "noah@example.com", rol: "admin" },
    });
  });

  it("no da admin a una cuenta sin verificar, salvo que se fuerce a propósito", async () => {
    await registrarse(deps, { ...datos, email: "noah@example.com" }, "1.1.1.1");
    expect(await asignarAdmin(deps, "noah@example.com")).toEqual({
      ok: false,
      error: "email_no_verificado",
    });
    expect(
      await asignarAdmin(deps, "noah@example.com", { aunqueNoEsteVerificado: true }),
    ).toMatchObject({ ok: true, usuario: { rol: "admin" } });
  });

  it("avisa si no hay cuenta con ese email", async () => {
    expect(await asignarAdmin(deps, "nadie@example.com")).toEqual({
      ok: false,
      error: "no_existe",
    });
  });
});

describe("esAdmin", () => {
  it("admin y desarrollador entran al panel; cliente no", () => {
    expect(esAdmin("admin")).toBe(true);
    expect(esAdmin("desarrollador")).toBe(true);
    expect(esAdmin("cliente")).toBe(false);
  });
});

it("los intentos viejos no cuentan", async () => {
  await registrarse(deps, datos, "9.9.9.9");
  for (let i = 0; i < LIMITES_CUENTAS.fallidosPorEmail - 1; i++) {
    await ingresarConContrasenia(deps, { email: "ana@example.com", contrasenia: "mal" }, "1.1.1.1");
  }
  ahora = new Date(ahora.getTime() + 20 * MINUTO);
  await ingresarConContrasenia(deps, { email: "ana@example.com", contrasenia: "mal" }, "1.1.1.1");
  expect(
    (
      await ingresarConContrasenia(
        deps,
        { email: "ana@example.com", contrasenia: "una clave larga" },
        "1.1.1.1",
      )
    ).ok,
  ).toBe(true);
});

describe("sesionVigente", () => {
  const usuario = { versionSesion: 2 };
  it("vale solo con la versión de sesión actual de la cuenta", () => {
    expect(sesionVigente(2, usuario)).toBe(true);
    expect(sesionVigente(1, usuario)).toBe(false);
    expect(sesionVigente(3, usuario)).toBe(false);
    expect(sesionVigente(2, null)).toBe(false);
  });

  it("una cookie de antes de que existiera la versión cuenta como versión 0", () => {
    expect(sesionVigente(undefined, { versionSesion: 0 })).toBe(true);
    expect(sesionVigente(undefined, usuario)).toBe(false);
    expect(sesionVigente("2", usuario)).toBe(false);
  });
});

describe("una cuenta nueva", () => {
  it("empieza con la versión de sesión 0", async () => {
    const r = await registrarse(
      deps,
      { nombre: "Ana", email: "nueva@example.com", contrasenia: "clave-segura-1" },
      null,
    );
    if (!r.ok) throw new Error(r.error);
    expect((await usuarios.porId(r.usuario.id))?.versionSesion).toBe(0);
  });
});

describe("purgarIntentosViejos", () => {
  it("borra los intentos de más de un día, de todas las claves, y deja los recientes", async () => {
    const hace = (ms: number) => new Date(ahora.getTime() - ms);
    await intentos.registrar(
      "ingreso:email:a@x.com",
      hace(LIMITES_CUENTAS.retencionIntentosMs + MINUTO),
    );
    await intentos.registrar(
      "registro:ip:1.1.1.1",
      hace(LIMITES_CUENTAS.retencionIntentosMs + MINUTO),
    );
    await intentos.registrar("ingreso:email:a@x.com", hace(5 * MINUTO));

    expect(await purgarIntentosViejos(deps)).toEqual({ borrados: 2 });
    expect(await intentos.contarDesde("ingreso:email:a@x.com", new Date(0))).toBe(1);
    expect(await intentos.contarDesde("registro:ip:1.1.1.1", new Date(0))).toBe(0);
    expect(await purgarIntentosViejos(deps)).toEqual({ borrados: 0 });
  });

  it("la retención cubre las ventanas del límite de intentos", () => {
    expect(LIMITES_CUENTAS.retencionIntentosMs).toBeGreaterThanOrEqual(
      Math.max(LIMITES_CUENTAS.ventanaIngresoMs, LIMITES_CUENTAS.ventanaRegistroMs),
    );
  });
});
