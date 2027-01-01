/**
 * Contrato entre las pantallas (la capa de presentación) y las acciones de servidor de `app/acciones/`.
 *
 * Reglas para todas las acciones:
 * - Se importan desde componentes cliente o de servidor: `import { agregarAlCarrito } from
 *   "@/app/acciones/carrito"`. Corren siempre en el servidor.
 * - Nunca tiran error por un caso esperado: devuelven `{ ok: false, error, mensaje }`.
 *   `error` es un código estable para decidir qué mostrar; `mensaje` es un texto en castellano
 *   listo para mostrar tal cual. Un error inesperado (base caída) sí se tira.
 * - Montos en centavos enteros (`Centavos`): para mostrar, `formatearPrecio` de `componentes/formato`.
 * - Precios, disponibilidad, envío y totales los calcula siempre el servidor. Lo que mande el
 *   navegador (precios, totales) se ignora.
 * - El carrito del invitado vive en una cookie del servidor (httpOnly): las pantallas no la
 *   leen ni la escriben; usan estas acciones.
 */
import type { Formato } from "@/core/catalogo/tipos";
import type { Centavos } from "@/core/compartido/dinero";
import type { PedidoDeCuenta } from "@/core/cuentas/mi-cuenta";
import type { OrigenSuscripcion } from "@/core/newsletter/suscripciones";
import type { VistaConfiguracion } from "@/core/configuracion/casos-de-uso";
import type { Configuracion } from "@/core/configuracion/tipos";
import type { CampoLegal, VistaDatosLegales } from "@/core/legales/datos-legales";
import type { EmpresaEnvio, TarifaEnvio, ZonaEnvio as ZonaPanel } from "@/core/envios/tipos";
import type { CampoEdicion, EdicionPanel } from "@/core/catalogo/panel-mail-club";
import type { ResumenPanel } from "@/core/pedidos/panel";
import type {
  DetalleArrepentimientoPanel,
  EstadoArrepentimiento,
  PaginaArrepentimientos,
} from "@/core/arrepentimiento/panel";
import type { EstadoPedido, MedioPago } from "@/core/pedidos/tipos";
import type { DetallePedidoPanel, FilaPedidoPanel } from "@/core/pedidos/vista-panel";
import type { CategoriaAdmin as CategoriaPanel } from "@/core/catalogo/panel-tipos";
import type { FilaProductoPanel, ProductoPanel } from "@/core/catalogo/panel-vista";

export type { Formato } from "@/core/catalogo/tipos";
export type { Centavos } from "@/core/compartido/dinero";
export type { EstadoPedido, MedioPago } from "@/core/pedidos/tipos";
export type { EmpresaEnvio, TarifaEnvio } from "@/core/envios/tipos";
/** Empresas de envío en orden, y su nombre para mostrar ("Andreani", "Correo Argentino"). */
export { EMPRESAS_ENVIO, NOMBRES_EMPRESA_ENVIO } from "@/core/envios/tipos";
/** Las 24 jurisdicciones, para el selector de provincia del checkout. */
export { PROVINCIAS } from "@/core/envios/zonas";

/** Error esperado de una acción: código estable y texto para mostrar. */
export interface Fallo<E extends string> {
  ok: false;
  error: E;
  mensaje: string;
}

// ─────────────────────────────── Carrito (app/acciones/carrito.ts) ───────────────────────────────
//
//   verCarrito(): Promise<Carrito>
//   agregarAlCarrito(item: { productoId; formato; cantidad? }): Promise<ResultadoCarrito>
//   cambiarCantidad(item: { productoId; formato; cantidad }): Promise<ResultadoCarrito>
//     (cantidad 0 = quitar)
//   quitarDelCarrito(item: { productoId; formato }): Promise<ResultadoCarrito>

export interface ItemCarritoEntrada {
  productoId: string;
  formato: Formato;
  /** Por defecto 1 al agregar. */
  cantidad?: number;
}

/**
 * Estado de una línea, recalculado en cada lectura:
 * - `ok`: se puede comprar.
 * - `agotado`: el formato está agotado ("Agotado").
 * - `no_disponible`: el producto se ocultó, se borró o la edición del mail club ya cerró.
 * - `stock_insuficiente`: hay menos unidades que las pedidas (ver `stockDisponible`).
 */
export type EstadoLineaCarrito = "ok" | "agotado" | "no_disponible" | "stock_insuficiente";

export interface LineaCarrito {
  productoId: string;
  formato: Formato;
  cantidad: number;
  nombre: string;
  /** Para el link a la ficha: /tienda/<slug>. Null si el producto ya no existe. */
  slug: string | null;
  /** Primera imagen del producto (URL pública). */
  imagen: { url: string; alt: string } | null;
  /** Precio actual. */
  precioUnitario: Centavos;
  /** precioUnitario × cantidad. */
  subtotal: Centavos;
  estado: EstadoLineaCarrito;
  /** Unidades que quedan, cuando el estado es stock_insuficiente. */
  stockDisponible: number | null;
  /** Precio cuando se agregó al carrito, si desde entonces cambió. Null si no cambió. */
  precioAnterior: Centavos | null;
}

export type TipoAviso = EstadoLineaCarrito | "precio_cambiado";

/** Aviso para mostrar arriba del carrito (producto agotado, precio que cambió...). */
export interface AvisoCarrito {
  tipo: Exclude<TipoAviso, "ok">;
  productoId: string;
  formato: Formato;
  mensaje: string;
}

export interface Carrito {
  lineas: LineaCarrito[];
  /** Unidades en total (para el contador del encabezado). */
  unidades: number;
  /** Suma de las líneas en estado ok, sin envío. */
  subtotal: Centavos;
  avisos: AvisoCarrito[];
  /** Hay al menos una línea y todas están ok: se puede ir al checkout. */
  listoParaComprar: boolean;
  /** Alguna línea es física: el checkout pide dirección y cotiza envío. */
  requiereEnvio: boolean;
}

export type ErrorCarrito =
  | "no_existe"
  | "no_disponible"
  | "formato_inexistente"
  | "agotado"
  | "stock_insuficiente"
  | "cantidad_invalida"
  | "carrito_lleno";

/** Siempre trae el carrito como quedó, también cuando falla. */
export type ResultadoCarrito =
  { ok: true; carrito: Carrito } | (Fallo<ErrorCarrito> & { carrito: Carrito });

// ─────────────────────────────── Checkout (app/acciones/checkout.ts) ───────────────────────────────
//
//   cotizarEnvio(destino: { provincia; codigoPostal }): Promise<ResultadoEnvio>
//     (con lo que hay en el carrito; sin físicos no hace falta destino)
//   crearPedido(datos: DatosCheckout): Promise<ResultadoPedidoNuevo>
//     (crea el pedido con el carrito; si sale bien, vacía el carrito)
//   pagarConMercadoPago(token: string): Promise<ResultadoPagoMercadoPago>
//     (otra vez el link de pago, desde /pedido/<token>, mientras la reserva siga vigente)

export interface DestinoEntrada {
  /** Una de PROVINCIAS. */
  provincia: string;
  codigoPostal: string;
}

/** Una forma de recibir el pedido en la dirección: empresa, precio y plazo para esa zona. */
export interface OpcionEnvio {
  empresa: EmpresaEnvio;
  /** Para mostrar: "Andreani", "Correo Argentino". */
  nombreEmpresa: string;
  costo: Centavos;
  /** Texto libre, p. ej. "2 a 4 días hábiles". Puede venir vacío. */
  plazoEstimado: string;
}

