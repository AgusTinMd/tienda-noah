import type { PrismaClient } from "@/generated/prisma/client";
import type { PedidosDeCuenta } from "@/core/cuentas/mi-cuenta";
import { aPedido } from "./repositorio-pedidos";

/** Pedidos de las cuentas: los de un usuario y la vinculación de los de invitado. */
export class PedidosDeCuentaPrisma implements PedidosDeCuenta {
  constructor(private readonly db: PrismaClient) {}

  async deUsuario(usuarioId: string) {
    const filas = await this.db.pedido.findMany({
      where: { usuarioId },
      include: { items: true },
      orderBy: { creadoEn: "desc" },
    });
    return filas.map(aPedido);
  }

  /** Un solo UPDATE: solo toma pedidos sin usuario, así nunca pisa los de otra cuenta. */
  async vincularDeInvitado(usuarioId: string, email: string) {
    const { count } = await this.db.pedido.updateMany({
      where: { usuarioId: null, emailComprador: { equals: email, mode: "insensitive" } },
      data: { usuarioId },
    });
    return count;
  }
}
