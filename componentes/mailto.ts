/**
 * Arma un link `mailto:` con datos que pueden venir del usuario (por ejemplo, el email que
 * escribió un comprador). Todo va codificado: si alguien escribe `a?bcc=x@y.com&body=…` como
 * email, queda como parte de la dirección (que no va a andar) y no agrega destinatarios ni texto.
 */
export function hrefMailto(email: string, { asunto }: { asunto?: string } = {}): string {
  const destino = encodeURIComponent(email.trim());
  return asunto ? `mailto:${destino}?subject=${encodeURIComponent(asunto)}` : `mailto:${destino}`;
}
