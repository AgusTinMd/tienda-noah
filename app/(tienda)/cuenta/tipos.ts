import type {
  DescargaPedido,
  ResultadoCambiarContrasenia,
  ResultadoCambiarNombre,
} from "@/app/acciones/tipos";

export type {
  PedidoDeCuenta,
  ResultadoCambiarContrasenia,
  ResultadoCambiarNombre,
} from "@/app/acciones/tipos";

/**
 * Un archivo para bajar en "Descargas". Sale de `verMiPedido` de cada pedido pago: los links se
 * firman en cada visita y vencen a las 24 horas.
 */
export interface DescargaDeCuenta extends DescargaPedido {
  pedidoNumero: string;
  pedidoToken: string;
}

/** Las acciones de app/acciones/mi-cuenta.ts que usa "Mis datos" (la vista previa pasa otras). */
export interface AccionesMisDatos {
  cambiarNombre: (datos: { nombre: string }) => Promise<ResultadoCambiarNombre>;
  cambiarContrasenia: (datos: {
    actual: string;
    nueva: string;
  }) => Promise<ResultadoCambiarContrasenia>;
}
