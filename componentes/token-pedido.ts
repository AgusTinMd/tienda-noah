/**
 * Saca el token de lo que pegue la persona: el link completo del pedido
 * (https://.../pedido/<token>?pago=...) o solo el código. Null si no hay nada usable.
 */
export function tokenDesdeTexto(texto: string): string | null {
  const limpio = texto.trim();
  if (!limpio) return null;
  const enLink = limpio.match(/\/pedido\/([^/?#\s]+)/);
  const candidato = enLink ? decodeURIComponent(enLink[1]) : limpio;
  return /^[A-Za-z0-9_-]{8,200}$/.test(candidato) ? candidato : null;
}
