import Image from "next/image";
import Link from "next/link";
import type { ProductoParaMostrar } from "@/infra/storage/urls";
import { unir } from "./clases";
import { formatearPrecio } from "./formato";
import { Insignia } from "./Insignia";

/** Lo que la tarjeta necesita del producto (la forma de `catalogo.listarProductos`). */
export type ProductoTarjeta = Pick<
  ProductoParaMostrar,
  "slug" | "nombre" | "imagenes" | "formatoFisico" | "formatoDigital" | "disponibilidad" | "agotado"
>;

function precioDesde(producto: ProductoTarjeta): number | null {
  const precios = [producto.formatoFisico?.precio, producto.formatoDigital?.precio].filter(
    (precio): precio is number => typeof precio === "number",
  );
  return precios.length ? Math.min(...precios) : null;
}

function estado(producto: ProductoTarjeta) {
  if (producto.agotado) return { texto: "Agotado", tono: "agotado" as const };
  const { fisico, digital } = producto.disponibilidad;
  if (fisico && !fisico.disponible && digital?.disponible) {
    return { texto: "Solo en PNG", tono: "acento" as const };
  }
  if (fisico && digital) return { texto: "También en PNG", tono: "acento" as const };
  return null;
}

/**
 * Tarjeta de un producto del catálogo. Toda la tarjeta lleva a la ficha.
 * - `presentacion="foto"`: la imagen ocupa el recuadro (prints).
 * - `presentacion="recorte"`: el dibujo va entero sobre el color destacado (stickers, pins).
 */
export function TarjetaProducto({
  producto,
  href,
  presentacion = "foto",
  tamanos = "(min-width: 1024px) 25vw, 50vw",
  className,
}: {
  producto: ProductoTarjeta;
  href: string;
  presentacion?: "foto" | "recorte";
  /** Atributo `sizes` de la imagen. */
  tamanos?: string;
  className?: string;
}) {
  const imagen = producto.imagenes[0];
  const precio = precioDesde(producto);
  const insignia = estado(producto);
  const variosFormatos = Boolean(producto.formatoFisico && producto.formatoDigital);

  return (
    <article
      className={unir(
        "group relative flex flex-col rounded-tarjeta bg-fondo p-2.5 contorno",
        "focus-within:anillo-foco",
        className,
      )}
    >
      <div
        className={unir(
          "relative aspect-square overflow-hidden rounded-xl",
          presentacion === "recorte" ? "bg-destacado" : "bg-banda",
          producto.agotado && "opacity-60",
        )}
      >
        {imagen ? (
          <Image
            src={imagen.url}
            alt={imagen.alt}
            fill
            sizes={tamanos}
            className={presentacion === "recorte" ? "object-contain p-[12%]" : "object-cover"}
          />
        ) : null}
      </div>
      {insignia ? (
        <Insignia tono={insignia.tono} className="absolute top-4 left-4">
          {insignia.texto}
        </Insignia>
      ) : null}
      <h3 className="mt-2.5 font-texto text-base leading-snug font-extrabold">
        {/* El enlace se estira sobre toda la tarjeta; el foco se ve en el borde de la tarjeta. */}
        <Link
          href={href}
          className="text-texto no-underline after:absolute after:inset-0 after:rounded-tarjeta after:content-[''] focus-visible:outline-none"
        >
          {producto.nombre}
        </Link>
      </h3>
      {precio !== null ? (
        <p className="text-base">
          {variosFormatos ? <span className="text-texto-suave">Desde </span> : null}
          {formatearPrecio(precio)}
        </p>
      ) : null}
    </article>
  );
}
