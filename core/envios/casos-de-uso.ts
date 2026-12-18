import type { Formato } from "../catalogo/tipos";
import type { Centavos } from "../compartido/dinero";
import type {
  Cotizacion,
  CotizadorEnvio,
  Destino,
  OpcionCotizada,
  RepositorioZonas,
} from "./puertos";
import { EMPRESAS_ENVIO, type EmpresaEnvio } from "./tipos";
import { zonaPara } from "./zonas";

/**
 * Cotizador por tabla de zonas: la zona del destino y, en ella, un precio por pedido para cada
 * empresa con tarifa. De la más barata a la más cara; a igual precio, el orden de EMPRESAS_ENVIO.
 */
export class CotizadorPorZonas implements CotizadorEnvio {
  constructor(private readonly zonas: RepositorioZonas) {}

  async cotizar(destino: Destino): Promise<Cotizacion | null> {
    const zona = zonaPara(await this.zonas.listarActivas(), destino);
    if (!zona || zona.tarifas.length === 0) return null;
    const opciones = zona.tarifas
      .map((t) => ({ empresa: t.empresa, costo: t.precio, plazoEstimado: t.plazoEstimado }))
      .sort(
        (a, b) =>
          a.costo - b.costo ||
          EMPRESAS_ENVIO.indexOf(a.empresa) - EMPRESAS_ENVIO.indexOf(b.empresa),
      );
    return { zonaEnvioId: zona.id, nombreZona: zona.nombre, opciones };
  }
}

/** La opción de la empresa elegida en una cotización, o null si esa empresa no envía ahí. */
export function opcionElegida(
  cotizacion: Cotizacion,
  empresa: EmpresaEnvio,
): OpcionCotizada | null {
  return cotizacion.opciones.find((o) => o.empresa === empresa) ?? null;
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
 * Con físicos: las opciones por empresa de la zona; si la dirección no cae en ninguna zona activa, no se puede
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
