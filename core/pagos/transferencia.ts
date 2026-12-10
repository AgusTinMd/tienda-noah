import {
  subirComprobante,
  type DependenciasPedidos,
  type ErrorPedido,
  type ResultadoPedido,
} from "../pedidos/casos-de-uso";
import { COMPROBANTE } from "../pedidos/reglas";
import type { EstadoPedido, Pedido } from "../pedidos/tipos";
import type { Centavos } from "../compartido/dinero";
import type { AlmacenComprobantes, ConfiguracionTransferencia } from "./puertos";
import { BYTES_PARA_DETECTAR, tipoPorContenido } from "./tipo-archivo";

/**
 * Pago por transferencia con comprobante obligatorio (diseño, sección 7.2).
 *
 * Subida en dos pasos, porque una función de Vercel no acepta cuerpos de más de 4,5 MB:
 * 1. `prepararComprobante`: el servidor da una URL firmada para subir a una ruta nueva de la
 *    carpeta del pedido. El navegador sube el archivo directo al bucket privado.
 * 2. `confirmarComprobante`: el servidor lee el archivo subido, valida tamaño y tipo por
 *    contenido y recién ahí pasa el pedido a en_revision. Si algo falla, lo borra.
 * Solo hace falta el token de seguimiento del pedido (el link), no una cuenta.
 */
export interface DependenciasTransferencia {
  pedidos: DependenciasPedidos;
  configuracion: ConfiguracionTransferencia;
  almacen: AlmacenComprobantes;
}

/** Cuánto dura el link para que Noah vea un comprobante desde el panel. */
export const DURACION_LINK_COMPROBANTE_S = 5 * 60;

/** Carpeta del bucket privado donde van los comprobantes. */
export const CARPETA_COMPROBANTES = "comprobantes";

export interface DatosTransferencia {
  numero: number;
  estado: EstadoPedido;
  total: Centavos;
  /** Hasta cuándo se guarda la reserva (48 h); null si ya no vence (en revisión, pagado...). */
  venceEn: Date | null;
  alias: string;
  cbu: string;
  titular: string;
  /** Banco o billetera de la cuenta; null si la tienda no lo cargó. */
  banco: string | null;
  comprobanteSubido: boolean;
  /** Límites del archivo, para avisar antes de subir. */
  comprobante: typeof COMPROBANTE;
}

export type ResultadoTransferencia =
  | { ok: true; transferencia: DatosTransferencia }
  | { ok: false; error: "no_existe" | "transicion_invalida" | "sin_datos_bancarios" };

export type ResultadoPreparacion =
  | { ok: true; ruta: string; urlSubida: string; comprobante: typeof COMPROBANTE }
  | { ok: false; error: "no_existe" | "transicion_invalida" | "vencido" };

export type ResultadoComprobante =
  | Extract<ResultadoPedido, { ok: true }>
  | { ok: false; error: ErrorPedido | "ruta_invalida" | "sin_archivo" };

export type ResultadoLinkComprobante =
  { ok: true; url: string } | { ok: false; error: "no_existe" | "sin_comprobante" };

const esperaComprobante = (p: Pedido) =>
  p.medioPago === "transferencia" && p.estado === "pendiente_pago";

const vencido = (p: Pedido, ahora: Date) => !!p.venceEn && p.venceEn < ahora;

const carpetaDelPedido = (pedidoId: string) => `${CARPETA_COMPROBANTES}/${pedidoId}/`;

/** Ruta generada por prepararComprobante para ese pedido: sin subcarpetas ni "..". */
function rutaDelPedido(ruta: string, pedidoId: string): boolean {
  const carpeta = carpetaDelPedido(pedidoId);
  return ruta.startsWith(carpeta) && /^[A-Za-z0-9_-]+$/.test(ruta.slice(carpeta.length));
}

