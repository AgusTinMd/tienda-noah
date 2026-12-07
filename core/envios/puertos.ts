import type { Centavos } from "../compartido/dinero";

export interface Destino {
  provincia: string;
  codigoPostal: string;
}

export interface Cotizacion {
  zonaEnvioId: string;
  costo: Centavos;
}

/**
 * Calcula el costo de envío de un pedido (un único precio por pedido, según la zona).
 * La primera implementación es la tabla de zonas; después puede ser la API de Andreani.
 * Devuelve null si no hay envío a ese destino.
 */
export interface CotizadorEnvio {
  cotizar(destino: Destino): Promise<Cotizacion | null>;
}
