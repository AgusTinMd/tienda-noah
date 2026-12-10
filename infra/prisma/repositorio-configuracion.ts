import type { PrismaClient } from "@/generated/prisma/client";
import { CONFIGURACION } from "@/core/configuracion/reglas";
import type {
  CambioConfiguracion,
  CambiosConfiguracion,
  Configuracion,
  RepositorioConfiguracion,
} from "@/core/configuracion/tipos";

type Fila = {
  aliasTransferencia: string;
  cbu: string;
  titularCuenta: string;
  banco: string;
  umbralStockBajo: number;
  diaCorteMailClub: number;
  emailAvisos: string;
  avisosEmail: boolean;
  telefonoAvisos: string;
  avisosWhatsapp: boolean;
};

const aConfiguracion = (f: Fila): Configuracion => ({
  alias: f.aliasTransferencia,
  cbu: f.cbu,
  titular: f.titularCuenta,
  banco: f.banco,
  umbralStockBajo: f.umbralStockBajo,
  diaCorteMailClub: f.diaCorteMailClub,
  emailAvisos: f.emailAvisos,
  avisosEmail: f.avisosEmail,
  telefonoAvisos: f.telefonoAvisos,
  avisosWhatsapp: f.avisosWhatsapp,
});

function aColumnas(c: CambiosConfiguracion) {
  return {
    aliasTransferencia: c.alias,
    cbu: c.cbu,
    titularCuenta: c.titular,
    banco: c.banco,
    umbralStockBajo: c.umbralStockBajo,
    diaCorteMailClub: c.diaCorteMailClub,
    emailAvisos: c.emailAvisos,
    avisosEmail: c.avisosEmail,
    telefonoAvisos: c.telefonoAvisos,
    avisosWhatsapp: c.avisosWhatsapp,
  };
}

/** ConfigTienda es una sola fila (id 1). */
export class RepositorioConfiguracionPrisma implements RepositorioConfiguracion {
  constructor(private readonly db: PrismaClient) {}

  async leer(): Promise<Configuracion> {
    const fila = await this.db.configTienda.findUnique({ where: { id: 1 } });
    return fila ? aConfiguracion(fila) : { ...CONFIGURACION.porDefecto };
  }

  async guardar(cambios: CambiosConfiguracion): Promise<Configuracion> {
    const columnas = aColumnas(cambios);
    const fila = await this.db.configTienda.upsert({
      where: { id: 1 },
      create: { id: 1, ...columnas },
      update: columnas,
    });
    return aConfiguracion(fila);
  }

  async registrarCambio(c: CambioConfiguracion): Promise<void> {
    await this.db.cambioConfiguracion.create({
      data: {
        detalle: c.detalle.slice(0, 1000),
        usuarioId: c.admin.usuarioId,
        email: c.admin.email,
        creadoEn: c.en,
      },
    });
  }

  async listarAdmins() {
    const filas = await this.db.user.findMany({
      where: { rol: "admin" },
      select: { id: true, name: true, email: true },
      orderBy: { email: "asc" },
    });
    return filas.map((u) => ({ id: u.id, nombre: u.name, email: u.email }));
  }
}
