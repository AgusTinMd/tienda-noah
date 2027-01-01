import type { PrismaClient } from "@/generated/prisma/client";
import { PROVINCIAS } from "@/core/envios/zonas";

/*
 * Zonas de ejemplo del seed de desarrollo (prisma/seed.ts). El seed corre contra la base
 * compartida, así que solo las carga si no hay ninguna zona: si ya hay, aunque tengan otro nombre
 * porque se editaron en el panel, no crea ni cambia nada.
 */

const NOA = ["Salta", "Jujuy", "Catamarca", "Santiago del Estero", "La Rioja"];

export const ZONAS_DE_EJEMPLO = [
  {
    nombre: "Tucumán",
    provincias: ["Tucumán"],
    orden: 1,
    andreani: { precio: 300000, plazoEstimado: "2 a 4 días hábiles" },
  },
  {
    nombre: "NOA",
    provincias: NOA,
    orden: 2,
    andreani: { precio: 500000, plazoEstimado: "3 a 6 días hábiles" },
  },
  {
    nombre: "Resto del país",
    provincias: PROVINCIAS.filter((p) => p !== "Tucumán" && !NOA.includes(p)),
    orden: 3,
    andreani: { precio: 650000, plazoEstimado: "4 a 8 días hábiles" },
  },
] as const;

/** Carga las zonas con su tarifa de Andreani solo en una base sin zonas. Devuelve cuántas creó. */
export async function sembrarZonasDeEjemplo(db: PrismaClient): Promise<{ zonasCreadas: number }> {
  if ((await db.zonaEnvio.count()) > 0) return { zonasCreadas: 0 };
  await db.$transaction(
    ZONAS_DE_EJEMPLO.map((z) =>
      db.zonaEnvio.create({
        data: {
          nombre: z.nombre,
          provincias: [...z.provincias],
          orden: z.orden,
          tarifas: { create: [{ empresa: "andreani", ...z.andreani }] },
        },
      }),
    ),
  );
  return { zonasCreadas: ZONAS_DE_EJEMPLO.length };
}
