import {
  verificarDisponibilidad,
  type DependenciasCatalogo,
  type ItemSolicitado,
  type ProblemaDisponibilidad,
} from "../catalogo/casos-de-uso";
import { multiplicar, sumar } from "../compartido/dinero";
import { MENSAJE_SIN_ENVIO } from "../envios/casos-de-uso";
import type { CotizadorEnvio } from "../envios/puertos";
import type { TipoEmailPedido } from "../emails/tipos";
import type { Reloj } from "../puertos/reloj";
import { estaPago, puedeTransicionar } from "./estados";
import type { CambiosPedido, GeneradorTokens, RepositorioPedidos } from "./puertos";
import { COMPROBANTE, PLAZOS } from "./reglas";
import type {
  Comprador,
  Direccion,
  EstadoPedido,
  MedioPago,
  MovimientoStock,
  NuevoPedido,
  Pedido,
} from "./tipos";

export interface DependenciasPedidos {
  repositorio: RepositorioPedidos;
  reloj: Reloj;
  catalogo: DependenciasCatalogo;
  cotizador: CotizadorEnvio;
  tokens: GeneradorTokens;
  /**
   * Se llama cuando un pedido pasa a estar pago (registra sus descargas). Si falla, el pago queda
   * registrado igual: las descargas se vuelven a intentar al ver el pedido.
   */
  alPagar?: (pedido: Pedido) => Promise<void>;
  /**
   * Email al comprador después de un cambio ya guardado (ver core/emails: `avisarPedido`). Nunca
   * se espera que falle; si tira, se ignora: el email no puede revertir ni frenar el pedido.
   */
  avisar?: (pedido: Pedido, tipo: TipoEmailPedido) => Promise<void>;
}

export type ErrorPedido =
  | "no_existe"
  | "transicion_invalida"
  | "conflicto"
  | "vencido"
  | "comprobante_invalido"
  | "falta_seguimiento";

export type ResultadoPedido =
  { ok: true; pedido: Pedido; sinCambios?: boolean } | { ok: false; error: ErrorPedido };

// ─────────────────────────────── Helpers ───────────────────────────────

const tieneFisicos = (items: readonly { formato: string }[]) =>
  items.some((i) => i.formato === "fisico");

/** Unidades físicas del pedido: lo que se reserva al crear y se devuelve al cancelar. */
function stockFisico(pedido: Pick<Pedido, "items">): MovimientoStock[] {
  return pedido.items
    .filter((i) => i.formato === "fisico")
    .map((i) => ({ productoId: i.productoId, cantidad: i.cantidad }));
}

/** Al pagarse: los pedidos solo digitales quedan entregados en el acto. */
function cambiosAlPagar(pedido: Pedido, ahora: Date): CambiosPedido {
  const soloDigital = !tieneFisicos(pedido.items);
  return {
    estado: soloDigital ? "entregado" : "pagado",
    pagadoEn: ahora,
    entregadoEn: soloDigital ? ahora : null,
    venceEn: null,
  };
}

async function avisar(deps: DependenciasPedidos, pedido: Pedido, tipo: TipoEmailPedido) {
  await deps.avisar?.(pedido, tipo).catch(() => {});
}

/** Si la operación cambió el pedido, manda el email de ese cambio. */
async function avisarSiCambio(
  deps: DependenciasPedidos,
  r: ResultadoPedido,
  tipo: TipoEmailPedido,
): Promise<ResultadoPedido> {
  if (r.ok && !r.sinCambios) await avisar(deps, r.pedido, tipo);
  return r;
}

/** Después de registrar un pago: si el pedido quedó pago, registra descargas y avisa. */
async function despuesDePagar(
  deps: DependenciasPedidos,
  r: ResultadoPedido,
): Promise<ResultadoPedido> {
  if (!r.ok || r.sinCambios || !estaPago(r.pedido.estado)) return r;
  if (deps.alPagar) await deps.alPagar(r.pedido).catch(() => {});
  await avisar(deps, r.pedido, "pago_confirmado");
  return r;
}

async function transicionar(
  deps: DependenciasPedidos,
  pedido: Pedido,
  hacia: EstadoPedido,
  cambios: CambiosPedido,
  stock?: { reservar?: MovimientoStock[]; devolver?: MovimientoStock[] },
): Promise<ResultadoPedido> {
  if (!puedeTransicionar(pedido.estado, hacia)) return { ok: false, error: "transicion_invalida" };
  const r = await deps.repositorio.actualizar(pedido.id, pedido.estado, cambios, stock);
  return r.ok ? { ok: true, pedido: r.pedido } : { ok: false, error: "conflicto" };
}

