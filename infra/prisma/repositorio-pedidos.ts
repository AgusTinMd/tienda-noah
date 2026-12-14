import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type {
  CambiosPedido,
  Registro,
  RepositorioPedidos,
  ResultadoGuardado,
} from "@/core/pedidos/puertos";
import type {
  Actor,
  EstadoPedido,
  EventoPedido,
  MovimientoStock,
  NuevoPedido,
  Pedido,
} from "@/core/pedidos/tipos";
import { empresaDesdeTexto, textoDeEmpresa } from "@/core/envios/tipos";

type Transaccion = Prisma.TransactionClient;
type FilaPedido = Prisma.PedidoGetPayload<{ include: { items: true } }>;
type FilaEvento = Prisma.EventoPedidoGetPayload<object>;

/** Guarda el evento del historial dentro de la transacción del cambio. */
async function registrar(
  tx: Transaccion,
  pedidoId: string,
  de: EstadoPedido | null,
  a: EstadoPedido,
  r: Registro,
) {
  await tx.eventoPedido.create({
    data: {
      pedidoId,
      de,
      a,
      actorTipo: r.actor.tipo,
      actorUsuarioId: r.actor.tipo === "admin" ? r.actor.usuarioId : null,
      actorEmail: r.actor.tipo === "admin" ? r.actor.email : null,
      detalle: r.detalle ?? null,
      comprobanteRuta: r.comprobanteRuta ?? null,
      creadoEn: r.en,
    },
  });
}

function aActor(fila: FilaEvento): Actor {
  if (fila.actorTipo === "admin") {
    return { tipo: "admin", usuarioId: fila.actorUsuarioId ?? "", email: fila.actorEmail ?? "" };
  }
  return { tipo: fila.actorTipo };
}

export function aEvento(fila: FilaEvento): EventoPedido {
  return {
    id: fila.id,
    de: fila.de,
    a: fila.a,
    actor: aActor(fila),
    detalle: fila.detalle,
    comprobanteRuta: fila.comprobanteRuta,
    en: fila.creadoEn,
  };
}

/** Corta la transacción (y la deshace) cuando no alcanza el stock. */
class SinStock extends Error {
  constructor(readonly productoIds: string[]) {
    super("Sin stock suficiente");
  }
}

/** Corta la transacción cuando el pedido ya no está en el estado esperado. */
class Conflicto extends Error {}

/** Suma por producto y ordena por id: siempre se bloquean las filas en el mismo orden. */
function agrupar(movimientos: readonly MovimientoStock[]): MovimientoStock[] {
  const porProducto = new Map<string, number>();
  for (const m of movimientos) {
    porProducto.set(m.productoId, (porProducto.get(m.productoId) ?? 0) + m.cantidad);
  }
  return [...porProducto.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([productoId, cantidad]) => ({ productoId, cantidad }));
}

/**
 * Descuenta stock solo si alcanza, con un UPDATE condicional por producto. Postgres bloquea la
 * fila y vuelve a evaluar la condición, así que dos compras simultáneas no pueden llevarse la
 * misma unidad. Un stock null (sin límite) no se modifica.
 */
async function reservar(tx: Transaccion, movimientos: readonly MovimientoStock[]) {
  const faltantes: string[] = [];
  for (const { productoId, cantidad } of agrupar(movimientos)) {
    const { count } = await tx.formatoFisico.updateMany({
      where: { productoId, OR: [{ stock: null }, { stock: { gte: cantidad } }] },
      data: { stock: { decrement: cantidad } },
    });
    if (count === 0) faltantes.push(productoId);
  }
  if (faltantes.length) throw new SinStock(faltantes);
}

async function devolver(tx: Transaccion, movimientos: readonly MovimientoStock[]) {
  for (const { productoId, cantidad } of agrupar(movimientos)) {
    await tx.formatoFisico.updateMany({
      where: { productoId, stock: { not: null } },
      data: { stock: { increment: cantidad } },
    });
  }
}