export type ResultadoEnvio =
  | { ok: true; requiereEnvio: false; costo: 0 }
  | {
      ok: true;
      requiereEnvio: true;
      nombreZona: string;
      /**
       * Las empresas que envían a esa dirección, de la más barata a la más cara (al menos una).
       * El cliente elige una y la manda en `DatosCheckout.empresaEnvio`. Si hay una sola, se
       * puede mostrar ya elegida.
       */
      opciones: OpcionEnvio[];
    }
  | Fallo<"carrito_vacio" | "falta_direccion" | "sin_envio">;

export interface DatosCheckout {
  comprador: { email: string; nombre: string; telefono?: string | null };
  /** Obligatoria si el carrito tiene físicos; se ignora si es todo digital. */
  direccion: { calle: string; ciudad: string; provincia: string; codigoPostal: string } | null;
  /**
   * Empresa elegida entre las `opciones` de cotizarEnvio. Obligatoria si el carrito tiene
   * físicos; se ignora si es todo digital. El precio lo vuelve a calcular el servidor.
   */
  empresaEnvio?: EmpresaEnvio | null;
  medioPago: MedioPago;
}

export type ErrorCheckout =
  | "carrito_vacio"
  /** Hay líneas agotadas, no disponibles o sin stock: volver al carrito (`carrito.avisos`). */
  | "carrito_con_problemas"
  | "comprador_invalido"
  | "falta_direccion"
  | "sin_envio"
  /** Hay físicos y no se eligió empresa de envío. */
  | "falta_empresa_envio"
  /** La empresa elegida no envía a esa dirección (o dejó de hacerlo): volver a cotizar. */
  | "empresa_envio_no_disponible"
  /** Se agotó algo justo al confirmar. */
  | "sin_stock";

export type ResultadoPedidoNuevo =
  | {
      ok: true;
      /** Para /pedido/<token>: seguimiento, transferencia y vuelta de Mercado Pago. */
      token: string;
      /** Número para mostrar, p. ej. "NS-0012". */
      numero: string;
      medioPago: MedioPago;
      total: Centavos;
      /**
       * Solo Mercado Pago: link de Checkout Pro para redirigir. Null si Mercado Pago no
       * respondió: el pedido igual quedó creado; ir a /pedido/<token>, que ofrece reintentar.
       */
      urlPago: string | null;
    }
  | (Fallo<ErrorCheckout> & { carrito?: Carrito });

export type ResultadoPagoMercadoPago =
  | { ok: true; urlPago: string }
  | Fallo<"no_existe" | "no_corresponde" | "vencido" | "error_mercadopago">;

// ─────────────────────────────── Pedido (app/acciones/pedido.ts) ───────────────────────────────
//
//   verPedido(token: string): Promise<ResultadoVerPedido>
//   verTransferencia(token: string): Promise<ResultadoVerTransferencia>
//   prepararComprobante(token: string): Promise<ResultadoPrepararComprobante>
//   confirmarComprobante(token: string, ruta: string): Promise<ResultadoConfirmarComprobante>
//
// Vuelta de Mercado Pago: /pedido/<token>?pago=aprobado|pendiente|rechazado. El parámetro solo
// dice cómo salió el checkout; la verdad es `pedido.estado`, que cambia cuando llega el webhook
// (segundos). Si vuelve con pago=aprobado y el estado sigue en pendiente_pago, mostrar
// "Estamos confirmando tu pago" y volver a llamar a verPedido cada unos segundos.
//
// Comprobante (imagen JPG/PNG/WebP/HEIC o PDF, hasta 5 MB), en tres pasos:
//   1. const p = await prepararComprobante(token)          // URL firmada de subida
//   2. await fetch(p.urlSubida, { method: "PUT", body: archivo,
//        headers: { "content-type": archivo.type } })        // directo a Storage, sin claves
//   3. const r = await confirmarComprobante(token, p.ruta)  // valida y pasa a en_revision
// Antes del paso 1 conviene chequear archivo.size <= p.comprobante.tamanioMaximoBytes.
//
// Descargas digitales: con el pedido pago (pagado, despachado o entregado), `pedido.descargas`
// trae un link por archivo de cada producto comprado en digital. El link baja el archivo directo
// (con su nombre) y vence a las 24 h (`venceEn`); cada llamada a verPedido arma links nuevos, así
// que no hay que guardarlos. No hay límite de descargas. Un pedido solo digital pasa a
// "entregado" al pagarse y su `estadoTexto` es "Listo para descargar".
// Si `descargaPendiente` es true, se pagó un digital que todavía no tiene archivo: mostrar algo
// como "Noah te va a mandar el archivo por email" (es raro: sin archivo, el digital no se vende).

export interface ItemVistaPedido {
  nombre: string;
  formato: Formato;
  cantidad: number;
  precioUnitario: Centavos;
  subtotal: Centavos;
}

export interface DescargaPedido {
  /** Producto comprado, p. ej. "Print Árbol". */
  producto: string;
  /** Nombre del archivo, p. ej. "print-arbol.png". */
  archivo: string;
  /** Link firmado: baja el archivo. Usarlo en un <a href> (no hace falta `download`). */
  url: string;
  /** Hasta cuándo anda el link (24 h). */
  venceEn: Date;
}

export interface VistaPedido {
  /** "NS-0012". */
  numero: string;
  estado: EstadoPedido;
  /** Texto del estado para el cliente, p. ej. "Esperando el pago". */
  estadoTexto: string;
  medioPago: MedioPago;
  creadoEn: Date;
  /** Hasta cuándo se guarda la reserva si todavía no se pagó; null si no vence. */
  venceEn: Date | null;
  items: ItemVistaPedido[];
  subtotal: Centavos;
  costoEnvio: Centavos;
  total: Centavos;
  comprador: { nombre: string; email: string };
  direccion: { calle: string; ciudad: string; provincia: string; codigoPostal: string } | null;
  /** Número de seguimiento del envío, cuando se despacha. */
  numeroSeguimiento: string | null;
  /**
   * Empresa del envío: la que eligió el cliente, o la que puso Noah al despachar. Null solo si el
   * pedido no tiene envío (todo digital). Los pedidos viejos sin empresa son de Andreani.
   */
  empresaEnvio: EmpresaEnvio | null;
  /** Para mostrar: "Andreani", "Correo Argentino"; null si no hay envío. */
  nombreEmpresaEnvio: string | null;
  /** Link para seguir el envío en la página de la empresa, o null si no hay número o link. */
  urlSeguimiento: string | null;
  /** Mostrar el botón "Pagar con Mercado Pago" (pendiente, de Mercado Pago y sin vencer). */
  puedePagarConMercadoPago: boolean;
  /** Mostrar los datos de transferencia y la subida (pendiente, transferencia y sin vencer). */
  puedeSubirComprobante: boolean;
  comprobanteSubido: boolean;
  /**
   * Noah rechazó el comprobante: el motivo, para mostrarlo arriba de la subida ("No pudimos
   * confirmar tu pago: …"). Null si no hubo rechazo o ya no está pendiente de pago.
   */
  comprobanteRechazado: string | null;
  /** Links de descarga de los ítems digitales; vacío si el pedido no está pago. */
  descargas: DescargaPedido[];
  /** Se pagó un digital sin archivo cargado: Noah lo manda a mano. */
  descargaPendiente: boolean;
}

export type ResultadoVerPedido = { ok: true; pedido: VistaPedido } | Fallo<"no_existe">;

