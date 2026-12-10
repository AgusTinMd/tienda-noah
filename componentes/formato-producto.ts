import type { ProductoParaMostrar } from "@/infra/storage/urls";
import type { OpcionFormato } from "./SelectorFormato";

type ProductoFormatos = Pick<
  ProductoParaMostrar,
  "formatoFisico" | "formatoDigital" | "disponibilidad" | "agotado"
>;

/** Opciones de formato de un producto para el selector, en el orden físico, digital. */
export function opcionesDeFormato(
  producto: ProductoFormatos,
  textos: { fisico: string; detalleFisico: string; digital: string; detalleDigital: string } = {
    fisico: "Físico",
    detalleFisico: "Va por correo",
    digital: "PNG digital",
    detalleDigital: "Se descarga al pagar",
  },
): OpcionFormato[] {
  const opciones: OpcionFormato[] = [];
  if (producto.formatoFisico) {
    opciones.push({
      formato: "fisico",
      etiqueta: textos.fisico,
      detalle: textos.detalleFisico,
      precio: producto.formatoFisico.precio,
      disponible: Boolean(producto.disponibilidad.fisico?.disponible),
    });
  }
  if (producto.formatoDigital) {
    opciones.push({
      formato: "digital",
      etiqueta: textos.digital,
      detalle: textos.detalleDigital,
      precio: producto.formatoDigital.precio,
      disponible: Boolean(producto.disponibilidad.digital?.disponible),
    });
  }
  return opciones;
}

/** Aviso de stock debajo del botón, o null si no hace falta decir nada. */
export function avisoStock(producto: ProductoFormatos, pocas = 3): string | null {
  const { fisico, digital } = producto.disponibilidad;
  if (producto.agotado) return "Se agotó. Si vuelve a haber, lo vas a ver acá.";
  if (fisico && !fisico.disponible && digital?.disponible) {
    return "El formato físico se agotó. La versión en PNG sigue disponible.";
  }
  if (fisico?.disponible && fisico.stock !== null && fisico.stock <= pocas) {
    return fisico.stock === 1 ? "Queda 1 en físico." : `Quedan ${fisico.stock} en físico.`;
  }
  return null;
}
