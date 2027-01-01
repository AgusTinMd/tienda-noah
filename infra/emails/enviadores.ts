import type { EnviadorEmails } from "@/core/emails/puertos";
import { enviadorACarpeta } from "../e2e/emails-capturados";
import { modoE2E } from "../e2e/modo";

/**
 * Envío con la API de Resend (https://resend.com/docs/api-reference/emails/send-email), con
 * fetch y sin SDK. La clave (RESEND_API_KEY) se usa solo en el servidor.
 */
export interface ConfigResend {
  apiKey: string;
  /** "Noah's space <pedidos@dominio>"; sin dominio verificado, onboarding@resend.dev. */
  remitente: string;
  /** Adonde van las respuestas del cliente (el email de Noah). */
  responderA?: string;
  /** Corta el envío si Resend no responde: el email queda pendiente para el cron. */
  timeoutMs?: number;
}

const API = "https://api.resend.com/emails";

export function enviadorResend(config: ConfigResend): EnviadorEmails {
  return {
    async enviar(email) {
      let r: Response;
      try {
        r = await fetch(API, {
          method: "POST",
          headers: {
            authorization: `Bearer ${config.apiKey}`,
            "content-type": "application/json",
            // Resend no entrega dos veces un email con la misma clave (24 h).
            ...(email.claveIdempotencia ? { "idempotency-key": email.claveIdempotencia } : {}),
          },
          body: JSON.stringify({
            from: config.remitente,
            to: [email.para],
            subject: email.asunto,
            html: email.html,
            text: email.texto,
            ...(config.responderA ? { reply_to: config.responderA } : {}),
            ...(email.cabeceras ? { headers: email.cabeceras } : {}),
          }),
          signal: AbortSignal.timeout(config.timeoutMs ?? 10_000),
        });
      } catch (error) {
        return { ok: false, definitivo: false, error: `Resend no respondió: ${String(error)}` };
      }
      if (r.ok) return { ok: true };
      const detalle = (await r.text().catch(() => "")).slice(0, 300);
      // 429 (límite de envíos) y 5xx se reintentan; el resto de los 4xx no se arregla solo
      // (por ejemplo, 403 por mandar desde onboarding@resend.dev a alguien que no es el dueño).
      const definitivo = r.status >= 400 && r.status < 500 && r.status !== 429 && r.status !== 409;
      return { ok: false, definitivo, error: `Resend respondió ${r.status}: ${detalle}` };
    },
  };
}

/**
 * Sin RESEND_API_KEY: no manda nada, solo deja constancia en el log (sin el email ni el nombre
 * del comprador) y lo da por enviado. La tienda sigue andando sin clave.
 */
export const enviadorLog: EnviadorEmails = {
  async enviar(email) {
    console.info(`[email] Sin RESEND_API_KEY, no se manda: "${email.asunto}".`);
    return { ok: true };
  },
};

/** Remitente por defecto mientras no haya dominio propio verificado en Resend. */
export const REMITENTE_DE_PRUEBA = "onboarding@resend.dev";

export function enviadorDelEntorno(
  nombreTienda: string,
  env: Record<string, string | undefined> = process.env,
): EnviadorEmails {
  // Pruebas de punta a punta: nunca se manda nada; cada email queda en un archivo.
  if (modoE2E(env) && env.E2E_EMAILS_DIR) return enviadorACarpeta(env.E2E_EMAILS_DIR);
  const apiKey = env.RESEND_API_KEY;
  if (!apiKey) return enviadorLog;
  return enviadorResend({
    apiKey,
    remitente: env.EMAIL_REMITENTE || `${nombreTienda} <${REMITENTE_DE_PRUEBA}>`,
    responderA: env.EMAIL_RESPONDER_A || undefined,
  });
}
