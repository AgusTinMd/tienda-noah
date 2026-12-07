import { describe, expect, it } from "vitest";
import { productoDePrueba } from "@/core/catalogo/pruebas/fabricas";
import type { ProductoPublico } from "@/core/catalogo/casos-de-uso";
import { conUrlsPublicas, urlPublicaImagen } from "./urls";

const BASE = "https://abc.supabase.co";

describe("urlPublicaImagen", () => {
  it("arma la URL pública del bucket de imágenes", () => {
    expect(urlPublicaImagen(BASE, "productos/sticker/frente.png")).toBe(
      "https://abc.supabase.co/storage/v1/object/public/imagenes/productos/sticker/frente.png",
    );
  });

  it("tolera la barra final en la base y la inicial en la ruta", () => {
    expect(urlPublicaImagen(`${BASE}/`, "/a.png")).toBe(
      "https://abc.supabase.co/storage/v1/object/public/imagenes/a.png",
    );
  });

  it("codifica espacios y caracteres especiales de cada tramo, sin tocar las barras", () => {
    expect(urlPublicaImagen(BASE, "productos/Diseño nuevo#1.png")).toBe(
      "https://abc.supabase.co/storage/v1/object/public/imagenes/productos/Dise%C3%B1o%20nuevo%231.png",
    );
  });

  it("deja igual una URL completa", () => {
    expect(urlPublicaImagen(BASE, "https://otro.sitio/x.png")).toBe("https://otro.sitio/x.png");
  });

  it("no permite salir del bucket con ..", () => {
    expect(() => urlPublicaImagen(BASE, "../privado/comprobante.pdf")).toThrow();
  });
});

describe("conUrlsPublicas", () => {
  function publico(datos: Parameters<typeof productoDePrueba>[0]): ProductoPublico {
    return {
      ...productoDePrueba(datos),
      disponibilidad: { fisico: null, digital: null },
      agotado: true,
      precioDesde: null,
    };
  }

  it("reemplaza las rutas de las imágenes por URLs, en orden", () => {
    const producto = conUrlsPublicas(
      publico({
        imagenes: [
          { ruta: "b.png", alt: "", orden: 2 },
          { ruta: "a.png", alt: "Frente", orden: 1 },
        ],
      }),
      BASE,
    );
    expect(producto.imagenes).toEqual([
      { url: `${BASE}/storage/v1/object/public/imagenes/a.png`, alt: "Frente", orden: 1 },
      { url: `${BASE}/storage/v1/object/public/imagenes/b.png`, alt: "", orden: 2 },
    ]);
    expect(producto).not.toHaveProperty("imagenes.0.ruta");
  });

  it("convierte el banner del mail club en URL", () => {
    const producto = conUrlsPublicas(
      publico({
        tipo: "mail_club",
        edicionMailClub: {
          mes: "2026-12",
          tematica: "",
          textoBanner: "",
          imagenBanner: "banners/dic.png",
          activa: true,
        },
      }),
      BASE,
    );
    expect(producto.edicionMailClub?.urlBanner).toBe(
      `${BASE}/storage/v1/object/public/imagenes/banners/dic.png`,
    );
    expect(producto.edicionMailClub).not.toHaveProperty("imagenBanner");
  });

  it("un banner sin imagen queda en null", () => {
    const producto = conUrlsPublicas(
      publico({
        edicionMailClub: {
          mes: "2026-12",
          tematica: "",
          textoBanner: "",
          imagenBanner: null,
          activa: true,
        },
      }),
      BASE,
    );
    expect(producto.edicionMailClub?.urlBanner).toBeNull();
  });
});
