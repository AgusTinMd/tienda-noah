-- Panel de pedidos: historial con auditoría (eventos_pedido), rechazo de comprobantes con
-- rondas de emails, causa de la cancelación y umbral de stock bajo configurable.

-- CreateEnum
CREATE TYPE "CausaCancelacion" AS ENUM ('vencimiento', 'panel');

-- CreateEnum
CREATE TYPE "TipoActor" AS ENUM ('comprador', 'mercadopago', 'sistema', 'admin');

-- AlterEnum
ALTER TYPE "TipoEmailPedido" ADD VALUE 'pago_no_confirmado';

-- DropIndex
DROP INDEX "emails_pedido_pedidoId_tipo_key";

-- AlterTable
ALTER TABLE "pedidos" ADD COLUMN     "causaCancelacion" "CausaCancelacion",
ADD COLUMN     "motivoRechazo" TEXT,
ADD COLUMN     "rechazosComprobante" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "emails_pedido" ADD COLUMN     "ronda" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "config_tienda" ADD COLUMN     "umbralStockBajo" INTEGER NOT NULL DEFAULT 3;

-- CreateTable
CREATE TABLE "eventos_pedido" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "de" "EstadoPedido",
    "a" "EstadoPedido" NOT NULL,
    "actorTipo" "TipoActor" NOT NULL,
    "actorUsuarioId" TEXT,
    "actorEmail" TEXT,
    "detalle" TEXT,
    "comprobanteRuta" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "eventos_pedido_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "eventos_pedido_pedidoId_creadoEn_idx" ON "eventos_pedido"("pedidoId", "creadoEn");

-- CreateIndex
CREATE UNIQUE INDEX "emails_pedido_pedidoId_tipo_ronda_key" ON "emails_pedido"("pedidoId", "tipo", "ronda");

-- AddForeignKey
ALTER TABLE "eventos_pedido" ADD CONSTRAINT "eventos_pedido_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "pedidos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos_pedido" ADD CONSTRAINT "eventos_pedido_actorUsuarioId_fkey" FOREIGN KEY ("actorUsuarioId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Las cancelaciones anteriores salieron todas del cron de vencimiento.
UPDATE "pedidos" SET "causaCancelacion" = 'vencimiento' WHERE "estado" = 'cancelado' AND "motivoCancelacion" = 'vencido';

-- Como el resto de las tablas: solo el servidor (Prisma) la lee; nada por la API pública.
ALTER TABLE "eventos_pedido" ENABLE ROW LEVEL SECURITY;
