/**
 * Textos de los errores esperados de las acciones, listos para mostrar. Las pantallas pueden
 * usar `mensaje` tal cual o decidir por `error` y mostrar otra cosa.
 */
export const MENSAJES = {
  // Carrito
  no_existe: "No encontramos ese producto.",
  no_disponible: "Ese producto ya no está a la venta.",
  formato_inexistente: "Ese producto no viene en ese formato.",
  agotado: "Ese producto está agotado.",
  stock_insuficiente: "No hay tantas unidades de ese producto.",
  cantidad_invalida: "La cantidad tiene que ser un número entero mayor que cero.",
  carrito_lleno: "El carrito llegó al máximo de productos distintos.",
  // Checkout
  carrito_vacio: "Tu carrito está vacío.",
  carrito_con_problemas: "Algunos productos de tu carrito cambiaron. Revisalo antes de seguir.",
  comprador_invalido: "Revisá tu nombre y tu email.",
  falta_direccion: "Completá la dirección de envío.",
  sin_envio:
    "Todavía no hacemos envíos a esa dirección. Escribinos y vemos cómo hacerte llegar el pedido.",
  sin_stock: "Se agotó un producto mientras confirmabas. Revisá tu carrito.",
  // Pedido y pagos
  pedido_no_existe: "No encontramos ese pedido. Revisá el link.",
  no_corresponde: "Este pedido no admite esa acción en su estado actual.",
  vencido: "La reserva de este pedido venció. Podés armar el carrito de nuevo.",
  error_mercadopago: "Mercado Pago no respondió. Probá de nuevo en un rato.",
  sin_datos_bancarios:
    "Todavía no tenemos cargados los datos para transferir. Escribinos y te los pasamos.",
  comprobante_invalido: "El comprobante tiene que ser una imagen o un PDF de hasta 5 MB.",
  sin_archivo: "No nos llegó el archivo. Probá subirlo de nuevo.",
  ruta_invalida: "No pudimos registrar el comprobante. Probá subirlo de nuevo.",
  conflicto: "El pedido cambió mientras tanto. Recargá la página.",
  // Panel
  no_autorizado: "Esta acción es solo para la cuenta de administración. Ingresá con esa cuenta.",
  falta_motivo: "Escribí el motivo: le llega al comprador por email.",
  sin_comprobante: "Este pedido no tiene comprobante.",
  // Cuenta
  credenciales_invalidas: "El email o la contraseña no son correctos.",
  demasiados_intentos: "Hubo demasiados intentos. Esperá unos minutos y probá de nuevo.",
  no_se_pudo_registrar:
    "No pudimos crear una cuenta con ese email. Si ya tenés una, ingresá con tu contraseña o con Google.",
  nombre_invalido: "Escribí tu nombre.",
  email_invalido: "Revisá el email.",
  contrasenia_invalida: "La contraseña tiene que tener entre 8 y 72 caracteres.",
} as const;

export type ClaveMensaje = keyof typeof MENSAJES;

export function fallo<E extends string>(error: E, clave: ClaveMensaje = error as ClaveMensaje) {
  return { ok: false as const, error, mensaje: MENSAJES[clave] };
}

/** Texto para /ingresar?error=<código> (errores al volver de Google). */
export function mensajeErrorIngreso(codigo: string | null | undefined): string | null {
  if (!codigo) return null;
  if (codigo === "email_no_verificado") {
    return "Tu cuenta de Google no tiene el email verificado. Verificalo en Google o creá una cuenta con contraseña.";
  }
  return "No pudimos ingresar con Google. Probá de nuevo.";
}
