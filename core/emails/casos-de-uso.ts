import { multiplicar } from "../compartido/dinero";
import type { ConfiguracionTransferencia } from "../pagos/puertos";
import { numeroLegible } from "../pedidos/numero";
import type { RepositorioPedidos } from "../pedidos/puertos";
import type { Pedido } from "../pedidos/tipos";
import type { Reloj } from "../puertos/reloj";
import type { ColaEmails, EnviadorEmails } from "./puertos";
import {
  cruzaronElUmbral,
  EMAILS,
  emailCorresponde,
  enStockBajo,
  limitesDeReintento,
  rondaDelEmail,
  type StockProducto,
} from "./reglas";
import {
  esAviso,
  type ClaveEmail,
  type DatosAviso,
  type DatosEmailPedido,
  type EmailEnCola,
  type PlantillasAvisos,
  type PlantillasEmailPedido,
  type TipoAviso,
  type TipoEmailPedido,
} from "./tipos";
import { NOMBRES_EMPRESA_ENVIO } from "../envios/tipos";
import { empresaDelPedido, urlSeguimiento } from "../pedidos/seguimiento";

function nombreEmpresa(pedido: Pedido): string | null {
  const empresa = empresaDelPedido(pedido);
  return empresa ? NOMBRES_EMPRESA_ENVIO[empresa] : null;
}

/** Lo que hace falta para los avisos a Noah por email. Sin esto, los avisos no se mandan. */
export interface DependenciasAvisosEmail {
  /** ConfigTienda.emailAvisos; vacío si no está cargado (no se avisa). */
  destinatario(): Promise<string>;
  umbralStockBajo(): Promise<number>;
  /** Stock actual del formato físico de esos productos. */
  stock(productoIds: readonly string[]): Promise<StockProducto[]>;
  plantillas: PlantillasAvisos;
  /** Link al pedido en el panel. */
  linkPanel(pedidoId: string): string;
}

export interface DependenciasEmails {
  cola: ColaEmails;
  enviador: EnviadorEmails;
  plantillas: PlantillasEmailPedido;
  pedidos: Pick<RepositorioPedidos, "obtenerPorId">;
  transferencia: ConfiguracionTransferencia;
  reloj: Reloj;
  tienda: { nombre: string; prefijoPedido: string; linkPedido(token: string): string };
  avisos?: DependenciasAvisosEmail;
}

type Resultado = "enviado" | "fallido" | "descartado" | "ocupado";

const mensaje = (error: unknown) => (error instanceof Error ? error.message : String(error));

async function datosDelEmail(
  deps: DependenciasEmails,
  pedido: Pedido,
  tipo: TipoEmailPedido,
): Promise<DatosEmailPedido> {
  const transferenciaPendiente =
    pedido.medioPago === "transferencia" &&
    pedido.estado === "pendiente_pago" &&
    (tipo === "pedido_recibido" ||
      tipo === "recordatorio_transferencia" ||
      tipo === "pago_no_confirmado");
  return {
    tienda: deps.tienda.nombre,
    numero: numeroLegible(deps.tienda.prefijoPedido, pedido.numero),
    nombre: pedido.comprador.nombre,
    linkPedido: deps.tienda.linkPedido(pedido.tokenSeguimiento),
    medioPago: pedido.medioPago,
    items: pedido.items.map((i) => ({
      nombre: i.nombreProducto,
      formato: i.formato,
      cantidad: i.cantidad,
      subtotal: multiplicar(i.precioUnitario, i.cantidad),
    })),
    subtotal: pedido.subtotal,
    costoEnvio: pedido.costoEnvio,
    total: pedido.total,
    venceEn: pedido.estado === "pendiente_pago" ? pedido.venceEn : null,
    transferencia: transferenciaPendiente ? await deps.transferencia.datosBancarios() : null,
    tieneDigitales: pedido.items.some((i) => i.formato === "digital"),
    tieneFisicos: pedido.items.some((i) => i.formato === "fisico"),
    numeroSeguimiento: pedido.numeroSeguimiento,
    empresaEnvio: nombreEmpresa(pedido),
    urlSeguimiento: urlSeguimiento(empresaDelPedido(pedido), pedido.numeroSeguimiento),
    cancelacion:
      pedido.estado === "cancelado" && pedido.causaCancelacion
        ? {
            causa: pedido.causaCancelacion,
            motivo: pedido.causaCancelacion === "vencimiento" ? null : pedido.motivoCancelacion,
          }
        : null,
    motivoRechazo: tipo === "pago_no_confirmado" ? pedido.motivoRechazo : null,
  };
}

