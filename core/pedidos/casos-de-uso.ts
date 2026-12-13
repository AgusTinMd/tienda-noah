import {
  verificarDisponibilidad,
  type DependenciasCatalogo,
  type ItemSolicitado,
  type ProblemaDisponibilidad,
} from "../catalogo/casos-de-uso";
import { multiplicar, sumar } from "../compartido/dinero";
import { MENSAJE_SIN_ENVIO, opcionElegida } from "../envios/casos-de-uso";
import { NOMBRES_EMPRESA_ENVIO, type EmpresaEnvio } from "../envios/tipos";
import type { CotizadorEnvio } from "../envios/puertos";
import type { TipoAviso, TipoEmailPedido } from "../emails/tipos";
import type { Reloj } from "../puertos/reloj";
import { estaPago, puedeTransicionar } from "./estados";
import type {
  CambiosPedido,
  CanalAvisos,
  GeneradorTokens,
  Registro,
  RepositorioPedidos,
} from "./puertos";
import { empresaDelPedido } from "./seguimiento";
import { COMPROBANTE, PLAZOS } from "./reglas";
import {
  COMPRADOR,
  MERCADO_PAGO,
  SISTEMA,
  type Actor,
  type CausaCancelacion,
  type Comprador,
  type Direccion,
  type EstadoPedido,
  type MedioPago,
  type MovimientoStock,
  type NuevoPedido,
  type Pedido,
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
  /**
   * Aviso a Noah (la dueña) por los canales que haya: hoy, email (ver core/emails:
   * `avisarNoahPorEmail`). Igual que `avisar`: si falla, se ignora.
   */
  avisarNoah?: CanalAvisos["avisar"];
}

export type ErrorPedido =
  | "no_existe"
  | "transicion_invalida"
  | "conflicto"
  | "vencido"
  | "comprobante_invalido"
  | "falta_seguimiento"
  /** Rechazar o cancelar desde el panel pide un motivo. */
  | "falta_motivo";

export type ResultadoPedido =
  | {
      ok: true;
      pedido: Pedido;
      sinCambios?: boolean;
      /** Mercado Pago: otro pago aprobado de un pedido que ya estaba pagado (cobro doble). */
      pagoDuplicado?: boolean;
    }
  | { ok: false; error: ErrorPedido };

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

/** Aviso a Noah. Nunca tira: un aviso no puede frenar ni revertir el pedido. */
export async function avisarNoah(deps: DependenciasPedidos, pedido: Pedido, tipo: TipoAviso) {
  try {
    await deps.avisarNoah?.(pedido, tipo);
  } catch {
    // Se ignora.
  }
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
  if (!r.ok || r.sinCambios) return r;
  if (!estaPago(r.pedido.estado)) {
    // Pago tardío sin stock: quedó para que Noah lo resuelva.
    if (r.pedido.requiereRevision) await avisarNoah(deps, r.pedido, "aviso_pago_revisar");
    return r;
  }
  if (deps.alPagar) await deps.alPagar(r.pedido).catch(() => {});
  await avisar(deps, r.pedido, "pago_confirmado");
  await avisarNoah(deps, r.pedido, "aviso_pedido_pagado");
  return r;
}

/** Evento del historial: quién hizo el cambio, cuándo y con qué detalle. */
const registro = (
  deps: DependenciasPedidos,
  actor: Actor,
  detalle: string | null = null,
): Registro => ({ actor, en: deps.reloj.ahora(), detalle });

