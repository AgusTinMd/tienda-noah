import type { StaticImageData } from "next/image";
import gatoGris from "./imagenes/gato-gris.png";
import gatoNaranja from "./imagenes/gato-naranja.png";
import gatoNegro from "./imagenes/gato-negro.png";
import gatoSobre from "./imagenes/gato-sobre.png";
import miniNoah from "./imagenes/mini-noah.png";
import retrato from "./imagenes/retrato.jpg";

/**
 * Ilustraciones de la marca. Va aparte de `cliente/index.ts` porque importa imágenes, que solo
 * entiende el bundler de Next (infra/ y los tests importan el índice).
 */
export const ilustraciones = {
  /** Retrato para la portada y "Sobre mí". */
  retrato: { src: retrato, alt: "Autorretrato de Noah con gorro rojo" },
  /** Ilustración del mail club (sobre con gato). */
  mailClub: { src: gatoSobre, alt: "Gato asomado arriba de un sobre" },
  /** Ilustración para estados vacíos y portadas. */
  artista: { src: miniNoah, alt: "Autorretrato de Noah recostándose" },
  /** Gatos que se asoman por el borde de tarjetas y bandas. Son decorativos. */
  gatos: {
    gris: gatoGris,
    naranja: gatoNaranja,
    negro: gatoNegro,
  } satisfies Record<string, StaticImageData>,
};

export type NombreGato = keyof typeof ilustraciones.gatos;