/**
 * Manda un email de la cola si nadie más lo está mandando. Lee el pedido de la base (salvo que
 * se lo pasen recién guardado) y lo descarta si ya no corresponde.
 */
async function mandarEncolado(
  deps: DependenciasEmails,
  clave: ClaveEmail,
  recienGuardado?: Pedido,
): Promise<Resultado> {
  const { pedidoId, tipo, ronda } = clave;
  const ahora = deps.reloj.ahora();
  const email = await deps.cola.reclamar(clave, ahora, limitesDeReintento(ahora));
  if (!email) return "ocupado";

  try {
    const pedido = recienGuardado ?? (await deps.pedidos.obtenerPorId(pedidoId));
    if (!pedido) {
      await deps.cola.descartar(email.id, "el pedido no existe");
      return "descartado";
    }
    if (esAviso(tipo)) return await mandarAviso(deps, email, tipo, pedido);
    if (ronda !== rondaDelEmail(tipo, pedido)) {
      await deps.cola.descartar(email.id, "es de un comprobante anterior");
      return "descartado";
    }
    if (!emailCorresponde(tipo, pedido)) {
      await deps.cola.descartar(email.id, `no corresponde con el pedido en ${pedido.estado}`);
      return "descartado";
    }
    const contenido = deps.plantillas[tipo](await datosDelEmail(deps, pedido, tipo));
    const r = await deps.enviador.enviar({
      para: pedido.comprador.email,
      ...contenido,
      claveIdempotencia: `pedido-${pedido.id}-${tipo}${ronda ? `-${ronda}` : ""}`,
    });
    if (r.ok) {
      await deps.cola.marcarEnviado(email.id, deps.reloj.ahora());
      return "enviado";
    }
    await fallo(deps, email, r.error, r.definitivo);
    return "fallido";
  } catch (error) {
    await fallo(deps, email, mensaje(error), false);
    return "fallido";
  }
}

const productosDe = (pedido: Pedido) => [...new Set(pedido.items.map((i) => i.productoId))];

/** Manda un aviso a Noah ya reclamado. */
async function mandarAviso(
  deps: DependenciasEmails,
  email: EmailEnCola,
  tipo: TipoAviso,
  pedido: Pedido,
): Promise<Resultado> {
  const avisos = deps.avisos;
  const para = avisos ? (await avisos.destinatario()).trim() : "";
  if (!avisos || !para) {
    await deps.cola.descartar(email.id, "no hay email de avisos cargado");
    return "descartado";
  }
  if (email.ronda !== rondaDelEmail(tipo, pedido) || !emailCorresponde(tipo, pedido)) {
    await deps.cola.descartar(email.id, `no corresponde con el pedido en ${pedido.estado}`);
    return "descartado";
  }
  let stockBajo: DatosAviso["stockBajo"] = [];
  if (tipo === "aviso_stock_bajo") {
    const umbral = await avisos.umbralStockBajo();
    stockBajo = enStockBajo(pedido.items, await avisos.stock(productosDe(pedido)), umbral);
    if (stockBajo.length === 0) {
      await deps.cola.descartar(email.id, "ya no hay productos con stock bajo");
      return "descartado";
    }
  }
  const datos: DatosAviso = {
    tienda: deps.tienda.nombre,
    numero: numeroLegible(deps.tienda.prefijoPedido, pedido.numero),
    linkPanel: avisos.linkPanel(pedido.id),
    comprador: pedido.comprador.nombre,
    total: pedido.total,
    medioPago: pedido.medioPago,
    items: pedido.items.map((i) => ({
      nombre: i.nombreProducto,
      formato: i.formato,
      cantidad: i.cantidad,
    })),
    stockBajo,
  };
  const r = await deps.enviador.enviar({
    para,
    ...avisos.plantillas[tipo](datos),
    claveIdempotencia: `aviso-${pedido.id}-${tipo}${email.ronda ? `-${email.ronda}` : ""}`,
  });
  if (r.ok) {
    await deps.cola.marcarEnviado(email.id, deps.reloj.ahora());
    return "enviado";
  }
  await fallo(deps, email, r.error, r.definitivo);
  return "fallido";
}