export interface DatosTransferencia {
  numero: string;
  estado: EstadoPedido;
  total: Centavos;
  /** Fin de la reserva de 48 h; null si ya no vence (comprobante en revisión, pagado...). */
  venceEn: Date | null;
  alias: string;
  cbu: string;
  titular: string;
  /** Banco o billetera de la cuenta; null si la tienda no lo cargó (no mostrar la fila). */
  banco: string | null;
  comprobanteSubido: boolean;
  /** Límites del archivo del comprobante. */
  comprobante: LimitesComprobante;
}

export interface LimitesComprobante {
  tamanioMaximoBytes: number;
  tiposPermitidos: readonly string[];
}

export type ResultadoVerTransferencia =
  | { ok: true; transferencia: DatosTransferencia }
  | Fallo<"no_existe" | "no_corresponde" | "sin_datos_bancarios">;

export type ResultadoPrepararComprobante =
  | { ok: true; ruta: string; urlSubida: string; comprobante: LimitesComprobante }
  | Fallo<"no_existe" | "no_corresponde" | "vencido">;

export type ResultadoConfirmarComprobante =
  | { ok: true; estado: EstadoPedido }
  | Fallo<
      | "no_existe"
      | "no_corresponde"
      | "vencido"
      | "comprobante_invalido"
      | "sin_archivo"
      | "ruta_invalida"
      | "conflicto"
    >;

// ─────────────────────────────── Cuenta (app/acciones/cuenta.ts) ───────────────────────────────
//
//   sesionActual(): Promise<UsuarioActual | null>
//   registrarse(datos: { nombre; email; contrasenia }): Promise<ResultadoCuenta>
//     (si sale bien, ya queda con la sesión iniciada)
//   ingresar(datos: { email; contrasenia }): Promise<ResultadoCuenta>
//   salir(): Promise<void>
//   ingresoConGoogleDisponible(): Promise<boolean>   (ocultar el botón si es false)
//
// Google, desde un componente cliente:
//   import { signIn } from "next-auth/react";
//   signIn("google", { callbackUrl: "/" });
// Si falla, Auth.js vuelve a /ingresar?error=<código>: mostrar mensajeErrorIngreso(código)
// (de ./mensajes). Una cuenta de Google con el mismo email que una cuenta con contraseña entra
// a esa misma cuenta.
//
// Las pantallas de ingreso y registro van en /ingresar (Auth.js manda ahí).
//
// Recuperar la contraseña y confirmar el email (links por email de un solo uso):
//   pedirRecuperacionContrasenia({ email }): Promise<ResultadoPedirLink>
//     (responde ok exista o no la cuenta, y el email sale después de responder: mostrar
//     "Si hay una cuenta con ese email, te mandamos un link". El link dura 1 hora y lleva a
//     /recuperar/<token>)
//   restablecerContrasenia({ token, contrasenia }): Promise<ResultadoRestablecer>
//     (la página /recuperar/[token] pide la contraseña nueva; si sale bien, ya queda con la
//     sesión iniciada y el email confirmado. Un link pedido después anula el anterior)
//   pedirVerificacionEmail(): Promise<ResultadoPedirLink>
//     (para la cuenta de la sesión; el link dura 24 horas y lleva a /verificar-email/<token>)
//   revisarLinkConfirmarEmail(token): Promise<ResultadoConfirmarEmail>
//     (la página /verificar-email/[token] lo llama al abrir: dice si el link sirve SIN gastarlo,
//     para mostrar el botón "Confirmar" o el aviso de link vencido)
//   confirmarEmail(token): Promise<ResultadoConfirmarEmail>
//     (desde el botón "Confirmar", en un form o una llamada desde el cliente: gasta el link y
//     confirma el email; no inicia sesión. No llamarla al abrir la página: un escáner de links
//     del correo la abriría antes que la persona)
// Los pedidos de link tienen límite: 3 por hora por email y 10 por IP.

// Mi cuenta (app/acciones/mi-cuenta.ts). Todas piden sesión; sin sesión, error sin_sesion:
//   misPedidos(): Promise<ResultadoMisPedidos>
//     (del más nuevo al más viejo. Antes de listar vincula los pedidos que la persona hizo como
//     invitado con el email de la cuenta, solo si ese email está confirmado: si no lo está, los
//     de invitado no aparecen hasta que lo confirme. Los hechos con la sesión iniciada ya son de
//     la cuenta. Cada uno trae `token` para el link a /pedido/<token>)
//   verMiPedido(token): Promise<ResultadoMiPedido>
//     (el mismo VistaPedido que verPedido, con las descargas, solo si el pedido es de la cuenta;
//     si no, no_existe. Sin cuenta, /pedido/<token> sigue andando con verPedido)
//   misDescargas(): Promise<ResultadoMisDescargas>
//     (todas las descargas de la cuenta, del pedido más nuevo al más viejo: el link firmado de
//     cada archivo, que vence a las 24 h y se arma en cada llamada, con `pedidoNumero` y
//     `pedidoToken` del pedido. Solo de pedidos pagos)
//   cambiarNombreCuenta({ nombre }): Promise<ResultadoCambiarNombre>
//     (hasta 120 caracteres; renueva la sesión y devuelve el usuario con el nombre nuevo)
//   cambiarContraseniaCuenta({ actual, nueva }): Promise<ResultadoCambiarContrasenia>
//     (pide la actual; 5 intentos fallidos cada 15 minutos. Los errores de un dato traen `campo`:
//     "actual" en contrasenia_incorrecta y "nueva" en contrasenia_invalida. Una cuenta solo de
//     Google no tiene contraseña: sin_contrasenia, y para tener una usa "Olvidé mi contraseña";
//     `tieneContrasenia` en UsuarioActual lo dice de antemano)
// Los pedidos de invitado también se vinculan al confirmar el email, al elegir otra contraseña
// con el link, al ingresar y al entrar con Google (siempre con el email confirmado).

export type { PedidoDeCuenta } from "@/core/cuentas/mi-cuenta";

export type ResultadoMisPedidos = { ok: true; pedidos: PedidoDeCuenta[] } | Fallo<"sin_sesion">;

export type ResultadoMiPedido =
  { ok: true; pedido: VistaPedido } | Fallo<"sin_sesion" | "no_existe">;

export type ResultadoCambiarNombre =
  { ok: true; usuario: UsuarioActual } | Fallo<"sin_sesion" | "nombre_invalido">;

export type ResultadoCambiarContrasenia =
  | { ok: true }
  /** La actual no coincide: marcar el campo "actual". */
  | (Fallo<"contrasenia_incorrecta"> & { campo: "actual" })
  /** La nueva no tiene entre 8 y 72 caracteres: marcar el campo "nueva". */
  | (Fallo<"contrasenia_invalida"> & { campo: "nueva" })
  | Fallo<"sin_sesion" | "sin_contrasenia" | "demasiados_intentos">;

/** Una descarga de la cuenta: el link (como en el pedido) y el pedido del que sale. */
export interface DescargaDeCuenta extends DescargaPedido {
  /** "NS-0012". */
  pedidoNumero: string;
  /** Para el link al pedido: /pedido/<token>. */
  pedidoToken: string;
}

export type ResultadoMisDescargas =
  { ok: true; descargas: DescargaDeCuenta[] } | Fallo<"sin_sesion">;

export type Rol = "cliente" | "admin" | "desarrollador";

