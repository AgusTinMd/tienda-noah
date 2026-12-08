import { describe, expect, it } from "vitest";
import type { VistaCarrito } from "@/core/carrito/carrito";
import { paraMostrar } from "./vista-carrito";

const linea = {
  productoId: "sticker",
  formato: "fisico" as const,
  cantidad: 2,
  nombre: "Sticker Gato",
  slug: "sticker-gato",
  imagen: { ruta: "productos/sticker/frente.png", alt: "Frente", orden: 1 },
  precioUnitario: 1000,
  subtotal: 2000,
  estado: "ok" as const,
  stockDisponible: null,
  precioAnterior: null,
};

const vista = (cambios: Partial<VistaCarrito> = {}): VistaCarrito => ({
  lineas: [linea],
  unidades: 2,
  subtotal: 2000,
  avisos: [],
  listoParaComprar: true,
  requiereEnvio: true,
  ...cambios,
});

describe("paraMostrar", () => {
  it("arma la URL pública de la imagen", () => {
    const c = paraMostrar(vista(), "https://abc.supabase.co");
    expect(c.lineas[0].imagen).toEqual({
      url: "https://abc.supabase.co/storage/v1/object/public/imagenes/productos/sticker/frente.png",
      alt: "Frente",
    });
    expect(c.subtotal).toBe(2000);
  });

  it("escribe los avisos para mostrar", () => {
    const aviso = (
      tipo: VistaCarrito["avisos"][number]["tipo"],
      stock: number | null,
      formato: "fisico" | "digital" = "fisico",
    ) => ({
      tipo,
      productoId: "sticker",
      formato,
      nombre: "Sticker Gato",
      stock,
    });
    const c = paraMostrar(
      vista({
        avisos: [
          aviso("agotado", 0),
          aviso("no_disponible", null, "digital"),
          aviso("stock_insuficiente", 1),
          aviso("stock_insuficiente", 3),
          aviso("precio_cambiado", null),
        ],
      }),
      "https://abc.supabase.co",
    );
    expect(c.avisos.map((a) => a.mensaje)).toEqual([
      "Sticker Gato se agotó. Quitalo del carrito para seguir.",
      "Sticker Gato (digital) ya no está a la venta. Quitalo del carrito para seguir.",
      "De Sticker Gato queda 1 unidad. Bajá la cantidad para seguir.",
      "De Sticker Gato quedan 3 unidades. Bajá la cantidad para seguir.",
      "Sticker Gato cambió de precio desde que lo agregaste.",
    ]);
    expect(c.avisos[0]).toEqual({
      tipo: "agotado",
      productoId: "sticker",
      formato: "fisico",
      mensaje: "Sticker Gato se agotó. Quitalo del carrito para seguir.",
    });
  });
});
