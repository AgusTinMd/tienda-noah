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
  falta_empresa_envio: "Elegí con qué empresa querés recibir el pedido.",
  empresa_envio_no_disponible:
    "Esa empresa ya no envía a tu dirección. Volvé a calcular el envío y elegí otra opción.",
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
  falta_seguimiento: "Escribí el número de seguimiento: le llega al comprador por email.",
  empresa_invalida: "Elegí la empresa de envío de la lista.",
  // Cuenta
  credenciales_invalidas: "El email o la contraseña no son correctos.",
  demasiados_intentos: "Hubo demasiados intentos. Esperá unos minutos y probá de nuevo.",
  no_se_pudo_registrar:
    "No pudimos crear una cuenta con ese email. Si ya tenés una, ingresá con tu contraseña o con Google.",
  nombre_invalido: "Escribí tu nombre.",
  email_invalido: "Revisá el email.",
  contrasenia_invalida: "La contraseña tiene que tener entre 8 y 72 caracteres.",
  // Recuperar contraseña y verificar email
  token_invalido: "Este link ya no sirve: venció o ya se usó. Pedí uno nuevo.",
  ya_verificado: "Tu email ya está confirmado.",
  sin_sesion: "Ingresá a tu cuenta para pedir el link.",
  no_se_pudo_enviar: "No pudimos mandar el email. Probá de nuevo en un rato.",
  // Mi cuenta
  sin_sesion_cuenta: "Ingresá a tu cuenta para ver esto.",
  contrasenia_incorrecta: "La contraseña actual no es correcta.",
  sin_contrasenia:
    "Tu cuenta entra con Google y no tiene contraseña. Si querés una, usá “Olvidé mi contraseña”.",
  // Newsletter
  origen_invalido: "No pudimos anotarte. Recargá la página y probá de nuevo.",
  token_newsletter_invalido: "Este link ya no sirve: venció o ya se usó. Anotate de nuevo.",
  token_baja_invalido: "No encontramos esa suscripción. Revisá el link del email.",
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

/** Textos del panel de catálogo (productos, fotos, archivos digitales y categorías). */
export const MENSAJES_CATALOGO = {
  no_autorizado: MENSAJES.no_autorizado,
  no_existe: "No encontramos ese producto. Recargá la página.",
  categoria_no_existe: "No encontramos esa categoría. Recargá la página.",
  falta_nombre: "Escribí el nombre.",
  nombre_largo: "El nombre es demasiado largo.",
  descripcion_larga: "La descripción es demasiado larga: hasta 5000 caracteres.",
  sin_formatos: "Activá al menos un formato: físico o digital.",
  precio_invalido: "El precio tiene que ser mayor que cero.",
  stock_invalido: "El stock tiene que ser un número entero, de 0 para arriba.",
  slug_invalido:
    "La dirección solo puede tener minúsculas, números y guiones (por ejemplo, print-cafe).",
  slug_en_uso: "Ya hay otro con esa dirección. Elegí otra.",
  categoria_inexistente: "Esa categoría ya no existe. Recargá la página.",
  archivado: "Este producto está archivado. Restauralo antes de publicarlo.",
  tiene_pedidos: "Este producto ya está en pedidos, así que no se puede borrar. Podés archivarlo.",
  archivo_en_pedidos:
    "Ese archivo ya lo compraron: no se puede quitar, porque esos clientes lo siguen descargando.",
  lista_invalida: "La lista cambió mientras ordenabas. Recargá la página y probá de nuevo.",
  limite_fotos: "Llegaste al máximo de 10 fotos. Quitá una para sumar otra.",
  ruta_invalida: "No pudimos registrar el archivo. Probá subirlo de nuevo.",
  sin_archivo: "No nos llegó el archivo. Probá subirlo de nuevo.",
  tipo_invalido: "El archivo tiene que ser PNG, JPG, WebP, PDF o ZIP.",
  foto_tipo_invalido: "La foto tiene que ser JPG, PNG o WebP.",
  muy_grande: "El archivo puede pesar hasta 50 MB.",
  foto_muy_grande: "La foto puede pesar hasta 5 MB.",
  nombre_invalido: "Escribí el nombre del archivo.",
  sin_formato_digital: "Este producto no tiene formato digital. Activalo antes de cargar archivos.",
  categoria_con_productos: "La categoría tiene productos. Pasalos a otra antes de borrarla.",
} as const;

/** Textos de la configuración de la tienda. */
export const MENSAJES_CONFIGURACION = {
  no_autorizado: MENSAJES.no_autorizado,
  datos_bancarios_incompletos:
    "Completá alias, CBU y titular: sin los tres no se puede pagar por transferencia. Para no ofrecer transferencia, dejalos los tres vacíos.",
  alias_invalido: "El alias tiene que tener de 6 a 20 letras, números, puntos o guiones.",
  cbu_invalido: "Revisá el CBU o CVU: tiene que tener 22 números y alguno no coincide.",
  titular_invalido: "El nombre del titular es demasiado largo.",
  banco_invalido: "El nombre del banco es demasiado largo.",
  umbral_invalido: "El aviso de stock bajo tiene que ser un número entero, de 0 a 999.",
  dia_corte_invalido: "El día de corte tiene que ser un número del 1 al 28.",
  email_invalido: "Revisá el email para avisos.",
  telefono_invalido:
    "Revisá el número de WhatsApp: con característica, sin el 15 (por ejemplo, 381 555-0100).",
  falta_telefono_avisos: "Escribí tu número para activar los avisos por WhatsApp.",
} as const;

