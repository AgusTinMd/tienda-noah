import { randomBytes } from "node:crypto";
import type { GeneradorTokens } from "@/core/pedidos/puertos";
import type { Reloj } from "@/core/puertos/reloj";

export const relojDelSistema: Reloj = { ahora: () => new Date() };

/** Token del link de seguimiento: 24 bytes aleatorios en base64url (32 caracteres). */
export const generadorTokens: GeneradorTokens = {
  token: () => randomBytes(24).toString("base64url"),
};
