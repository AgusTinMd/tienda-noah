import { beforeEach, describe, expect, it } from "vitest";
import {
  CAMPOS_LEGALES,
  DATOS_LEGALES,
  fechaLegible,
  guardarDatosLegales,
  leerDatosLegales,
  type DatosLegalesEditables,
  type DependenciasDatosLegales,
  type EntradaDatosLegales,
} from "./datos-legales";
import { DatosLegalesEnMemoria } from "./pruebas/en-memoria";

const AHORA = new Date("2026-12-17T15:00:00Z");
const ADMIN = { usuarioId: "u1", email: "noah@example.com" };

const porDefecto: DatosLegalesEditables = Object.fromEntries(
  CAMPOS_LEGALES.map((c) => [c, `por defecto ${c}`]),
) as unknown as DatosLegalesEditables;

let repo: DatosLegalesEnMemoria;
let deps: DependenciasDatosLegales;

beforeEach(() => {
  repo = new DatosLegalesEnMemoria();
  deps = {
    repositorio: repo,
    reloj: { ahora: () => AHORA },
    porDefecto: { datos: { ...porDefecto, cuit: null }, preliminar: true },
  };
});

const entrada = (cambios: Partial<EntradaDatosLegales["datos"]> = {}): EntradaDatosLegales => ({
  datos: { ...porDefecto, cuit: "20-12345678-6", emailContacto: "hola@noah.com.ar", ...cambios },
  preliminar: true,
});

describe("leerDatosLegales", () => {
  it("sin fila en la base, los valores por defecto y la fecha como marcador (null)", async () => {
    const v = await leerDatosLegales(deps);
    expect(v.datos).toEqual({ ...porDefecto, cuit: null, actualizadas: null });
    expect(v).toMatchObject({ preliminar: true, actualizadaEn: null, editadoPor: null });
  });

  it("con fila, lo guardado y la fecha del último guardado en palabras (hora argentina)", async () => {
    await guardarDatosLegales(deps, entrada({ razonSocial: "Noah" }), ADMIN);
    const v = await leerDatosLegales(deps);
    expect(v.datos.razonSocial).toBe("Noah");
    expect(v.datos.actualizadas).toBe("17 de diciembre de 2026");
    expect(v).toMatchObject({ actualizadaEn: AHORA, editadoPor: "noah@example.com" });
  });
});

describe("fechaLegible", () => {
  it("usa el día en Argentina, no en UTC", () => {
    expect(fechaLegible(new Date("2027-02-01T02:00:00Z"))).toBe("31 de enero de 2027");
    expect(fechaLegible(new Date("2027-02-01T03:00:00Z"))).toBe("1 de febrero de 2027");
  });
});

