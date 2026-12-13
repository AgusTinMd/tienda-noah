import { describe, expect, it } from "vitest";
import { pedidoDePrueba } from "./pruebas/fabricas";
import { empresaDelPedido, urlSeguimiento } from "./seguimiento";

describe("seguimiento del envío", () => {
  it("la empresa del pedido: la guardada; en pedidos viejos, Andreani; sin envío, ninguna", () => {
    const fisico = {
      productoId: "p",
      nombreProducto: "P",
      formato: "fisico" as const,
      cantidad: 1,
      precioUnitario: 1,
    };
    const digital = { ...fisico, formato: "digital" as const };
    expect(
      empresaDelPedido(pedidoDePrueba({ items: [fisico], empresaEnvio: "correo_argentino" })),
    ).toBe("correo_argentino");
    expect(empresaDelPedido(pedidoDePrueba({ items: [fisico], empresaEnvio: null }))).toBe(
      "andreani",
    );
    expect(empresaDelPedido(pedidoDePrueba({ items: [digital], empresaEnvio: null }))).toBeNull();
  });

  it("sin número no hay link", () => {
    expect(urlSeguimiento("andreani", null)).toBeNull();
  });

  it("por ahora ninguna empresa tiene link: los formatos no están confirmados", () => {
    expect(urlSeguimiento("andreani", "360002123456789")).toBeNull();
    expect(urlSeguimiento("correo_argentino", "CP123")).toBeNull();
  });

  it("con una plantilla de la empresa, arma el link con el número codificado", () => {
    const plantillas = { correo_argentino: "https://seguimiento.test/{numero}" };
    expect(urlSeguimiento("correo_argentino", "36 0002", plantillas)).toBe(
      "https://seguimiento.test/36%200002",
    );
    expect(urlSeguimiento("andreani", "36", plantillas)).toBeNull();
    expect(urlSeguimiento(null, "36", plantillas)).toBeNull();
  });
});