export function aPedido(fila: FilaPedido): Pedido {
  return {
    id: fila.id,
    numero: fila.numero,
    usuarioId: fila.usuarioId,
    comprador: {
      email: fila.emailComprador,
      nombre: fila.nombreComprador,
      telefono: fila.telefono,
    },
    direccion:
      fila.direccionCalle !== null
        ? {
            calle: fila.direccionCalle,
            ciudad: fila.direccionCiudad ?? "",
            provincia: fila.direccionProvincia ?? "",
            codigoPostal: fila.direccionCodigoPostal ?? "",
          }
        : null,
    items: fila.items.map((i) => ({
      productoId: i.productoId,
      nombreProducto: i.nombreProducto,
      formato: i.formato,
      cantidad: i.cantidad,
      precioUnitario: i.precioUnitario,
    })),
    subtotal: fila.subtotal,
    costoEnvio: fila.costoEnvio,
    total: fila.total,
    zonaEnvioId: fila.zonaEnvioId,
    medioPago: fila.medioPago,
    estado: fila.estado,
    venceEn: fila.venceEn,
    tokenSeguimiento: fila.tokenSeguimiento,
    creadoEn: fila.creadoEn,
    comprobanteRuta: fila.comprobanteRuta,
    comprobanteSubidoEn: fila.comprobanteSubidoEn,
    recordatorioEnviadoEn: fila.recordatorioEnviadoEn,
    mercadoPagoPreferencia: fila.mercadoPagoPreferencia,
    mercadoPagoPago: fila.mercadoPagoPago,
    numeroSeguimiento: fila.numeroSeguimiento,
    empresaEnvio: empresaDesdeTexto(fila.empresaEnvio),
    requiereRevision: fila.requiereRevision,
    motivoCancelacion: fila.motivoCancelacion,
    causaCancelacion: fila.causaCancelacion,
    motivoRechazo: fila.motivoRechazo,
    rechazosComprobante: fila.rechazosComprobante,
    pagadoEn: fila.pagadoEn,
    despachadoEn: fila.despachadoEn,
    entregadoEn: fila.entregadoEn,
    canceladoEn: fila.canceladoEn,
  };
}

/** Traduce los cambios del dominio a columnas (comprador y dirección van aplanados). */
function aColumnas(cambios: CambiosPedido): Prisma.PedidoUncheckedUpdateManyInput {
  const { comprador, direccion, empresaEnvio, ...resto } = cambios;
  return {
    ...resto,
    ...(empresaEnvio !== undefined ? { empresaEnvio: textoDeEmpresa(empresaEnvio) } : {}),
    ...(comprador
      ? {
          emailComprador: comprador.email,
          nombreComprador: comprador.nombre,
          telefono: comprador.telefono,
        }
      : {}),
    ...(direccion !== undefined
      ? {
          direccionCalle: direccion?.calle ?? null,
          direccionCiudad: direccion?.ciudad ?? null,
          direccionProvincia: direccion?.provincia ?? null,
          direccionCodigoPostal: direccion?.codigoPostal ?? null,
        }
      : {}),
  };
}

async function enTransaccion(
  db: PrismaClient,
  trabajo: (tx: Transaccion) => Promise<FilaPedido>,
): Promise<ResultadoGuardado> {
  try {
    return { ok: true, pedido: aPedido(await db.$transaction(trabajo)) };
  } catch (error) {
    if (error instanceof SinStock) {
      return { ok: false, motivo: "sin_stock", productoIds: error.productoIds };
    }
    if (error instanceof Conflicto) return { ok: false, motivo: "conflicto" };
    throw error;
  }
}

export class RepositorioPedidosPrisma implements RepositorioPedidos {
  constructor(private readonly db: PrismaClient) {}

  crear(
    pedido: NuevoPedido,
    aReservar: MovimientoStock[],
    registro?: Registro,
  ): Promise<ResultadoGuardado> {
    return enTransaccion(this.db, async (tx) => {
      await reservar(tx, aReservar);
      const fila = await tx.pedido.create({
        data: {
          usuarioId: pedido.usuarioId,
          emailComprador: pedido.comprador.email,
          nombreComprador: pedido.comprador.nombre,
          telefono: pedido.comprador.telefono,
          direccionCalle: pedido.direccion?.calle ?? null,
          direccionCiudad: pedido.direccion?.ciudad ?? null,
          direccionProvincia: pedido.direccion?.provincia ?? null,
          direccionCodigoPostal: pedido.direccion?.codigoPostal ?? null,
          subtotal: pedido.subtotal,
          costoEnvio: pedido.costoEnvio,
          total: pedido.total,
          zonaEnvioId: pedido.zonaEnvioId,
          empresaEnvio: textoDeEmpresa(pedido.empresaEnvio),
          medioPago: pedido.medioPago,
          estado: pedido.estado,
          venceEn: pedido.venceEn,
          tokenSeguimiento: pedido.tokenSeguimiento,
          creadoEn: pedido.creadoEn,
          items: { create: pedido.items },
        },
        include: { items: true },
      });
      if (registro) await registrar(tx, fila.id, null, fila.estado, registro);
      return fila;
    });
  }