export interface UsuarioActual {
  nombre: string;
  email: string;
  rol: Rol;
  /** Foto de Google, si entró con Google. */
  imagen: string | null;
  /** Puede entrar al panel. */
  esAdmin: boolean;
  /**
   * Confirmó su email (con el link o entrando con Google). Se lee de la base en cada llamada:
   * si es false, /cuenta ofrece "Mandarme el link" (pedirVerificacionEmail).
   */
  emailVerificado: boolean;
  /**
   * Tiene contraseña. Una cuenta solo de Google no: /cuenta muestra la explicación ("usá Olvidé
   * mi contraseña para tener una") en vez del formulario de cambiarla.
   */
  tieneContrasenia: boolean;
}

export type CampoCuenta = "nombre" | "email" | "contrasenia";

export type ResultadoCuenta =
  | { ok: true; usuario: UsuarioActual }
  | (Fallo<"datos_invalidos"> & { campo: CampoCuenta })
  /** No dice si el email existe: mismo error para email inexistente o contraseña mala. */
  | Fallo<"credenciales_invalidas" | "demasiados_intentos" | "no_se_pudo_registrar">;

export type ResultadoPedirLink =
  | { ok: true }
  | Fallo<
      | "email_invalido"
      | "demasiados_intentos"
      /** Pedir verificación sin sesión. */
      | "sin_sesion"
      | "ya_verificado"
      /** El email de verificación no salió (el de recuperación no lo dice nunca). */
      | "no_se_pudo_enviar"
    >;

export type ResultadoRestablecer =
  | { ok: true; usuario: UsuarioActual }
  /** token_invalido: venció, ya se usó o no existe. */
  | Fallo<"token_invalido" | "contrasenia_invalida">;

export type ResultadoConfirmarEmail = { ok: true } | Fallo<"token_invalido">;

/** Reglas de la contraseña, para validar en el formulario antes de mandar. */
export const REGLAS_CONTRASENIA = { minimo: 8, maximoBytes: 72 } as const;

// ─────────────────────────────── Panel: pedidos (app/acciones/panel/pedidos.ts) ───────────────────────────────
//
//   resumenPanel(): Promise<ResultadoResumenPanel>
//     (inicio del panel: comprobantes por revisar, pedidos para despachar, transferencias que
//     vencen en 24 h, pagos de Mercado Pago para revisar y productos con stock bajo; el umbral
//     de stock bajo sale de ConfigTienda, 3 por defecto. `emailsPerdidos`: los emails de pedidos
//     de los últimos 7 días (desde que se crearon) que no salieron y ya no se reintentan, sea
//     por agotar los intentos o por un error definitivo desde el primero, con el pedido y qué
//     email era, para avisar a mano)
//   listarPedidos(filtro?: FiltroPedidosPanel): Promise<ResultadoListaPedidos>
//   verPedidoPanel(id: string): Promise<ResultadoPedidoPanel>
//     (detalle con ítems, envío, historial y link firmado al comprobante, que anda 5 minutos)
//   linkComprobante(id: string, comprobanteId?: string): Promise<ResultadoComprobantePanel>
//     (link nuevo cuando venció el del detalle; con `comprobanteId`, el de un comprobante
//     rechazado, usando el `id` de `comprobantesRechazados`)
//   confirmarTransferencia(id: string): Promise<ResultadoAccionPanel>
//     (pasa a pagado; el comprador recibe el email de pago confirmado y, si hay digitales,
//     ya puede descargarlos)
//   rechazarTransferencia(id: string, motivo: string): Promise<ResultadoAccionPanel>
//     (motivo obligatorio. Vuelve a pendiente de pago con el mismo vencimiento de 48 h desde la
//     compra, sin extenderlo; el stock sigue reservado. El comprador recibe "No pudimos
//     confirmar tu pago" con el motivo y puede subir otro comprobante. El rechazado queda en el
//     historial. Si no paga a tiempo, la reserva vence y se cancela sola)
//   cancelarPedido(id: string, motivo: string): Promise<ResultadoAccionPanel>
//     (solo antes del pago: devuelve el stock y avisa al comprador con el motivo)
//   despacharPedido(id: string, numeroSeguimiento: string, empresa?: EmpresaEnvio): Promise<ResultadoAccionPanel>
//     (pedido pagado con productos físicos → despachado, "En camino" para el comprador. Número
//     obligatorio, hasta 60 caracteres. Sin `empresa` queda la que eligió el cliente (el
//     detalle la trae en `empresaEnvio` para preseleccionarla); con otra, la cambia. El comprador
//     recibe el email de pedido despachado con el número; el número y la empresa se ven en
//     /pedido/<token>. Botón según `acciones.despachar`. Se marca entregado solo a los 15 días
//     del despacho, o antes con marcarEntregado. Las descargas de un pedido mixto siguen igual)
//   marcarEntregado(id: string): Promise<ResultadoAccionPanel>
//     (pedido despachado → entregado; además del automático a los 15 días)
//   marcarPagoRevisado(id: string, nota?: string): Promise<ResultadoAccionPanel>
//     (pago de Mercado Pago marcado para revisar ya resuelto por Noah: le saca la marca y deja
//     la nota en el historial; el estado no cambia. Botón según `acciones.marcarPagoRevisado`)
//
// Todas son solo para admin: sin sesión de admin devuelven Fallo<"no_autorizado"> y no hacen
// nada. Igual, las páginas del panel tienen que llamar a `requerirAdmin()` (de @/infra/sesion)
// para no mostrarse a nadie más. Cada acción queda en el historial con el email del admin.
// Las acciones devuelven el detalle actualizado, para refrescar la pantalla sin otra llamada.
// `acciones` del detalle dice qué botones mostrar.

export type {
  AccionesPedidoPanel,
  ComprobanteRechazadoPanel,
  DetallePedidoPanel,
  EventoPedidoPanel,
  FilaPedidoPanel,
  ItemPedidoPanel,
} from "@/core/pedidos/vista-panel";
export type { CausaCancelacion } from "@/core/pedidos/tipos";
export type { EmailPerdidoPanel, ProductoStockBajo, ResumenPanel } from "@/core/pedidos/panel";

export interface FiltroPedidosPanel {
  /** Sin estado: todos. */
  estado?: EstadoPedido | null;
  /** Solo los marcados para resolver a mano. */
  soloRevision?: boolean;
  /** Número ("NS-0012", "12", "#12"), email o nombre del comprador. */
  busqueda?: string;
  /** Desde 1. */
  pagina?: number;
  /** 20 por defecto, 50 como mucho. */
  porPagina?: number;
}

export interface ListaPedidosPanel {
  /** Los más nuevos primero. */
  pedidos: FilaPedidoPanel[];
  total: number;
  pagina: number;
  paginas: number;
  porPagina: number;
}

type NoAutorizado = Fallo<"no_autorizado">;

export type ResultadoResumenPanel = { ok: true; resumen: ResumenPanel } | NoAutorizado;

export type ResultadoListaPedidos = { ok: true; lista: ListaPedidosPanel } | NoAutorizado;

export type ResultadoPedidoPanel =
  { ok: true; pedido: DetallePedidoPanel } | NoAutorizado | Fallo<"no_existe">;

export type ResultadoComprobantePanel =
  | { ok: true; url: string; duracionSegundos: number }
  | NoAutorizado
  | Fallo<"no_existe" | "sin_comprobante">;

export type ErrorAccionPanel =
  | "no_autorizado"
  | "no_existe"
  /** El pedido no está en un estado que admita la acción (por ejemplo, ya se pagó). */
  | "no_corresponde"
  /** Otro proceso lo cambió mientras tanto: recargar. */
  | "conflicto"
  | "falta_motivo"
  /** Despachar sin número de seguimiento. */
  | "falta_seguimiento"
  /** Despachar con una empresa que no es de EMPRESAS_ENVIO. */
  | "empresa_invalida";

