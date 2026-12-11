import { createHash, randomBytes } from "node:crypto";
import type { GeneradorTokensCuenta } from "@/core/cuentas/tokens";

/** 32 bytes al azar para el link; en la base, solo su SHA-256. */
export const generadorTokensCuenta: GeneradorTokensCuenta = {
  nuevo: () => randomBytes(32).toString("base64url"),
  hash: (token) => createHash("sha256").update(token).digest("hex"),
};
