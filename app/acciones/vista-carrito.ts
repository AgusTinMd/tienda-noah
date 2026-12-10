import type { Formato } from "@/core/catalogo/tipos";
import type { AvisoCarrito as AvisoCore, VistaCarrito } from "@/core/carrito/carrito";
import { urlPublicaImagen } from "@/infra/storage/urls";
import type { AvisoCarrito, Carrito } from "./tipos";

/** Vista del carrito de core → forma del contrato: URLs de imagen y textos de los avisos. */
const nombreLinea = (nombre: string, formato: Formato) =>
  formato === "digital" ? `${nombre} (digital)` : nombre;

function mensajeAviso(a: AvisoCore): string {
  const nombre = nombreLinea(a.nombre, a.formato);
  switch (a.tipo) {
    case "agotado":
      return `${nombre} se agotó. Quitalo del carrito para seguir.`;
    case "no_disponible":
      return `${nombre} ya no está a la venta. Quitalo del carrito para seguir.`;
    case "stock_insuficiente":
      return a.stock === 1
        ? `De ${nombre} queda 1 unidad. Bajá la cantidad para seguir.`
        : `De ${nombre} quedan ${a.stock} unidades. Bajá la cantidad para seguir.`;
    case "precio_cambiado":
      return `${nombre} cambió de precio desde que lo agregaste.`;
  }
}

export function paraMostrar(vista: VistaCarrito, base: string | undefined): Carrito {
  return {
    ...vista,
    lineas: vista.lineas.map(({ imagen, ...linea }) => ({
      ...linea,
      imagen: imagen && base ? { url: urlPublicaImagen(base, imagen.ruta), alt: imagen.alt } : null,
    })),
    avisos: vista.avisos.map((a): AvisoCarrito => ({
      tipo: a.tipo,
      productoId: a.productoId,
      formato: a.formato,
      mensaje: mensajeAviso(a),
    })),
  };
}