async function transicionar(
  deps: DependenciasPedidos,
  pedido: Pedido,
  hacia: EstadoPedido,
  cambios: CambiosPedido,
  quien: Registro,
  stock?: { reservar?: MovimientoStock[]; devolver?: MovimientoStock[] },
): Promise<ResultadoPedido> {
  if (!puedeTransicionar(pedido.estado, hacia)) return { ok: false, error: "transicion_invalida" };
  const r = await deps.repositorio.actualizar(pedido.id, pedido.estado, cambios, stock, quien);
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

function cancelacion(pedido: Pedido, ahora: Date, causa: CausaCancelacion, motivo: string) {
  return {
    cambios: {
      estado: "cancelado",
      canceladoEn: ahora,
      motivoCancelacion: motivo,
      causaCancelacion: causa,
      venceEn: null,
    },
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
  /** Empresa elegida entre las opciones de la cotización. Obligatoria si hay ítems físicos. */
  empresaEnvio?: EmpresaEnvio | null;
  medioPago: MedioPago;
}

export type ResultadoCreacion =
  | { ok: true; pedido: Pedido }
  | {
      ok: false;
      error:
        | "comprador_invalido"
        | "falta_direccion"
        | "falta_empresa_envio"
        | "empresa_envio_no_disponible";
    }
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
  let empresaEnvio: EmpresaEnvio | null = null;
  if (tieneFisicos(items)) {
    if (!direccionCompleta(datos.direccion)) return { ok: false, error: "falta_direccion" };
    if (!datos.empresaEnvio) return { ok: false, error: "falta_empresa_envio" };
    direccion = datos.direccion;
    const cotizacion = await deps.cotizador.cotizar({
      provincia: direccion.provincia,
      codigoPostal: direccion.codigoPostal,
    });
    if (!cotizacion) return { ok: false, error: "sin_envio", mensaje: MENSAJE_SIN_ENVIO };
    // El precio sale de la cotización del servidor, nunca de lo que mande el navegador.
    const opcion = opcionElegida(cotizacion, datos.empresaEnvio);
    if (!opcion) return { ok: false, error: "empresa_envio_no_disponible" };
    costoEnvio = opcion.costo;
    zonaEnvioId = cotizacion.zonaEnvioId;
    empresaEnvio = opcion.empresa;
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
    empresaEnvio,
    medioPago: datos.medioPago,
    estado: "pendiente_pago",
    venceEn: new Date(ahora.getTime() + plazo),
    tokenSeguimiento: deps.tokens.token(),
    creadoEn: ahora,
  };

  const r = await deps.repositorio.crear(nuevo, stockFisico(nuevo), registro(deps, COMPRADOR));
  if (r.ok) {
    await avisar(deps, r.pedido, "pedido_recibido");
    // Si la reserva dejó algún producto en el umbral de stock bajo (lo decide el canal).
    await avisarNoah(deps, r.pedido, "aviso_stock_bajo");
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
    if (estaPago(pedido.estado)) return otroPagoConElPedidoPago(deps, pedido, pagoId);
    // Pago tardío sin stock: ya se marcó (o Noah ya lo revisó). El mismo pago repetido no cambia nada.
    if (
      pedido.estado === "cancelado" &&
      (pedido.requiereRevision || pedido.mercadoPagoPago === pagoId)
    ) {
      return { ok: true, pedido, sinCambios: true };
    }

    const ahora = deps.reloj.ahora();
    const cambios: CambiosPedido = { ...cambiosAlPagar(pedido, ahora), mercadoPagoPago: pagoId };

    const quien = registro(deps, MERCADO_PAGO);
    if (pedido.estado !== "cancelado") return transicionar(deps, pedido, "pagado", cambios, quien);

    const reactivado = await deps.repositorio.actualizar(
      pedido.id,
      "cancelado",
      { ...cambios, canceladoEn: null, motivoCancelacion: null, causaCancelacion: null },
      { reservar: stockFisico(pedido) },
      quien,
    );
    if (reactivado.ok) return { ok: true, pedido: reactivado.pedido };
    if (reactivado.motivo === "conflicto") return { ok: false, error: "conflicto" };

    const marcado = await deps.repositorio.actualizar(pedido.id, "cancelado", {
      requiereRevision: true,
      mercadoPagoPago: pagoId,
    });
    return marcado.ok ? { ok: true, pedido: marcado.pedido } : { ok: false, error: "conflicto" };
  });
  if (r.ok && r.pagoDuplicado) {
    await avisarNoah(deps, r.pedido, "aviso_pago_revisar");
    return r;
  }
  return despuesDePagar(deps, r);
}

/** El id del pago aparece como palabra suelta en el detalle de algún evento del historial. */
async function pagoEnHistorial(deps: DependenciasPedidos, pedidoId: string, pagoId: string) {
  const eventos = await deps.repositorio.historial(pedidoId);
  return eventos.some((e) => e.detalle?.split(/[^\w-]+/).includes(pagoId));
}

/**
 * Un pago aprobado de un pedido que ya estaba pagado. Si es el mismo pago (o uno que ya se
 * registró), no cambia nada. Si es otro, es un cobro de más: se guarda su id sin cambiar el
 * estado, con un evento que nombra los dos pagos, y queda para que Noah lo devuelva. El aviso
 * sale una vez por pago (su ronda sale del id).
 */
