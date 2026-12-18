import {
  CAMPOS_LEGALES,
  DATOS_LEGALES,
  type CampoLegal,
  type DatosLegalesEditables,
  type EntradaDatosLegales,
} from "@/app/acciones/tipos";
import { MARCADORES } from "@/cliente/legales";
import { errorDeEmail } from "@/componentes/email";
import { cuitValido } from "@/core/legales/datos-legales";

/** Lo que se escribe en el formulario: un texto por campo ("" = vacío). */
export type TextosLegales = Record<CampoLegal, string>;
export type ErroresLegales = Partial<Record<CampoLegal, string>>;

interface InfoCampo {
  etiqueta: string;
  ayuda?: string;
}

/** Cómo se muestra cada campo en el panel. */
export const INFO_CAMPOS: Record<CampoLegal, InfoCampo> = {
  razonSocial: { etiqueta: "Nombre o razón social", ayuda: "Como figura en ARCA." },
  cuit: { etiqueta: "CUIT", ayuda: "Con guiones, por ejemplo 20-12345678-6." },
  localidad: {
    etiqueta: "Localidad y provincia",
    ayuda: "Por ejemplo, San Miguel de Tucumán, Tucumán.",
  },
  emailContacto: {
    etiqueta: "Email de contacto",
    ayuda: "Para consultas, cambios, devoluciones y datos personales. Se ve en las páginas.",
  },
  plazoCambio: {
    etiqueta: "Plazo para pedir un cambio",
    ayuda: "Por ejemplo, 30 días corridos desde que recibís el pedido.",
  },
  condicionesCambio: {
    etiqueta: "Condiciones y costo del cambio",
    ayuda: "En qué estado tiene que estar el producto y quién paga el envío.",
  },
  devolucionDigitales: {
    etiqueta: "Archivos digitales: arrepentimiento y problemas",
    ayuda: "Qué pasa si alguien se arrepiente o el archivo no anda.",
  },
  devolucionArrepentimiento: {
    etiqueta: "Cómo se devuelve un producto al arrepentirse",
    ayuda: "Y quién paga ese envío.",
  },
  reintegro: { etiqueta: "Cómo y cuándo se devuelve el dinero" },
  productoFallado: {
    etiqueta: "Si un producto llega roto, fallado o equivocado",
    ayuda: "Qué hacés y quién paga el envío.",
  },
  licenciaDigitales: {
    etiqueta: "Qué se puede hacer con los archivos comprados",
    ayuda: "Uso personal, comercial, si se pueden compartir…",
  },
  conservacionDatos: { etiqueta: "Cuánto tiempo se guardan los datos personales" },
  plazoArrepentimientos: {
    etiqueta: "Cuánto tiempo se guardan los arrepentimientos",
    ayuda: "Las solicitudes tienen nombre y email de quien las mandó.",
  },
  analitica: {
    etiqueta: "Herramientas de analítica y publicidad",
    ayuda: "Las que se activan si alguien acepta las cookies.",
  },
};

/** Las tarjetas del formulario. Juntas tienen los 14 campos, en el orden de CAMPOS_LEGALES. */
export const GRUPOS_LEGALES: { titulo: string; campos: readonly CampoLegal[] }[] = [
  { titulo: "Quién vende", campos: ["razonSocial", "cuit", "localidad", "emailContacto"] },
  {
    titulo: "Cambios y devoluciones",
    campos: [
      "plazoCambio",
      "condicionesCambio",
      "devolucionDigitales",
      "devolucionArrepentimiento",
      "reintegro",
      "productoFallado",
    ],
  },
  {
    titulo: "Archivos digitales y privacidad",
    campos: ["licenciaDigitales", "conservacionDatos", "plazoArrepentimientos", "analitica"],
  },
];

/**
 * Los campos de una línea (razón social, CUIT, localidad, email y plazo) tienen un máximo de
 * hasta 254 caracteres y no admiten saltos de línea; los demás son párrafos y van en un textarea.
 */
export const esParrafo = (campo: CampoLegal) => DATOS_LEGALES.largoMaximo[campo] > 254;

export const marcadorDe = (dato: CampoLegal | "actualizadas") => MARCADORES[dato];

export function textosDe(datos: DatosLegalesEditables): TextosLegales {
  return Object.fromEntries(CAMPOS_LEGALES.map((c) => [c, datos[c] ?? ""])) as TextosLegales;
}

/** El largo que cuenta el servidor: sin espacios a los costados y con \n como salto de línea. */
export const largoDe = (texto: string) => texto.replace(/\r\n?/g, "\n").trim().length;

const numero = (n: number) => n.toLocaleString("es-AR");

/** "120 de 2.000 caracteres". */
export function textoContador(campo: CampoLegal, texto: string): string {
  return `${numero(largoDe(texto))} de ${numero(DATOS_LEGALES.largoMaximo[campo])} caracteres`;
}

/** Revisa antes de mandar. El servidor vuelve a revisar todo y puede marcar otro campo. */
export function revisarDatosLegales(textos: TextosLegales): ErroresLegales {
  const e: ErroresLegales = {};
  for (const campo of CAMPOS_LEGALES) {
    const texto = textos[campo].trim();
    if (!texto) continue;
    const maximo = DATOS_LEGALES.largoMaximo[campo];
    const largo = largoDe(texto);
    if (largo > maximo) {
      const sobran = largo - maximo;
      e[campo] =
        `Te pasaste por ${numero(sobran)} ${sobran === 1 ? "carácter" : "caracteres"}: el máximo es ${numero(maximo)}.`;
    } else if (campo === "cuit" && !cuitValido(texto)) {
      e[campo] = /^\d{2}-\d{8}-\d$/.test(texto)
        ? "Revisá el CUIT: algún número no coincide."
        : "Escribilo con guiones, por ejemplo 20-12345678-6.";
    } else if (campo === "emailContacto") {
      const error = errorDeEmail(texto);
      if (error) e[campo] = error;
    }
  }
  return e;
}

/** Lo que se manda: los 14 campos, y los vacíos (o solo espacios) como null. */
export function entradaDe(textos: TextosLegales, preliminar: boolean): EntradaDatosLegales {
  const datos = Object.fromEntries(
    CAMPOS_LEGALES.map((c) => [c, textos[c].trim() ? textos[c] : null]),
  ) as Record<CampoLegal, string | null>;
  return { datos, preliminar };
}

/** Los campos vacíos, en orden: las páginas muestran su marcador. */
export const camposVacios = (textos: TextosLegales) =>
  CAMPOS_LEGALES.filter((c) => !textos[c].trim());

/** "17 de diciembre de 2026, 14:30", con la hora de Argentina. */
export function fechaYHora(fecha: Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: DATOS_LEGALES.zonaHoraria,
  }).format(fecha);
}
