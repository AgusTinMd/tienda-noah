import type { PrismaClient } from "@/generated/prisma/client";
import { PROVINCIAS } from "@/core/envios/zonas";

/*
 * Zonas de ejemplo del seed de desarrollo (prisma/seed.ts). El seed corre contra la base
 * compartida, así que solo agrega lo que falta: una zona que ya existe (por nombre) no se
 * modifica, y sus tarifas nunca se borran ni se pisan, aunque Noah las haya editado en el panel.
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

/** Crea las zonas que faltan y la tarifa de Andreani donde no haya. Devuelve lo que agregó. */
export async function sembrarZonasDeEjemplo(
  db: PrismaClient,
): Promise<{ zonasCreadas: number; tarifasCreadas: number }> {
  let zonasCreadas = 0;
  const tarifas: { zonaId: string; empresa: "andreani"; precio: number; plazoEstimado: string }[] =
    [];
  for (const z of ZONAS_DE_EJEMPLO) {
    let zona = await db.zonaEnvio.findFirst({ where: { nombre: z.nombre }, select: { id: true } });
    if (!zona) {
      zona = await db.zonaEnvio.create({
        data: { nombre: z.nombre, provincias: [...z.provincias], orden: z.orden },
        select: { id: true },
      });
      zonasCreadas++;
    }
    tarifas.push({ zonaId: zona.id, empresa: "andreani", ...z.andreani });
  }
  // El índice único (zona, empresa) deja afuera las que ya existen, editadas o no.
  const { count } = await db.tarifaEnvio.createMany({ data: tarifas, skipDuplicates: true });
  return { zonasCreadas, tarifasCreadas: count };
}