export type ResultadoAccionPanel =
  { ok: true; pedido: DetallePedidoPanel } | Fallo<ErrorAccionPanel>;

// ─────────────────────────────── Panel: catálogo (app/acciones/panel/catalogo.ts) ───────────────────────────────
//
// Productos:
//   listarProductosPanel(filtro?: FiltroProductosPanel): Promise<ResultadoListaProductosPanel>
//     (por el orden de la tienda; sin los del mail club, que tienen su propio panel. Por
//     defecto, publicados y ocultos; los archivados con `estado: "archivados"`)
//   verProductoPanel(id): Promise<ResultadoProductoPanel>
//   crearProductoPanel(datos: DatosProductoPanelEntrada): Promise<ResultadoProductoPanel>
//     (sin slug, se genera del nombre: "Print café" → print-cafe, o print-cafe-2 si está
//     tomado. Queda último en el orden)
//   editarProductoPanel(id, cambios: CambiosProductoPanelEntrada): Promise<ResultadoProductoPanel>
//     (solo lo que se manda cambia. `fisico: null` o `digital: null` quitan ese formato; el
//     digital no se puede quitar si algún archivo ya está en pedidos)
//   publicarProducto(id) / ocultarProducto(id): Promise<ResultadoProductoPanel>
//   archivarProducto(id) / restaurarProducto(id): Promise<ResultadoProductoPanel>
//     (archivar lo oculta y lo saca de la lista; restaurar lo vuelve a la lista, oculto)
//   borrarProducto(id): Promise<ResultadoAccionCatalogo>
//     (solo sin pedidos: con pedidos devuelve "tiene_pedidos" y se ofrece archivar. Borra
//     también sus fotos y archivos. Usar `sePuedeBorrar` del producto para elegir el botón)
//   ordenarProductos(ids: string[]): Promise<ResultadoAccionCatalogo>
//     (todos los ids de la lista por defecto, sin archivados, en el orden nuevo)
//
// Fotos (bucket público, JPG, PNG o WebP de hasta 5 MB, 10 por producto). En tres pasos,
// como el comprobante, para que la foto no pase por Vercel:
//   1. prepararFotoProducto(id): Promise<ResultadoSubidaPanel>
//   2. En el navegador: fetch(urlSubida, { method: "PUT", body: archivo,
//      headers: { "content-type": archivo.type } }). La URL sirve 2 horas y para un solo archivo.
//   3. confirmarFotoProducto(id, ruta, alt?): Promise<ResultadoProductoPanel>
//      (valida el tipo por el contenido, no por la extensión; si no sirve, la borra.
//      La suma al final)
//   ordenarFotos(id, fotoIds: string[]): Promise<ResultadoProductoPanel>
//     (todas las fotos en el orden nuevo: la primera es la portada. Para "elegir portada",
//     mandar esa primero)
//   quitarFoto(id, fotoId): Promise<ResultadoProductoPanel>
//   No se generan tamaños: la tienda las muestra con next/image, que las achica.
//
// Archivos digitales (bucket privado, PNG, JPG, WebP, PDF o ZIP de hasta 50 MB). Mismos tres pasos:
//   1. prepararArchivoDigital(id, nombre): Promise<ResultadoSubidaPanel>
//      (nombre: el del archivo, con extensión, como lo ve el comprador al descargar)
//   2. PUT a urlSubida, igual que la foto.
//   3. confirmarArchivoDigital(id, ruta, nombre): Promise<ResultadoProductoPanel>
//   quitarArchivoDigital(id, archivoId): Promise<ResultadoProductoPanel>
//     (no se puede si ya está en pedidos: ver `sePuedeQuitar`)
//   Pedirlos requiere que el producto tenga formato digital. Sin archivos, ese formato no se vende.
//
// Categorías:
//   listarCategoriasPanel(): Promise<ResultadoCategoriasPanel>   (por orden, con su cantidad de productos)
//   crearCategoriaPanel(datos: { nombre; slug?; visible? }): Promise<ResultadoCategoriaPanel>
//   editarCategoriaPanel(id, cambios: { nombre?; slug?; visible? }): Promise<ResultadoCategoriaPanel>
//     (visible es el interruptor que la muestra u oculta en el menú de la tienda)
//   borrarCategoriaPanel(id): Promise<ResultadoAccionCatalogo>   (solo vacía)
//   ordenarCategorias(ids: string[]): Promise<ResultadoAccionCatalogo>   (todas, en el orden nuevo)
//
// Todas son solo para admin: sin sesión de admin devuelven Fallo<"no_autorizado">. Igual, las
// páginas tienen que llamar a `requerirAdmin()`. Precios en centavos enteros. Cada cambio queda
// registrado con el email del admin (auditoría del catálogo).

export type {
  ArchivoDigitalPanel,
  EstadoProductoPanel,
  FilaProductoPanel,
  FotoPanel,
  ProductoPanel,
} from "@/core/catalogo/panel-vista";
export type { CategoriaAdmin as CategoriaPanel } from "@/core/catalogo/panel-tipos";

export interface FiltroProductosPanel {
  /** Un id: esa categoría. null: los que no tienen categoría. Sin el campo: todas. */
  categoriaId?: string | null;
  /** Busca en el nombre y el slug, sin importar mayúsculas ni acentos. */
  busqueda?: string;
  /** Por defecto, publicados y ocultos (sin archivados). */
  estado?: "publicados" | "ocultos" | "archivados" | "todos";
}

export interface DatosProductoPanelEntrada {
  nombre: string;
  /** Vacío: se genera del nombre. */
  slug?: string;
  descripcion?: string;
  categoriaId?: string | null;
  /** Por defecto true. */
  visible?: boolean;
  /** Aparece en el inicio. Por defecto false. */
  destacado?: boolean;
  fisico?: { precio: Centavos; stock: number } | null;
  digital?: { precio: Centavos } | null;
}

export type CambiosProductoPanelEntrada = Partial<Omit<DatosProductoPanelEntrada, "visible">>;

export type ErrorCatalogoPanel =
  | "no_autorizado"
  | "no_existe"
  | "falta_nombre"
  | "nombre_largo"
  | "descripcion_larga"
  /** Ni físico ni digital. */
  | "sin_formatos"
  | "precio_invalido"
  | "stock_invalido"
  | "slug_invalido"
  | "slug_en_uso"
  | "categoria_inexistente"
  /** Publicar un archivado: primero restaurarlo. */
  | "archivado"
  /** Borrar un producto con pedidos: archivarlo. */
  | "tiene_pedidos"
  /** Quitar un archivo (o el formato digital) que ya está en pedidos. */
  | "archivo_en_pedidos"
  /** Ordenar con una lista que no es la actual completa: recargar. */
  | "lista_invalida"
  | "limite_fotos"
  | "ruta_invalida"
  | "sin_archivo"
  | "tipo_invalido"
  | "muy_grande"
  | "nombre_invalido"
  | "sin_formato_digital"
  | "categoria_con_productos";

export type ResultadoListaProductosPanel =
  { ok: true; productos: FilaProductoPanel[] } | NoAutorizado;

export type ResultadoProductoPanel =
  { ok: true; producto: ProductoPanel } | Fallo<ErrorCatalogoPanel>;

export type ResultadoAccionCatalogo = { ok: true } | Fallo<ErrorCatalogoPanel>;

export type ResultadoSubidaPanel =
  | {
      ok: true;
      /** Se manda tal cual al confirmar. */
      ruta: string;
      /** PUT del archivo, directo a Storage. */
      urlSubida: string;
      limites: { tiposPermitidos: readonly string[]; tamanioMaximoBytes: number };
    }
  | Fallo<ErrorCatalogoPanel>;

