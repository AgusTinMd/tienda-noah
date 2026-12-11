import type { PlantillasNewsletter } from "@/core/newsletter/suscripciones";
import { boton, caja, COLORES, esc, FUENTE_TEXTO, pagina, parrafo, pieTexto } from "./diseno";

/*
 * Emails del newsletter: por ahora, el de confirmar la suscripción. Usa la misma página de la
 * marca que los demás emails. Cada email del newsletter lleva el link de baja en el cuerpo
 * (además de las cabeceras List-Unsubscribe, que arma core).
 */

const pequeno = (html: string) =>
  `<p style="margin:8px 0 16px;font-family:${FUENTE_TEXTO};font-size:13px;line-height:1.5;color:${COLORES.trazoSuave}">${html}</p>`;

export const plantillasNewsletter: PlantillasNewsletter = {
  confirmarSuscripcion: (d) => {
    const saludo = d.nombre ? `Hola, ${d.nombre}:` : "¡Hola!";
    const parrafos = [
      saludo,
      `Pediste recibir las novedades de ${d.tienda}: cartas nuevas del mail club, dibujos y avisos de la tienda. Para empezar, confirmá tu email con el botón. El link sirve durante ${d.horas} horas.`,
    ];
    const nota = "Si no lo pediste vos, ignorá este email: sin confirmar no te llega nada.";
    const cuerpo =
      parrafos.map((p) => parrafo(p)).join("") +
      boton("Confirmar suscripción", d.linkConfirmar) +
      pequeno(
        `Si el botón no anda, copiá este link: <a href="${esc(d.linkConfirmar)}" style="color:${COLORES.trazoSuave};word-break:break-all">${esc(d.linkConfirmar)}</a>`,
      ) +
      caja(parrafo(nota, "0")) +
      pequeno(
        `¿No querés recibir más emails? <a href="${esc(d.linkBaja)}" style="color:${COLORES.trazoSuave}">Darme de baja</a>.`,
      );
    const titulo = "Confirmá tu suscripción";
    const html = pagina({
      tienda: d.tienda,
      resumen: `Confirmá tu email para recibir las novedades de ${d.tienda}.`,
      titulo,
      cuerpo,
      linkPedido: d.linkConfirmar,
      gato: "naranja",
    });
    const texto = [
      titulo,
      ...parrafos,
      `Confirmar suscripción: ${d.linkConfirmar}`,
      nota,
      `Darme de baja: ${d.linkBaja}`,
      "--",
      pieTexto(d.tienda, d.linkConfirmar),
    ].join("\n\n");
    return { asunto: `Confirmá tu suscripción a ${d.tienda}`, html, texto };
  },
};
