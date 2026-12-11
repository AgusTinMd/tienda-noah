import type { Centavos } from "../compartido/dinero";

export interface ZonaEnvio {
  id: string;
  nombre: string;
  provincias: string[];
  /**
   * Códigos postales que entran en la zona (ganan sobre la provincia): sueltos ("4000") o
   * rangos ("4000-4199").
   */
  codigosPostales: string[];
  /** Precio único por pedido. */
  precio: Centavos;
  plazoEstimado: string;
  activa: boolean;
  /** Desempate cuando una dirección cae en dos zonas: gana la de menor orden. */
  orden: number;
}
