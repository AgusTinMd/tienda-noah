import type { OpcionEnvio } from "@/app/acciones/tipos";

/** La más barata; si empatan, la primera. Null si no hay ninguna. */
export function masBarata<T extends Pick<OpcionEnvio, "costo">>(opciones: readonly T[]): T | null {
  return opciones.reduce<T | null>(
    (mejor, o) => (mejor === null || o.costo < mejor.costo ? o : mejor),
    null,
  );
}

/** "Tarda 3 a 6 días hábiles", o vacío si no hay plazo. */
export const textoPlazo = (plazo: string) => (plazo.trim() ? `Tarda ${plazo.trim()}` : "");
