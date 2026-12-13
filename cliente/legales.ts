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
  /** Cuánto tiempo se guardan las solicitudes de arrepentimiento (con nombre y email). */
  plazoArrepentimientos: string | null;
  /** Herramientas de analítica o publicidad que se activan si se aceptan las cookies. */
  analitica: string | null;
  /** Fecha en que se publicaron por última vez, p. ej. "1 de febrero de 2027". */
  actualizadas: string | null;
}

export type DatoLegal = keyof DatosLegales;

/**
 * True mientras las políticas sean una propuesta que Noah todavía no confirmó: las páginas
 * muestran "Versión preliminar, pendiente de confirmación". Pasarlo a false solo con el OK de Noah.
 */
export const preliminar: boolean = true;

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
  plazoArrepentimientos: "[CUÁNTO TIEMPO SE GUARDAN LOS ARREPENTIMIENTOS]",
  analitica: "[HERRAMIENTAS DE ANALÍTICA Y PUBLICIDAD]",
  actualizadas: "[FECHA DE ÚLTIMA ACTUALIZACIÓN]",
};

export const datosLegales: DatosLegales = {
  razonSocial: null,
  cuit: null,
  localidad: null,
  emailContacto: null,
  // Preliminar: valores estándar para una tienda chica, pendientes de que los confirme Noah.
  plazoCambio: "30 días corridos desde que recibís el pedido",
  condicionesCambio:
    "El producto tiene que estar sin uso y en su empaque original. El envío del cambio lo paga quien compra, salvo que el producto tenga una falla.",
  devolucionDigitales:
    "Una vez que descargaste el archivo, no se puede pedir el arrepentimiento. Si el archivo no se descarga o está dañado, te lo volvemos a mandar o te devolvemos el dinero.",
  devolucionArrepentimiento:
    "La devolución y su envío corren por nuestra cuenta: te decimos cómo mandarlo.",
  reintegro:
    "Te devolvemos el dinero por el mismo medio con que pagaste, dentro de los 10 días de recibido el producto.",
  productoFallado:
    "Te lo cambiamos o te devolvemos el dinero, y el envío corre por nuestra cuenta.",
  licenciaDigitales:
    "Los archivos son para uso personal y no comercial: no se pueden revender, compartir ni usar en productos para vender.",
  conservacionDatos:
    "Los guardamos mientras tengas la cuenta activa o hagan falta para tu pedido, y después el tiempo que exijan las leyes (por ejemplo, las impositivas).",
  // Lo define Noah: no hay valor preliminar.
  plazoArrepentimientos: null,
  // Coincide con el código: la tienda no carga ninguna herramienta de analítica ni de publicidad.
  analitica: "Hoy no usamos ninguna herramienta de analítica ni de publicidad.",
  actualizadas: null,
};

/** Los datos que faltan, en el orden de MARCADORES. */
export function datosPendientes(datos: DatosLegales, claves?: readonly DatoLegal[]): DatoLegal[] {
  return (claves ?? (Object.keys(MARCADORES) as DatoLegal[])).filter((c) => !datos[c]?.trim());
}
