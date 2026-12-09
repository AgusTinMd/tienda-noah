/**
 * Plantillas de los emails al comprador. Todo el texto y el HTML de los emails están acá: para
 * cambiar el diseño (tarea del chat Visual) alcanza con reemplazar este archivo, sin tocar la
 * lógica. Cada plantilla recibe `DatosEmailPedido` (core/emails/tipos.ts) y devuelve asunto,
 * HTML y texto plano. Los datos del comprador llegan sin escapar: usar siempre `esc()`.
 */
import type { ContenidoEmail, DatosEmailPedido, PlantillasEmailPedido } from "@/core/emails/tipos";
import { formatearPrecio } from "@/componentes/formato";

export function esc(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const fechaHora = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Argentina/Buenos_Aires",
});

/** "12 de diciembre, 15:30". */
export const formatearVencimiento = (fecha: Date) => fechaHora.format(fecha).replace(" a las", ",");

const precio = (centavos: number) => formatearPrecio(centavos).replace(/ /g, " ");

// ─────────────────────────── Piezas ───────────────────────────

interface Bloques {
  /** Párrafos de texto plano (se escapan). */
  parrafos: string[];
  /** HTML extra ya armado (datos bancarios, detalle...). */
  extra?: string;
  /** Texto plano del extra. */
  extraTexto?: string;
  boton?: string;
  conDetalle?: boolean;
}

function detalleHtml(d: DatosEmailPedido): string {
  const filas = d.items
    .map(
      (i) =>
        `<tr><td style="padding:4px 0">${esc(i.nombre)} (${i.formato === "digital" ? "digital" : "físico"}) × ${i.cantidad}</td>` +
        `<td style="padding:4px 0;text-align:right">${precio(i.subtotal)}</td></tr>`,
    )
    .join("");
  const envio = d.tieneFisicos
    ? `<tr><td style="padding:4px 0">Envío</td><td style="padding:4px 0;text-align:right">${precio(d.costoEnvio)}</td></tr>`
    : "";
  return (
    `<table role="presentation" width="100%" style="border-collapse:collapse;margin:16px 0;font-size:15px">` +
    filas +
    envio +
    `<tr><td style="padding:8px 0;border-top:1px solid #ddd"><strong>Total</strong></td>` +
    `<td style="padding:8px 0;border-top:1px solid #ddd;text-align:right"><strong>${precio(d.total)}</strong></td></tr>` +
    `</table>`
  );
}

function detalleTexto(d: DatosEmailPedido): string {
  const lineas = d.items.map(
    (i) => `- ${i.nombre} (${i.formato}) x ${i.cantidad}: ${precio(i.subtotal)}`,
  );
  if (d.tieneFisicos) lineas.push(`- Envío: ${precio(d.costoEnvio)}`);
  lineas.push(`Total: ${precio(d.total)}`);
  return lineas.join("\n");
}

function datosBancarios(d: DatosEmailPedido): { html: string; texto: string } {
  const t = d.transferencia;
  if (!t) return { html: "", texto: "" };
  const vence = d.venceEn ? formatearVencimiento(d.venceEn) : null;
  const filas: [string, string][] = [
    ["Alias", t.alias],
    ["CBU", t.cbu],
    ["Titular", t.titular],
    ["Monto", precio(d.total)],
  ];
  return {
    html:
      `<table role="presentation" style="margin:16px 0;padding:12px 16px;background:#f6f4ef;border-radius:8px;font-size:15px">` +
      filas
        .map(
          ([k, v]) =>
            `<tr><td style="padding:2px 16px 2px 0">${k}</td><td><strong>${esc(v)}</strong></td></tr>`,
        )
        .join("") +
      `</table>` +
      (vence
        ? `<p style="margin:0 0 12px">Tenés tiempo hasta el <strong>${esc(vence)}</strong>.</p>`
        : ""),
    texto:
      filas.map(([k, v]) => `${k}: ${v}`).join("\n") +
      (vence ? `\nTenés tiempo hasta el ${vence}.` : ""),
  };
}

