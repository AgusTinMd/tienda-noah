import type { ResultadoCambiarContrasenia, ResultadoCambiarNombre } from "@/app/acciones/tipos";

export type {
  DescargaDeCuenta,
  PedidoDeCuenta,
  ResultadoCambiarContrasenia,
  ResultadoCambiarNombre,
} from "@/app/acciones/tipos";

/** Las acciones de app/acciones/mi-cuenta.ts que usa "Mis datos" (la vista previa pasa otras). */
export interface AccionesMisDatos {
  cambiarNombre: (datos: { nombre: string }) => Promise<ResultadoCambiarNombre>;
  cambiarContrasenia: (datos: {
    actual: string;
    nueva: string;
  }) => Promise<ResultadoCambiarContrasenia>;
}