async function otroPagoConElPedidoPago(
  deps: DependenciasPedidos,
  pedido: Pedido,
  pagoId: string,
): Promise<ResultadoPedido> {
  const anterior = pedido.mercadoPagoPago;
  if (!anterior || anterior === pagoId || (await pagoEnHistorial(deps, pedido.id, pagoId))) {
    return { ok: true, pedido, sinCambios: true };
  }
  const r = await deps.repositorio.actualizar(
    pedido.id,
    pedido.estado,
    { requiereRevision: true, mercadoPagoPago: pagoId },
    {},
    registro(
      deps,
      MERCADO_PAGO,
      `Otro pago aprobado (${pagoId}) con el pedido ya pagado (pago ${anterior}): revisá si hay que devolverlo.`,
    ),
  );
  return r.ok
    ? { ok: true, pedido: r.pedido, pagoDuplicado: true }
    : { ok: false, error: "conflicto" };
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
  const r = await transicionar(
    deps,
    pedido,
    "en_revision",
    {
      estado: "en_revision",
      comprobanteRuta: comprobante.ruta,
      comprobanteSubidoEn: ahora,
      venceEn: null,
    },
    registro(deps, COMPRADOR),
  );
  if (r.ok && !r.sinCambios) await avisarNoah(deps, r.pedido, "aviso_comprobante");
  return avisarSiCambio(deps, r, "comprobante_recibido");
}

/** Noah confirma que llegó la transferencia: pasa a pagado, como un pago de Mercado Pago. */
export async function confirmarTransferencia(
  deps: DependenciasPedidos,
  pedidoId: string,
  actor: Actor,
): Promise<ResultadoPedido> {
  const r = await conPedido(deps, pedidoId, async (pedido) => {
    if (pedido.estado !== "en_revision") return { ok: false, error: "transicion_invalida" };
    const cambios = cambiosAlPagar(pedido, deps.reloj.ahora());
    return transicionar(deps, pedido, "pagado", cambios, registro(deps, actor));
  });
  return despuesDePagar(deps, r);
}

/** Cancela con un motivo, devuelve el stock físico y avisa al comprador. */
async function cancelarConMotivo(
  deps: DependenciasPedidos,
  pedido: Pedido,
  causa: CausaCancelacion,
  motivo: string,
  actor: Actor,
): Promise<ResultadoPedido> {
  const texto = motivo.trim();
  if (!texto) return { ok: false, error: "falta_motivo" };
  const { cambios, stock } = cancelacion(pedido, deps.reloj.ahora(), causa, texto);
  const r = await transicionar(
    deps,
    pedido,
    "cancelado",
    cambios,
    registro(deps, actor, texto),
    stock,
  );
  return avisarSiCambio(deps, r, "pedido_cancelado");
}

/**
 * Noah rechaza el comprobante (con un motivo, que le llega al comprador por email). El pedido
 * vuelve a pendiente de pago con el vencimiento original de 48 h desde la compra, sin
 * extenderlo: el stock sigue reservado y el comprador puede subir otro comprobante. Si no
 * paga a tiempo, el cron lo cancela como a cualquier reserva vencida. El comprobante rechazado
 * queda guardado en el historial.
 */
export async function rechazarTransferencia(
  deps: DependenciasPedidos,
  pedidoId: string,
  motivo: string,
  actor: Actor,
): Promise<ResultadoPedido> {
  const texto = motivo.trim();
  if (!texto) return { ok: false, error: "falta_motivo" };
  const r = await conPedido(deps, pedidoId, async (pedido) => {
    if (pedido.estado !== "en_revision") return { ok: false, error: "transicion_invalida" };
    return transicionar(
      deps,
      pedido,
      "pendiente_pago",
      {
        estado: "pendiente_pago",
        venceEn: new Date(pedido.creadoEn.getTime() + PLAZOS.reservaTransferenciaMs),
        comprobanteRuta: null,
        comprobanteSubidoEn: null,
        motivoRechazo: texto,
        rechazosComprobante: pedido.rechazosComprobante + 1,
      },
      { ...registro(deps, actor, texto), comprobanteRuta: pedido.comprobanteRuta },
    );
  });
  return avisarSiCambio(deps, r, "pago_no_confirmado");
}

// ─────────────────────────────── Panel ───────────────────────────────

