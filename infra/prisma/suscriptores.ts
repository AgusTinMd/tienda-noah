import type { PrismaClient, Suscriptor as Fila } from "@/generated/prisma/client";
import type {
  CambiosSuscriptor,
  RepositorioSuscriptores,
  Suscriptor,
} from "@/core/newsletter/suscripciones";

const aSuscriptor = (f: Fila): Suscriptor => ({
  id: f.id,
  email: f.email,
  nombre: f.nombre,
  estado: f.estado,
  origen: f.origen,
  consentimientoEn: f.consentimientoEn,
  tokenConfirmacion: f.tokenConfirmacion,
  confirmacionVence: f.confirmacionVence,
  tokenBaja: f.tokenBaja,
  confirmadoEn: f.confirmadoEn,
  bajaEn: f.bajaEn,
});

/** Suscriptores del newsletter (tabla suscriptores). */
export class SuscriptoresPrisma implements RepositorioSuscriptores {
  constructor(private readonly db: PrismaClient) {}

  async porEmail(email: string) {
    const f = await this.db.suscriptor.findUnique({ where: { email } });
    return f ? aSuscriptor(f) : null;
  }

  async porTokenConfirmacion(hash: string) {
    const f = await this.db.suscriptor.findUnique({ where: { tokenConfirmacion: hash } });
    return f ? aSuscriptor(f) : null;
  }

  async porTokenBaja(token: string) {
    const f = await this.db.suscriptor.findUnique({ where: { tokenBaja: token } });
    return f ? aSuscriptor(f) : null;
  }

  async crear(datos: Omit<Suscriptor, "id">) {
    try {
      return aSuscriptor(await this.db.suscriptor.create({ data: datos }));
    } catch (error) {
      // P2002: ya existe uno con ese email (dos altas a la vez).
      if ((error as { code?: string }).code === "P2002") return null;
      throw error;
    }
  }

  async actualizar(id: string, cambios: CambiosSuscriptor) {
    await this.db.suscriptor.update({ where: { id }, data: cambios });
  }

  /** Un solo UPDATE: si llegan dos confirmaciones a la vez con el mismo link, confirma una. */
  async confirmar(hash: string, ahora: Date) {
    const { count } = await this.db.suscriptor.updateMany({
      where: { tokenConfirmacion: hash, confirmacionVence: { gt: ahora } },
      data: {
        estado: "confirmado",
        confirmadoEn: ahora,
        tokenConfirmacion: null,
        confirmacionVence: null,
      },
    });
    return count === 1;
  }
}
