import { EMPRESAS_ENVIO, tarifasDeZona, type ZonaEnvio } from "@/core/envios/tipos";
import type { Prisma } from "@/generated/prisma/client";

/** La zona con sus tarifas, como la lee el resto de infra. */
export const CON_TARIFAS = { tarifas: true } as const satisfies Prisma.ZonaEnvioInclude;

type FilaZona = Prisma.ZonaEnvioGetPayload<{ include: typeof CON_TARIFAS }>;

/** Fila → zona de core, con las tarifas en el orden de EMPRESAS_ENVIO. */
export function aZona(z: FilaZona): ZonaEnvio {
  return {
    id: z.id,
    nombre: z.nombre,
    provincias: z.provincias,
    codigosPostales: z.codigosPostales,
    // Una zona creada por la versión anterior no tiene tarifas: su precio único es Andreani.
    tarifas: tarifasDeZona(
      [...z.tarifas]
        .sort((a, b) => EMPRESAS_ENVIO.indexOf(a.empresa) - EMPRESAS_ENVIO.indexOf(b.empresa))
        .map((t) => ({ empresa: t.empresa, precio: t.precio, plazoEstimado: t.plazoEstimado })),
      { precio: z.precio, plazoEstimado: z.plazoEstimado },
    ),
    activa: z.activa,
    orden: z.orden,
  };
}
