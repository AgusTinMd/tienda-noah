import type { DatosEmailCuenta, PlantillasEmailCuenta } from "@/core/cuentas/tokens";
import { boton, caja, COLORES, esc, FUENTE_TEXTO, pagina, parrafo, pieTexto } from "./diseno";
import type { NombreGato } from "./diseno";

/*
 * Emails de cuenta: recuperar la contraseña y confirmar el email. Usan la misma página de la
 * marca que los emails de pedidos (logo, gatito asomado y pie), sin número de pedido.
 */

interface Bloques {
  asunto: string;
  resumen: string;
  titulo: string;
  parrafos: string[];
  /** Nota de seguridad en una caja, debajo del botón. */
  nota: string;
  textoBoton: string;
  gato: NombreGato;
}

function armar(d: DatosEmailCuenta, b: Bloques) {
  const parrafos = [`Hola, ${d.nombre}:`, ...b.parrafos];
  const cuerpo =
    parrafos.map((p) => parrafo(p)).join("") +
    boton(b.textoBoton, d.link) +
    `<p style="margin:8px 0 16px;font-family:${FUENTE_TEXTO};font-size:13px;line-height:1.5;color:${COLORES.trazoSuave}">Si el botón no anda, copiá este link: <a href="${esc(d.link)}" style="color:${COLORES.trazoSuave};word-break:break-all">${esc(d.link)}</a></p>` +
    caja(parrafo(b.nota, "0"));
  const html = pagina({
    tienda: d.tienda,
    resumen: b.resumen,
    titulo: b.titulo,
    cuerpo,
    linkPedido: d.link,
    gato: b.gato,
  });
  const texto = [
    b.titulo,
    ...parrafos,
    `${b.textoBoton}: ${d.link}`,
    b.nota,
    "--",
    pieTexto(d.tienda, d.link),
  ].join("\n\n");
  return { asunto: b.asunto, html, texto };
}

const duracion = (minutos: number) =>
  minutos % 60 === 0 && minutos >= 60
    ? `${minutos / 60} ${minutos === 60 ? "hora" : "horas"}`
    : `${minutos} minutos`;

export const plantillasCuenta: PlantillasEmailCuenta = {
  recuperarContrasenia: (d) =>
    armar(d, {
      asunto: `Elegí una contraseña nueva para ${d.tienda}`,
      resumen: `El link sirve una sola vez durante ${duracion(d.minutos)}.`,
      titulo: "Elegí una contraseña nueva",
      parrafos: [
        `Pediste cambiar la contraseña de tu cuenta. Tocá el botón para elegir una nueva: el link sirve una sola vez durante ${duracion(d.minutos)}.`,
      ],
      nota: "Si no lo pediste vos, ignorá este email: tu contraseña no cambia y nadie puede entrar sin el link.",
      textoBoton: "Elegir contraseña",
      gato: "gris",
    }),
  verificarEmail: (d) =>
    armar(d, {
      asunto: `Confirmá tu email en ${d.tienda}`,
      resumen: `Un toque y listo. El link sirve durante ${duracion(d.minutos)}.`,
      titulo: "Confirmá tu email",
      parrafos: [
        `Tocá el botón para confirmar que este email es tuyo. El link sirve durante ${duracion(d.minutos)}.`,
      ],
      nota: "Si no creaste una cuenta en la tienda, ignorá este email.",
      textoBoton: "Confirmar email",
      gato: "naranja",
    }),
};
