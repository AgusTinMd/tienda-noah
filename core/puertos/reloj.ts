/** Fuente de la hora actual. En los tests se usa un reloj fijo. */
export interface Reloj {
  ahora(): Date;
}
