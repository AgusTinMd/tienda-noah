import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type {
  ConsultaPedidos,
  ConsultasPanel,
  ConteosPanel,
  EmailPerdido,
  ProductoStockBajo,
} from "@/core/pedidos/panel";
import { PANEL } from "@/core/pedidos/panel";
import type { Pedido } from "@/core/pedidos/tipos";
import { aPedido } from "./repositorio-pedidos";

/** Lecturas del panel de Noah: lista de pedidos, conteos del inicio y stock bajo. */
export class ConsultasPanelPrisma implements ConsultasPanel {
  constructor(private readonly db: PrismaClient) {}

  async listar(c: ConsultaPedidos): Promise<{ pedidos: Pedido[]; total: number }> {
    const where: Prisma.PedidoWhereInput = {
      ...(c.estado ? { estado: c.estado } : {}),
      ...(c.soloRevision ? { requiereRevision: true } : {}),
      ...(c.numero !== null ? { numero: c.numero } : {}),
      ...(c.texto
        ? {
            OR: [
              { emailComprador: { contains: c.texto, mode: "insensitive" } },
              { nombreComprador: { contains: c.texto, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const [filas, total] = await this.db.$transaction([
      this.db.pedido.findMany({
        where,
        include: { items: true },
        orderBy: [{ creadoEn: "desc" }, { numero: "desc" }],
        skip: c.desde,
        take: c.cantidad,
      }),
      this.db.pedido.count({ where }),
    ]);
    return { pedidos: filas.map(aPedido), total };
  }

  async contar(ahora: Date, vencenAntesDe: Date): Promise<ConteosPanel> {
    const [comprobantesPorRevisar, paraDespachar, transferenciasPorVencer, pagosParaRevisar] =
      await this.db.$transaction([
        this.db.pedido.count({ where: { estado: "en_revision" } }),
        // Los pedidos solo digitales pasan a entregado al pagarse: un pagado siempre tiene envío.
        this.db.pedido.count({ where: { estado: "pagado" } }),
        this.db.pedido.count({
          where: {
            medioPago: "transferencia",
            estado: "pendiente_pago",
            venceEn: { gte: ahora, lt: vencenAntesDe },
          },
        }),
        // Solo los pagos de Mercado Pago marcan un pedido para revisar (monto distinto o pago
        // tardío sin stock).
        this.db.pedido.count({ where: { requiereRevision: true, mercadoPagoPago: { not: null } } }),
      ]);
    return { comprobantesPorRevisar, paraDespachar, transferenciasPorVencer, pagosParaRevisar };
  }

  async emailsPerdidos(desde: Date, cantidad: number): Promise<EmailPerdido[]> {
    const filas = await this.db.emailPedido.findMany({
      where: { estado: "fallido", creadoEn: { gte: desde } },
      select: { pedidoId: true, tipo: true, creadoEn: true, pedido: { select: { numero: true } } },
      orderBy: [{ creadoEn: "desc" }, { id: "desc" }],
      take: cantidad,
    });
    return filas.map(({ pedido, ...e }) => ({ ...e, numeroPedido: pedido.numero }));
  }

  async umbralStockBajo(): Promise<number> {
    const config = await this.db.configTienda.findUnique({
      where: { id: 1 },
      select: { umbralStockBajo: true },
    });
    return config?.umbralStockBajo ?? PANEL.stockBajo;
  }

  async stockBajo(umbral: number): Promise<ProductoStockBajo[]> {
    const filas = await this.db.formatoFisico.findMany({
      where: { stock: { not: null, lte: umbral }, producto: { visible: true } },
      select: { stock: true, producto: { select: { id: true, nombre: true, slug: true } } },
      orderBy: [{ stock: "asc" }, { producto: { nombre: "asc" } }],
    });
    return filas.map((f) => ({
      productoId: f.producto.id,
      nombre: f.producto.nombre,
      slug: f.producto.slug,
      stock: f.stock ?? 0,
    }));
  }
}
