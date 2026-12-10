import type { PrismaClient } from "@/generated/prisma/client";
import type { ColaEmails } from "@/core/emails/puertos";
import type { ClaveEmail } from "@/core/emails/tipos";

/**
 * Cola de emails en la tabla emails_pedido. El índice único (pedidoId, tipo, ronda) es la marca
 * que evita duplicados; el reclamo es un UPDATE condicional, así dos procesos no mandan el mismo.
 */
export class ColaEmailsPrisma implements ColaEmails {
  constructor(private readonly db: PrismaClient) {}

  async encolar({ pedidoId, tipo, ronda }: ClaveEmail, ahora: Date): Promise<void> {
    await this.db.emailPedido.createMany({
      data: [{ pedidoId, tipo, ronda, creadoEn: ahora }],
      skipDuplicates: true,
    });
  }

  async reclamar({ pedidoId, tipo, ronda }: ClaveEmail, ahora: Date, liberarAntesDe: Date) {
    const { count } = await this.db.emailPedido.updateMany({
      where: {
        pedidoId,
        tipo,
        ronda,
        estado: "pendiente",
        OR: [{ reclamadoEn: null }, { reclamadoEn: { lt: liberarAntesDe } }],
      },
      data: { reclamadoEn: ahora },
    });
    if (count === 0) return null;
    const fila = await this.db.emailPedido.findUniqueOrThrow({
      where: { pedidoId_tipo_ronda: { pedidoId, tipo, ronda } },
    });
    return { id: fila.id, pedidoId, tipo, ronda, intentos: fila.intentos };
  }

  async marcarEnviado(id: string, ahora: Date): Promise<void> {
    await this.db.emailPedido.update({
      where: { id },
      data: { estado: "enviado", enviadoEn: ahora, reclamadoEn: null, ultimoError: null },
    });
  }

  async marcarFallido(id: string, error: string, definitivo: boolean): Promise<void> {
    await this.db.emailPedido.update({
      where: { id },
      data: {
        intentos: { increment: 1 },
        ultimoError: error,
        reclamadoEn: null,
        ...(definitivo ? { estado: "fallido" as const } : {}),
      },
    });
  }

  async descartar(id: string, motivo: string): Promise<void> {
    await this.db.emailPedido.update({
      where: { id },
      data: { estado: "descartado", ultimoError: motivo, reclamadoEn: null },
    });
  }

  async pendientes(liberarAntesDe: Date, limite: number) {
    return this.db.emailPedido.findMany({
      where: {
        estado: "pendiente",
        OR: [{ reclamadoEn: null }, { reclamadoEn: { lt: liberarAntesDe } }],
      },
      select: { pedidoId: true, tipo: true, ronda: true },
      orderBy: { creadoEn: "asc" },
      take: limite,
    });
  }
}