async function conPedido(
  deps: DependenciasPedidos,
  id: string,
  accion: (pedido: Pedido) => Promise<ResultadoPedido>,
): Promise<ResultadoPedido> {
  const pedido = await deps.repositorio.obtenerPorId(id);
  return pedido ? accion(pedido) : { ok: false, error: "no_existe" };
}

function cancelacion(pedido: Pedido, ahora: Date, motivo: string) {
  return {
    cambios: { estado: "cancelado", canceladoEn: ahora, motivoCancelacion: motivo, venceEn: null },
    stock: { devolver: stockFisico(pedido) },
  } as const;
}

// ─────────────────────────────── Creación ───────────────────────────────

export interface DatosPedido {
  usuarioId: string | null;
  comprador: Comprador;
  /** Obligatoria si hay ítems físicos; se ignora si son todos digitales. */
  direccion: Direccion | null;
  items: ItemSolicitado[];
  medioPago: MedioPago;
}

export type ResultadoCreacion =
  | { ok: true; pedido: Pedido }
  | { ok: false; error: "comprador_invalido" | "falta_direccion" }
  | { ok: false; error: "sin_envio"; mensaje: string }
  | { ok: false; error: "items_no_disponibles"; problemas: ProblemaDisponibilidad[] }
  | { ok: false; error: "sin_stock"; productoIds: string[] };

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function direccionCompleta(d: Direccion | null): d is Direccion {
  return !!d && [d.calle, d.ciudad, d.provincia, d.codigoPostal].every((v) => v.trim() !== "");
}

/**
 * Crea un pedido en pendiente_pago y reserva (descuenta) el stock físico.
 * Vence a los 30 minutos con Mercado Pago y a las 48 horas con transferencia.
 */
export async function crearPedido(
  deps: DependenciasPedidos,
  datos: DatosPedido,
): Promise<ResultadoCreacion> {
  const comprador: Comprador = {
    email: datos.comprador.email.trim().toLowerCase(),
    nombre: datos.comprador.nombre.trim(),
    telefono: datos.comprador.telefono?.trim() || null,
  };
  if (!EMAIL_VALIDO.test(comprador.email) || !comprador.nombre) {
    return { ok: false, error: "comprador_invalido" };
  }

  const disponibilidad = await verificarDisponibilidad(deps.catalogo, datos.items);
  if (!disponibilidad.ok) {
    return { ok: false, error: "items_no_disponibles", problemas: disponibilidad.problemas };
  }

  const items = disponibilidad.lineas.map((l) => ({
    productoId: l.producto.id,
    nombreProducto: l.producto.nombre,
    formato: l.formato,
    cantidad: l.cantidad,
    precioUnitario: l.precioUnitario,
  }));

  let direccion: Direccion | null = null;
  let costoEnvio = 0;
  let zonaEnvioId: string | null = null;
  if (tieneFisicos(items)) {
    if (!direccionCompleta(datos.direccion)) return { ok: false, error: "falta_direccion" };
    direccion = datos.direccion;
    const cotizacion = await deps.cotizador.cotizar({
      provincia: direccion.provincia,
      codigoPostal: direccion.codigoPostal,
    });
    if (!cotizacion) return { ok: false, error: "sin_envio", mensaje: MENSAJE_SIN_ENVIO };
    costoEnvio = cotizacion.costo;
    zonaEnvioId = cotizacion.zonaEnvioId;
  }

  const ahora = deps.reloj.ahora();
  const subtotal = sumar(items.map((i) => multiplicar(i.precioUnitario, i.cantidad)));
  const plazo =
    datos.medioPago === "mercadopago" ? PLAZOS.reservaMercadoPagoMs : PLAZOS.reservaTransferenciaMs;

  const nuevo: NuevoPedido = {
    usuarioId: datos.usuarioId,
    comprador,
    direccion,
    items,
    subtotal,
    costoEnvio,
    total: subtotal + costoEnvio,
    zonaEnvioId,
    medioPago: datos.medioPago,
    estado: "pendiente_pago",
    venceEn: new Date(ahora.getTime() + plazo),
    tokenSeguimiento: deps.tokens.token(),
    creadoEn: ahora,
  };

  const r = await deps.repositorio.crear(nuevo, stockFisico(nuevo));
  if (r.ok) {
    await avisar(deps, r.pedido, "pedido_recibido");
    return { ok: true, pedido: r.pedido };
  }
  if (r.motivo === "sin_stock")
    return { ok: false, error: "sin_stock", productoIds: r.productoIds };
  throw new Error("El repositorio devolvió un conflicto al crear un pedido.");
}