/** Datos para la pantalla de transferencia del link del pedido. */
export async function verTransferencia(
  deps: DependenciasTransferencia,
  tokenSeguimiento: string,
): Promise<ResultadoTransferencia> {
  const pedido = await deps.pedidos.repositorio.obtenerPorToken(tokenSeguimiento);
  if (!pedido) return { ok: false, error: "no_existe" };
  if (pedido.medioPago !== "transferencia") return { ok: false, error: "transicion_invalida" };
  const banco = await deps.configuracion.datosBancarios();
  const alias = banco.alias.trim();
  const cbu = banco.cbu.trim();
  const titular = banco.titular.trim();
  if (!alias || !cbu || !titular) return { ok: false, error: "sin_datos_bancarios" };
  return {
    ok: true,
    transferencia: {
      numero: pedido.numero,
      estado: pedido.estado,
      total: pedido.total,
      venceEn: pedido.venceEn,
      alias,
      cbu,
      titular,
      banco: banco.banco?.trim() || null,
      comprobanteSubido: pedido.comprobanteRuta !== null,
      comprobante: COMPROBANTE,
    },
  };
}

/** Paso 1: URL firmada para que el navegador suba el comprobante al bucket privado. */
export async function prepararComprobante(
  deps: DependenciasTransferencia,
  tokenSeguimiento: string,
): Promise<ResultadoPreparacion> {
  const pedido = await deps.pedidos.repositorio.obtenerPorToken(tokenSeguimiento);
  if (!pedido) return { ok: false, error: "no_existe" };
  if (!esperaComprobante(pedido)) return { ok: false, error: "transicion_invalida" };
  const ahora = deps.pedidos.reloj.ahora();
  if (vencido(pedido, ahora)) return { ok: false, error: "vencido" };
  const ruta = `${carpetaDelPedido(pedido.id)}${ahora.getTime()}-${deps.pedidos.tokens.token()}`;
  const urlSubida = await deps.almacen.urlDeSubida(ruta);
  return { ok: true, ruta, urlSubida, comprobante: COMPROBANTE };
}

/** Paso 2: valida el archivo subido y pasa el pedido a en_revision. Si no sirve, lo borra. */
export async function confirmarComprobante(
  deps: DependenciasTransferencia,
  tokenSeguimiento: string,
  ruta: string,
): Promise<ResultadoComprobante> {
  const pedido = await deps.pedidos.repositorio.obtenerPorToken(tokenSeguimiento);
  if (!pedido) return { ok: false, error: "no_existe" };
  if (!rutaDelPedido(ruta, pedido.id)) return { ok: false, error: "ruta_invalida" };
  // Doble confirmación del mismo archivo (doble clic, reintento): ya está.
  if (pedido.comprobanteRuta === ruta) return { ok: true, pedido, sinCambios: true };

  const archivo = await deps.almacen.leerInicio(ruta, BYTES_PARA_DETECTAR);
  if (!archivo) return { ok: false, error: "sin_archivo" };

  const descartar = async (error: ResultadoComprobante & { ok: false }) => {
    await deps.almacen.borrar(ruta);
    return error;
  };
  const tipoMime = tipoPorContenido(archivo.inicio);
  if (!tipoMime) return descartar({ ok: false, error: "comprobante_invalido" });

  const r = await subirComprobante(deps.pedidos, tokenSeguimiento, {
    ruta,
    tipoMime,
    tamanioBytes: archivo.tamanioBytes,
  });
  return r.ok ? r : descartar(r);
}

/**
 * Link firmado y corto para ver el comprobante de un pedido (panel de Noah). Con
 * `comprobanteId` (el id del evento del rechazo, en `comprobantesRechazados` del detalle) firma
 * ese comprobante rechazado en lugar del actual.
 */
export async function linkComprobante(
  deps: DependenciasTransferencia,
  pedidoId: string,
  comprobanteId?: string,
): Promise<ResultadoLinkComprobante> {
  const pedido = await deps.pedidos.repositorio.obtenerPorId(pedidoId);
  if (!pedido) return { ok: false, error: "no_existe" };
  const ruta = comprobanteId
    ? ((await deps.pedidos.repositorio.historial(pedidoId)).find((e) => e.id === comprobanteId)
        ?.comprobanteRuta ?? null)
    : pedido.comprobanteRuta;
  if (!ruta) return { ok: false, error: "sin_comprobante" };
  const url = await deps.almacen.urlDeLectura(ruta, DURACION_LINK_COMPROBANTE_S);
  return { ok: true, url };
}
