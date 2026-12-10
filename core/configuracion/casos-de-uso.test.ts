import { beforeEach, describe, expect, it } from "vitest";
import { guardarConfiguracion, verConfiguracion } from "./casos-de-uso";
import { RepositorioConfiguracionEnMemoria } from "./pruebas/en-memoria";
import type { DependenciasConfiguracion } from "./tipos";

const NOAH = { usuarioId: "u1", email: "noah@example.com" };
const AHORA = new Date("2026-12-10T15:00:00Z");
let repo: RepositorioConfiguracionEnMemoria;
let deps: DependenciasConfiguracion;

beforeEach(() => {
  repo = new RepositorioConfiguracionEnMemoria();
  repo.admins = [
    { id: "u1", nombre: "Noah", email: "noah@example.com" },
    { id: "u2", nombre: null, email: "agustin@example.com" },
  ];
  deps = { repositorio: repo, reloj: { ahora: () => AHORA } };
});

describe("verConfiguracion", () => {
  it("devuelve la configuración y quiénes son admin, marcando la cuenta de la sesión", async () => {
    expect(await verConfiguracion(deps, "u1")).toEqual({
      configuracion: repo.config,
      admins: [
        { nombre: "Noah", email: "noah@example.com", sosVos: true },
        { nombre: null, email: "agustin@example.com", sosVos: false },
      ],
    });
  });
});

describe("guardarConfiguracion", () => {
  it("guarda solo lo que se manda, si el resultado es válido, y deja registro enmascarado", async () => {
    const r = await guardarConfiguracion(
      deps,
      {
        alias: "noahs.space.mp",
        cbu: "2850590940090418135201",
        titular: "Noah Pérez",
        banco: "Macro",
        umbralStockBajo: 5,
      },
      NOAH,
    );
    expect(r).toMatchObject({
      ok: true,
      configuracion: { alias: "noahs.space.mp", cbu: "2850590940090418135201", umbralStockBajo: 5 },
    });
    expect(repo.cambios).toHaveLength(1);
    const detalle = repo.cambios[0].detalle;
    expect(repo.cambios[0]).toMatchObject({ admin: NOAH, en: AHORA });
    expect(detalle).toContain("alias");
    expect(detalle).toContain("CBU (termina en …5201)");
    expect(detalle).toContain("titular");
    expect(detalle).toContain("stock bajo 3 → 5");
    // Nunca el CBU entero, ni el alias ni el titular.
    expect(detalle).not.toContain("2850590940090418135201");
    expect(detalle).not.toContain("noahs.space.mp");
    expect(detalle).not.toContain("Noah Pérez");
  });

  it("recorta espacios y deja el CBU solo con dígitos", async () => {
    const r = await guardarConfiguracion(
      deps,
      { alias: " noahs.space.mp ", cbu: "2850 5909 4009 0418 1352 01", titular: " Noah " },
      NOAH,
    );
    expect(r).toMatchObject({
      ok: true,
      configuracion: { alias: "noahs.space.mp", cbu: "2850590940090418135201", titular: "Noah" },
    });
  });

  it("no guarda nada si algo es inválido", async () => {
    const antes = { ...repo.config };
    expect(await guardarConfiguracion(deps, { cbu: "123" }, NOAH)).toEqual({
      ok: false,
      error: "datos_bancarios_incompletos",
      campo: "alias",
    });
    expect(
      await guardarConfiguracion(
        deps,
        { alias: "noahs.space.mp", cbu: "2850590940090418135202", titular: "Noah" },
        NOAH,
      ),
    ).toEqual({ ok: false, error: "cbu_invalido", campo: "cbu" });
    expect(repo.config).toEqual(antes);
    expect(repo.cambios).toEqual([]);
  });

  it("sin cambios no escribe ni registra", async () => {
    const r = await guardarConfiguracion(deps, { umbralStockBajo: 3 }, NOAH);
    expect(r).toMatchObject({ ok: true, sinCambios: true });
    expect(repo.guardados).toBe(0);
    expect(repo.cambios).toEqual([]);
  });

  it("registra los avisos y el día de corte con sus valores", async () => {
    await guardarConfiguracion(
      deps,
      {
        emailAvisos: "noah@example.com",
        telefonoAvisos: "381 555-0100",
        avisosWhatsapp: true,
        diaCorteMailClub: 15,
      },
      NOAH,
    );
    expect(repo.cambios[0].detalle).toBe(
      "día de corte 20 → 15, email de avisos, teléfono de avisos, avisos por WhatsApp encendidos",
    );
  });
});
