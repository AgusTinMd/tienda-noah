import type { PrismaClient } from "@/generated/prisma/client";
import type { AdminZonas, DatosZona, RepositorioPanelZonas } from "@/core/envios/panel-zonas";
import { precioHeredado, type TarifaEnvio } from "@/core/envios/tipos";
import { aZona, CON_TARIFAS } from "./zonas-mapeo";

const filasTarifas = (tarifas: readonly TarifaEnvio[]) =>
  tarifas.map((t) => ({ empresa: t.empresa, precio: t.precio, plazoEstimado: t.plazoEstimado }));

/**
 * Zonas de envío para el panel. La auditoría va a `cambios_configuracion`, con el detalle
 * empezando por "Zonas de envío:".
 */
export class RepositorioPanelZonasPrisma implements RepositorioPanelZonas {
  constructor(private readonly db: PrismaClient) {}

  async listar() {
    const filas = await this.db.zonaEnvio.findMany({
      orderBy: [{ orden: "asc" }, { nombre: "asc" }],
      include: CON_TARIFAS,
    });
    return filas.map(aZona);
  }

  async crear({ tarifas, ...d }: DatosZona & { orden: number }) {
    return aZona(
      await this.db.zonaEnvio.create({
        // El precio único sigue al día para la versión anterior, que comparte la base.
        data: { ...d, ...precioHeredado(tarifas), tarifas: { create: filasTarifas(tarifas) } },
        include: CON_TARIFAS,
      }),
    );
  }

  /** `tarifas`, si viene, reemplaza la lista entera (en la misma escritura). */
  async actualizar(id: string, { tarifas, ...cambios }: Partial<DatosZona>) {
    return aZona(
      await this.db.zonaEnvio.update({
        where: { id },
        data: {
          ...cambios,
          ...(tarifas
            ? {
                ...precioHeredado(tarifas),
                tarifas: { deleteMany: {}, create: filasTarifas(tarifas) },
              }
            : {}),
        },
        include: CON_TARIFAS,
      }),
    );
  }

  async borrar(id: string) {
    await this.db.zonaEnvio.delete({ where: { id } });
  }

  async ordenar(ids: readonly string[]) {
    await this.db.$transaction(
      ids.map((id, orden) => this.db.zonaEnvio.update({ where: { id }, data: { orden } })),
    );
  }

  pedidosConZona(id: string) {
    return this.db.pedido.count({ where: { zonaEnvioId: id } });
  }

  async registrarCambio(c: { detalle: string; admin: AdminZonas; en: Date }) {
    await this.db.cambioConfiguracion.create({
      data: {
        detalle: c.detalle.slice(0, 1000),
        usuarioId: c.admin.usuarioId,
        email: c.admin.email,
        creadoEn: c.en,
      },
    });
  }
}
