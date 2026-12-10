import { DynaPuff, Nunito } from "next/font/google";

/**
 * Tipografías de la marca, servidas desde el mismo dominio por next/font.
 * Los componentes usan `font-titulos` y `font-texto` (ver app/globals.css), no estos nombres.
 */
export const fuenteTitulos = DynaPuff({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--fuente-titulos",
  display: "swap",
});

export const fuenteTexto = Nunito({
  subsets: ["latin"],
  variable: "--fuente-texto",
  display: "swap",
});

/** Clases para el <html> del layout raíz: declaran las variables de las dos fuentes. */
export const clasesFuentes = `${fuenteTitulos.variable} ${fuenteTexto.variable}`;
