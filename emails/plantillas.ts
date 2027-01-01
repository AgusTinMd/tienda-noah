/**
 * Plantillas de los emails al comprador. Todo el texto de los emails está acá y el diseño en
 * ./diseno.ts: para cambiarlos no hace falta tocar la lógica. Cada plantilla recibe
 * `DatosEmailPedido` (core/emails/tipos.ts) y devuelve asunto, HTML y texto plano. Los datos del
 * comprador llegan sin escapar: las piezas de ./diseno.ts escapan todo lo que reciben como texto.
 */
import type { ContenidoEmail, DatosEmailPedido, PlantillasEmailPedido } from "@/core/emails/tipos";
import { formatearPrecio } from "@/componentes/formato";
import {
  boton,
  caja,
  esc,
  filasDato,
  pagina,
  parrafo,
  pieTexto,
  COLORES,
  FUENTE_TEXTO,
  type NombreGato,
} from "./diseno";

export { esc } from "./diseno";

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
  titulo: string;
  /** Línea que acompaña al asunto en la bandeja de entrada. */
  resumen: string;
  gato: NombreGato;
  /** Párrafos de texto plano (se escapan). */
  parrafos: string[];
  /** HTML extra ya armado (datos bancarios, seguimiento...), después de los párrafos. */
  extra?: string;
  /** Texto plano del extra. */
  extraTexto?: string;
  boton?: string;
  conDetalle?: boolean;
}

const subtitulo = (texto: string) =>
  `<p style="margin:0 0 6px;font-family:${FUENTE_TEXTO};font-size:13px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;color:${COLORES.trazoSuave}">${esc(texto)}</p>`;

function detalleHtml(d: DatosEmailPedido): string {
  const filas: [string, string][] = d.items.map((i) => [
    `${i.nombre} (${i.formato === "digital" ? "digital" : "físico"}) × ${i.cantidad}`,
    precio(i.subtotal),
  ]);
  if (d.tieneFisicos) filas.push(["Envío", precio(d.costoEnvio)]);
  filas.push(["Total", precio(d.total)]);
  return caja(subtitulo("Tu pedido") + filasDato(filas, { destacarUltima: true }));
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
    ...(t.banco?.trim() ? ([["Banco", t.banco.trim()]] as [string, string][]) : []),
    ["Monto", precio(d.total)],
  ];
  return {
    html:
      caja(
        subtitulo("Datos para transferir") +
          filasDato(filas, { destacarUltima: true, cortarValores: true }),
        COLORES.remeraClara,
      ) +
      (vence
        ? `<p style="margin:0 0 14px;font-family:${FUENTE_TEXTO};font-size:16px;line-height:1.55;color:${COLORES.trazo}">Tenés tiempo hasta el <strong>${esc(vence)}</strong>.</p>`
        : ""),
    texto:
      filas.map(([k, v]) => `${k}: ${v}`).join("\n") +
      (vence ? `\nTenés tiempo hasta el ${vence}.` : ""),
  };
}

function armar(d: DatosEmailPedido, asunto: string, b: Bloques): ContenidoEmail {
  const textoBoton = b.boton ?? "Ver mi pedido";
  const parrafos = [`Hola, ${d.nombre}:`, ...b.parrafos];
  const cuerpo =
    parrafos.map((p) => parrafo(p)).join("") +
    (b.extra ?? "") +
    (b.conDetalle ? detalleHtml(d) : "") +
    boton(textoBoton, d.linkPedido) +
    `<p style="margin:8px 0 0;font-family:${FUENTE_TEXTO};font-size:13px;line-height:1.5;color:${COLORES.trazoSuave}">Si el botón no anda, copiá este link: <a href="${esc(d.linkPedido)}" style="color:${COLORES.trazoSuave};word-break:break-all">${esc(d.linkPedido)}</a></p>`;
  const html = pagina({
    tienda: d.tienda,
    resumen: b.resumen,
    titulo: b.titulo,
    cuerpo,
    linkPedido: d.linkPedido,
    numero: d.numero,
    gato: b.gato,
  });
  const texto = [
    b.titulo,
    ...parrafos,
    b.extraTexto ?? "",
    b.conDetalle ? detalleTexto(d) : "",
    `${textoBoton}: ${d.linkPedido}`,
    "--",
    pieTexto(d.tienda, d.linkPedido, d.numero),
  ]
    .filter(Boolean)
    .join("\n\n");
  return { asunto, html, texto };
}

// ─────────────────────────── Plantillas ───────────────────────────

/** Página donde se sigue el envío de cada empresa, para el texto del email de despacho. */
const PAGINAS_SEGUIMIENTO: Readonly<Record<string, string>> = {
  Andreani: "andreani.com",
  "Correo Argentino": "correoargentino.com.ar",
};