export type ResultadoCategoriasPanel = { ok: true; categorias: CategoriaPanel[] } | NoAutorizado;

export type ResultadoCategoriaPanel =
  { ok: true; categoria: CategoriaPanel } | Fallo<ErrorCatalogoPanel>;

// ─────────────────────────────── Panel: configuración (app/acciones/panel/configuracion.ts) ───────────────────────────────
//
//   verConfiguracionPanel(): Promise<ResultadoVerConfiguracion>
//     (la configuración y quiénes son admin, con `sosVos` en la cuenta de la sesión. Los roles
//     solo se muestran: se asignan con `npm run admin:asignar`)
//   guardarConfiguracionPanel(cambios: CambiosConfiguracionEntrada): Promise<ResultadoGuardarConfiguracion>
//     (cambia solo los campos que se mandan; si el resultado no es válido no guarda nada.
//     Datos para transferencias: alias, CBU y titular van los tres o ninguno; sin ellos la
//     tienda no ofrece transferencia. El CBU (o CVU) se valida con sus dígitos verificadores;
//     se aceptan espacios o guiones, que se sacan. Banco es opcional. Un aviso encendido
//     necesita su dato: email o teléfono. Devuelve la configuración guardada)
//
// Solo para admin: sin sesión de admin devuelven Fallo<"no_autorizado">. Cada cambio queda
// registrado con el email del admin; el CBU, solo con los últimos 4 dígitos. Los interruptores
// de avisos se guardan para la tarea de avisos a Noah, que todavía no manda nada.

export type { Configuracion } from "@/core/configuracion/tipos";
export type { VistaConfiguracion } from "@/core/configuracion/casos-de-uso";
export { CONFIGURACION } from "@/core/configuracion/reglas";

export type CambiosConfiguracionEntrada = Partial<Configuracion>;

export type ErrorConfiguracionPanel =
  | "no_autorizado"
  /** Alias, CBU y titular: los tres o ninguno. */
  | "datos_bancarios_incompletos"
  | "alias_invalido"
  | "cbu_invalido"
  | "titular_invalido"
  | "banco_invalido"
  | "umbral_invalido"
  | "dia_corte_invalido"
  | "email_invalido"
  | "telefono_invalido"
  /** Aviso por WhatsApp encendido sin teléfono. */
  | "falta_telefono_avisos";

export type ResultadoVerConfiguracion = ({ ok: true } & VistaConfiguracion) | NoAutorizado;

/** El campo del formulario que hay que marcar con el mensaje. */
export type CampoConfiguracion = keyof Configuracion;

export type FalloConfiguracion = Fallo<ErrorConfiguracionPanel> & { campo?: CampoConfiguracion };

export type ResultadoGuardarConfiguracion =
  { ok: true; configuracion: Configuracion } | FalloConfiguracion;

// ─────────────────────────────── Panel: zonas de envío (app/acciones/panel/zonas.ts) ───────────────────────────────
//
//   listarZonas(): Promise<ResultadoListaZonas>
//     (todas, activas y pausadas, en orden; y `provinciasSinZona`: las provincias que no tienen
//     ninguna zona activa, para el aviso de la maqueta)
//   crearZona(datos: DatosZonaEntrada): Promise<ResultadoZonaPanel>   (queda última)
//   editarZona(id, cambios: Partial<DatosZonaEntrada>): Promise<ResultadoZonaPanel>
//     (cambia solo lo que se manda)
//   activarZona(id) / pausarZona(id): Promise<ResultadoZonaPanel>
//     (pausada no cotiza: sus provincias no pueden comprar con envío)
//   borrarZona(id): Promise<ResultadoAccionZona>
//     (solo si ningún pedido la usó; si no, "tiene_pedidos" y se ofrece pausar)
//   ordenarZonas(ids: string[]): Promise<ResultadoAccionZona>   (todas, en el orden nuevo)
//
// Reglas:
// - Provincias: las 24 de PROVINCIAS (se aceptan sin tildes o con nombres comunes como "CABA";
//   vuelven con el nombre oficial). Una provincia puede estar en dos zonas: gana la de más arriba.
// - Códigos postales: sueltos ("4000", o el CPA "T4000ABC") o rangos ("4000-4199"). Vuelven
//   normalizados. El código gana sobre la provincia. Un mismo código (o rangos que se
//   pisan) no puede estar en dos zonas activas: "codigo_en_otra_zona" trae `conflicto`.
// - Al menos una provincia o un código.
// - Tarifas: una por empresa que envía a la zona (al menos una, sin repetir empresa). Precio en
//   centavos, de 0 para arriba (0 = gratis), y plazo de texto libre (hasta 60). Una empresa sin
//   tarifa no se ofrece en esa zona. Al editar, `tarifas` reemplaza la lista entera. Los
//   errores de una tarifa traen `empresa` para marcar la fila.
// Solo para admin. Cada cambio queda registrado con el email del admin.

export type { ZonaEnvio as ZonaPanel } from "@/core/envios/tipos";

export interface DatosZonaEntrada {
  nombre: string;
  provincias: string[];
  codigosPostales: string[];
  /** Al menos una; vuelven en el orden de EMPRESAS_ENVIO. */
  tarifas: TarifaEnvio[];
  /** Por defecto true al crear. */
  activa?: boolean;
}

export type ErrorZonaPanel =
  | "no_autorizado"
  | "no_existe"
  | "falta_nombre"
  | "nombre_largo"
  | "precio_invalido"
  | "plazo_largo"
  /** Ninguna tarifa: la zona tiene que tener al menos una empresa. */
  | "sin_tarifas"
  /** Una empresa desconocida o repetida en `tarifas`. */
  | "empresa_invalida"
  | "provincia_invalida"
  | "codigo_invalido"
  /** Ni provincias ni códigos postales. */
  | "sin_cobertura"
  /** Un código o rango ya está en otra zona activa: ver `conflicto`. */
  | "codigo_en_otra_zona"
  /** Borrar una zona que usó algún pedido: pausarla. */
  | "tiene_pedidos"
  | "lista_invalida";

export type FalloZona = Fallo<ErrorZonaPanel> & {
  /** Solo en "codigo_en_otra_zona": el código o rango de esta zona y la zona con la que choca. */
  conflicto?: { codigo: string; zona: string };
  /** En "precio_invalido", "plazo_largo" y "empresa_invalida": la tarifa con el problema. */
  empresa?: EmpresaEnvio;
};

export type ResultadoListaZonas =
  { ok: true; zonas: ZonaPanel[]; provinciasSinZona: string[] } | NoAutorizado;

export type ResultadoZonaPanel = { ok: true; zona: ZonaPanel } | FalloZona;

export type ResultadoAccionZona = { ok: true } | FalloZona;

