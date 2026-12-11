import type { EdicionPanel } from "@/app/panel/mail-club/tipos";

// Ediciones de ejemplo para la vista previa, con "hoy" el 10 de diciembre de 2026 y corte el 20.
export const mesesDePrueba = ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05"];

const archivos: EdicionPanel["archivos"] = [
  {
    id: "a1",
    nombre: "Carta.pdf",
    ruta: "digitales/x/a1-carta.pdf",
    tamanioBytes: 2400000,
    enPedidos: 0,
  },
];

const base = {
  imagenBanner: null,
  banner: null,
  visible: true,
  precioPapel: 450000,
  precioDigital: 220000,
  archivosDigitales: 1,
} as const;

export const edicionesDePrueba: EdicionPanel[] = [
  {
    ...base,
    id: "2027-01",
    slug: "mail-club-2027-01",
    nombre: "Mail club de enero 2027",
    mes: "2027-01",
    tematica: "Verano en el cerro",
    textoBanner: "¡Unite a mi mail club de enero!",
    publicada: false,
    precioDigital: 220000,
    archivosDigitales: 0,
    archivos: [],
    vendidas: 0,
    enPedidos: 0,
    estado: "oculta",
    periodo: { desde: "2026-12-21", hasta: "2027-01-20" },
  },
  {
    ...base,
    archivos,
    id: "2026-12",
    slug: "mail-club-2026-12",
    nombre: "Mail club de diciembre 2026",
    mes: "2026-12",
    tematica: "Gatitos navideños",
    textoBanner: "¡Unite a mi mail club de diciembre!",
    publicada: true,
    vendidas: 18,
    enPedidos: 20,
    estado: "a_la_venta",
    periodo: { desde: "2026-11-21", hasta: "2026-12-20" },
  },
  {
    ...base,
    archivos,
    id: "2026-11",
    slug: "mail-club-2026-11",
    nombre: "Mail club de noviembre 2026",
    mes: "2026-11",
    tematica: "Té de la tarde",
    textoBanner: "¡Unite a mi mail club de noviembre!",
    publicada: true,
    vendidas: 31,
    enPedidos: 31,
    estado: "cerrada",
    periodo: { desde: "2026-10-21", hasta: "2026-11-20" },
  },
];
