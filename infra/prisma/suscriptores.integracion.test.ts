import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  confirmarSuscripcion,
  darDeBaja,
  suscribir,
  type DependenciasNewsletter,
} from "@/core/newsletter/suscripciones";
import type { EmailSaliente } from "@/core/emails/tipos";
import { generadorTokensCuenta } from "../cuentas/tokens";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { RegistroIntentosPrisma } from "./repositorio-usuarios";
import { SuscriptoresPrisma } from "./suscriptores";

const db = clienteDePruebas();
afterAll(() => db.$disconnect());

let enviados: EmailSaliente[];
let pendientes: Promise<unknown>[];
const deps = (): DependenciasNewsletter => ({
  suscriptores: new SuscriptoresPrisma(db),
  intentos: new RegistroIntentosPrisma(db),
  reloj: { ahora: () => new Date() },
  generador: generadorTokensCuenta,
  enviador: { enviar: async (e) => (enviados.push(e), { ok: true }) },
  plantillas: {
    confirmarSuscripcion: (d) => ({ asunto: "c", html: d.linkConfirmar, texto: d.linkConfirmar }),
  },
  links: {
    confirmar: (t) => `https://t/c/${t}`,
    baja: (t) => `https://t/b/${t}`,
    bajaUnClic: (t) => `https://t/api/b?token=${t}`,
  },
  tienda: "Tienda",
  enSegundoPlano: (tarea) => {
    pendientes.push(tarea());
  },
});

beforeEach(async () => {
  await vaciarEsquemaDePruebas(db);
  enviados = [];
  pendientes = [];
});

describe("newsletter con Prisma", () => {
  it("alta con consentimiento, confirmación de un solo uso y baja", async () => {
    expect(
      await suscribir(deps(), { email: "Ana@Example.com", origen: "checkout" }, "9.9.9.9"),
    ).toEqual({ ok: true });
    await Promise.all(pendientes);
    const token = enviados[0].texto.split("/").pop()!;
    let fila = await db.suscriptor.findUniqueOrThrow({ where: { email: "ana@example.com" } });
    expect(fila).toMatchObject({ estado: "pendiente", origen: "checkout" });
    expect(fila.consentimientoEn).toBeInstanceOf(Date);
    expect(fila.tokenConfirmacion).toBe(generadorTokensCuenta.hash(token));
    expect(enviados[0].cabeceras?.["List-Unsubscribe"]).toBe(
      `<https://t/api/b?token=${fila.tokenBaja}>`,
    );

    const dos = await Promise.all([
      confirmarSuscripcion(deps(), token),
      confirmarSuscripcion(deps(), token),
    ]);
    expect(dos.filter((r) => r.ok)).toHaveLength(1);
    fila = await db.suscriptor.findUniqueOrThrow({ where: { email: "ana@example.com" } });
    expect(fila).toMatchObject({ estado: "confirmado", tokenConfirmacion: null });

    expect(await darDeBaja(deps(), fila.tokenBaja)).toEqual({ ok: true });
    fila = await db.suscriptor.findUniqueOrThrow({ where: { email: "ana@example.com" } });
    expect(fila.estado).toBe("baja");
    expect(fila.bajaEn).toBeInstanceOf(Date);
  });
});
