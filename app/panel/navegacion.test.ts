import { describe, expect, it } from "vitest";
import { esSeccionActiva, secciones } from "./navegacion";

describe("esSeccionActiva", () => {
  it("el inicio solo se marca en /panel", () => {
    expect(esSeccionActiva("/panel", secciones.inicio)).toBe(true);
    expect(esSeccionActiva("/panel/", secciones.inicio)).toBe(true);
    expect(esSeccionActiva("/panel/pedidos", secciones.inicio)).toBe(false);
  });

  it("marca la sección y sus páginas hijas", () => {
    expect(esSeccionActiva("/panel/pedidos", secciones.pedidos)).toBe(true);
    expect(esSeccionActiva("/panel/pedidos/NS-0042", secciones.pedidos)).toBe(true);
    expect(esSeccionActiva("/panel/productos", secciones.pedidos)).toBe(false);
  });

  it("'Más' se marca en las secciones que se abren desde ahí", () => {
    expect(esSeccionActiva("/panel/mas", secciones.mas)).toBe(true);
    expect(esSeccionActiva("/panel/zonas", secciones.mas)).toBe(true);
    expect(esSeccionActiva("/panel/configuracion", secciones.mas)).toBe(true);
    expect(esSeccionActiva("/panel/resenas", secciones.mas)).toBe(true);
    expect(esSeccionActiva("/panel/datos-legales", secciones.mas)).toBe(true);
    expect(esSeccionActiva("/panel/pedidos", secciones.mas)).toBe(false);
  });
});
