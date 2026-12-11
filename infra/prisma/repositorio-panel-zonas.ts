import type { PrismaClient } from "@/generated/prisma/client";
import type { AdminZonas, DatosZona, RepositorioPanelZonas } from "@/core/envios/panel-zonas";
import type { ZonaEnvio } from "@/core/envios/tipos";

const aZona = (z: ZonaEnvio): ZonaEnvio => ({
  id: z.id,
  nombre: z.nombre,
  provincias: z.provincias,
  codigosPostales: z.codigosPostales,
  precio: z.precio,
  plazoEstimado: z.plazoEstimado,
  activa: z.activa,
  orden: z.orden,
});

/**
 * Zonas de envío para el panel. La auditoría va a `cambios_configuracion`, con el detalle
 * empezando por "Zonas de envío:".
 */
export class RepositorioPanelZonasPrisma implements RepositorioPanelZonas {
  constructor(private readonly db: PrismaClient) {}

  async listar() {
    const filas = await this.db.zonaEnvio.findMany({
      orderBy: [{ orden: "asc" }, { nombre: "asc" }],
    });
    return filas.map(aZona);
  }

  async crear(d: DatosZona & { orden: number }) {
    return aZona(await this.db.zonaEnvio.create({ data: d }));
  }

  async actualizar(id: string, cambios: Partial<DatosZona>) {
    return aZona(await this.db.zonaEnvio.update({ where: { id }, data: cambios }));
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
