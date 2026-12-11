import type {
  Centavos,
  DescargaPedido,
  EstadoPedido,
  Fallo,
  MedioPago,
} from "@/app/acciones/tipos";

// Contrato PROVISORIO de "Mi cuenta", armado con datos de prueba mientras el Backend hace las
// acciones. Cuando llegue el contrato real, estos tipos se reemplazan por los de
// app/acciones/tipos.ts y las pantallas se conectan a las acciones de app/acciones/cuenta.ts.

/** Un pedido en la lista de "Mis pedidos". */
export interface PedidoDeCuenta {
  /** Para el link a /pedido/<token>, que tiene el detalle, el pago y las descargas. */
  token: string;
  /** "NS-0012". */
  numero: string;
  creadoEn: Date;
  estado: EstadoPedido;
  medioPago: MedioPago;
  total: Centavos;
  /** Nombres de lo comprado, con el formato: "Print café", "Gato con corona (PNG)". */
  productos: string[];
}

/** Un archivo para bajar, de cualquier pedido pago de la cuenta. */
export interface DescargaDeCuenta extends DescargaPedido {
  pedidoNumero: string;
  pedidoToken: string;
}

export type CampoMisDatos = "nombre" | "actual" | "contrasenia";

export type ResultadoCambiarNombre =
  | { ok: true; nombre: string }
  | (Fallo<"sin_sesion" | "nombre_invalido"> & { campo?: CampoMisDatos });

export type ResultadoCambiarContrasenia =
  | { ok: true }
  | (Fallo<
      | "sin_sesion"
      /** La actual no coincide. */
      | "contrasenia_incorrecta"
      /** La nueva no cumple las reglas. */
      | "contrasenia_invalida"
      | "demasiados_intentos"
    > & { campo?: CampoMisDatos });

export interface AccionesMisDatos {
  cambiarNombre: (nombre: string) => Promise<ResultadoCambiarNombre>;
  cambiarContrasenia: (datos: {
    actual: string;
    nueva: string;
  }) => Promise<ResultadoCambiarContrasenia>;
}
