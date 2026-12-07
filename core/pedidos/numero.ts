/** Número de pedido para mostrar: prefijo de la tienda + correlativo de 4 dígitos (NS-0001). */
export function numeroLegible(prefijo: string, numero: number): string {
  return `${prefijo}-${String(numero).padStart(4, "0")}`;
}
