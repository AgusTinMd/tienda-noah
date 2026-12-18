import type { ResultadoVerDatosLegales, VistaDatosLegales } from "@/app/acciones/tipos";

export const ERROR_LECTURA =
  "No se pudieron leer los datos legales. Si es la primera vez, falta aplicar la migración. Probá de nuevo en un rato.";

/**
 * Lee los datos para el formulario sin dejar que un error de la base (o la tabla que todavía no
 * existe porque falta la migración) tire abajo el panel: en ese caso devuelve el mensaje a mostrar.
 */
export async function leerParaPanel(
  ver: () => Promise<ResultadoVerDatosLegales>,
): Promise<{ ok: true; vista: VistaDatosLegales } | { ok: false; mensaje: string }> {
  try {
    const r = await ver();
    return r.ok ? { ok: true, vista: r } : { ok: false, mensaje: r.mensaje };
  } catch (error) {
    console.error(error);
    return { ok: false, mensaje: ERROR_LECTURA };
  }
}
