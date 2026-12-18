import type { PrismaClient } from "@/generated/prisma/client";
import {
  CAMPOS_LEGALES,
  type AdminDatosLegales,
  type DatosLegalesEditables,
  type RegistroDatosLegales,
  type RepositorioDatosLegales,
} from "@/core/legales/datos-legales";

/** La fila única de datos legales (id = 1) y su auditoría en cambios_configuracion. */
export class RepositorioDatosLegalesPrisma implements RepositorioDatosLegales {
  constructor(private readonly db: PrismaClient) {}

  async leer(): Promise<RegistroDatosLegales | null> {
    const fila = await this.db.datosLegales.findUnique({ where: { id: 1 } });
    if (!fila) return null;
    const datos = Object.fromEntries(CAMPOS_LEGALES.map((c) => [c, fila[c]]));
    return {
      datos: datos as unknown as DatosLegalesEditables,
      preliminar: fila.preliminar,
      actualizadaEn: fila.actualizadaEn,
      editadoPor: fila.editadoPor,
    };
  }

  async guardar(r: RegistroDatosLegales, admin: AdminDatosLegales, detalle: string): Promise<void> {
    const columnas = {
      ...Object.fromEntries(CAMPOS_LEGALES.map((c) => [c, r.datos[c]])),
      preliminar: r.preliminar,
      actualizadaEn: r.actualizadaEn,
      editadoPor: r.editadoPor,
    };
    await this.db.$transaction([
      this.db.datosLegales.upsert({
        where: { id: 1 },
        create: { id: 1, ...columnas },
        update: columnas,
      }),
      this.db.cambioConfiguracion.create({
        data: {
          detalle: detalle.slice(0, 1000),
          usuarioId: admin.usuarioId,
          email: admin.email,
          creadoEn: r.actualizadaEn ?? undefined,
        },
      }),
    ]);
  }
}