export const plantillasPedido: PlantillasEmailPedido = {
  pedido_recibido(d) {
    if (d.medioPago === "transferencia") {
      const banco = datosBancarios(d);
      return armar(d, `Recibimos tu pedido ${d.numero}: datos para transferir`, {
        titulo: "¡Gracias por tu compra!",
        resumen: "Transferí el total y subí el comprobante para confirmar tu pedido.",
        gato: "naranja",
        parrafos: [
          `Para confirmar el pedido ${d.numero}, transferí el total a esta cuenta y subí el comprobante desde el link del pedido.`,
        ],
        extra: banco.html,
        extraTexto: banco.texto,
        boton: "Subir el comprobante",
        conDetalle: true,
      });
    }
    const vence = d.venceEn ? ` hasta el ${formatearVencimiento(d.venceEn)}` : "";
    return armar(d, `Recibimos tu pedido ${d.numero}`, {
      titulo: "¡Recibimos tu pedido!",
      resumen: "Si todavía no terminaste de pagar, podés hacerlo desde el link del pedido.",
      gato: "naranja",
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
      titulo: "Te falta el comprobante",
      resumen: "Subilo antes de que venza la reserva de tu pedido.",
      gato: "negro",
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
      titulo: "Recibimos tu comprobante",
      resumen: "Lo revisamos y te avisamos apenas confirmemos el pago.",
      gato: "gris",
      parrafos: [
        `Recibimos el comprobante de tu transferencia. Lo revisamos y te avisamos apenas confirmemos el pago.`,
      ],
    });
  },

  // El comprobante se rechazó: el motivo que escribió Noah va destacado y el pedido sigue reservado.
  pago_no_confirmado(d) {
    const banco = datosBancarios(d);
    const motivo = d.motivoRechazo?.trim() || null;
    const cajaMotivo = motivo
      ? caja(
          subtitulo("Lo que nos dijo Noah") +
            `<p style="margin:0;font-family:${FUENTE_TEXTO};font-size:16px;line-height:1.55;color:${COLORES.trazo};white-space:pre-line;overflow-wrap:anywhere">${esc(motivo)}</p>`,
        )
      : "";
    return armar(d, `No pudimos confirmar tu pago: pedido ${d.numero}`, {
      titulo: "No pudimos confirmar tu pago",
      resumen: "Revisá el motivo y subí otro comprobante antes de que venza la reserva.",
      gato: "negro",
      parrafos: [`Revisamos el comprobante del pedido ${d.numero} y no pudimos confirmar el pago.`],
      extra:
        cajaMotivo +
        parrafo(
          "Tu pedido sigue reservado: podés subir otro comprobante desde el link del pedido. Si no llega a tiempo, la reserva se cancela. Si tenés dudas, respondé este email.",
        ) +
        banco.html,
      extraTexto: [
        motivo ? `Motivo: ${motivo}` : "",
        "Tu pedido sigue reservado: podés subir otro comprobante desde el link del pedido. Si no llega a tiempo, la reserva se cancela. Si tenés dudas, respondé este email.",
        banco.texto,
      ]
        .filter(Boolean)
        .join("\n\n"),
      boton: "Subir otro comprobante",
    });
  },

  pago_confirmado(d) {
    const parrafos = [`Tu pedido ${d.numero} ya está pago.`];
    if (d.tieneDigitales) {
      parrafos.push(
        `Tus archivos digitales están listos: descargalos desde el link del pedido. Los links de descarga se renuevan cada vez que entrás.`,
      );
    }
    if (d.tieneFisicos) {
      parrafos.push(`Ya lo estamos preparando. Te avisamos cuando lo despachemos.`);
    }
    return armar(d, `Pago confirmado: pedido ${d.numero}`, {
      titulo: "¡Pago confirmado!",
      resumen: d.tieneDigitales
        ? "Tus archivos ya se pueden descargar."
        : "Ya estamos preparando tu pedido.",
      gato: "naranja",
      parrafos,
      boton: d.tieneDigitales ? "Descargar mis archivos" : "Ver mi pedido",
      conDetalle: true,
    });
  },

  pedido_cancelado(d) {
    // La causa la manda core (DatosEmailPedido.cancelacion); sin causa, es un vencimiento.
    const causa = d.cancelacion?.causa ?? "vencimiento";
    const motivo = d.cancelacion?.motivo ? `Motivo: ${d.cancelacion.motivo}` : null;
    const porQue = {
      vencimiento: {
        resumen: "Venció la reserva sin que se acreditara el pago.",
        parrafo: `Tu pedido ${d.numero} se canceló porque venció la reserva sin que se acreditara el pago.`,
      },
      panel: {
        resumen: "Cancelamos tu pedido.",
        parrafo: `Cancelamos tu pedido ${d.numero}.`,
      },
    }[causa];
    return armar(d, `Tu pedido ${d.numero} se canceló`, {
      titulo: "Tu pedido se canceló",
      resumen: porQue.resumen,
      gato: "gris",
      parrafos: [
        porQue.parrafo,
        ...(motivo ? [motivo] : []),
        `Si todavía lo querés, podés volver a hacer el pedido en la tienda. Si ya pagaste o tenés dudas, respondé este email y lo resolvemos.`,
      ],
    });
  },

  pedido_despachado(d) {
    const seguimiento = d.numeroSeguimiento ?? "";
    // Sin empresa cargada, el envío es por Andreani (la de siempre).
    const empresa = d.empresaEnvio?.trim() || "Andreani";
    const pagina = PAGINAS_SEGUIMIENTO[empresa];
    return armar(d, `Tu pedido ${d.numero} está en camino`, {
      titulo: "¡Tu pedido está en camino!",
      resumen: `Número de seguimiento de ${empresa}: ${seguimiento}.`,
      gato: "naranja",
      parrafos: [
        pagina
          ? `Tu pedido ${d.numero} ya salió por ${empresa}. Lo podés seguir en ${pagina} con este número:`
          : `Tu pedido ${d.numero} ya salió por ${empresa}. Lo podés seguir en su página con este número:`,
        ...(d.urlSeguimiento ? [`Seguilo directo acá: ${d.urlSeguimiento}`] : []),
      ],
      extra: caja(
        subtitulo(`Seguimiento de ${empresa}`) +
          `<p style="margin:0;font-family:${FUENTE_TEXTO};font-size:20px;font-weight:800;letter-spacing:0.03em;color:${COLORES.trazo};word-break:break-all">${esc(seguimiento)}</p>`,
      ),
      extraTexto: `Número de seguimiento de ${empresa}: ${seguimiento}`,
    });
  },
};
