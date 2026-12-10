import { MercadoPagoConfig, MPNotFoundError, Order } from "mercadopago";
import type { Centavos } from "@/core/compartido/dinero";
import type {
  EstadoPagoInformado,
  PagoInformado,
  PasarelaMercadoPago,
  SolicitudCobro,
} from "@/core/pagos/puertos";
import { RUTAS } from "../rutas";

/**
 * Checkout Pro con la API de Orders (la API de Preferencias queda como vía vieja).
 * Docs: https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/create-order
 */
export interface ConfigMercadoPago {
  /** Access token de la aplicación (de prueba o productivo). Solo servidor. */
  accessToken: string;
  /** URL pública del sitio, sin barra final: para las URLs de retorno. */
  urlPublica: string;
  /** Nombre de la tienda: lo que ve el comprador en el resumen de la tarjeta. */
  nombreTienda: string;
  /** Reloj, para calcular cuánto le queda a la reserva. */
  ahora?: () => Date;
}

/** Largo máximo de items[].external_code en la API de Orders. */
const LARGO_CODIGO_ITEM = 30;

/** La API de Orders recibe los montos como texto, con dos decimales en Argentina. */
const aMonto = (centavos: Centavos) => (centavos / 100).toFixed(2);
const aCentavos = (monto: string | undefined) => Math.round(Number(monto ?? 0) * 100);

/** Estado de una order de Checkout Pro, simplificado para core. */
export function estadoDeOrder(status: string | undefined, detalle?: string): EstadoPagoInformado {
  switch (status) {
    case "processed":
      return detalle?.includes("refund") ? "devuelto" : "aprobado";
    case "refunded":
    case "charged_back":
      return "devuelto";
    case "failed":
    case "canceled":
    case "cancelled":
    case "expired":
      return "rechazado";
    default:
      // created, processing, action_required
      return "pendiente";
  }
}

/**
 * Duración ISO 8601 hasta el vencimiento de la reserva, en minutos enteros hacia abajo:
 * la order deja de aceptar pagos antes (o justo cuando) se libera el stock.
 */
export function duracionHasta(venceEn: Date, ahora: Date): string {
  const minutos = Math.max(1, Math.floor((venceEn.getTime() - ahora.getTime()) / 60_000));
  return `PT${minutos}M`;
}

/** Texto del resumen de la tarjeta: hasta 22 caracteres, sin símbolos. */
export function descriptorDeTarjeta(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase()
    .slice(0, 22)
    .trim();
}

/** Separa "Nombre Apellido" para Mercado Pago; con una sola palabra no hay apellido. */
function nombreYApellido(nombre: string) {
  const [primero, ...resto] = nombre.trim().split(/\s+/);
  return resto.length
    ? { first_name: primero, last_name: resto.join(" ") }
    : { first_name: primero };
}

/** Cuerpo de la order de Checkout Pro. */
export function cuerpoDeOrder(
  p: SolicitudCobro,
  urlPublica: string,
  ahora: Date,
  nombreTienda: string,
) {
  const seguimiento = `${urlPublica}${RUTAS.seguimiento(p.tokenSeguimiento)}`;
  const total = p.items.reduce((suma, i) => suma + i.precioUnitario * i.cantidad, 0);
  return {
    type: "online",
    processing_mode: "manual",
    // Resultado binario: aprobado o rechazado al terminar el checkout, sin pagos que queden
    // pendientes de revisión (la reserva dura 30 minutos).
    capture_mode: "automatic",
    external_reference: p.referenciaExterna,
    total_amount: aMonto(total),
    expiration_time: duracionHasta(p.venceEn, ahora),
    description: `Pedido ${p.numero}`,
    // El envío va como un ítem más: la suma de los ítems tiene que ser total_amount.
    items: p.items.map((i) => ({
      // Mercado Pago acepta hasta 30 caracteres; es solo una referencia nuestra.
      external_code: i.id.slice(0, LARGO_CODIGO_ITEM),
      title: i.titulo,
      description: i.titulo,
      quantity: i.cantidad,
      unit_price: aMonto(i.precioUnitario),
    })),
    payer: { email: p.comprador.email, ...nombreYApellido(p.comprador.nombre) },
    config: {
      statement_descriptor: descriptorDeTarjeta(nombreTienda),
      online: {
        success_url: `${seguimiento}?pago=aprobado`,
        pending_url: `${seguimiento}?pago=pendiente`,
        failure_url: `${seguimiento}?pago=rechazado`,
        auto_return: "approved" as const,
      },
      // Sin efectivo (Rapipago, Pago Fácil): tarda días y la reserva dura 30 minutos.
      payment_method: { not_allowed_types: ["ticket", "atm"] },
    },
  };
}

export function crearPasarelaMercadoPago(config: ConfigMercadoPago): PasarelaMercadoPago {
  const cliente = new MercadoPagoConfig({
    accessToken: config.accessToken,
    options: { timeout: 8000 },
  });
  const orders = new Order(cliente);
  const ahora = config.ahora ?? (() => new Date());

  return {
    async crearCobro(cobro) {
      // El SDK manda un X-Idempotency-Key nuevo en cada llamada.
      const creada = await orders.create({
        body: cuerpoDeOrder(cobro, config.urlPublica, ahora(), config.nombreTienda),
      });
      if (!creada.checkout_url) throw new Error("Mercado Pago no devolvió el link de pago.");
      return { urlPago: creada.checkout_url };
    },

    async consultarCobro(id): Promise<PagoInformado | null> {
      try {
        const order = await orders.get({ id });
        return {
          id: String(order.id),
          estado: estadoDeOrder(order.status, order.status_detail),
          referenciaExterna: order.external_reference || null,
          monto: aCentavos(order.total_paid_amount),
          moneda: order.currency ?? "",
        };
      } catch (error) {
        if (error instanceof MPNotFoundError) return null;
        throw error;
      }
    },
  };
}