// ─────────────────────────────── Panel: mail club (app/acciones/panel/mail-club.ts) ───────────────────────────────
//
//   listarEdiciones(): Promise<ResultadoListaEdiciones>   (de la más nueva a la más vieja)
//   verEdicion(id): Promise<ResultadoEdicionPanel>
//   crearEdicion(datos: DatosEdicionEntrada): Promise<ResultadoEdicionPanel>
//     (oculta salvo `publicada: true`; nombre "Mail club de enero 2027" y slug
//     "mail-club-2027-01" salen del mes. Una por mes, y no de un mes que ya cerró)
//   editarEdicion(id, cambios: Partial<DatosEdicionEntrada>): Promise<ResultadoEdicionPanel>
//     (solo lo que se manda, `publicada` incluido. El mes se cambia solo sin pedidos; con
//     pedidos tampoco se saca un formato. Una edición cerrada no se edita)
//   publicarEdicion(id) / despublicarEdicion(id): Promise<ResultadoEdicionPanel>
//
// Banner, en tres pasos como las fotos de productos (JPG, PNG o WebP de hasta 5 MB):
//   1. prepararBannerMailClub(): Promise<ResultadoBannerMailClub>   → { ruta, urlSubida, url }
//   2. En el navegador: fetch(urlSubida, { method: "PUT", body: archivo,
//      headers: { "content-type": archivo.type } }). `url` sirve para la vista previa.
//   3. `rutaBanner: ruta` en crearEdicion o editarEdicion: se valida al guardar (por el
//      contenido) y reemplaza al anterior, que se borra. Sin `rutaBanner`, queda como estaba.
//
// Archivo digital de la edición, en tres pasos como el de los productos (PNG, JPG, WebP, PDF o
// ZIP de hasta 50 MB, al bucket privado). La edición tiene que tener precio digital:
//   1. prepararArchivoMailClub(id, nombre): Promise<ResultadoArchivoMailClub>   → { ruta, urlSubida }
//   2. En el navegador: fetch(urlSubida, { method: "PUT", body: archivo,
//      headers: { "content-type": archivo.type } }).
//   3. confirmarArchivoMailClub(id, ruta, nombre): Promise<ResultadoEdicionPanel>
//      (lo valida por el contenido; confirmar dos veces la misma ruta no lo duplica)
//   quitarArchivoMailClub(id, archivoId): Promise<ResultadoEdicionPanel>
//      (si ya está en un pedido, error archivo_en_pedidos; si no, se borra también del bucket)
// La edición trae `archivos` (id, nombre, tamanioBytes, enPedidos) y `archivosDigitales`.
// Sacarle el precio digital (sin pedidos) borra sus archivos.
//
// Reglas (corte: ConfigTienda.diaCorteMailClub, 20 por defecto):
// - La carta de un mes se vende desde el día después del corte del mes anterior hasta el corte
//   (`periodo`, fechas AAAA-MM-DD). Ej.: enero 2027, del 21/12 al 20/01.
// - Pueden estar publicadas varias a la vez: se vende solo la que le toca por fecha.
// - `estado`, ya calculado: "a_la_venta" (se puede comprar hoy), "publicada" (lista, abre el
//   `periodo.desde`), "oculta" (sin publicar) o "cerrada" (ya pasó su corte).
// - `vendidas`: unidades en pedidos pagos.
// - Precios en centavos; null = no se vende en ese formato (al menos uno). El papel no tiene
//   límite de stock. El digital se vende solo con al menos un archivo cargado.
// - Cada cambio que sale bien renueva el banner de la portada (catalogo.portadaMailClub()).
// - Los errores traen `campo` para marcar el dato del formulario.
// Solo para admin. Cada cambio queda registrado con el email del admin.

export type { CampoEdicion, EdicionPanel, EstadoEdicion } from "@/core/catalogo/panel-mail-club";

export interface DatosEdicionEntrada {
  /** AAAA-MM. */
  mes: string;
  /** Vacía si es sorpresa. */
  tematica: string;
  textoBanner: string;
  precioPapel: Centavos | null;
  precioDigital: Centavos | null;
  /** Al crear, por defecto false. */
  publicada?: boolean;
  /** Ruta de un banner recién subido (prepararBannerMailClub). */
  rutaBanner?: string;
}

export type ErrorEdicionPanel =
  | "no_autorizado"
  | "no_existe"
  | "mes_invalido"
  /** Ya hay una edición para ese mes. */
  | "mes_repetido"
  /** Crear o mover una edición a un mes que ya cerró. */
  | "mes_cerrado"
  /** Publicar o editar una edición cerrada. */
  | "edicion_cerrada"
  | "tematica_larga"
  | "texto_banner_largo"
  | "precio_invalido"
  /** Sin precio en papel ni digital. */
  | "sin_formatos"
  /** Cambiar el mes o sacar un formato de una edición con pedidos. */
  | "tiene_pedidos"
  /** El banner no es JPG, PNG o WebP de hasta 5 MB, o no llegó. */
  | "banner_invalido"
  /** Subir un archivo a una edición sin precio digital. */
  | "sin_formato_digital"
  | "nombre_invalido"
  /** La ruta no es de prepararArchivoMailClub para esa edición. */
  | "ruta_invalida"
  /** El archivo no llegó al bucket. */
  | "sin_archivo"
  | "tipo_invalido"
  | "muy_grande"
  /** Quitar un archivo que ya está en un pedido. */
  | "archivo_en_pedidos";

export type FalloEdicionPanel = Fallo<ErrorEdicionPanel> & { campo?: CampoEdicion };

export type ResultadoListaEdiciones = { ok: true; ediciones: EdicionPanel[] } | NoAutorizado;

export type ResultadoEdicionPanel = { ok: true; edicion: EdicionPanel } | FalloEdicionPanel;

export type ResultadoArchivoMailClub =
  | {
      ok: true;
      ruta: string;
      urlSubida: string;
      limites: { tiposPermitidos: readonly string[]; tamanioMaximoBytes: number };
    }
  | FalloEdicionPanel;

export type ResultadoBannerMailClub =
  | {
      ok: true;
      ruta: string;
      urlSubida: string;
      /** URL pública, para la vista previa una vez subido. */
      url: string;
      limites: { tiposPermitidos: readonly string[]; tamanioMaximoBytes: number };
    }
  | FalloEdicionPanel;

// ─────────────────────────────── Newsletter (app/acciones/newsletter.ts) ───────────────────────────────
//
// Alta con doble confirmación y baja con un clic. Nada pide sesión.
//   suscribirNewsletter(datos | FormData): Promise<ResultadoSuscribirNewsletter>
//     (sirve directo como `action` de un <form> con campos email, nombre (opcional) y origen
//     (hidden: "portada", "checkout", "cuenta" o "mail_club"; por defecto "portada"). Responde
//     ok exista o no el email: mostrar "Te mandamos un email para confirmar". El link dura
//     48 horas y lleva a /newsletter/confirmar/<token>. Límite: 3 por hora por email y 10 por IP)
//   revisarLinkNewsletter(token): Promise<ResultadoLinkNewsletter>
//     (la página /newsletter/confirmar/[token] lo llama al abrirse: dice si el link sirve SIN
//     gastarlo, para mostrar el botón "Confirmar" o el aviso de link vencido)
//   confirmarNewsletter(token): Promise<ResultadoLinkNewsletter>
//     (desde el botón "Confirmar": confirma el alta, una sola vez)
//   verBajaNewsletter(token): Promise<ResultadoVerBajaNewsletter>
//     (la página /newsletter/baja/[token] lo llama al abrirse: email enmascarado ("a**@gmail.com")
//     y estado, para mostrar "¿Darte de baja?" o "Ya estás dado de baja". No da de baja)
//   darDeBajaNewsletter(token): Promise<ResultadoBajaNewsletter>
//     (desde el botón de la página de baja. Repetirla no falla)
// Cada email del newsletter lleva el link a /newsletter/baja/<token> en el pie y las cabeceras
// List-Unsubscribe y List-Unsubscribe-Post: Gmail y Yahoo muestran "Desuscribirse" y dan de baja
// con un POST a /api/newsletter/baja?token=<token>, sin pasar por la página.
// Se guarda el consentimiento: origen y fecha del alta.

