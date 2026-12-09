import bcrypt from "bcryptjs";
import type { Hasheador } from "@/core/cuentas/puertos";

/** Costo de bcrypt en producción (~250 ms por hash en una función de Vercel). */
export const COSTO_BCRYPT = 12;

/** Hash de contraseñas con bcrypt (bcryptjs: JavaScript puro, sin binarios nativos). */
export function hasheadorBcrypt(costo: number = COSTO_BCRYPT): Hasheador {
  return {
    hashear: (contrasenia) => bcrypt.hash(contrasenia, costo),
    verificar: (contrasenia, hash) => bcrypt.compare(contrasenia, hash),
  };
}
