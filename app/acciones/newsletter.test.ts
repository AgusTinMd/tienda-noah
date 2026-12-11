import { beforeEach, describe, expect, it, vi } from "vitest";

const sesion = vi.hoisted(() => ({ ipDelCliente: vi.fn(async () => "1.1.1.1") }));
const newsletter = vi.hoisted(() => ({
  suscribir: vi.fn(),
  linkValido: vi.fn(),
  confirmar: vi.fn(),
  verBaja: vi.fn(),
  darDeBaja: vi.fn(),
}));
vi.mock("@/infra/sesion", () => sesion);
vi.mock("@/infra/newsletter", () => ({ newsletter }));

import {
  confirmarNewsletter,
  darDeBajaNewsletter,
  revisarLinkNewsletter,
  suscribirNewsletter,
  verBajaNewsletter,
} from "./newsletter";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("newsletter", () => {
  it("suscribir pasa el email, el nombre, el origen y la IP; responde igual exista o no", async () => {
    newsletter.suscribir.mockResolvedValue({ ok: true });
    expect(
      await suscribirNewsletter({ email: "ana@example.com", nombre: "Ana", origen: "checkout" }),
    ).toEqual({ ok: true });
    expect(newsletter.suscribir).toHaveBeenCalledWith(
      { email: "ana@example.com", nombre: "Ana", origen: "checkout" },
      "1.1.1.1",
    );
  });

  it("acepta FormData (para <form action>), con origen portada por defecto", async () => {
    newsletter.suscribir.mockResolvedValue({ ok: true });
    const f = new FormData();
    f.set("email", "ana@example.com");
    await suscribirNewsletter(f);
    expect(newsletter.suscribir).toHaveBeenCalledWith(
      { email: "ana@example.com", nombre: null, origen: "portada" },
      "1.1.1.1",
    );
  });

  it("traduce los errores con su mensaje", async () => {
    newsletter.suscribir.mockResolvedValue({ ok: false, error: "email_invalido" });
    expect(await suscribirNewsletter({ email: "x", origen: "portada" })).toMatchObject({
      ok: false,
      error: "email_invalido",
      mensaje: expect.any(String),
    });
  });

  it("revisar el link no lo gasta: no llama a confirmar", async () => {
    newsletter.linkValido.mockResolvedValue({ ok: true });
    expect(await revisarLinkNewsletter(" t ")).toEqual({ ok: true });
    expect(newsletter.linkValido).toHaveBeenCalledWith("t");
    expect(newsletter.confirmar).not.toHaveBeenCalled();
    newsletter.confirmar.mockResolvedValue({ ok: false, error: "token_invalido" });
    expect(await confirmarNewsletter("t")).toMatchObject({ ok: false, error: "token_invalido" });
  });

  it("baja: ver y confirmar con el token, sin sesión", async () => {
    newsletter.verBaja.mockResolvedValue({
      ok: true,
      email: "a**@example.com",
      estado: "confirmado",
    });
    expect(await verBajaNewsletter("b")).toEqual({
      ok: true,
      email: "a**@example.com",
      estado: "confirmado",
    });
    newsletter.darDeBaja.mockResolvedValue({ ok: true });
    expect(await darDeBajaNewsletter("b")).toEqual({ ok: true });
    expect(newsletter.darDeBaja).toHaveBeenCalledWith("b");
  });
});
