/**
 * Datos que Noah tiene que dar para las páginas legales (términos, privacidad, cambios y
 * devoluciones). Mientras uno valga null, la página muestra su marcador ([CUIT], etc.) y el aviso
 * "Contenido pendiente de revisión". No se inventan: se completan con lo que confirme Noah.
 */
export interface DatosLegales {
  /** Nombre o razón social de quien vende, como figura en AFIP/ARCA. */
  razonSocial: string | null;
  /** "20-12345678-9". */
  cuit: string | null;
  /** Localidad y provincia, p. ej. "San Miguel de Tucumán, Tucumán". */
  localidad: string | null;
  /** Email para consultas, cambios, devoluciones y datos personales. */
  emailContacto: string | null;
  /** Plazo para pedir un cambio, p. ej. "30 días corridos desde que recibís el pedido". */
  plazoCambio: string | null;
  /** Condiciones y costo del cambio, p. ej. "sin uso, en su empaque; el envío lo paga…". */
  condicionesCambio: string | null;
  /** Qué pasa con los archivos digitales (PNG) si alguien se arrepiente o tiene un problema. */
  devolucionDigitales: string | null;
  /** Cómo se manda de vuelta un producto al arrepentirse y quién paga ese envío. */
  devolucionArrepentimiento: string | null;
  /** Cómo y en cuánto tiempo se devuelve el dinero. */
  reintegro: string | null;
  /** Qué hace la tienda si un producto llega roto, fallado o equivocado, y quién paga el envío. */
  productoFallado: string | null;
  /** Qué se puede hacer con los archivos digitales comprados (uso personal, comercial…). */
  licenciaDigitales: string | null;
  /** Cuánto tiempo se guardan los datos personales. */
  conservacionDatos: string | null;
  /** Herramientas de analítica o publicidad que se activan si se aceptan las cookies. */
  analitica: string | null;
  /** Fecha en que se publicaron por última vez, p. ej. "1 de febrero de 2027". */
  actualizadas: string | null;
}

export type DatoLegal = keyof DatosLegales;

/** El marcador que se ve mientras el dato falta. */
export const MARCADORES: Record<DatoLegal, string> = {
  razonSocial: "[RAZÓN SOCIAL]",
  cuit: "[CUIT]",
  localidad: "[LOCALIDAD]",
  emailContacto: "[EMAIL DE CONTACTO]",
  plazoCambio: "[PLAZO DE CAMBIO]",
  condicionesCambio: "[CONDICIONES Y COSTO DEL CAMBIO]",
  devolucionDigitales: "[POLÍTICA PARA ARCHIVOS DIGITALES]",
  devolucionArrepentimiento: "[CÓMO SE DEVUELVE EL PRODUCTO Y QUIÉN PAGA EL ENVÍO]",
  reintegro: "[CÓMO Y CUÁNDO SE DEVUELVE EL DINERO]",
  productoFallado: "[QUÉ HACEMOS SI UN PRODUCTO LLEGA MAL]",
  licenciaDigitales: "[LICENCIA DE USO DE LOS ARCHIVOS DIGITALES]",
  conservacionDatos: "[CUÁNTO TIEMPO SE GUARDAN LOS DATOS]",
  analitica: "[HERRAMIENTAS DE ANALÍTICA Y PUBLICIDAD]",
  actualizadas: "[FECHA DE ÚLTIMA ACTUALIZACIÓN]",
};

export const datosLegales: DatosLegales = {
  razonSocial: null,
  cuit: null,
  localidad: null,
  emailContacto: null,
  plazoCambio: null,
  condicionesCambio: null,
  devolucionDigitales: null,
  devolucionArrepentimiento: null,
  reintegro: null,
  productoFallado: null,
  licenciaDigitales: null,
  conservacionDatos: null,
  analitica: null,
  actualizadas: null,
};

/** Los datos que faltan, en el orden de MARCADORES. */
export function datosPendientes(datos: DatosLegales, claves?: readonly DatoLegal[]): DatoLegal[] {
  return (claves ?? (Object.keys(MARCADORES) as DatoLegal[])).filter((c) => !datos[c]?.trim());
}