async function fallo(
  deps: DependenciasEmails,
  email: { id: string; intentos: number },
  error: string,
  definitivo: boolean,
) {
  const ultimo = email.intentos + 1 >= EMAILS.maxIntentos;
  await deps.cola.marcarFallido(email.id, error.slice(0, 500), definitivo || ultimo);
}

/**
 * Encola el email del pedido y lo intenta mandar en el momento. Nunca tira errores ni demora el
 * cambio de estado que lo originó (ya está guardado): si falla, queda pendiente para el cron.
 * Si ese email ya se encoló antes (por ejemplo, el webhook llegó dos veces), no hace nada.
 */
export async function avisarPedido(
  deps: DependenciasEmails,
  pedido: Pedido,
  tipo: TipoEmailPedido,
): Promise<void> {
  try {
    const clave = { pedidoId: pedido.id, tipo, ronda: rondaDelEmail(tipo, pedido) };
    await deps.cola.encolar(clave, deps.reloj.ahora());
    await mandarEncolado(deps, clave, pedido);
  } catch {
    // Se reintenta desde el cron (si llegó a encolarse).
  }
}

/**
 * Tarea del cron: reintenta los emails pendientes a los que ya les toca (EMAILS.esperasMs). Se
 * puede correr seguido: lo que todavía espera no se toca.
 */
export async function reintentarEmails(
  deps: DependenciasEmails,
): Promise<{ enviados: number; fallidos: number; descartados: number }> {
  const limites = limitesDeReintento(deps.reloj.ahora());
  const cuenta = { enviados: 0, fallidos: 0, descartados: 0 };
  for (const clave of await deps.cola.pendientes(limites, EMAILS.porCorrida)) {
    const r = await mandarEncolado(deps, clave);
    if (r === "enviado") cuenta.enviados += 1;
    if (r === "fallido") cuenta.fallidos += 1;
    if (r === "descartado") cuenta.descartados += 1;
  }
  return cuenta;
}

/**
 * Aviso a Noah por email (canal de avisos). Si no hay email de avisos cargado no hace nada. El
 * de stock bajo sale solo si este pedido hizo cruzar el umbral. Como avisarPedido: encola, lo
 * intenta mandar y nunca tira errores; un aviso no sale dos veces.
 */
export async function avisarNoahPorEmail(
  deps: DependenciasEmails,
  pedido: Pedido,
  tipo: TipoAviso,
): Promise<void> {
  try {
    const avisos = deps.avisos;
    if (!avisos || !(await avisos.destinatario()).trim()) return;
    if (tipo === "aviso_stock_bajo") {
      const umbral = await avisos.umbralStockBajo();
      const stock = await avisos.stock(productosDe(pedido));
      if (cruzaronElUmbral(pedido.items, stock, umbral).length === 0) return;
    }
    const clave = { pedidoId: pedido.id, tipo, ronda: rondaDelEmail(tipo, pedido) };
    await deps.cola.encolar(clave, deps.reloj.ahora());
    await mandarEncolado(deps, clave, pedido);
  } catch {
    // Se reintenta desde el cron (si llegó a encolarse).
  }
}
