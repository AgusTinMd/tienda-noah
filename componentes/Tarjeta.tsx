import type { ReactNode } from "react";
import { unir } from "./clases";

export type TonoTarjeta = "blanco" | "banda" | "acento" | "acento-claro" | "destacado" | "retrato";

const tonos: Record<TonoTarjeta, string> = {
  blanco: "bg-fondo",
  banda: "bg-banda",
  acento: "bg-acento",
  "acento-claro": "bg-acento-claro",
  destacado: "bg-destacado",
  retrato: "bg-retrato",
};

interface PropsTarjeta {
  tono?: TonoTarjeta;
  /** Radio más grande para bloques protagonistas (banner, retrato). */
  grande?: boolean;
  como?: "div" | "section" | "article" | "li" | "aside";
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
  "aria-labelledby"?: string;
}

/**
 * Caja con el trazo de la marca. Es `relative` para que un gato se pueda asomar por el borde.
 */
export function Tarjeta({
  tono = "blanco",
  grande = false,
  como: Etiqueta = "div",
  className,
  children,
  ...aria
}: PropsTarjeta) {
  return (
    <Etiqueta
      className={unir(
        "relative contorno",
        grande ? "rounded-grande" : "rounded-tarjeta",
        tonos[tono],
        className,
      )}
      {...aria}
    >
      {children}
    </Etiqueta>
  );
}
