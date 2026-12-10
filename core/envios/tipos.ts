import type { Centavos } from "../compartido/dinero";

export interface ZonaEnvio {
  id: string;
  nombre: string;
  provincias: string[];
  /** Códigos postales de 4 dígitos que entran en la zona (ganan sobre la provincia). */
  codigosPostales: string[];
  /** Precio único por pedido. */
  precio: Centavos;
  plazoEstimado: string;
  activa: boolean;
  /** Desempate cuando una dirección cae en dos zonas: gana la de menor orden. */
  orden: number;
}
