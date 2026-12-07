import type { Formato } from "../catalogo/tipos";
import type { Centavos } from "../compartido/dinero";
import type { Cotizacion, CotizadorEnvio, Destino, RepositorioZonas } from "./puertos";
import { zonaPara } from "./zonas";

/** Cotizador por tabla de zonas: un solo precio por pedido según la zona del destino. */
export class CotizadorPorZonas implements CotizadorEnvio {
  constructor(private readonly zonas: RepositorioZonas) {}

  async cotizar(destino: Destino): Promise<Cotizacion | null> {
    const zona = zonaPara(await this.zonas.listarActivas(), destino);
    if (!zona) return null;
    return {
      zonaEnvioId: zona.id,
      costo: zona.precio,
      nombreZona: zona.nombre,
      plazoEstimado: zona.plazoEstimado,
    };
  }
}

/** Texto por defecto cuando no hay envío a la dirección (lo puede reemplazar la interfaz). */
export const MENSAJE_SIN_ENVIO =
  "Todavía no hacemos envíos a esa dirección. Escribinos y vemos cómo hacerte llegar el pedido.";

export type ResultadoCotizacionEnvio =
  | { ok: true; requiereEnvio: false; costo: Centavos }
  | ({ ok: true; requiereEnvio: true } & Cotizacion)
  | { ok: false; error: "falta_direccion" }
  | { ok: false; error: "sin_envio"; mensaje: string };

/**
 * Envío para el checkout, antes de crear el pedido. Solo digitales: sin envío y costo 0.
 * Con físicos: precio de la zona; si la dirección no cae en ninguna zona activa, no se puede
 * seguir. `crearPedido` vuelve a cotizar al guardar, con el mismo cotizador.
 */
export async function cotizarEnvio(
  deps: { cotizador: CotizadorEnvio },
  pedido: { formatos: readonly Formato[]; destino: Destino | null },
): Promise<ResultadoCotizacionEnvio> {
  if (!pedido.formatos.includes("fisico")) return { ok: true, requiereEnvio: false, costo: 0 };
  if (!pedido.destino) return { ok: false, error: "falta_direccion" };
  const cotizacion = await deps.cotizador.cotizar(pedido.destino);
  if (!cotizacion) return { ok: false, error: "sin_envio", mensaje: MENSAJE_SIN_ENVIO };
  return { ok: true, requiereEnvio: true, ...cotizacion };
}
