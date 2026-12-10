import type { EdicionPanel } from "@/app/panel/mail-club/tipos";

// Ediciones de ejemplo para la vista previa. "Hoy" es el 10 de diciembre de 2026, con corte el 20.
export const ahoraDePrueba = new Date("2026-12-10T15:00:00Z");
export const diaCorteDePrueba = 20;

export const edicionesDePrueba: EdicionPanel[] = [
  {
    id: "2026-11",
    mes: "2026-11",
    tematica: "Té de la tarde",
    textoBanner: "¡Unite a mi mail club de noviembre!",
    banner: null,
    precioPapel: 450000,
    precioDigital: 220000,
    publicada: true,
    vendidas: 31,
  },
  {
    id: "2026-12",
    mes: "2026-12",
    tematica: "Gatitos navideños",
    textoBanner: "¡Unite a mi mail club de diciembre!",
    banner: "/emails/gato-naranja.png",
    precioPapel: 450000,
    precioDigital: 220000,
    publicada: true,
    vendidas: 18,
  },
  {
    id: "2027-01",
    mes: "2027-01",
    tematica: "Verano en el cerro",
    textoBanner: "¡Unite a mi mail club de enero!",
    banner: null,
    precioPapel: 450000,
    precioDigital: null,
    publicada: false,
    vendidas: 0,
  },
];
