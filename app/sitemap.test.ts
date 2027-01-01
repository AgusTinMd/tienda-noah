import { beforeEach, describe, expect, it, vi } from "vitest";
import { categoriaDePrueba, productoDePrueba } from "@/core/catalogo/pruebas/fabricas";
import { RepositorioCatalogoEnMemoria } from "@/core/catalogo/pruebas/repositorio-en-memoria";

const next = vi.hoisted(() => ({ connection: vi.fn(async () => {}) }));
const infra = vi.hoisted(() => ({ dependenciasCatalogo: vi.fn() }));
vi.mock("next/server", () => next);
vi.mock("@/infra/catalogo", () => infra);

import robots from "./robots";
import sitemap from "./sitemap";

const stickers = categoriaDePrueba({ id: "c1", slug: "stickers", nombre: "Stickers" });
const oculta = categoriaDePrueba({ id: "c2", slug: "oculta", nombre: "Oculta", visible: false });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("URL_PUBLICA", "https://tienda.test/");
  infra.dependenciasCatalogo.mockReturnValue({
    repositorio: new RepositorioCatalogoEnMemoria(
      [
        productoDePrueba({ id: "p1", slug: "gato", categoria: stickers }),
        productoDePrueba({ id: "p2", slug: "ñandú & co", categoria: stickers }),
        productoDePrueba({ id: "p3", slug: "no-visible", visible: false }),
        productoDePrueba({ id: "p4", slug: "de-oculta", categoria: oculta }),
      ],
      [stickers, oculta],
    ),
  });
});

const rutas = async () => (await sitemap()).map((e) => e.url.replace("https://tienda.test", ""));

describe("sitemap.xml", () => {
  it("las páginas públicas, las categorías visibles y los productos visibles", async () => {
    const r = await rutas();
    expect(r).toEqual(
      expect.arrayContaining([
        "/",
        "/tienda",
        "/sobre-mi",
        "/arrepentimiento",
        "/terminos-y-condiciones",
        "/privacidad",
        "/cambios-y-devoluciones",
        "/tienda?categoria=stickers",
        "/tienda/gato",
        "/tienda/%C3%B1and%C3%BA%20%26%20co",
      ]),
    );
    expect(new Set(r).size).toBe(r.length);
    expect(r.join("\n")).not.toMatch(/no-visible|oculta/);
  });

  it("nada que no se indexe: panel, cuenta, carrito, checkout, pedido ni /dev", async () => {
    expect((await rutas()).join("\n")).not.toMatch(
      /^\/(panel|cuenta|carrito|checkout|pedido|ingresar|recuperar|newsletter|verificar-email|dev|api)/m,
    );
  });

  it("espera al pedido antes de leer la base: el build no la necesita", async () => {
    next.connection.mockRejectedValueOnce(new Error("prerender"));
    await expect(sitemap()).rejects.toThrow("prerender");
    expect(infra.dependenciasCatalogo).not.toHaveBeenCalled();
  });
});

describe("robots.txt", () => {
  it("nombra el sitemap con el dominio del sitio y deja afuera el panel y /dev", async () => {
    expect(await robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: ["/dev/", "/panel"] },
      sitemap: "https://tienda.test/sitemap.xml",
    });
  });
});
