import type { Centavos } from "../compartido/dinero";
import type { EmpresaEnvio, ZonaEnvio } from "./tipos";

export interface Destino {
  provincia: string;
  codigoPostal: string;
}

/** Una empresa que envía al destino, con su precio (uno por pedido) y plazo. */
export interface OpcionCotizada {
  empresa: EmpresaEnvio;
  costo: Centavos;
  plazoEstimado: string;
}

export interface Cotizacion {
  zonaEnvioId: string;
  nombreZona: string;
  /** Al menos una, de la más barata a la más cara. */
  opciones: OpcionCotizada[];
}

/**
 * Calcula las opciones de envío de un pedido: una por empresa, con un único precio por pedido.
 * La primera implementación es la tabla de zonas (`CotizadorPorZonas`); después puede sumar las
 * APIs de las empresas. Devuelve null si no hay envío a ese destino.
 */
export interface CotizadorEnvio {
  cotizar(destino: Destino): Promise<Cotizacion | null>;
}

export interface RepositorioZonas {
  listarActivas(): Promise<ZonaEnvio[]>;
}
