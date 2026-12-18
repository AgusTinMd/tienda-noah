import type { PrismaClient } from "@/generated/prisma/client";
import { planTarifas, type TarifaProvisoria } from "@/core/envios/tarifas-provisorias";

/**
 * Agrega a las zonas existentes las tarifas que les faltan. Correrlo dos veces no cambia nada:
 * una tarifa que ya está no se pisa, y el índice único (zona, empresa) frena una carga doble.
 * Devuelve una línea por tarifa para mostrar en la consola.
 */
export async function cargarTarifasProvisorias(
  db: PrismaClient,
  tarifas: readonly TarifaProvisoria[],
): Promise<{ lineas: string[]; creadas: number; sinZona: number }> {
  const zonas = await db.zonaEnvio.findMany({
    select: { id: true, nombre: true, tarifas: { select: { empresa: true } } },
  });
  const plan = planTarifas(
    zonas.map((z) => ({ id: z.id, nombre: z.nombre, empresas: z.tarifas.map((t) => t.empresa) })),
    tarifas,
  );
  const { count } = await db.tarifaEnvio.createMany({ data: plan.crear, skipDuplicates: true });
  const nombre = new Map(zonas.map((z) => [z.id, z.nombre]));
  const pesos = (centavos: number) => `$ ${(centavos / 100).toLocaleString("es-AR")}`;
  return {
    creadas: count,
    sinZona: plan.sinZona.length,
    lineas: [
      ...plan.crear.map(
        (c) =>
          `Agregada: ${nombre.get(c.zonaId)}, ${c.empresa}, ${pesos(c.precio)}, ${c.plazoEstimado}`,
      ),
      ...plan.yaEstaban.map((y) => `Ya estaba (no se toca): ${y}`),
      ...plan.sinZona.map((z) => `Zona no encontrada, sin cambios: ${z}`),
    ],
  };
}