export type { OrigenSuscripcion } from "@/core/newsletter/suscripciones";

export interface DatosSuscripcionNewsletter {
  email: string;
  nombre?: string | null;
  /** Por defecto "portada". */
  origen?: OrigenSuscripcion;
}

export type ResultadoSuscribirNewsletter =
  { ok: true } | Fallo<"email_invalido" | "origen_invalido" | "demasiados_intentos">;

export type ResultadoLinkNewsletter = { ok: true } | Fallo<"token_invalido">;

export type ResultadoVerBajaNewsletter =
  | {
      ok: true;
      /** Enmascarado, p. ej. "a**@gmail.com". */
      email: string;
      estado: "pendiente" | "confirmado" | "baja";
    }
  | Fallo<"token_invalido">;

export type ResultadoBajaNewsletter = { ok: true } | Fallo<"token_invalido">;

// ─────────────────────────────── Arrepentimiento (app/acciones/arrepentimiento.ts) ───────────────────────────────
//
// Botón de arrepentimiento (Res. 424/2020). No pide sesión.
//   solicitarArrepentimiento(datos: DatosArrepentimiento): Promise<ResultadoArrepentimiento>
//     (guarda la solicitud y devuelve el código del trámite, p. ej. "ARR-7K3M9QX2", para
//     mostrarlo en pantalla. No la rechaza aunque el pedido no coincida o hayan pasado los 10
//     días: eso lo evalúa Noah. Después de responder le manda el código por email al comprador y
//     un aviso a Noah; si alguno falla, lo reintenta el cron. Límite: 5 por hora por IP. Por
//     email, pasadas 3 en el día la solicitud se guarda igual y responde igual, con su código,
//     pero sin emails individuales: Noah la recibe en el resumen diario)
// Máximos: número de pedido 20, email 254, nombre 120, motivo 1000 (opcional).

export interface DatosArrepentimiento {
  /** Como figura en el email del pedido: "NS-0012" (también "ns12" o "12"). */
  numeroPedido: string;
  /** El email con que se hizo la compra. */
  email: string;
  nombre: string;
  /** Opcional. */
  motivo?: string | null;
}

export type CampoArrepentimiento = "numeroPedido" | "email" | "nombre" | "motivo";

export type ResultadoArrepentimiento =
  | {
      ok: true;
      /** Código del trámite, el mismo que le llega por email. */
      codigo: string;
    }
  | (Fallo<"datos_invalidos"> & {
      /** El campo del formulario que hay que marcar con el mensaje. */
      campo: CampoArrepentimiento;
    })
  | Fallo<"demasiados_intentos">;

// ─────────────────────────────── Panel: arrepentimientos (app/acciones/panel/arrepentimientos.ts) ───────────────────────────────
//
// Las solicitudes del botón de arrepentimiento (solo admin).
//   listarArrepentimientos(filtro?: FiltroArrepentimientosPanel): Promise<ResultadoListaArrepentimientos>
//     (más nuevas primero, 20 por página (hasta 50). Cada fila trae si coincide con un pedido y,
//     si coincide, los días desde la compra y la entrega hasta la solicitud, y `dentroDelPlazo`:
//     si llegó dentro de los 10 días corridos desde la entrega, o desde la compra si no figura
//     entregado. Coincidir o no, y el plazo, son datos para Noah: ninguna solicitud se rechaza sola.
//     `limitada: true` = llegó pasado el tope de 3 por día desde ese email: es válida, pero el
//     comprador no recibió el código por email (hay que responderle a mano); Noah la recibió en
//     el resumen diario y no en un aviso individual)
//   verArrepentimiento(id): Promise<ResultadoArrepentimientoPanel>
//     (lo mismo que la fila, más `historial`: cada cambio con quién y cuándo)
//   cambiarEstadoArrepentimiento(id, estado, nota): Promise<ResultadoArrepentimientoPanel>
//     (estado: "pendiente" | "en_curso" | "resuelta" | "rechazada". La nota es interna, hasta
//     2000 caracteres; vacía la borra. Se puede guardar solo la nota con el mismo estado. Cada
//     llamada deja un evento en el historial y devuelve la solicitud actualizada)

export type {
  DetalleArrepentimientoPanel,
  EstadoArrepentimiento,
  EventoArrepentimiento,
  FilaArrepentimientoPanel,
  PaginaArrepentimientos,
} from "@/core/arrepentimiento/panel";

export interface FiltroArrepentimientosPanel {
  estado?: EstadoArrepentimiento | null;
  pagina?: number;
  porPagina?: number;
}

export type ResultadoListaArrepentimientos =
  { ok: true; lista: PaginaArrepentimientos } | Fallo<"no_autorizado">;

export type ErrorArrepentimientoPanel =
  "no_autorizado" | "no_existe" | "estado_invalido" | "nota_invalida";

export type ResultadoArrepentimientoPanel =
  { ok: true; solicitud: DetalleArrepentimientoPanel } | Fallo<ErrorArrepentimientoPanel>;

// ─────────────────────────────── Panel: datos legales (app/acciones/panel/datos-legales.ts) ───────────────────────────────
//
//   verDatosLegalesPanel(): Promise<ResultadoVerDatosLegales>
//     (los 14 datos editables, `preliminar`, `actualizadaEn` y `editadoPor` (email). Sin nada
//     guardado devuelve los valores por defecto. `datos.actualizadas` es la fecha del último
//     guardado en palabras ("17 de diciembre de 2026"), o null; no se edita)
//   guardarDatosLegalesPanel(entrada: EntradaDatosLegales): Promise<ResultadoGuardarDatosLegales>
//     (entrada: { datos: { campo: texto | null, ... }, preliminar: boolean }. Un campo que no
//     se manda queda como estaba; vacío o solo espacios pasa a null, y la página muestra su
//     marcador. Largo máximo por campo en DATOS_LEGALES.largoMaximo. CUIT con guiones y dígito
//     verificador; email de contacto con formato común. Los campos de una línea (razón social,
//     CUIT, localidad, email, plazo de cambio) no admiten saltos de línea. Si algo no es válido
//     no guarda nada y devuelve `campo`. Al guardar, las páginas legales se actualizan solas y la
//     fecha de "Última actualización" pasa a ser la de hoy. Sin cambios, `sinCambios: true` y
//     no mueve la fecha)
//
// Solo para admin: sin sesión de admin devuelven Fallo<"no_autorizado">. Cada guardado queda en
// la auditoría de la configuración con el email del admin y qué campos cambiaron (sin valores).
// Los textos se muestran siempre como texto (React los escapa); el email va como link mailto
// armado con hrefMailto.

export type {
  CampoLegal,
  DatosLegales,
  DatosLegalesEditables,
  EntradaDatosLegales,
  VistaDatosLegales,
} from "@/core/legales/datos-legales";
export {
  CAMPOS_LEGALES,
  DATOS_LEGALES,
  NOMBRES_CAMPOS_LEGALES,
} from "@/core/legales/datos-legales";

export type ErrorDatosLegalesPanel =
  "no_autorizado" | "muy_largo" | "cuit_invalido" | "email_invalido" | "dato_invalido";

export type ResultadoVerDatosLegales = ({ ok: true } & VistaDatosLegales) | NoAutorizado;

export type FalloDatosLegales = Fallo<ErrorDatosLegalesPanel> & {
  campo?: CampoLegal | "preliminar";
};

export type ResultadoGuardarDatosLegales =
  ({ ok: true; sinCambios?: boolean } & VistaDatosLegales) | FalloDatosLegales;