describe("guardarDatosLegales", () => {
  it("guarda limpio (sin espacios en los bordes; vacío es null), con quién y cuándo", async () => {
    const r = await guardarDatosLegales(
      deps,
      entrada({ razonSocial: "  Noah  ", localidad: "   ", plazoArrepentimientos: "" }),
      ADMIN,
    );
    expect(r.ok).toBe(true);
    expect(repo.fila).toMatchObject({
      datos: { razonSocial: "Noah", localidad: null, plazoArrepentimientos: null },
      preliminar: true,
      actualizadaEn: AHORA,
      editadoPor: "noah@example.com",
    });
    if (r.ok) expect(r.vista.datos.actualizadas).toBe("17 de diciembre de 2026");
  });

  it("deja en la auditoría qué campos cambiaron, sin los valores", async () => {
    await guardarDatosLegales(deps, entrada({ razonSocial: "Noah" }), ADMIN);
    expect(repo.auditoria.at(-1)).toMatchObject({ admin: ADMIN });
    expect(repo.auditoria.at(-1)?.detalle).toMatch(/^Datos legales: /);
    expect(repo.auditoria.at(-1)?.detalle).toContain("razón social");
    expect(repo.auditoria.at(-1)?.detalle).not.toContain("Noah");

    await guardarDatosLegales(
      deps,
      { ...entrada({ razonSocial: "Noah" }), preliminar: false },
      ADMIN,
    );
    expect(repo.auditoria.at(-1)?.detalle).toBe("Datos legales: versión confirmada");
  });

  it("sin cambios no escribe ni mueve la fecha", async () => {
    await guardarDatosLegales(deps, entrada(), ADMIN);
    const despues = new Date(AHORA.getTime() + 60_000);
    deps.reloj = { ahora: () => despues };
    const r = await guardarDatosLegales(deps, entrada(), ADMIN);
    expect(r).toMatchObject({ ok: true, sinCambios: true });
    expect(repo.fila?.actualizadaEn).toEqual(AHORA);
    expect(repo.auditoria).toHaveLength(1);
  });

  it("valida el largo de cada campo", async () => {
    for (const campo of CAMPOS_LEGALES) {
      const largo = DATOS_LEGALES.largoMaximo[campo];
      const valor =
        campo === "emailContacto" ? `${"a".repeat(largo)}@x.com` : "a".repeat(largo + 1);
      const r = await guardarDatosLegales(deps, entrada({ [campo]: valor }), ADMIN);
      expect(r).toEqual({ ok: false, error: "muy_largo", campo });
    }
    expect(repo.fila).toBeNull();
  });

  it("valida el CUIT (formato y dígito verificador) y el email", async () => {
    for (const cuit of ["20123456789", "20-1234567-9", "20-12345678-0", "abc"]) {
      expect(await guardarDatosLegales(deps, entrada({ cuit }), ADMIN)).toEqual({
        ok: false,
        error: "cuit_invalido",
        campo: "cuit",
      });
    }
    expect((await guardarDatosLegales(deps, entrada({ cuit: "20-12345678-6" }), ADMIN)).ok).toBe(
      true,
    );
    expect(
      await guardarDatosLegales(deps, entrada({ emailContacto: "no es email" }), ADMIN),
    ).toEqual({ ok: false, error: "email_invalido", campo: "emailContacto" });
  });

  it("rechaza tipos que no son texto, caracteres de control y saltos de línea en campos cortos", async () => {
    const malos: [keyof DatosLegalesEditables, unknown][] = [
      ["razonSocial", 12],
      ["localidad", { a: 1 }],
      ["reintegro", "uno\u0000dos"],
      ["localidad", "San Miguel\nde Tucumán"],
    ];
    for (const [campo, valor] of malos) {
      const r = await guardarDatosLegales(deps, entrada({ [campo]: valor as string }), ADMIN);
      expect(r).toEqual({ ok: false, error: "dato_invalido", campo });
    }
    // En los textos largos sí puede haber saltos de línea.
    const r = await guardarDatosLegales(deps, entrada({ reintegro: "uno\ndos" }), ADMIN);
    expect(r.ok).toBe(true);
  });

  it("preliminar tiene que ser booleano; campos desconocidos se ignoran", async () => {
    const r = await guardarDatosLegales(
      deps,
      { ...entrada(), preliminar: "no" as unknown as boolean },
      ADMIN,
    );
    expect(r).toEqual({ ok: false, error: "dato_invalido", campo: "preliminar" });
    const conExtra = entrada();
    (conExtra.datos as Record<string, unknown>).actualizadas = "1 de enero de 1990";
    (conExtra.datos as Record<string, unknown>).otro = "x";
    await guardarDatosLegales(deps, conExtra, ADMIN);
    expect(repo.fila?.datos).not.toHaveProperty("otro");
    expect((await leerDatosLegales(deps)).datos.actualizadas).toBe("17 de diciembre de 2026");
  });

  it("un campo que falta en la entrada queda como estaba", async () => {
    await guardarDatosLegales(deps, entrada({ razonSocial: "Noah" }), ADMIN);
    const parcial = entrada();
    delete (parcial.datos as Partial<DatosLegalesEditables>).razonSocial;
    await guardarDatosLegales(deps, parcial, ADMIN);
    expect(repo.fila?.datos.razonSocial).toBe("Noah");
  });
});
