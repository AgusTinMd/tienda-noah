import { describe, expect, it } from "vitest";
import { destinoSeguro, esRutaActiva } from "./navegacion";

describe("esRutaActiva", () => {
  it("marca la sección y sus páginas hijas", () => {
    expect(esRutaActiva("/tienda", "/tienda")).toBe(true);
    expect(esRutaActiva("/tienda/gato-gris", "/tienda")).toBe(true);
  });

  it("no confunde rutas que empiezan igual", () => {
    expect(esRutaActiva("/tiendas", "/tienda")).toBe(false);
  });

  it("el inicio solo se marca en el inicio", () => {
    expect(esRutaActiva("/", "/")).toBe(true);
    expect(esRutaActiva("/tienda", "/")).toBe(false);
  });

  it("ignora la búsqueda y la barra final del enlace", () => {
    expect(esRutaActiva("/tienda", "/tienda/?categoria=prints")).toBe(true);
  });
});

describe("destinoSeguro", () => {
  it("acepta rutas de la tienda", () => {
    expect(destinoSeguro("/panel", "/cuenta")).toBe("/panel");
    expect(destinoSeguro("/panel/pedidos?estado=por-revisar", "/cuenta")).toBe(
      "/panel/pedidos?estado=por-revisar",
    );
  });

  it("rechaza otros sitios y valores raros", () => {
    expect(destinoSeguro("https://otro.com", "/cuenta")).toBe("/cuenta");
    expect(destinoSeguro("//otro.com", "/cuenta")).toBe("/cuenta");
    expect(destinoSeguro("/\\otro.com", "/cuenta")).toBe("/cuenta");
    expect(destinoSeguro(["/panel"], "/cuenta")).toBe("/cuenta");
    expect(destinoSeguro(undefined, "/cuenta")).toBe("/cuenta");
  });
});
