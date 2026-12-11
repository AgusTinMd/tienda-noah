import type { PrismaClient } from "@/generated/prisma/client";
import type { TokensCuenta } from "@/core/cuentas/tokens";

/** Links de recuperar contraseña y verificar email, en `tokens_verificacion` (solo el hash). */
export class TokensCuentaPrisma implements TokensCuenta {
  constructor(private readonly db: PrismaClient) {}

  async guardar(identificador: string, hash: string, vence: Date) {
    await this.db.verificationToken.create({
      data: { identifier: identificador, token: hash, expires: vence },
    });
  }

  async buscar(hash: string) {
    const t = await this.db.verificationToken.findFirst({ where: { token: hash } });
    return t ? { identificador: t.identifier, vence: t.expires } : null;
  }

  /** Un solo DELETE: si dos pedidos llegan a la vez con el mismo token, borra uno solo. */
  async consumir(hash: string) {
    const { count } = await this.db.verificationToken.deleteMany({ where: { token: hash } });
    return count === 1;
  }

  async borrarTodos(identificador: string) {
    await this.db.verificationToken.deleteMany({ where: { identifier: identificador } });
  }
}