/** Textos de los datos legales del panel. */
export const MENSAJES_DATOS_LEGALES = {
  no_autorizado: MENSAJES.no_autorizado,
  muy_largo: "Este texto es demasiado largo. Acortalo un poco.",
  cuit_invalido: "Revisá el CUIT: va con guiones (20-12345678-6) y algún número no coincide.",
  email_invalido: "Revisá el email de contacto.",
  dato_invalido: "Revisá este dato: tiene caracteres que no se pueden guardar.",
} as const;

/** Textos de las zonas de envío. El de `codigo_en_otra_zona` lo arma la acción con el código. */
export const MENSAJES_ZONAS = {
  no_autorizado: MENSAJES.no_autorizado,
  no_existe: "No encontramos esa zona. Recargá la página.",
  falta_nombre: "Escribí el nombre de la zona.",
  nombre_largo: "El nombre es demasiado largo: hasta 60 caracteres.",
  precio_invalido: "El precio tiene que ser un número, de $0 para arriba.",
  plazo_largo: "El plazo es demasiado largo: hasta 60 caracteres.",
  sin_tarifas: "Cargá el precio de al menos una empresa de envío.",
  empresa_invalida: "Revisá las empresas: cada una puede tener un solo precio en la zona.",
  provincia_invalida: "Alguna provincia no es una de las 24. Elegilas de la lista.",
  codigo_invalido:
    "Revisá los códigos postales: van de 4 números (4000) o como rango (4000-4199), el primero menor.",
  sin_cobertura: "Elegí al menos una provincia o un código postal.",
  tiene_pedidos: "Esta zona ya se usó en pedidos, así que no se puede borrar. Podés pausarla.",
  lista_invalida: "La lista cambió mientras ordenabas. Recargá la página y probá de nuevo.",
} as const;

/** Textos del panel de solicitudes de arrepentimiento. */
export const MENSAJES_PANEL_ARREPENTIMIENTO = {
  no_autorizado: MENSAJES.no_autorizado,
  no_existe: "No encontramos esa solicitud. Recargá la página.",
  estado_invalido: "Elegí un estado: pendiente, en curso, resuelta o rechazada.",
  nota_invalida: "La nota puede tener hasta 2000 caracteres.",
} as const;

/** Botón de arrepentimiento: qué revisar según el campo con problemas. */
export const MENSAJES_ARREPENTIMIENTO = {
  numeroPedido:
    "Revisá el número de pedido: escribilo como aparece en el email, por ejemplo NS-0012.",
  email: "Revisá el email: tiene que ser el que usaste en la compra, por ejemplo nombre@gmail.com.",
  nombre: "Escribí tu nombre y apellido (hasta 120 letras).",
  motivo: "El motivo es demasiado largo: hasta 1000 letras.",
} as const;

/** Textos de las ediciones del mail club. */
export const MENSAJES_MAIL_CLUB = {
  no_autorizado: MENSAJES.no_autorizado,
  no_existe: "No encontramos esa edición. Recargá la página.",
  mes_invalido: "Elegí el mes de la edición.",
  mes_repetido: "Ya hay una edición para ese mes. Editá esa en vez de crear otra.",
  mes_cerrado: "Ese mes ya cerró: elegí el mes que se está vendiendo o uno que viene.",
  edicion_cerrada: "Esta edición ya cerró: no se puede publicar ni cambiar.",
  tematica_larga: "La temática es demasiado larga: hasta 120 caracteres.",
  texto_banner_largo: "El texto del banner es demasiado largo: hasta 200 caracteres.",
  precio_invalido: "El precio tiene que ser mayor que cero.",
  sin_formatos: "Poné al menos un precio: en papel o digital.",
  tiene_pedidos:
    "Esta edición ya tiene pedidos: no se le puede cambiar el mes ni sacar un formato.",
  banner_invalido:
    "La imagen del banner tiene que ser JPG, PNG o WebP de hasta 5 MB. Probá subirla de nuevo.",
  sin_formato_digital: "Para subir el archivo, primero poné el precio digital y guardá.",
  nombre_invalido: "El archivo necesita un nombre (hasta 200 caracteres).",
  ruta_invalida: "No reconocemos esa subida. Elegí el archivo de nuevo.",
  sin_archivo: "El archivo no llegó a subirse. Probá de nuevo.",
  tipo_invalido: "El archivo tiene que ser PDF, ZIP, PNG, JPG o WebP.",
  muy_grande: "El archivo es demasiado grande: hasta 50 MB.",
  archivo_en_pedidos: "Alguien ya lo compró: no se puede quitar. Podés sumar otro archivo.",
} as const;
