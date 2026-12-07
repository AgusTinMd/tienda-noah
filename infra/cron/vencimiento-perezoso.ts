/**
 * Vencimiento perezoso de reservas. En Vercel Hobby los crons corren como mucho una vez por día,
 * y la reserva de Mercado Pago dura 30 minutos. Para que el stock de un pedido vencido vuelva a
 * estar a la venta a tiempo, se vencen las reservas justo antes de leer el catálogo o de crear un
 * pedido. Es seguro correrlo en paralelo: cada cancelación está condicionada al estado.
 */
export function crearVencimientoPerezoso(opciones: {
  /** Tiempo mínimo entre dos corridas (por instancia del servidor), salvo que se fuerce. */
  intervaloMs: number;
  vencer: () => Promise<unknown>;
  ahora?: () => number;
}) {
  const ahora = opciones.ahora ?? Date.now;
  let ultimaCorrida: number | null = null;

  return async function vencerReservasAlDia({ forzar = false } = {}): Promise<void> {
    const momento = ahora();
    if (!forzar && ultimaCorrida !== null && momento - ultimaCorrida < opciones.intervaloMs) {
      return;
    }
    ultimaCorrida = momento;
    try {
      await opciones.vencer();
    } catch (error) {
      // No corta la lectura del catálogo ni la compra: el cron diario lo vuelve a intentar.
      console.error("[vencimiento] No se pudieron vencer las reservas:", error);
    }
  };
}
