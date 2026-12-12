import type { ResultadoEnvio } from "@/app/acciones/tipos";
import type { OpcionEnvio } from "@/componentes/envio";

/**
 * Provisorio: la cotización con la lista de empresas que va a subir el Backend. Hasta entonces
 * `opciones` solo la mandan las vistas previas, y la cotización real trae una sola (Andreani).
 */
export type CotizacionEnvio = ResultadoEnvio & { opciones?: OpcionEnvio[] };

/** Las opciones de envío de una cotización, en el orden en que llegan. */
export function opcionesDe(resultado: CotizacionEnvio): OpcionEnvio[] {
  if (!resultado.ok || !resultado.requiereEnvio) return [];
  if (resultado.opciones) return resultado.opciones;
  return [{ empresa: "andreani", costo: resultado.costo, plazoEstimado: resultado.plazoEstimado }];
}
