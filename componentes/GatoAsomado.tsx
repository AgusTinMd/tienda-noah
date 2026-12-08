import Image from "next/image";
import { ilustraciones, type NombreGato } from "@/cliente/ilustraciones";
import { unir } from "./clases";

const posiciones = {
  izquierda: "left-6",
  derecha: "right-6",
  centro: "left-1/2 -translate-x-1/2",
};

/**
 * Gato que se asoma por el borde de arriba de una tarjeta o banda. Es decoración: queda oculto
 * para lectores de pantalla y no recibe clics. El contenedor tiene que ser `relative`.
 */
export function GatoAsomado({
  gato = "gris",
  lado = "izquierda",
  ancho = 76,
  className,
}: {
  gato?: NombreGato;
  lado?: keyof typeof posiciones;
  /** Ancho en píxeles. El alto sale de la proporción del dibujo. */
  ancho?: number;
  className?: string;
}) {
  const imagen = ilustraciones.gatos[gato];
  const alto = Math.round((ancho * imagen.height) / imagen.width);
  return (
    <Image
      src={imagen}
      alt=""
      aria-hidden="true"
      width={ancho}
      height={alto}
      className={unir(
        "pointer-events-none absolute recorte-asomado select-none",
        posiciones[lado],
        className,
      )}
      // Se ve el 58 % de arriba del dibujo; lo subimos para que las patas apoyen en el borde.
      style={{ top: -Math.round(alto * 0.58) + 2 }}
    />
  );
}