// ─────────────────────────────── Pagos ───────────────────────────────

/**
 * Pago aprobado por Mercado Pago (webhook). Idempotente.
 * Si el pedido ya se había cancelado (por vencimiento), se reactiva si hay stock;
 * si no hay, queda cancelado y marcado para que la dueña lo resuelva.
 */
export async function registrarPagoAprobado(
  deps: DependenciasPedidos,
  pedidoId: string,
  pagoId: string,
): Promise<ResultadoPedido> {
  const r = await conPedido(deps, pedidoId, async (pedido) => {
    if (pedido.medioPago !== "mercadopago") return { ok: false, error: "transicion_invalida" };
    if (estaPago(pedido.estado)) return { ok: true, pedido, sinCambios: true };
    if (pedido.estado === "cancelado" && pedido.requiereRevision) {
      return { ok: true, pedido, sinCambios: true };
    }

    const ahora = deps.reloj.ahora();
    const cambios: CambiosPedido = { ...cambiosAlPagar(pedido, ahora), mercadoPagoPago: pagoId };

    if (pedido.estado !== "cancelado") return transicionar(deps, pedido, "pagado", cambios);

    const reactivado = await deps.repositorio.actualizar(
      pedido.id,
      "cancelado",
      { ...cambios, canceladoEn: null, motivoCancelacion: null },
      { reservar: stockFisico(pedido) },
    );
    if (reactivado.ok) return { ok: true, pedido: reactivado.pedido };
    if (reactivado.motivo === "conflicto") return { ok: false, error: "conflicto" };

    const marcado = await deps.repositorio.actualizar(pedido.id, "cancelado", {
      requiereRevision: true,
      mercadoPagoPago: pagoId,
    });
    return marcado.ok ? { ok: true, pedido: marcado.pedido } : { ok: false, error: "conflicto" };
  });
  return despuesDePagar(deps, r);
}

export interface Comprobante {
  /** Ruta del archivo ya subido al bucket privado. */
  ruta: string;
  tipoMime: string;
  tamanioBytes: number;
}

export function comprobanteValido(c: Pick<Comprobante, "tipoMime" | "tamanioBytes">): boolean {
  return (
    (COMPROBANTE.tiposPermitidos as readonly string[]).includes(c.tipoMime) &&
    c.tamanioBytes > 0 &&
    c.tamanioBytes <= COMPROBANTE.tamanioMaximoBytes
  );
}

/**
 * El cliente sube el comprobante de transferencia desde el link del pedido (por token).
 * Pasa a en_revision y deja de vencer: espera a que la dueña confirme o rechace.
 */
export async function subirComprobante(
  deps: DependenciasPedidos,
  tokenSeguimiento: string,
  comprobante: Comprobante,
): Promise<ResultadoPedido> {
  const pedido = await deps.repositorio.obtenerPorToken(tokenSeguimiento);
  if (!pedido) return { ok: false, error: "no_existe" };
  if (pedido.medioPago !== "transferencia" || pedido.estado !== "pendiente_pago") {
    return { ok: false, error: "transicion_invalida" };
  }
  if (!comprobanteValido(comprobante)) return { ok: false, error: "comprobante_invalido" };
  const ahora = deps.reloj.ahora();
  if (pedido.venceEn && pedido.venceEn < ahora) return { ok: false, error: "vencido" };
  const r = await transicionar(deps, pedido, "en_revision", {
    estado: "en_revision",
    comprobanteRuta: comprobante.ruta,
    comprobanteSubidoEn: ahora,
    venceEn: null,
  });
  return avisarSiCambio(deps, r, "comprobante_recibido");
}

export async function confirmarTransferencia(
  deps: DependenciasPedidos,
  pedidoId: string,
): Promise<ResultadoPedido> {
  const r = await conPedido(deps, pedidoId, async (pedido) => {
    if (pedido.estado !== "en_revision") return { ok: false, error: "transicion_invalida" };
    return transicionar(deps, pedido, "pagado", cambiosAlPagar(pedido, deps.reloj.ahora()));
  });
  return despuesDePagar(deps, r);
}

export async function rechazarTransferencia(
  deps: DependenciasPedidos,
  pedidoId: string,
  motivo: string,
): Promise<ResultadoPedido> {
  return conPedido(deps, pedidoId, async (pedido) => {
    if (pedido.estado !== "en_revision") return { ok: false, error: "transicion_invalida" };
    const { cambios, stock } = cancelacion(pedido, deps.reloj.ahora(), motivo);
    return transicionar(deps, pedido, "cancelado", cambios, stock);
  });
}

