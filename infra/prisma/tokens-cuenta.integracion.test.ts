import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pedirRecuperacion, restablecerContrasenia } from "@/core/cuentas/tokens";
import type { EmailSaliente } from "@/core/emails/tipos";
import { generadorTokensCuenta } from "../cuentas/tokens";
import { crearDependenciasCuentas } from "../cuentas/dependencias";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { TokensCuentaPrisma } from "./tokens-cuenta";

const db = clienteDePruebas();
afterAll(() => db.$disconnect());

let enviados: EmailSaliente[];
let pendientes: Promise<unknown>[];
const deps = () => ({
  ...crearDependenciasCuentas(db),
  tokens: new TokensCuentaPrisma(db),
  generador: generadorTokensCuenta,
  enviador: { enviar: async (e: EmailSaliente) => (enviados.push(e), { ok: true as const }) },
  plantillas: {
    recuperarContrasenia: (d: { link: string }) => ({ asunto: "r", html: d.link, texto: d.link }),
    verificarEmail: (d: { link: string }) => ({ asunto: "v", html: d.link, texto: d.link }),
  },
  links: {
    recuperar: (t: string) => `https://t/r/${t}`,
    verificar: (t: string) => `https://t/v/${t}`,
  },
  tienda: "Tienda",
  enSegundoPlano: (tarea: () => Promise<unknown>) => {
    pendientes.push(tarea());
  },
});

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  enviados = [];
  pendientes = [];
  await db.user.create({ data: { email: "ana@example.com", name: "Ana" } });
});

describe("links de cuenta con Prisma", () => {
  it("guarda solo el hash del token y el link sirve una vez", async () => {
    expect(await pedirRecuperacion(deps(), "ana@example.com", null)).toEqual({ ok: true });
    await Promise.all(pendientes);
    const token = enviados[0].texto.split("/").pop()!;
    const [guardado] = await db.verificationToken.findMany();
    expect(guardado.identifier).toBe("recuperar:ana@example.com");
    expect(guardado.token).toBe(generadorTokensCuenta.hash(token));
    expect(guardado.token).not.toContain(token);

    expect((await restablecerContrasenia(deps(), token, "nueva-clave-1")).ok).toBe(true);
    expect(await db.verificationToken.count()).toBe(0);
    const ana = await db.user.findUnique({ where: { email: "ana@example.com" } });
    expect(ana?.passwordHash).toBeTruthy();
    expect(ana?.emailVerified).toBeTruthy();
    // Restablecer cierra las demás sesiones: sube la versión de sesión.
    expect(ana?.versionSesion).toBe(1);
  });

  it("dos usos a la vez del mismo link: sirve uno solo", async () => {
    await pedirRecuperacion(deps(), "ana@example.com", null);
    await Promise.all(pendientes);
    const token = enviados[0].texto.split("/").pop()!;
    const resultados = await Promise.all([
      restablecerContrasenia(deps(), token, "nueva-clave-1"),
      restablecerContrasenia(deps(), token, "otra-clave-22"),
    ]);
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    expect(await db.verificationToken.count()).toBe(0);
  });
});