  actualizar(
    id: string,
    estadoEsperado: EstadoPedido,
    cambios: CambiosPedido,
    stock: { reservar?: MovimientoStock[]; devolver?: MovimientoStock[] } = {},
    registro?: Registro,
  ): Promise<ResultadoGuardado> {
    return enTransaccion(this.db, async (tx) => {
      // Primero el pedido: el UPDATE condicional bloquea la fila, así dos procesos no aplican
      // transiciones a la vez desde el mismo estado.
      const { count } = await tx.pedido.updateMany({
        where: { id, estado: estadoEsperado },
        data: aColumnas(cambios),
      });
      if (count === 0) throw new Conflicto();
      if (stock.reservar?.length) await reservar(tx, stock.reservar);
      if (stock.devolver?.length) await devolver(tx, stock.devolver);
      if (registro) {
        await registrar(tx, id, estadoEsperado, cambios.estado ?? estadoEsperado, registro);
      }
      return tx.pedido.findUniqueOrThrow({ where: { id }, include: { items: true } });
    });
  }

  async historial(pedidoId: string): Promise<EventoPedido[]> {
    const filas = await this.db.eventoPedido.findMany({
      where: { pedidoId },
      orderBy: [{ creadoEn: "asc" }, { id: "asc" }],
    });
    return filas.map(aEvento);
  }

  async obtenerPorId(id: string): Promise<Pedido | null> {
    const fila = await this.db.pedido.findUnique({ where: { id }, include: { items: true } });
    return fila ? aPedido(fila) : null;
  }

  async obtenerPorToken(token: string): Promise<Pedido | null> {
    const fila = await this.db.pedido.findUnique({
      where: { tokenSeguimiento: token },
      include: { items: true },
    });
    return fila ? aPedido(fila) : null;
  }

  async listarVencidos(ahora: Date): Promise<Pedido[]> {
    const filas = await this.db.pedido.findMany({
      where: { estado: "pendiente_pago", venceEn: { lt: ahora } },
      include: { items: true },
      orderBy: { venceEn: "asc" },
    });
    return filas.map(aPedido);
  }

  async listarParaRecordatorio(creadosAntesDe: Date): Promise<Pedido[]> {
    const filas = await this.db.pedido.findMany({
      where: {
        medioPago: "transferencia",
        estado: "pendiente_pago",
        recordatorioEnviadoEn: null,
        creadoEn: { lt: creadosAntesDe },
      },
      include: { items: true },
      orderBy: { creadoEn: "asc" },
    });
    return filas.map(aPedido);
  }

  async reclamarRecordatorio(id: string, enviadoEn: Date | null): Promise<boolean> {
    // UPDATE condicional: si dos corridas reclaman a la vez, Postgres deja pasar a una sola.
    const { count } = await this.db.pedido.updateMany({
      where: {
        id,
        estado: "pendiente_pago",
        ...(enviadoEn !== null ? { recordatorioEnviadoEn: null } : {}),
      },
      data: { recordatorioEnviadoEn: enviadoEn },
    });
    return count === 1;
  }

  async guardarLinkPago(id: string, url: string): Promise<string | null> {
    // UPDATE condicional: con dos clics a la vez, gana el primero y el otro lee su link.
    await this.db.pedido.updateMany({
      where: { id, estado: "pendiente_pago", mercadoPagoPreferencia: null },
      data: { mercadoPagoPreferencia: url },
    });
    const fila = await this.db.pedido.findUnique({
      where: { id },
      select: { estado: true, mercadoPagoPreferencia: true },
    });
    return fila?.estado === "pendiente_pago" ? fila.mercadoPagoPreferencia : null;
  }

  async listarDespachadosAntesDe(despachadosAntesDe: Date): Promise<Pedido[]> {
    const filas = await this.db.pedido.findMany({
      where: { estado: "despachado", despachadoEn: { lt: despachadosAntesDe } },
      include: { items: true },
      orderBy: { despachadoEn: "asc" },
    });
    return filas.map(aPedido);
  }
}
