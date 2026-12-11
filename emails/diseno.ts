/**
 * Piezas visuales de los emails, con la marca "Salvia con gatitos". Los clientes de correo no
 * entienden variables de CSS ni grillas: todo va en tablas con estilos inline, y los colores se
 * copian de cliente/marca.css.
 *
 * Compatibilidad:
 * - Contenido de 600 px como máximo: la tabla mide 100 % con max-width, así que en el celular se
 *   achica aunque el cliente ignore la media query de <head> (que solo ajusta márgenes y título).
 * - Outlook de escritorio no entiende max-width: lo encierra una tabla fija de 600 px solo para
 *   Outlook (comentarios condicionales `[if mso]`). Ahí tampoco hay esquinas redondeadas.
 * - Fuentes: DynaPuff y Nunito desde Google Fonts, que solo cargan Apple Mail y algunos otros.
 *   El resto usa los reemplazos (fuente redondeada o Arial). Outlook fuerza Arial para no caer
 *   en Times New Roman.
 * - Imágenes: PNG servidos desde el dominio del sitio (public/emails). Todo se entiende con las
 *   imágenes bloqueadas: los gatitos son decoración y el logo es texto.
 */
import { cliente } from "@/cliente";

export const COLORES = {
  blanco: "#ffffff",
  trazo: "#4a2e1e",
  trazoSuave: "#6b5344",
  gorro: "#b83a26",
  brote: "#e6eddc",
  salvia: "#c3d9b3",
  remeraClara: "#fff3e0",
} as const;

export const FUENTE_TITULOS =
  "'DynaPuff','Arial Rounded MT Bold','Trebuchet MS',Arial,Helvetica,sans-serif";
export const FUENTE_TEXTO = "'Nunito',Arial,Helvetica,sans-serif";

const FUENTES_GOOGLE =
  "https://fonts.googleapis.com/css2?family=DynaPuff:wght@700&family=Nunito:wght@400;700;800&display=swap";

export type NombreGato = "gris" | "naranja" | "negro";

