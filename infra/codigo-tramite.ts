import { randomInt } from "node:crypto";

/** Sin 0/O ni 1/I/L: el código se puede dictar o copiar a mano sin confundirse. */
export const LETRAS_CODIGO = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** Código del trámite de arrepentimiento: "ARR-" y 8 caracteres al azar (31^8 posibles). */
export function codigoDeTramite(): string {
  let codigo = "";
  for (let i = 0; i < 8; i++) codigo += LETRAS_CODIGO[randomInt(LETRAS_CODIGO.length)];
  return `ARR-${codigo}`;
}
