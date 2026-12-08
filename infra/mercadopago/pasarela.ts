import { MercadoPagoConfig, MPNotFoundError, Payment, Preference } from "mercadopago";
import type { Centavos } from "@/core/compartido/dinero";
import type {
  EstadoPagoInformado,
  PagoInformado,
  PasarelaMercadoPago,
  PreferenciaPago,
} from "@/core/pagos/puertos";
import { RUTAS } from "../rutas";

export interface ConfigMercadoPago {
  /** Access token de la aplicación (de prueba o productivo). Solo servidor. */
  accessToken: string;
  /** URL pública del sitio, sin barra final: para las URLs de retorno y de notificación. */
  urlPublica: string;
}

const aPesos = (centavos: Centavos) => centavos / 100;
const aCentavos = (pesos: number) => Math.round(pesos * 100);

/** Estados de la API de pagos, simplificados para core. */
export function estadoDePago(status: string | undefined): EstadoPagoInformado {
  switch (status) {
    case "approved":
      return "aprobado";
    case "rejected":
    case "cancelled":
      return "rechazado";
    case "refunded":
    case "charged_back":
      return "devuelto";
    default:
      // pending, in_process, authorized, in_mediation
      return "pendiente";
  }
}

/** Cuerpo de la preferencia de Checkout Pro. */
export function cuerpoDePreferencia(p: PreferenciaPago, urlPublica: string) {
  const seguimiento = `${urlPublica}${RUTAS.seguimiento(p.tokenSeguimiento)}`;
  return {
    items: p.items.map((i) => ({
      id: i.id,
      title: i.titulo,
      quantity: i.cantidad,
      unit_price: aPesos(i.precioUnitario),
      currency_id: "ARS",
    })),
    payer: { email: p.comprador.email, name: p.comprador.nombre },
    external_reference: p.referenciaExterna,
    back_urls: {
      success: `${seguimiento}?pago=aprobado`,
      pending: `${seguimiento}?pago=pendiente`,
      failure: `${seguimiento}?pago=rechazado`,
    },
    auto_return: "approved",
    // Solo webhooks (no IPN): son los que llegan firmados.
    notification_url: `${urlPublica}${RUTAS.webhookMercadoPago}?source_news=webhooks`,
    // Sin efectivo (Rapipago, Pago Fácil): tarda días y la reserva dura 30 minutos.
    payment_methods: { excluded_payment_types: [{ id: "ticket" }, { id: "atm" }] },
    // Aprobado o rechazado en el momento, sin pagos que queden pendientes de revisión.
    binary_mode: true,
    expires: true,
    expiration_date_to: p.venceEn.toISOString(),
  };
}

export function crearPasarelaMercadoPago(config: ConfigMercadoPago): PasarelaMercadoPago {
  const cliente = new MercadoPagoConfig({
    accessToken: config.accessToken,
    options: { timeout: 8000 },
  });
  const preferencias = new Preference(cliente);
  const pagos = new Payment(cliente);

  return {
    async crearPreferencia(preferencia) {
      const creada = await preferencias.create({
        body: cuerpoDePreferencia(preferencia, config.urlPublica),
      });
      if (!creada.init_point) throw new Error("Mercado Pago no devolvió el link de pago.");
      return { urlPago: creada.init_point };
    },

    async consultarPago(id): Promise<PagoInformado | null> {
      try {
        const pago = await pagos.get({ id });
        return {
          id: String(pago.id),
          estado: estadoDePago(pago.status),
          referenciaExterna: pago.external_reference || null,
          monto: aCentavos(pago.transaction_amount ?? 0),
          moneda: pago.currency_id ?? "",
        };
      } catch (error) {
        if (error instanceof MPNotFoundError) return null;
        throw error;
      }
    },
  };
}
