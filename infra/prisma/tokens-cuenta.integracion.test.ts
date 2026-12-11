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
});

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  enviados = [];
  await db.user.create({ data: { email: "ana@example.com", name: "Ana" } });
});

describe("links de cuenta con Prisma", () => {
  it("guarda solo el hash del token y el link sirve una vez", async () => {
    expect(await pedirRecuperacion(deps(), "ana@example.com", null)).toEqual({ ok: true });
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
});
