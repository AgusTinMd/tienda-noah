-- CreateEnum
CREATE TYPE "TipoEmailPedido" AS ENUM ('pedido_recibido', 'comprobante_recibido', 'recordatorio_transferencia', 'pago_confirmado', 'pedido_cancelado', 'pedido_despachado');

-- CreateEnum
CREATE TYPE "EstadoEmail" AS ENUM ('pendiente', 'enviado', 'fallido', 'descartado');

-- CreateTable
CREATE TABLE "emails_pedido" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "tipo" "TipoEmailPedido" NOT NULL,
    "estado" "EstadoEmail" NOT NULL DEFAULT 'pendiente',
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "reclamadoEn" TIMESTAMP(3),
    "ultimoError" TEXT,
    "enviadoEn" TIMESTAMP(3),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "emails_pedido_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "emails_pedido_estado_creadoEn_idx" ON "emails_pedido"("estado", "creadoEn");

-- CreateIndex
CREATE UNIQUE INDEX "emails_pedido_pedidoId_tipo_key" ON "emails_pedido"("pedidoId", "tipo");

-- AddForeignKey
ALTER TABLE "emails_pedido" ADD CONSTRAINT "emails_pedido_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "pedidos"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Igual que el resto de las tablas (ver 20261205013342_rls_cerrado): RLS sin políticas, para
-- que la Data API de Supabase no pueda leerla ni escribirla.
ALTER TABLE "emails_pedido" ENABLE ROW LEVEL SECURITY;
