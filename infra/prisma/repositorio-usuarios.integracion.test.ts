import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  ingresarConContrasenia,
  ingresarConGoogle,
  registrarse,
  type DependenciasCuentas,
} from "@/core/cuentas/casos-de-uso";
import { hasheadorBcrypt } from "../cuentas/hasheador";
import { clienteDePruebas, vaciarEsquemaDePruebas } from "./pruebas/base-de-pruebas";
import { RegistroIntentosPrisma, RepositorioUsuariosPrisma } from "./repositorio-usuarios";

const db = clienteDePruebas();
const usuarios = new RepositorioUsuariosPrisma(db);
const intentos = new RegistroIntentosPrisma(db);
let ahora = new Date("2026-12-10T15:00:00Z");
const deps: DependenciasCuentas = {
  usuarios,
  intentos,
  hasheador: hasheadorBcrypt(4),
  reloj: { ahora: () => ahora },
};

afterAll(() => db.$disconnect());
beforeEach(async () => {
  ahora = new Date("2026-12-10T15:00:00Z");
  await vaciarEsquemaDePruebas(db);
});

describe("cuentas con Prisma", () => {
  it("registra, ingresa con bcrypt y no repite emails", async () => {
    const r = await registrarse(
      deps,
      { nombre: "Ana", email: "ana@example.com", contrasenia: "una clave larga" },
      "1.1.1.1",
    );
    expect(r).toMatchObject({ ok: true, usuario: { email: "ana@example.com", rol: "cliente" } });
    const fila = await db.user.findUnique({ where: { email: "ana@example.com" } });
    expect(fila?.passwordHash).toMatch(/^\$2[aby]\$04\$/);

    expect(
      await ingresarConContrasenia(
        deps,
        { email: "ana@example.com", contrasenia: "una clave larga" },
        "1.1.1.1",
      ),
    ).toMatchObject({ ok: true });
    expect(
      await registrarse(
        deps,
        { nombre: "Otra", email: "ana@example.com", contrasenia: "otra clave larga" },
        "2.2.2.2",
      ),
    ).toEqual({ ok: false, error: "no_se_pudo_registrar" });
  });

  it("vincula Google al usuario del mismo email y después lo encuentra por su id", async () => {
    await registrarse(
      deps,
      { nombre: "Ana", email: "ana@example.com", contrasenia: "una clave larga" },
      null,
    );
    const perfil = {
      idGoogle: "1234567890",
      email: "ana@example.com",
      emailVerificado: true,
      nombre: "Ana",
      imagen: null,
    };
    const r = await ingresarConGoogle(deps, perfil);
    expect(r.ok).toBe(true);
    expect(await db.account.count()).toBe(1);
    expect((await usuarios.porCuentaGoogle("1234567890"))?.email).toBe("ana@example.com");
    const fila = await db.user.findUnique({ where: { email: "ana@example.com" } });
    expect(fila?.emailVerified).toEqual(ahora);
    expect(fila?.passwordHash).toBeNull();
    // Segunda vez: no duplica la vinculación.
    await ingresarConGoogle(deps, perfil);
    expect(await db.account.count()).toBe(1);
  });

  it("cuenta y limpia intentos, y borra los de más de un día", async () => {
    await intentos.registrar("ingreso:email:a@x.com", new Date("2026-12-08T10:00:00Z"));
    await intentos.registrar("ingreso:email:a@x.com", new Date("2026-12-10T14:55:00Z"));
    expect(await db.intentoIngreso.count()).toBe(1);
    await intentos.registrar("ingreso:email:a@x.com", new Date("2026-12-10T14:58:00Z"));
    expect(
      await intentos.contarDesde("ingreso:email:a@x.com", new Date("2026-12-10T14:56:00Z")),
    ).toBe(1);
    await intentos.limpiar("ingreso:email:a@x.com");
    expect(await db.intentoIngreso.count()).toBe(0);
  });

  it("purga los intentos anteriores a un momento, de cualquier clave", async () => {
    await db.intentoIngreso.createMany({
      data: [
        { clave: "ingreso:email:a@x.com", creadoEn: new Date("2026-12-08T10:00:00Z") },
        { clave: "registro:ip:1.1.1.1", creadoEn: new Date("2026-12-09T10:00:00Z") },
        { clave: "ingreso:email:a@x.com", creadoEn: new Date("2026-12-10T14:00:00Z") },
      ],
    });
    expect(await intentos.purgarAnterioresA(new Date("2026-12-10T00:00:00Z"))).toBe(2);
    expect(await db.intentoIngreso.count()).toBe(1);
  });
});
