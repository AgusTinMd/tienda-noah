import type { ProductoParaMostrar } from "@/infra/catalogo";
import { unir } from "@/componentes/clases";
import { TarjetaProducto } from "@/componentes/TarjetaProducto";
import { hrefProducto, presentacionDe } from "./datos";

/** Grilla de tarjetas de producto del catálogo. */
export function GrillaProductos({
  productos,
  tamanos,
  className,
}: {
  productos: ProductoParaMostrar[];
  tamanos?: string;
  className?: string;
}) {
  return (
    <ul className={unir("grid grid-cols-2 gap-3 sm:gap-4", className)}>
      {productos.map((producto) => (
        <li key={producto.id} className="flex">
          <TarjetaProducto
            producto={producto}
            href={hrefProducto(producto.slug)}
            presentacion={presentacionDe(producto)}
            tamanos={tamanos}
            className="w-full"
          />
        </li>
      ))}
    </ul>
  );
}

/** Lugar reservado mientras carga una grilla de productos. */
export function EsqueletoGrilla({
  cantidad = 4,
  className,
}: {
  cantidad?: number;
  className?: string;
}) {
  return (
    <ul aria-hidden="true" className={unir("grid grid-cols-2 gap-3 sm:gap-4", className)}>
      {Array.from({ length: cantidad }, (_, indice) => (
        <li key={indice} className="rounded-tarjeta p-2.5 contorno">
          <div className="aspect-square animate-pulse rounded-xl bg-banda" />
          <div className="mt-2.5 h-4 w-3/4 animate-pulse rounded-full bg-banda" />
          <div className="mt-2 h-4 w-1/3 animate-pulse rounded-full bg-banda" />
        </li>
      ))}
    </ul>
  );
}

/** Texto para cuando todavía no hay productos cargados o no se pudo leer el catálogo. */
export function SinProductos({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-tarjeta bg-banda p-5 text-center font-semibold contorno">{children}</p>
  );
}