/** Cancelación a mano de un pedido que todavía no se pagó. Devuelve el stock y avisa. */
export async function cancelarPedido(
  deps: DependenciasPedidos,
  pedidoId: string,
  motivo: string,
  actor: Actor,
): Promise<ResultadoPedido> {
  return conPedido(deps, pedidoId, async (pedido) => {
    if (!puedeTransicionar(pedido.estado, "cancelado")) {
      return { ok: false, error: "transicion_invalida" };
    }
    return cancelarConMotivo(deps, pedido, "panel", motivo, actor);
  });
}

/**
 * Pedido pagado con productos físicos → despachado, con el número de seguimiento. Sin `empresa`
 * queda la que eligió el cliente (Andreani en pedidos viejos); con otra, la cambia. Manda el
 * email "en camino". Las descargas de un pedido mixto ya se
 * registraron al pagarse: no cambian. El entregado automático cuenta desde acá (`despachadoEn`).
 */
export async function despacharPedido(
  deps: DependenciasPedidos,
  pedidoId: string,
  numeroSeguimiento: string,
  actor: Actor,
  empresa: EmpresaEnvio | null = null,
): Promise<ResultadoPedido> {
  const seguimiento = numeroSeguimiento.trim();
  if (!seguimiento) return { ok: false, error: "falta_seguimiento" };
  const r = await conPedido(deps, pedidoId, async (pedido) => {
    const empresaEnvio = empresa ?? empresaDelPedido(pedido);
    if (!empresaEnvio) return { ok: false, error: "transicion_invalida" };
    return transicionar(
      deps,
      pedido,
      "despachado",
      {
        estado: "despachado",
        numeroSeguimiento: seguimiento,
        empresaEnvio,
        despachadoEn: deps.reloj.ahora(),
      },
      registro(deps, actor, `${NOMBRES_EMPRESA_ENVIO[empresaEnvio]}: ${seguimiento}`),
    );
  });
  return avisarSiCambio(deps, r, "pedido_despachado");
}

export async function marcarEntregado(
  deps: DependenciasPedidos,
  pedidoId: string,
  actor: Actor,
): Promise<ResultadoPedido> {
  return conPedido(deps, pedidoId, async (pedido) => {
    if (pedido.estado !== "despachado") return { ok: false, error: "transicion_invalida" };
    return transicionar(
      deps,
      pedido,
      "entregado",
      { estado: "entregado", entregadoEn: deps.reloj.ahora() },
      registro(deps, actor),
    );
  });
}

/**
 * Noah ya resolvió un pago de Mercado Pago marcado para revisar (monto distinto, o pago tardío
 * sobre un pedido cancelado sin stock): le saca la marca. No cambia el estado; queda un evento
 * en el historial con la nota (opcional). Si el mismo pago vuelve a notificarse, no se marca de
 * nuevo (ver `registrarPagoAprobado` y `procesarNotificacionPago`).
 */
export async function marcarPagoRevisado(
  deps: DependenciasPedidos,
  pedidoId: string,
  nota: string,
  actor: Actor,
): Promise<ResultadoPedido> {
  return conPedido(deps, pedidoId, async (pedido) => {
    if (!pedido.requiereRevision) return { ok: false, error: "transicion_invalida" };
    const r = await deps.repositorio.actualizar(
      pedido.id,
      pedido.estado,
      { requiereRevision: false },
      {},
      registro(deps, actor, nota.trim() || null),
    );
    return r.ok ? { ok: true, pedido: r.pedido } : { ok: false, error: "conflicto" };
  });
}

// ─────────────────────────────── Tareas programadas ───────────────────────────────

/** Cancela los pedidos pendientes de pago vencidos y devuelve su stock. */
export async function vencerReservas(deps: DependenciasPedidos): Promise<{ cancelados: number }> {
  const ahora = deps.reloj.ahora();
  let cancelados = 0;
  for (const pedido of await deps.repositorio.listarVencidos(ahora)) {
    const { cambios, stock } = cancelacion(pedido, ahora, "vencimiento", "vencido");
    const r = await deps.repositorio.actualizar(
      pedido.id,
      "pendiente_pago",
      cambios,
      stock,
      registro(deps, SISTEMA, "vencido"),
    );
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
    const r = await deps.repositorio.actualizar(
      pedido.id,
      "despachado",
      { estado: "entregado", entregadoEn: ahora },
      undefined,
      registro(deps, SISTEMA),
    );
    if (r.ok) entregados += 1;
  }
  return { entregados };
}
