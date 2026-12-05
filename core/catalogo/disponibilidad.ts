import type { Centavos } from "../compartido/dinero";
import type { Disponibilidad, Formato, Producto } from "./tipos";

/**
 * Regla de "Agotado": un formato físico con stock 0 no se vende.
 * El formato digital y los físicos sin stock cargado (mail club) no tienen límite.
 * Devuelve null si el producto no tiene ese formato.
 */
export function disponibilidadDe(producto: Producto, formato: Formato): Disponibilidad | null {
  if (formato === "digital") {
    return producto.formatoDigital ? { disponible: true, stock: null } : null;
  }
  const fisico = producto.formatoFisico;
  if (!fisico) return null;
  if (fisico.stock === null) return { disponible: true, stock: null };
  return { disponible: fisico.stock > 0, stock: fisico.stock };
}

/** Un producto está agotado cuando ninguno de sus formatos se puede comprar. */
export function estaAgotado(producto: Producto): boolean {
  const formatos: Formato[] = ["fisico", "digital"];
  return !formatos.some((formato) => disponibilidadDe(producto, formato)?.disponible);
}

export function precioDe(producto: Producto, formato: Formato): Centavos | null {
  return formato === "fisico"
    ? (producto.formatoFisico?.precio ?? null)
    : (producto.formatoDigital?.precio ?? null);
}

/** El menor precio entre los formatos del producto. */
export function precioDesde(producto: Producto): Centavos | null {
  const precios = [precioDe(producto, "fisico"), precioDe(producto, "digital")].filter(
    (precio): precio is Centavos => precio !== null,
  );
  return precios.length ? Math.min(...precios) : null;
}