function armar(d: DatosEmailPedido, asunto: string, b: Bloques): ContenidoEmail {
  const boton = b.boton ?? "Ver mi pedido";
  const parrafos = [`Hola, ${d.nombre}:`, ...b.parrafos];
  const html =
    `<!doctype html><html lang="es"><body style="margin:0;background:#ffffff">` +
    `<div style="max-width:560px;margin:0 auto;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#222;line-height:1.5">` +
    `<p style="font-size:20px;font-weight:bold;margin:0 0 24px">${esc(d.tienda)}</p>` +
    parrafos.map((p) => `<p style="margin:0 0 12px">${esc(p)}</p>`).join("") +
    (b.extra ?? "") +
    (b.conDetalle ? detalleHtml(d) : "") +
    `<p style="margin:24px 0"><a href="${esc(d.linkPedido)}" style="display:inline-block;padding:12px 20px;background:#222;color:#fff;text-decoration:none;border-radius:6px">${esc(boton)}</a></p>` +
    `<p style="font-size:13px;color:#777;margin:24px 0 0">Pedido ${esc(d.numero)} · ${esc(d.tienda)}</p>` +
    `</div></body></html>`;
  const texto = [
    ...parrafos,
    b.extraTexto ?? "",
    b.conDetalle ? detalleTexto(d) : "",
    `${boton}: ${d.linkPedido}`,
    `Pedido ${d.numero} · ${d.tienda}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return { asunto, html, texto };
}

// ─────────────────────────── Plantillas ───────────────────────────

export const plantillasPedido: PlantillasEmailPedido = {
  pedido_recibido(d) {
    if (d.medioPago === "transferencia") {
      const banco = datosBancarios(d);
      return armar(d, `Recibimos tu pedido ${d.numero}: datos para transferir`, {
        parrafos: [
          `¡Gracias por tu compra! Para confirmar el pedido ${d.numero}, transferí el total a esta cuenta y subí el comprobante desde el link del pedido.`,
        ],
        extra: banco.html,
        extraTexto: banco.texto,
        boton: "Subir el comprobante",
        conDetalle: true,
      });
    }
    const vence = d.venceEn ? ` hasta el ${formatearVencimiento(d.venceEn)}` : "";
    return armar(d, `Recibimos tu pedido ${d.numero}`, {
      parrafos: [
        `¡Gracias por tu compra! Recibimos tu pedido ${d.numero}.`,
        `Si todavía no terminaste de pagar con Mercado Pago, podés hacerlo desde el link del pedido${vence}. Cuando se acredite, te mandamos la confirmación.`,
      ],
      conDetalle: true,
    });
  },

  recordatorio_transferencia(d) {
    const banco = datosBancarios(d);
    return armar(d, `Te falta subir el comprobante del pedido ${d.numero}`, {
      parrafos: [
        `Todavía no recibimos el comprobante de la transferencia del pedido ${d.numero}. Si no llega a tiempo, la reserva se cancela.`,
      ],
      extra: banco.html,
      extraTexto: banco.texto,
      boton: "Subir el comprobante",
    });
  },

  comprobante_recibido(d) {
    return armar(d, `Recibimos tu comprobante del pedido ${d.numero}`, {
      parrafos: [
        `Recibimos el comprobante de tu transferencia. Lo revisamos y te avisamos apenas confirmemos el pago.`,
      ],
    });
  },

  pago_confirmado(d) {
    const parrafos = [`¡Pago confirmado! Tu pedido ${d.numero} ya está pago.`];
    if (d.tieneDigitales) {
      parrafos.push(
        `Tus archivos digitales están listos: descargalos desde el link del pedido. Los links de descarga se renuevan cada vez que entrás.`,
      );
    }
    if (d.tieneFisicos) {
      parrafos.push(`Ya lo estamos preparando. Te avisamos cuando lo despachemos.`);
    }
    return armar(d, `Pago confirmado: pedido ${d.numero}`, {
      parrafos,
      boton: d.tieneDigitales ? "Descargar mis archivos" : "Ver mi pedido",
      conDetalle: true,
    });
  },

  pedido_cancelado(d) {
    return armar(d, `Tu pedido ${d.numero} se canceló`, {
      parrafos: [
        `Tu pedido ${d.numero} se canceló porque venció la reserva sin que se acreditara el pago.`,
        `Si todavía lo querés, podés volver a hacer el pedido en la tienda. Si ya pagaste, respondé este email y lo resolvemos.`,
      ],
    });
  },

  pedido_despachado(d) {
    return armar(d, `Tu pedido ${d.numero} está en camino`, {
      parrafos: [
        `¡Tu pedido ${d.numero} ya está en camino!`,
        `Número de seguimiento de Andreani: ${d.numeroSeguimiento ?? ""}. Lo podés seguir en andreani.com.`,
      ],
    });
  },
};
