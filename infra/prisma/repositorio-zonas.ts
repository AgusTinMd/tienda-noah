import type { PrismaClient } from "@/generated/prisma/client";
import type { RepositorioZonas } from "@/core/envios/puertos";
import type { ZonaEnvio } from "@/core/envios/tipos";
import { aZona, CON_TARIFAS } from "./zonas-mapeo";

export class RepositorioZonasPrisma implements RepositorioZonas {
  constructor(private readonly db: PrismaClient) {}

  async listarActivas(): Promise<ZonaEnvio[]> {
    const filas = await this.db.zonaEnvio.findMany({
      where: { activa: true },
      orderBy: [{ orden: "asc" }, { nombre: "asc" }],
      include: CON_TARIFAS,
    });
    return filas.map(aZona);
  }
}
