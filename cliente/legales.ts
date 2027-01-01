import type { DatoLegal, DatosLegalesEditables } from "@/core/legales/datos-legales";

export {
  datosPendientes,
  type DatoLegal,
  type DatosLegales,
  type DatosLegalesEditables,
} from "@/core/legales/datos-legales";

/*
 * Valores por defecto de los datos legales de la tienda. Los que valen las páginas son los que
 * Noah guarda en el panel (tabla datos_legales); estos se usan solo si esa fila no existe. Son
 * los mismos que carga la migración 20261226120000_datos_legales. Mientras uno valga null, la
 * página muestra su marcador ([CUIT], etc.) y el aviso "Contenido pendiente de revisión".
 */

/**
 * True mientras las políticas sean una propuesta que Noah todavía no confirmó: las páginas
 * muestran "Versión preliminar, pendiente de confirmación". Pasarlo a false solo con el OK de Noah.
 */
export const preliminarPorDefecto: boolean = true;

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

export const datosLegalesPorDefecto: DatosLegalesEditables = {
  // Provisorios hasta que Noah los confirme en el panel.
  razonSocial: "Noah",
  // Dato fiscal: no se completa con un valor inventado. Se ve el marcador hasta cargarlo.
  cuit: null,
  localidad: "San Miguel de Tucumán, Tucumán",
  // La tienda todavía no tiene un email de contacto público.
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
  plazoArrepentimientos: "3 años desde la solicitud, por si hace falta responder un reclamo",
  // Coincide con el código: la tienda no carga ninguna herramienta de analítica ni de publicidad.
  analitica: "Hoy no usamos ninguna herramienta de analítica ni de publicidad.",
};
