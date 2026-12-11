import type { PrismaClient } from "@/generated/prisma/client";
import type { ConfiguracionTransferencia, DatosBancarios } from "@/core/pagos/puertos";

/** Datos bancarios de la tienda, de ConfigTienda (los carga la dueña; vacíos si no hay fila). */
export class ConfiguracionTransferenciaPrisma implements ConfiguracionTransferencia {
  constructor(private readonly db: PrismaClient) {}

  async datosBancarios(): Promise<DatosBancarios> {
    const config = await this.db.configTienda.findUnique({
      where: { id: 1 },
      select: { aliasTransferencia: true, cbu: true, titularCuenta: true, banco: true },
    });
    return {
      alias: config?.aliasTransferencia ?? "",
      cbu: config?.cbu ?? "",
      titular: config?.titularCuenta ?? "",
      banco: config?.banco ?? "",
    };
  }
}