export function esc(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Origen del sitio (https://...), sacado del link del pedido. Null si el link no es una URL. */
export function origenDe(link: string): string | null {
  try {
    return new URL(link).origin;
  } catch {
    return null;
  }
}

/** Párrafo de texto con el estilo de la marca. El texto se escapa. */
export const parrafo = (texto: string, margen = "0 0 14px") =>
  `<p style="margin:${margen};font-family:${FUENTE_TEXTO};font-size:16px;line-height:1.55;color:${COLORES.trazo}">${esc(texto)}</p>`;

/**
 * Botón "a prueba de balas": una celda de tabla con fondo de color y el link adentro. Así se ve
 * como botón aunque el cliente ignore el padding de los links (Outlook).
 */
export function boton(texto: string, href: string): string {
  return (
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 8px">` +
    `<tr><td align="center" bgcolor="${COLORES.gorro}" style="border-radius:999px;background:${COLORES.gorro}">` +
    `<a href="${esc(href)}" style="display:inline-block;padding:14px 28px;font-family:${FUENTE_TEXTO};font-size:16px;font-weight:800;line-height:1.2;color:${COLORES.blanco};text-decoration:none;border-radius:999px">${esc(texto)}</a>` +
    `</td></tr></table>`
  );
}

/** Caja suave (brote) para datos: transferencia, detalle, seguimiento. Recibe HTML ya armado. */
export function caja(contenido: string, fondo: string = COLORES.brote): string {
  return (
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0;border-collapse:separate">` +
    `<tr><td bgcolor="${fondo}" style="padding:16px 20px;background:${fondo};border-radius:14px;font-family:${FUENTE_TEXTO};font-size:15px;line-height:1.5;color:${COLORES.trazo}">` +
    contenido +
    `</td></tr></table>`
  );
}

/**
 * Filas etiqueta / valor dentro de una caja. Los valores se escapan. Con `cortarValores` los
 * valores largos (CBU, titular) pueden partirse; si no, quedan en una línea (precios).
 */
export function filasDato(
  filas: [string, string][],
  { destacarUltima = false, cortarValores = false } = {},
): string {
  return (
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">` +
    filas
      .map(([etiqueta, valor], i) => {
        const ultima = destacarUltima && i === filas.length - 1;
        const borde = ultima ? `border-top:2px solid ${COLORES.salvia};` : "";
        const peso = ultima ? "font-weight:800;" : "";
        // El total destacado nunca se parte; los demás valores, solo si se pide.
        const ajuste =
          cortarValores && !ultima
            ? "overflow-wrap:anywhere;word-break:break-word"
            : "white-space:nowrap";
        return (
          `<tr><td style="${borde}padding:6px 12px 6px 0;font-family:${FUENTE_TEXTO};font-size:15px;color:${COLORES.trazo};${peso}">${esc(etiqueta)}</td>` +
          `<td align="right" style="${borde}padding:6px 0;font-family:${FUENTE_TEXTO};font-size:15px;font-weight:800;color:${COLORES.trazo};text-align:right;${ajuste}">${esc(valor)}</td></tr>`
        );
      })
      .join("") +
    `</table>`
  );
}

export interface Pagina {
  /** Nombre de la tienda: va como logo arriba y en el pie. */
  tienda: string;
  /** Texto oculto que algunos clientes muestran junto al asunto en la bandeja. */
  resumen: string;
  titulo: string;
  /** Cuerpo ya armado (párrafos, cajas, botón). */
  cuerpo: string;
  /** Link al pedido (o al link del email), de donde sale también el origen de las imágenes. */
  linkPedido: string;
  /** Número del pedido para el pie. Los emails de cuenta no tienen. */
  numero?: string;
  gato: NombreGato;
}

const espaciador = (alto: number) =>
  `<tr><td style="height:${alto}px;line-height:${alto}px;font-size:0">&nbsp;</td></tr>`;

function pie(p: Pagina, origen: string | null): string {
  const instagram = cliente.marca.instagram;
  const lineas = [
    `<p style="margin:0 0 4px;font-family:${FUENTE_TITULOS};font-size:18px;font-weight:700;color:${COLORES.trazo}">${esc(p.tienda)}</p>`,
    `<p style="margin:0 0 12px;font-family:${FUENTE_TEXTO};font-size:14px;color:${COLORES.trazoSuave}">${esc(cliente.marca.eslogan)}</p>`,
    `<p style="margin:0 0 4px;font-family:${FUENTE_TEXTO};font-size:14px;line-height:1.5;color:${COLORES.trazo}">¿Tenés alguna duda? Respondé este email y te contestamos.</p>`,
    origen
      ? `<p style="margin:0 0 4px;font-family:${FUENTE_TEXTO};font-size:14px;color:${COLORES.trazo}"><a href="${esc(origen)}" style="color:${COLORES.trazo};font-weight:800">Ir a la tienda</a>` +
        (instagram
          ? ` &nbsp;·&nbsp; <a href="https://instagram.com/${esc(encodeURIComponent(instagram))}" style="color:${COLORES.trazo};font-weight:800">Instagram @${esc(instagram)}</a>`
          : "") +
        `</p>`
      : "",
    p.numero
      ? `<p style="margin:12px 0 0;font-family:${FUENTE_TEXTO};font-size:13px;color:${COLORES.trazoSuave}">Pedido ${esc(p.numero)}</p>`
      : "",
  ];
  return lineas.join("");
}

/** El email completo: logo, gatito asomado sobre la tarjeta del contenido y pie. */
export function pagina(p: Pagina): string {
  const origen = origenDe(p.linkPedido);
  const gato = origen
    ? `<img src="${esc(origen)}/emails/gato-${p.gato}.png" width="84" height="54" alt="" style="display:block;width:84px;height:54px;border:0;outline:none" />`
    : "";
  return (
    `<!doctype html><html lang="es" xmlns="http://www.w3.org/1999/xhtml"><head>` +
    `<meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />` +
    `<meta name="color-scheme" content="light" /><meta name="supported-color-schemes" content="light" />` +
    `<title>${esc(p.titulo)}</title>` +
    `<link href="${FUENTES_GOOGLE}" rel="stylesheet" />` +
    `<!--[if mso]><style>* { font-family: Arial, Helvetica, sans-serif !important; }</style><![endif]-->` +
    `<style>` +
    `@media (max-width: 620px) { .relleno { padding-left: 20px !important; padding-right: 20px !important; } .titulo { font-size: 24px !important; } }` +
    `</style>` +
    `</head>` +
    `<body style="margin:0;padding:0;background:${COLORES.blanco};-webkit-text-size-adjust:100%">` +
    // Resumen para la bandeja de entrada: no se ve en el cuerpo.
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${esc(p.resumen)}</div>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORES.blanco}" style="background:${COLORES.blanco}"><tr><td align="center" style="padding:0 12px">` +
    `<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td><![endif]-->` +
    `<table role="presentation" class="contenedor" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">` +
    espaciador(24) +
    // Logo: el nombre de la tienda en la tipografía de títulos. Es texto, así que se lee siempre.
    `<tr><td class="relleno" style="padding:0 32px"><a href="${esc(origen ?? p.linkPedido)}" style="font-family:${FUENTE_TITULOS};font-size:28px;font-weight:700;color:${COLORES.trazo};text-decoration:none">${esc(p.tienda)}</a></td></tr>` +
    espaciador(16) +
    // El gatito apoya las patas en el borde de la tarjeta.
    `<tr><td align="right" style="padding:0 40px 0 0;line-height:0;font-size:0">${gato}</td></tr>` +
    `<tr><td style="border:2.5px solid ${COLORES.trazo};border-radius:20px;background:${COLORES.blanco}">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="relleno" style="padding:28px 32px 24px">` +
    `<h1 class="titulo" style="margin:0 0 16px;font-family:${FUENTE_TITULOS};font-size:28px;font-weight:700;line-height:1.2;color:${COLORES.trazo}">${esc(p.titulo)}</h1>` +
    p.cuerpo +
    `</td></tr></table>` +
    `</td></tr>` +
    espaciador(16) +
    `<tr><td class="relleno" bgcolor="${COLORES.brote}" style="padding:20px 32px;background:${COLORES.brote};border-radius:20px">${pie(p, origen)}</td></tr>` +
    espaciador(24) +
    `</table>` +
    `<!--[if mso]></td></tr></table><![endif]-->` +
    `</td></tr></table>` +
    `</body></html>`
  );
}

/** Pie de la versión de texto plano. */
export function pieTexto(tienda: string, linkPedido: string, numero?: string): string {
  const origen = origenDe(linkPedido);
  const instagram = cliente.marca.instagram;
  return [
    `${tienda} · ${cliente.marca.eslogan}`,
    "¿Tenés alguna duda? Respondé este email y te contestamos.",
    origen ? `Tienda: ${origen}` : "",
    instagram ? `Instagram: https://instagram.com/${encodeURIComponent(instagram)}` : "",
    numero ? `Pedido ${numero}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