// ─────────────────────────────── Panel ───────────────────────────────

/** Cancelación a mano de un pedido que todavía no se pagó. Devuelve el stock. */
export async function cancelarPedido(
  deps: DependenciasPedidos,
  pedidoId: string,
  motivo: string,
): Promise<ResultadoPedido> {
  return conPedido(deps, pedidoId, async (pedido) => {
    if (pedido.estado === "cancelado") return { ok: false, error: "transicion_invalida" };
    const { cambios, stock } = cancelacion(pedido, deps.reloj.ahora(), motivo);
    return transicionar(deps, pedido, "cancelado", cambios, stock);
  });
}

export async function despacharPedido(
  deps: DependenciasPedidos,
  pedidoId: string,
  numeroSeguimiento: string,
): Promise<ResultadoPedido> {
  const seguimiento = numeroSeguimiento.trim();
  if (!seguimiento) return { ok: false, error: "falta_seguimiento" };
  const r = await conPedido(deps, pedidoId, async (pedido) =>
    transicionar(deps, pedido, "despachado", {
      estado: "despachado",
      numeroSeguimiento: seguimiento,
      despachadoEn: deps.reloj.ahora(),
    }),
  );
  return avisarSiCambio(deps, r, "pedido_despachado");
}

export async function marcarEntregado(
  deps: DependenciasPedidos,
  pedidoId: string,
): Promise<ResultadoPedido> {
  return conPedido(deps, pedidoId, async (pedido) => {
    if (pedido.estado !== "despachado") return { ok: false, error: "transicion_invalida" };
    return transicionar(deps, pedido, "entregado", {
      estado: "entregado",
      entregadoEn: deps.reloj.ahora(),
    });
  });
}

// ─────────────────────────────── Tareas programadas ───────────────────────────────

/** Cancela los pedidos pendientes de pago vencidos y devuelve su stock. */
export async function vencerReservas(deps: DependenciasPedidos): Promise<{ cancelados: number }> {
  const ahora = deps.reloj.ahora();
  let cancelados = 0;
  for (const pedido of await deps.repositorio.listarVencidos(ahora)) {
    const { cambios, stock } = cancelacion(pedido, ahora, "vencido");
    const r = await deps.repositorio.actualizar(pedido.id, "pendiente_pago", cambios, stock);
    if (r.ok) {
      cancelados += 1;
      await avisar(deps, r.pedido, "pedido_cancelado");
    }
  }
  return { cancelados };
}

/** Transferencias sin comprobante con más de 24 horas que todavía no recibieron recordatorio. */
export async function pedidosParaRecordatorio(deps: DependenciasPedidos): Promise<Pedido[]> {
  const limite = new Date(deps.reloj.ahora().getTime() - PLAZOS.recordatorioTransferenciaMs);
  return deps.repositorio.listarParaRecordatorio(limite);
}

/**
 * Recordatorio a las transferencias sin comprobante con más de 24 horas. Se puede correr las
 * veces que haga falta: cada pedido se reclama antes de avisar, así nunca se pide dos veces. El
 * envío y sus reintentos quedan a cargo de la cola de emails (core/emails).
 */
export async function enviarRecordatoriosTransferencia(
  deps: DependenciasPedidos,
): Promise<{ avisados: number }> {
  const ahora = deps.reloj.ahora();
  let avisados = 0;
  for (const pedido of await pedidosParaRecordatorio(deps)) {
    if (!(await deps.repositorio.reclamarRecordatorio(pedido.id, ahora))) continue;
    await avisar(deps, pedido, "recordatorio_transferencia");
    avisados += 1;
  }
  return { avisados };
}

/** Los pedidos despachados hace más de 15 días se marcan entregados. */
export async function entregarDespachadosAntiguos(
  deps: DependenciasPedidos,
): Promise<{ entregados: number }> {
  const ahora = deps.reloj.ahora();
  const limite = new Date(ahora.getTime() - PLAZOS.entregaAutomaticaMs);
  let entregados = 0;
  for (const pedido of await deps.repositorio.listarDespachadosAntesDe(limite)) {
    const r = await deps.repositorio.actualizar(pedido.id, "despachado", {
      estado: "entregado",
      entregadoEn: ahora,
    });
    if (r.ok) entregados += 1;
  }
  return { entregados };
}
