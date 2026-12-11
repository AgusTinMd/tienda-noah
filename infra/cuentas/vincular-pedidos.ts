import "server-only";
import { cliente } from "@/cliente";
import { vincularPedidosDeInvitado, type DependenciasMiCuenta } from "@/core/cuentas/mi-cuenta";
import { obtenerPrisma } from "../prisma/cliente";
import { PedidosDeCuentaPrisma } from "../prisma/pedidos-de-cuenta";
import { RepositorioResenasPrisma } from "../prisma/resenas";
import { crearDependenciasCuentas } from "./dependencias";

/** Lo de cuentas más los pedidos de las cuentas (sin el checkout, para no armar ciclos). */
export function dependenciasMiCuenta(): DependenciasMiCuenta {
  const db = obtenerPrisma();
  return {
    ...crearDependenciasCuentas(db),
    pedidos: new PedidosDeCuentaPrisma(db),
    prefijoPedido: cliente.prefijoPedido,
    resenas: new RepositorioResenasPrisma(db),
  };
}

/**
 * Vincula a la cuenta los pedidos de invitado con su email, si está confirmado. No corta nada si
 * falla: se vuelve a intentar al listar "Mis pedidos".
 */
export async function vincularPedidosSinFallar(usuarioId: string): Promise<void> {
  try {
    await vincularPedidosDeInvitado(dependenciasMiCuenta(), usuarioId);
  } catch (error) {
    console.error("No se pudieron vincular los pedidos de invitado:", error);
  }
}
