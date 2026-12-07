import type { PrismaClient } from "@/generated/prisma/client";
import type { RepositorioZonas } from "@/core/envios/puertos";
import type { ZonaEnvio } from "@/core/envios/tipos";

export class RepositorioZonasPrisma implements RepositorioZonas {
  constructor(private readonly db: PrismaClient) {}

  async listarActivas(): Promise<ZonaEnvio[]> {
    const filas = await this.db.zonaEnvio.findMany({
      where: { activa: true },
      orderBy: [{ orden: "asc" }, { nombre: "asc" }],
    });
    return filas.map((z) => ({
      id: z.id,
      nombre: z.nombre,
      provincias: z.provincias,
      codigosPostales: z.codigosPostales,
      precio: z.precio,
      plazoEstimado: z.plazoEstimado,
      activa: z.activa,
      orden: z.orden,
    }));
  }
}
