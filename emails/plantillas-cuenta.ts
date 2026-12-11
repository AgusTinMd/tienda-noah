import type { DatosEmailCuenta, PlantillasEmailCuenta } from "@/core/cuentas/tokens";
import { boton, COLORES, esc, FUENTE_TEXTO, FUENTE_TITULOS, parrafo } from "./diseno";

/*
 * Emails de cuenta: recuperar la contraseña y verificar el email. Versión simple con las piezas
 * de diseno.ts; el chat Visual la puede reemplazar sin tocar la lógica (core/cuentas/tokens.ts).
 */

function armar(
  d: DatosEmailCuenta,
  asunto: string,
  titulo: string,
  parrafos: string[],
  textoBoton: string,
) {
  const cuerpo =
    [`Hola, ${d.nombre}:`, ...parrafos].map((p) => parrafo(p)).join("") +
    boton(textoBoton, d.link) +
    `<p style="margin:8px 0 0;font-family:${FUENTE_TEXTO};font-size:13px;line-height:1.5;color:${COLORES.trazoSuave}">Si el botón no anda, copiá este link: <a href="${esc(d.link)}" style="color:${COLORES.trazoSuave};word-break:break-all">${esc(d.link)}</a></p>`;
  const html =
    `<!doctype html><html lang="es"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${esc(titulo)}</title></head>` +
    `<body style="margin:0;padding:24px 12px;background:${COLORES.blanco}">` +
    `<div style="max-width:600px;margin:0 auto">` +
    `<p style="margin:0 0 16px;font-family:${FUENTE_TITULOS};font-size:28px;font-weight:700;color:${COLORES.trazo}">${esc(d.tienda)}</p>` +
    `<div style="border:2.5px solid ${COLORES.trazo};border-radius:20px;padding:28px 32px 24px">` +
    `<h1 style="margin:0 0 16px;font-family:${FUENTE_TITULOS};font-size:26px;color:${COLORES.trazo}">${esc(titulo)}</h1>` +
    cuerpo +
    `</div></div></body></html>`;
  const texto = [
    titulo,
    `Hola, ${d.nombre}:`,
    ...parrafos,
    `${textoBoton}: ${d.link}`,
    "--",
    d.tienda,
  ].join("\n\n");
  return { asunto, html, texto };
}

const duracion = (minutos: number) =>
  minutos % 60 === 0 && minutos >= 60
    ? `${minutos / 60} ${minutos === 60 ? "hora" : "horas"}`
    : `${minutos} minutos`;

export const plantillasCuenta: PlantillasEmailCuenta = {
  recuperarContrasenia: (d) =>
    armar(
      d,
      `Elegí una contraseña nueva para ${d.tienda}`,
      "Elegí una contraseña nueva",
      [
        `Pediste cambiar la contraseña de tu cuenta. El link sirve una sola vez durante ${duracion(d.minutos)}.`,
        "Si no lo pediste vos, ignorá este email: tu contraseña no cambia.",
      ],
      "Elegir contraseña",
    ),
  verificarEmail: (d) =>
    armar(
      d,
      `Confirmá tu email en ${d.tienda}`,
      "Confirmá tu email",
      [
        `Tocá el botón para confirmar que este email es tuyo. El link sirve durante ${duracion(d.minutos)}.`,
        "Si no creaste una cuenta, ignorá este email.",
      ],
      "Confirmar email",
    ),
};
