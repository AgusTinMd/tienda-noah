/**
 * Montos en centavos de peso argentino, siempre enteros, para evitar errores de redondeo.
 * El formateo para mostrar (con símbolo, separadores, etc.) es responsabilidad de la interfaz.
 */
export type Centavos = number;

export function pesos(monto: number): Centavos {
  return Math.round(monto * 100);
}

export function sumar(montos: readonly Centavos[]): Centavos {
  return montos.reduce((total, monto) => total + monto, 0);
}

export function multiplicar(monto: Centavos, cantidad: number): Centavos {
  if (!Number.isInteger(cantidad) || cantidad < 0) {
    throw new RangeError(`Cantidad inválida: ${cantidad}`);
  }
  return monto * cantidad;
}
